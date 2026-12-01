import { db } from "../components/context";
import backend from "../lib/backend";
export async function media(path: string, options: RequestInit = {}) {
  const { data } = await db.auth.getSession();
  if (!data.session) throw Error("Sign in again.");
  const r = await fetch(backend.url + "/functions/v1/maintenance/" + path, {
    ...options,
    headers: {
      ...options.headers,
      Authorization: "Bearer " + data.session.access_token,
      apikey: backend.publishableKey,
    },
    cache: "no-store",
    signal: options.signal
      ? AbortSignal.any([options.signal, AbortSignal.timeout(15000)])
      : AbortSignal.timeout(15000),
  });
  const result = (await r.json()) as {
    error?: string;
    url?: string;
    message?: string;
    publicKey?: string;
  };
  if (!r.ok) throw Error(result.error || "The request could not be completed.");
  return result;
}

/** Browser permission and push services can stall without rejecting their promises. */
export async function deviceDeadline<T>(
  request: Promise<T>,
  message: string,
  ms = 30000,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      request,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error(message)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
