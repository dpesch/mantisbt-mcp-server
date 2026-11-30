import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// vi.mock must be at module top level — vitest hoists it automatically
vi.mock('node:fs/promises');

import { readFile, writeFile, unlink, mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { MetadataCache, type CachedMetadata } from '../src/cache.js';
import { requestContext } from '../src/context.js';
import { instanceDirName } from '../src/config.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const CACHE_DIR = '/tmp/test-cache';
const TTL = 3600; // 1 hour in seconds

function makeCache(): MetadataCache {
  return new MetadataCache(CACHE_DIR, TTL);
}

function makeSampleMetadata(): CachedMetadata {
  return {
    timestamp: Date.now(),
    projects: [{ id: 1, name: 'Test Project' }],
    byProject: {},
    tags: [],
  };
}

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.resetAllMocks();
});

// ---------------------------------------------------------------------------
// isValid()
// ---------------------------------------------------------------------------

describe('MetadataCache – isValid()', () => {
  it('returns false when file does not exist (readFile throws)', async () => {
    vi.mocked(readFile).mockRejectedValue(new Error('ENOENT'));

    const cache = makeCache();
    await expect(cache.isValid()).resolves.toBe(false);
  });

  it('returns true when file is fresh (within TTL)', async () => {
    const file = { timestamp: Date.now(), data: makeSampleMetadata() };
    vi.mocked(readFile).mockResolvedValue(JSON.stringify(file) as any);

    const cache = makeCache();
    await expect(cache.isValid()).resolves.toBe(true);
  });

  it('returns false when file has expired (timestamp older than TTL)', async () => {
    const expiredTimestamp = Date.now() - (TTL + 1) * 1000;
    const file = { timestamp: expiredTimestamp, data: makeSampleMetadata() };
    vi.mocked(readFile).mockResolvedValue(JSON.stringify(file) as any);

    const cache = makeCache();
    await expect(cache.isValid()).resolves.toBe(false);
  });
});

// ---------------------------------------------------------------------------
// load()
// ---------------------------------------------------------------------------

describe('MetadataCache – load()', () => {
  it('returns null when file does not exist', async () => {
    vi.mocked(readFile).mockRejectedValue(new Error('ENOENT'));

    const cache = makeCache();
    await expect(cache.load()).resolves.toBeNull();
  });

  it('returns CachedMetadata when file exists', async () => {
    const metadata = makeSampleMetadata();
    const file = { timestamp: Date.now(), data: metadata };
    vi.mocked(readFile).mockResolvedValue(JSON.stringify(file) as any);

    const cache = makeCache();
    const result = await cache.load();
    expect(result).toEqual(metadata);
  });
});

// ---------------------------------------------------------------------------
// save()
// ---------------------------------------------------------------------------

describe('MetadataCache – save()', () => {
  it('calls mkdir with recursive:true and writeFile with JSON content', async () => {
    vi.mocked(mkdir).mockResolvedValue(undefined);
    vi.mocked(writeFile).mockResolvedValue(undefined);

    const cache = makeCache();
    const metadata = makeSampleMetadata();
    await cache.save(metadata);

    expect(mkdir).toHaveBeenCalledWith(CACHE_DIR, { recursive: true });
    expect(writeFile).toHaveBeenCalledOnce();

    // Verify the written JSON contains our data
    const writtenContent = vi.mocked(writeFile).mock.calls[0][1] as string;
    const parsed = JSON.parse(writtenContent) as { timestamp: number; data: CachedMetadata };
    expect(parsed.data).toEqual(metadata);
  });

  it('writes a timestamp to the cache file', async () => {
    vi.mocked(mkdir).mockResolvedValue(undefined);
    vi.mocked(writeFile).mockResolvedValue(undefined);

    const before = Date.now();
    const cache = makeCache();
    await cache.save(makeSampleMetadata());
    const after = Date.now();

    const writtenContent = vi.mocked(writeFile).mock.calls[0][1] as string;
    const parsed = JSON.parse(writtenContent) as { timestamp: number };
    expect(parsed.timestamp).toBeGreaterThanOrEqual(before);
    expect(parsed.timestamp).toBeLessThanOrEqual(after);
  });
});

