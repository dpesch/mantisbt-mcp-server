import { describe, it, expect, vi, afterEach } from 'vitest';
import { createKeyedTtlCache } from '../src/key-cache.js';

describe('createKeyedTtlCache', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps one entry per API key, with its own entry for no key', () => {
    const cache = createKeyedTtlCache<string>({ ttlMs: 1_000, maxEntries: 10 });
    cache.set('key-a', 'a');
    cache.set('key-b', 'b');
    cache.set(undefined, 'service');

    expect(cache.get('key-a')).toBe('a');
    expect(cache.get('key-b')).toBe('b');
    expect(cache.get(undefined)).toBe('service');
    expect(cache.get('key-c')).toBeUndefined();
  });

  it('drops an entry once its time to live has passed', () => {
    vi.useFakeTimers();
    const cache = createKeyedTtlCache<string>({ ttlMs: 1_000, maxEntries: 10 });
    cache.set('key-a', 'a');

    vi.advanceTimersByTime(999);
    expect(cache.get('key-a')).toBe('a');
    vi.advanceTimersByTime(1);
    expect(cache.get('key-a')).toBeUndefined();
  });

  it('evicts the oldest entry when full, and setting a key again makes it the newest', () => {
    const cache = createKeyedTtlCache<string>({ ttlMs: 1_000, maxEntries: 2 });
    cache.set('key-a', 'a');
    cache.set('key-b', 'b');
    cache.set('key-a', 'a2'); // now newer than key-b
    cache.set('key-c', 'c'); // evicts key-b

    expect(cache.get('key-a')).toBe('a2');
    expect(cache.get('key-b')).toBeUndefined();
    expect(cache.get('key-c')).toBe('c');
  });

  it('deletes and clears entries', () => {
    const cache = createKeyedTtlCache<string>({ ttlMs: 1_000, maxEntries: 10 });
    cache.set('key-a', 'a');
    cache.set('key-b', 'b');

    cache.delete('key-a');
    expect(cache.get('key-a')).toBeUndefined();
    expect(cache.get('key-b')).toBe('b');

    cache.clear();
    expect(cache.get('key-b')).toBeUndefined();
  });
});
