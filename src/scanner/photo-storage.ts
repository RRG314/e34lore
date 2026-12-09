import {
  emptyPhotoDraft,
  resumablePhotoDraft,
  restorePhotoDraft,
  type PhotoDraft,
} from "./photo-session";
const database = "e34-local-scanner-v1";
const transactionErrors = new WeakMap<IDBTransaction, Error>();
let lastPurge = 0;
async function purgeExpiredPhotos(db: IDBDatabase) {
  if (Date.now() - lastPurge < 60000) return;
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction("drafts", "readwrite"),
      cursor = transaction.objectStore("drafts").openCursor();
    cursor.onsuccess = () => {
      const row = cursor.result;
      if (!row) return;
      try {
        if (!restorePhotoDraft(row.value)) row.delete();
      } catch {
        row.delete();
      }
      row.continue();
    };
    transaction.oncomplete = () => {
      lastPurge = Date.now();
      resolve();
    };
    transaction.onerror = transaction.onabort = () =>
      reject(Error("Expired device photos could not be cleared."));
  });
}
/** Device-only Blobs. No Supabase bucket, analytics payload or network upload. */
async function openPhotos(): Promise<IDBDatabase> {
  if (typeof indexedDB === "undefined")
    throw Error("Photo storage is unavailable.");
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(database, 1);
    let finished = false;
    const timer = setTimeout(() => {
      finished = true;
      reject(Error("Photo storage could not open."));
    }, 4000);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("drafts");
    };
    request.onblocked = () => {
      clearTimeout(timer);
      finished = true;
      reject(Error("Another tab is blocking photo storage."));
    };
    request.onerror = () => {
      clearTimeout(timer);
      reject(Error("Photo storage is unavailable."));
    };
    request.onsuccess = () => {
      clearTimeout(timer);
      if (finished) {
        request.result.close();
        return;
      }
      purgeExpiredPhotos(request.result).then(
        () => resolve(request.result),
        (error) => {
          request.result.close();
          reject(error);
        },
      );
    };
  });
}
async function transact<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openPhotos();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction("drafts", mode),
      request = action(transaction.objectStore("drafts"));
    let result: T;
    const timer = setTimeout(() => {
      transaction.abort();
    }, 4000);
    request.onsuccess = () => {
      result = request.result;
    };
    transaction.oncomplete = () => {
      clearTimeout(timer);
      db.close();
      resolve(result);
    };
    transaction.onabort = transaction.onerror = () => {
      clearTimeout(timer);
      db.close();
      reject(
        transactionErrors.get(transaction) ||
          Error("Photos could not be kept on this device."),
      );
    };
  });
}
const pendingKey = (scope: string, id: string) =>
  scope.split("/record/")[0] + "/pending/" + id;

function readDraft(scope: string): Promise<PhotoDraft | null> {
  return transact("readwrite", (store) => {
    const request = store.get(scope);
    request.addEventListener("success", () => {
      try {
        if (request.result && !restorePhotoDraft(request.result))
          store.delete(scope);
      } catch {
        /* Invalid records never reach the scanner. */
      }
    });
    return request;
  }).then((raw) => restorePhotoDraft(raw));
}
export async function loadPhotoDraft(
  scope: string,
): Promise<PhotoDraft | null> {
  const record = scope.split("/record/")[1];
  if (record) {
    const pending = await readDraft(pendingKey(scope, record));
    if (
      pending?.savedScan?.id === record &&
      pending.savedScan.photoSave === "pending"
    )
      return pending;
  }
  return readDraft(scope);
}