// ---------------------------------------------------------------------------
// invalidate()
// ---------------------------------------------------------------------------

describe('MetadataCache – invalidate()', () => {
  it('calls unlink on the cache file', async () => {
    vi.mocked(unlink).mockResolvedValue(undefined);

    const cache = makeCache();
    await cache.invalidate();

    expect(unlink).toHaveBeenCalledOnce();
    const calledPath = vi.mocked(unlink).mock.calls[0][0] as string;
    expect(calledPath).toContain('metadata.json');
  });

  it('does not throw when file does not exist (unlink rejects)', async () => {
    vi.mocked(unlink).mockRejectedValue(new Error('ENOENT'));

    const cache = makeCache();
    await expect(cache.invalidate()).resolves.toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// loadIfValid()
// ---------------------------------------------------------------------------

describe('MetadataCache – loadIfValid()', () => {
  it('returns null when file does not exist', async () => {
    vi.mocked(readFile).mockRejectedValue(new Error('ENOENT'));

    const cache = makeCache();
    await expect(cache.loadIfValid()).resolves.toBeNull();
  });

  it('returns data when file is fresh (within TTL)', async () => {
    const metadata = makeSampleMetadata();
    const file = { timestamp: Date.now(), data: metadata };
    vi.mocked(readFile).mockResolvedValue(JSON.stringify(file) as any);

    const cache = makeCache();
    const result = await cache.loadIfValid();
    expect(result).toEqual(metadata);
  });

  it('returns null when file has expired', async () => {
    const expiredTimestamp = Date.now() - (TTL + 1) * 1000;
    const metadata = makeSampleMetadata();
    const file = { timestamp: expiredTimestamp, data: metadata };
    vi.mocked(readFile).mockResolvedValue(JSON.stringify(file) as any);

    const cache = makeCache();
    await expect(cache.loadIfValid()).resolves.toBeNull();
  });

  it('reads from metadata.json path', async () => {
    vi.mocked(readFile).mockRejectedValue(new Error('ENOENT'));

    const cache = makeCache();
    await cache.loadIfValid();

    expect(readFile).toHaveBeenCalledOnce();
    const calledPath = vi.mocked(readFile).mock.calls[0][0] as string;
    expect(calledPath).toContain('metadata.json');
    expect(calledPath).not.toContain('issue_fields.json');
  });
});

// ---------------------------------------------------------------------------
// loadIssueFields()
// ---------------------------------------------------------------------------

describe('MetadataCache – loadIssueFields()', () => {
  it('returns null when file does not exist', async () => {
    vi.mocked(readFile).mockRejectedValue(new Error('ENOENT'));

    const cache = makeCache();
    await expect(cache.loadIssueFields()).resolves.toBeNull();
  });

  it('returns fields array when file is fresh', async () => {
    const fields = ['id', 'summary', 'status'];
    const file = { timestamp: Date.now(), fields };
    vi.mocked(readFile).mockResolvedValue(JSON.stringify(file) as any);

    const cache = makeCache();
    const result = await cache.loadIssueFields();
    expect(result).toEqual(fields);
  });

  it('returns null when file has expired', async () => {
    const expiredTimestamp = Date.now() - (TTL + 1) * 1000;
    const file = { timestamp: expiredTimestamp, fields: ['id', 'summary'] };
    vi.mocked(readFile).mockResolvedValue(JSON.stringify(file) as any);

    const cache = makeCache();
    await expect(cache.loadIssueFields()).resolves.toBeNull();
  });
});

// ---------------------------------------------------------------------------
// saveIssueFields()
// ---------------------------------------------------------------------------

describe('MetadataCache – saveIssueFields()', () => {
  it('calls mkdir with recursive:true and writes to issue_fields.json', async () => {
    vi.mocked(mkdir).mockResolvedValue(undefined);
    vi.mocked(writeFile).mockResolvedValue(undefined);

    const cache = makeCache();
    const fields = ['id', 'summary', 'status', 'priority'];
    await cache.saveIssueFields(fields);

    expect(mkdir).toHaveBeenCalledWith(CACHE_DIR, { recursive: true });
    expect(writeFile).toHaveBeenCalledOnce();

    const calledPath = vi.mocked(writeFile).mock.calls[0][0] as string;
    expect(calledPath).toContain('issue_fields.json');
  });

  it('written JSON contains the fields array and a timestamp', async () => {
    vi.mocked(mkdir).mockResolvedValue(undefined);
    vi.mocked(writeFile).mockResolvedValue(undefined);

    const cache = makeCache();
    const fields = ['id', 'summary', 'status'];
    const before = Date.now();
    await cache.saveIssueFields(fields);
    const after = Date.now();

    const writtenContent = vi.mocked(writeFile).mock.calls[0][1] as string;
    const parsed = JSON.parse(writtenContent) as { timestamp: number; fields: string[] };
    expect(parsed.fields).toEqual(fields);
    expect(parsed.timestamp).toBeGreaterThanOrEqual(before);
    expect(parsed.timestamp).toBeLessThanOrEqual(after);
  });
});

// ---------------------------------------------------------------------------
// patchVersions()
// ---------------------------------------------------------------------------

describe('MetadataCache – patchVersions()', () => {
  const ORIGINAL_TIMESTAMP = 1_700_000_000_000;

  function seedFile(): void {
    const data: CachedMetadata = {
      timestamp: ORIGINAL_TIMESTAMP,
      projects: [{ id: 1, name: 'Parent' }, { id: 2, name: 'Child' }],
      byProject: {
        1: { users: [], versions: [{ id: 10, name: '1.0.0' }], categories: [] },
        2: { users: [], versions: [{ id: 10, name: '1.0.0' }, { id: 20, name: '2.0.0' }], categories: [] },
      },
      tags: [],
    };
    vi.mocked(readFile).mockResolvedValue(JSON.stringify({ timestamp: ORIGINAL_TIMESTAMP, data }) as any);
    vi.mocked(writeFile).mockResolvedValue(undefined);
  }

  it('applies the mutator to the version list of every project', async () => {
    seedFile();
    await makeCache().patchVersions((_projectId, versions) =>
      versions.map((v) => (v.id === 10 ? { ...v, released: true } : v)),
    );

    const written = JSON.parse(vi.mocked(writeFile).mock.calls[0][1] as string) as { data: CachedMetadata };
    expect(written.data.byProject[1]!.versions).toEqual([{ id: 10, name: '1.0.0', released: true }]);
    expect(written.data.byProject[2]!.versions).toEqual([
      { id: 10, name: '1.0.0', released: true },
      { id: 20, name: '2.0.0' },
    ]);
  });

  it('passes the project id to the mutator', async () => {
    seedFile();
    const seen: number[] = [];
    await makeCache().patchVersions((projectId, versions) => {
      seen.push(projectId);
      return versions;
    });
    expect(seen.sort()).toEqual([1, 2]);
  });

  it('keeps the original timestamp so the TTL is not extended', async () => {
    seedFile();
    await makeCache().patchVersions((_projectId, versions) => versions);

    const written = JSON.parse(vi.mocked(writeFile).mock.calls[0][1] as string) as { timestamp: number; data: CachedMetadata };
    expect(written.timestamp).toBe(ORIGINAL_TIMESTAMP);
    expect(written.data.timestamp).toBe(ORIGINAL_TIMESTAMP);
  });

  it('does nothing when no cache file exists', async () => {
    vi.mocked(readFile).mockRejectedValue(new Error('ENOENT'));
    await expect(makeCache().patchVersions((_projectId, versions) => versions)).resolves.toBeUndefined();
    expect(writeFile).not.toHaveBeenCalled();
  });

  it('never throws when the cache file cannot be written', async () => {
    seedFile();
    vi.mocked(writeFile).mockRejectedValue(new Error('EACCES'));
    await expect(makeCache().patchVersions((_projectId, versions) => versions)).resolves.toBeUndefined();
  });

  it('patchCategories applies the mutator to the category lists instead', async () => {
    seedFile();
    await makeCache().patchCategories((projectId, categories) =>
      (projectId === 2 ? [...categories, { id: 5, name: 'Backend' }] : categories));

    const written = JSON.parse(vi.mocked(writeFile).mock.calls[0][1] as string) as { data: CachedMetadata };
    expect(written.data.byProject[1]!.categories).toEqual([]);
    expect(written.data.byProject[2]!.categories).toEqual([{ id: 5, name: 'Backend' }]);
    expect(written.data.byProject[2]!.versions).toHaveLength(2);
  });
});

describe('MetadataCache – per-request isolation', () => {
  const ROOT_DIR = '/tmp/root-cache';
  const BASE_URL = 'https://mantis.example.com';

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('isolates cache directories per user API key when requestContext is active', async () => {
    vi.mocked(mkdir).mockResolvedValue(undefined);
    vi.mocked(writeFile).mockResolvedValue(undefined);

    vi.stubEnv('MANTIS_BASE_URL', BASE_URL);
    const cache = new MetadataCache(CACHE_DIR, TTL, ROOT_DIR);
    const sample = makeSampleMetadata();

    await requestContext.run({ apiKey: 'user-a' }, () => cache.save(sample));
    await requestContext.run({ apiKey: 'user-b' }, () => cache.save(sample));

    const pathA = vi.mocked(writeFile).mock.calls[0][0] as string;
    const pathB = vi.mocked(writeFile).mock.calls[1][0] as string;

    expect(pathA).toBe(join(ROOT_DIR, 'users', instanceDirName(BASE_URL, 'user-a'), 'metadata.json'));
    expect(pathB).toBe(join(ROOT_DIR, 'users', instanceDirName(BASE_URL, 'user-b'), 'metadata.json'));
    expect(pathA).not.toBe(pathB);
  });

  it('prunes users/ when a new per-user directory is created, at most once per hour', async () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 10, 30, 12) });
    try {
      vi.mocked(writeFile).mockResolvedValue(undefined);
      vi.mocked(readdir).mockResolvedValue([]);
      vi.stubEnv('MANTIS_BASE_URL', BASE_URL);
      const cache = new MetadataCache(CACHE_DIR, TTL, ROOT_DIR);
      const saveAs = (apiKey: string | undefined, created: boolean) => {
        vi.mocked(mkdir).mockResolvedValueOnce(created ? '/created' : undefined);
        const save = () => cache.save(makeSampleMetadata());
        return apiKey ? requestContext.run({ apiKey }, save) : save();
      };
      const prunes = () => vi.mocked(readdir).mock.calls.filter(([dir]) => dir === join(ROOT_DIR, 'users')).length;

      await saveAs('user-a', false);   // directory existed already
      await saveAs(undefined, true);   // service key: its directory is never pruned
      expect(prunes()).toBe(0);

      await saveAs('user-b', true);    // new per-user directory
      await vi.waitFor(() => expect(prunes()).toBe(1));

      await saveAs('user-c', true);    // within the hour: no second run
      vi.advanceTimersByTime(60 * 60 * 1000);
      await saveAs('user-d', true);    // an hour later
      await vi.waitFor(() => expect(prunes()).toBe(2));
    } finally {
      vi.useRealTimers();
    }
  });

  it('falls back to defaultCacheDir outside requestContext', () => {
    const cache = new MetadataCache(CACHE_DIR, TTL, ROOT_DIR);
    expect(cache.cacheDir).toBe(CACHE_DIR);
  });
});
