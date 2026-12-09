import backend from "../lib/backend";
import { db } from "../lib/supabase";
export { randomId as reportIntentId } from "../lib/id";
export async function reportRequest<T>(
  path: string,
  payload?: unknown,
  options: { signal?: AbortSignal; public?: boolean; file?: boolean } = {},
): Promise<T> {
  const { data } = options.public
    ? { data: { session: null } }
    : await db.auth.getSession();
  if (!options.public && !data.session)
    throw Error("Sign in to use your vehicle reports.");
  const response = await fetch(
    backend.url + "/functions/v1/vehicle-reports/" + path,
    {
      method: payload === undefined ? "GET" : "POST",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      headers: {
        apikey: backend.publishableKey,
        ...(data.session
          ? { Authorization: "Bearer " + data.session.access_token }
          : {}),
        ...(payload === undefined
          ? {}
          : { "Content-Type": "application/json" }),
      },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      signal: options.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(45000)])
        : AbortSignal.timeout(45000),
    },
  );
  if (!response.ok) {
    let message = "The report request could not be completed.";
    try {
      const result = (await response.json()) as { error?: string };
      message = result.error || message;
    } catch {}
    throw Error(message);
  }
  return (options.file ? await response.blob() : await response.json()) as T;
}
export function saveReportFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
