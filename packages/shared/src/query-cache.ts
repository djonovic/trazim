type Entry = { at: number; data: unknown };

const store = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

export function peekQuery<T>(key: string): T | undefined {
  return store.get(key)?.data as T | undefined;
}

export function writeQuery<T>(key: string, data: T) {
  store.set(key, { at: Date.now(), data });
}

/** Drop every cached query whose key starts with `prefix`. */
export function dropQuery(prefix: string) {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

/**
 * In-memory query cache shared by a single app process. Identical calls join
 * the in-flight request. `fresh` skips the stored value and replaces it.
 */
export function cachedQuery<T>(
  key: string,
  ttlMs: number,
  load: () => Promise<T>,
  opts?: { fresh?: boolean },
): Promise<T> {
  if (!opts?.fresh) {
    const hit = store.get(key);
    if (hit && Date.now() - hit.at < ttlMs)
      return Promise.resolve(hit.data as T);
    const pending = inflight.get(key);
    if (pending) return pending as Promise<T>;
  }
  const promise = load()
    .then((data) => {
      store.set(key, { at: Date.now(), data });
      inflight.delete(key);
      return data;
    })
    .catch((error: unknown) => {
      inflight.delete(key);
      throw error;
    });
  inflight.set(key, promise);
  return promise;
}
