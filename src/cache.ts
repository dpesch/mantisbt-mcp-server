import { readFile, writeFile, unlink, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { requestContext } from './context.js';
import { instanceDirName } from './config.js';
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

export class MetadataCache {
  private readonly defaultCacheDir: string;
  private readonly rootCacheDir?: string;
  private readonly ttlSeconds: number;

  constructor(cacheDir: string, ttlSeconds: number, rootCacheDir?: string) {
    this.defaultCacheDir = cacheDir;
    this.rootCacheDir = rootCacheDir;
    this.ttlSeconds = ttlSeconds;
  }

  get cacheDir(): string {
    const ctx = requestContext.getStore();
    if (ctx?.apiKey && ctx?.baseUrl && this.rootCacheDir) {
      return join(this.rootCacheDir, instanceDirName(ctx.baseUrl, ctx.apiKey));
    }
    return this.defaultCacheDir;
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
    await mkdir(this.cacheDir, { recursive: true });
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

  getRemainingTtlSeconds(timestampMs: number): number {
    return Math.round(this.ttlSeconds - (Date.now() - timestampMs) / 1000);
  }

  async saveIssueFields(fields: string[]): Promise<void> {
    await mkdir(this.cacheDir, { recursive: true });
    const file = { timestamp: Date.now(), fields };
    await writeFile(this.issueFieldsFilePath, JSON.stringify(file, null, 2), 'utf-8');
  }
}