let writes: Promise<unknown> = Promise.resolve();
export async function savePhotoDraft(
  scope: string,
  draft: PhotoDraft,
): Promise<void> {
  // Serialize writes: a slow earlier save must never replace a newer photo set.
  const snapshot = structuredClone(draft);
  const result = writes
    .catch(() => {})
    .then(() =>
      transact("readwrite", (store) => {
        const request = store.get(scope);
        request.addEventListener("success", () => {
          // Older installations only recorded unfinished uploads in the main draft.
          // Preserve that draft the first time it is replaced by a different scan.
          let earlier: PhotoDraft | null = null;
          try {
            earlier = restorePhotoDraft(request.result);
          } catch {
            /* Ignore a malformed earlier draft. */
          }
          const saved = snapshot.savedScan;
          const planned = new Map<string, PhotoDraft>([[scope, snapshot]]),
            removed = new Set<string>();
          if (
            earlier?.id !== snapshot.id &&
            earlier?.savedScan?.photoSave === "pending" &&
            earlier.photos.length
          )
            planned.set(pendingKey(scope, earlier.savedScan.id), earlier);
          if (saved?.photoSave === "pending" && snapshot.photos.length)
            planned.set(pendingKey(scope, saved.id), snapshot);
          else if (saved) removed.add(pendingKey(scope, saved.id));
          let oldBytes = 0,
            newBytes = 0,
            oldCount = 0,
            newCount = 0;
          const size = (value: PhotoDraft) =>
            value.photos.reduce((n, photo) => n + photo.blob.size, 0);
          const cursor = store.openCursor();
          cursor.onsuccess = () => {
            const row = cursor.result;
            if (row) {
              const value = restorePhotoDraft(row.value);
              if (value) {
                const bytes = size(value);
                oldBytes += bytes;
                oldCount += value.photos.length;
                if (
                  !planned.has(String(row.key)) &&
                  !removed.has(String(row.key))
                ) {
                  newBytes += bytes;
                  newCount += value.photos.length;
                }
              }
              row.continue();
              return;
            }
            for (const value of planned.values()) {
              newBytes += size(value);
              newCount += value.photos.length;
            }
            if (
              (newBytes > 67108864 && newBytes > oldBytes) ||
              (newCount > 96 && newCount > oldCount)
            ) {
              transactionErrors.set(
                store.transaction,
                Error(
                  "Device photo storage is full. Save pending photos to My Garage before taking more.",
                ),
              );
              store.transaction.abort();
              return;
            }
            for (const key of removed) store.delete(key);
            for (const [key, value] of planned) store.put(value, key);
            if (saved && saved.photoSave !== "pending") {
              const mainScope = scope.split("/record/")[0];
              if (mainScope !== scope) {
                const main = store.get(mainScope);
                main.onsuccess = () => {
                  try {
                    const existing = restorePhotoDraft(main.result);
                    if (existing?.savedScan?.id === saved.id)
                      store.put({ ...existing, savedScan: saved }, mainScope);
                  } catch {}
                };
              }
            }
          };
        });
        return request;
      }),
    )
    .then(() => {});
  writes = result;
  return result;
}

const signInClaimKey = "e34.scanner.sign-in-claim.v1";
export function keepScanForSignIn(draft: PhotoDraft, guestScope = "device") {
  sessionStorage.setItem(
    signInClaimKey,
    JSON.stringify({ id: draft.id, at: Date.now(), guestScope }),
  );
}
/** Transfer only a guest scan explicitly carried through this tab's sign-in action. */
export async function claimGuestScan(
  scope: string,
  guestScope = "device",
): Promise<PhotoDraft | null> {
  if (scope === guestScope) return null;
  let claim: { id?: string; at?: number; guestScope?: string };
  try {
    claim = JSON.parse(sessionStorage.getItem(signInClaimKey) || "null");
  } catch {
    return null;
  }
  if (!claim?.id || !claim.at || Date.now() - claim.at > 30 * 60 * 1000)
    return null;
  if ((claim.guestScope ?? "device") !== guestScope) return null;
  const guest = await loadPhotoDraft(guestScope);
  if (!guest || guest.id !== claim.id) return null;
  const current = await loadPhotoDraft(scope);
  if (resumablePhotoDraft(current)?.photos.length) {
    sessionStorage.removeItem(signInClaimKey);
    return null;
  }
  await savePhotoDraft(scope, guest);
  await savePhotoDraft(guestScope, emptyPhotoDraft());
  sessionStorage.removeItem(signInClaimKey);
  return guest;
}
