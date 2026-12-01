/** Download at most two assets ahead; decode and install them one at a time. */
export async function assetSequence<T, D>(
  items: T[],
  download: (item: T, signal: AbortSignal) => Promise<D>,
  install: (item: T, data: D) => Promise<void>,
  signal: AbortSignal,
) {
  const controller = new AbortController();
  const combined = AbortSignal.any([signal, controller.signal]);
  const pending = new Map<number, Promise<D>>();
  const start = (index: number) => {
    if (index >= items.length || combined.aborted) return;
    const request = download(items[index], combined);
    // A later download can fail before its turn to install.
    void request.catch(() => {});
    pending.set(index, request);
  };
  start(0);
  start(1);
  try {
    for (let i = 0; i < items.length; i++) {
      combined.throwIfAborted();
      const data = await pending.get(i)!;
      pending.delete(i);
      combined.throwIfAborted();
      await install(items[i], data);
      start(i + 2);
    }
  } finally {
    controller.abort();
    pending.clear();
  }
}
