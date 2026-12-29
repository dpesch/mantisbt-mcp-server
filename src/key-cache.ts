import { createHash } from 'node:crypto';

/**
 * In-memory cache with one entry per MantisBT API key (HTTP mode). Keys are
 * stored hashed; no key (the configured MANTIS_API_KEY) has an entry of its
 * own. Entries expire after `ttlMs`; at `maxEntries` the oldest goes first.
 */
export function createKeyedTtlCache<T>(
  { ttlMs = 5 * 60_000, maxEntries = 1_000 }: { ttlMs?: number; maxEntries?: number } = {},
) {
  // Insertion-ordered, so the first entry is the oldest.
  const entries = new Map<string, { value: T; expires: number }>();
  const id = (apiKey: string | undefined) =>
    apiKey ? createHash('sha256').update(apiKey).digest('hex') : '';

  return {
    get(apiKey: string | undefined): T | undefined {
      const entry = entries.get(id(apiKey));
      return entry && entry.expires > Date.now() ? entry.value : undefined;
    },
    set(apiKey: string | undefined, value: T): void {
      const key = id(apiKey);
      entries.delete(key);
      if (entries.size >= maxEntries) entries.delete(entries.keys().next().value!);
      entries.set(key, { value, expires: Date.now() + ttlMs });
    },
    delete(apiKey: string | undefined): void {
      entries.delete(id(apiKey));
    },
    clear(): void {
      entries.clear();
    },
  };
}
