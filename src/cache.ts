import { readFile, writeFile, unlink, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { requestContext } from './context.js';
import { instanceDirName } from './config.js';
import { pruneUserCacheDirs, USER_CACHE_SUBDIR } from './cache-cleanup.js';
import type { MantisProject, MantisUser, MantisVersion, MantisCategory, MantisTag } from './types.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CachedProjectMeta {
  users: MantisUser[];
  versions: MantisVersion[];
  categories: MantisCategory[];
}

export interface CachedMetadata {
  timestamp: number;
  projects: MantisProject[];
  byProject: Record<number, CachedProjectMeta>;
  tags: MantisTag[];
}

interface CacheFile {
  timestamp: number;
  data: CachedMetadata;
}

// ---------------------------------------------------------------------------
// MetadataCache
// ---------------------------------------------------------------------------

/** Per-user cache directories are pruned at most this often (#8860). */
const PRUNE_INTERVAL_MS = 60 * 60 * 1000;

export class MetadataCache {
  private readonly defaultCacheDir: string;
  private readonly rootCacheDir?: string;
  private readonly ttlSeconds: number;
  private lastPrune = -Infinity;

  constructor(cacheDir: string, ttlSeconds: number, rootCacheDir?: string) {
    this.defaultCacheDir = cacheDir;
    this.rootCacheDir = rootCacheDir;
    this.ttlSeconds = ttlSeconds;
  }

  get cacheDir(): string {
    const apiKey = requestContext.getStore()?.apiKey;
    return apiKey && this.usersDir
      ? join(this.usersDir, instanceDirName(process.env.MANTIS_BASE_URL, apiKey))
      : this.defaultCacheDir;
  }

  /** Parent of all per-user cache directories, and the only place pruneUserDirs() deletes in. */
  private get usersDir(): string | undefined {
    return this.rootCacheDir && join(this.rootCacheDir, USER_CACHE_SUBDIR);
  }

  get filePath(): string {
    return join(this.cacheDir, 'metadata.json');
  }

  get issueFieldsFilePath(): string {
    return join(this.cacheDir, 'issue_fields.json');
  }

  async isValid(): Promise<boolean> {
    try {
      const raw = await readFile(this.filePath, 'utf-8');
      const file = JSON.parse(raw) as CacheFile;
      const ageSeconds = (Date.now() - file.timestamp) / 1000;
      return ageSeconds < this.ttlSeconds;
    } catch {
      return false;
    }
  }

  async load(): Promise<CachedMetadata | null> {
    try {
      const raw = await readFile(this.filePath, 'utf-8');
      const file = JSON.parse(raw) as CacheFile;
      return file.data;
    } catch {
      return null;
    }
  }

  async loadIfValid(): Promise<CachedMetadata | null> {
    try {
      const raw = await readFile(this.filePath, 'utf-8');
      const file = JSON.parse(raw) as CacheFile;
      const ageSeconds = (Date.now() - file.timestamp) / 1000;
      if (ageSeconds >= this.ttlSeconds) return null;
      return file.data;
    } catch {
      return null;
    }
  }

  async save(data: CachedMetadata): Promise<void> {
    await this.ensureCacheDir();
    const file: CacheFile = {
      timestamp: Date.now(),
      data,
    };
    await writeFile(this.filePath, JSON.stringify(file, null, 2), 'utf-8');
  }

  /**
   * Applies `mutate` to the cached version list of every project and writes the
   * result back with the original timestamp — a partial update must not extend
   * the TTL of the remaining metadata. No-op when no cache file exists. Never
   * throws: the cache is a best-effort mirror of a write that already
   * succeeded, and a refresh of the metadata repairs it.
   */
  patchVersions(mutate: (projectId: number, versions: MantisVersion[]) => MantisVersion[]): Promise<void> {
    return this.patchProjectLists('versions', mutate);
  }

  /** Like patchVersions, for the cached category list of every project. */
  patchCategories(mutate: (projectId: number, categories: MantisCategory[]) => MantisCategory[]): Promise<void> {
    return this.patchProjectLists('categories', mutate);
  }

  private async patchProjectLists<K extends 'versions' | 'categories'>(
    key: K,
    mutate: (projectId: number, list: CachedProjectMeta[K]) => CachedProjectMeta[K],
  ): Promise<void> {
    try {
      const file = JSON.parse(await readFile(this.filePath, 'utf-8')) as CacheFile;
      for (const [projectId, meta] of Object.entries(file.data.byProject)) {
        meta[key] = mutate(Number(projectId), meta[key]);
      }
      await writeFile(this.filePath, JSON.stringify(file, null, 2), 'utf-8');
    } catch {
      // No cache file, or not writable: nothing to keep in sync
    }
  }

  async invalidate(): Promise<void> {
    try {
      await unlink(this.filePath);
    } catch {
      // Already gone — that is fine
    }
  }

  async loadIssueFields(): Promise<string[] | null> {
    try {
      const raw = await readFile(this.issueFieldsFilePath, 'utf-8');
      const file = JSON.parse(raw) as { timestamp: number; fields: string[] };
      const ageSeconds = (Date.now() - file.timestamp) / 1000;
      if (ageSeconds >= this.ttlSeconds) return null;
      return file.fields;
    } catch {
      return null;
    }
  }

  /**
   * Removes per-user cache directories nobody wrote to for a week, at most once
   * per hour (see pruneUserCacheDirs). Never throws: a failed cleanup must not
   * break startup or a request.
   */
  async pruneUserDirs(): Promise<void> {
    const now = Date.now();
    if (!this.usersDir || now - this.lastPrune < PRUNE_INTERVAL_MS) return;
    this.lastPrune = now;
    try {
      const removed = await pruneUserCacheDirs(this.usersDir, { now });
      if (removed > 0) process.stderr.write(`[mantisbt-cache] Removed unused per-user cache directories: ${removed}\n`);
    } catch (err) {
      process.stderr.write(`[mantisbt-cache] Per-user cache cleanup failed: ${err instanceof Error ? err.message : String(err)}\n`);
    }
  }

  /** Creates the cache directory; a new per-user one is a moment to prune the others. */
  private async ensureCacheDir(): Promise<void> {
    const created = await mkdir(this.cacheDir, { recursive: true });
    if (created !== undefined && requestContext.getStore()?.apiKey) void this.pruneUserDirs();
  }

  getRemainingTtlSeconds(timestampMs: number): number {
    return Math.round(this.ttlSeconds - (Date.now() - timestampMs) / 1000);
  }

  async saveIssueFields(fields: string[]): Promise<void> {
    await this.ensureCacheDir();
    const file = { timestamp: Date.now(), fields };
    await writeFile(this.issueFieldsFilePath, JSON.stringify(file, null, 2), 'utf-8');
  }
}
