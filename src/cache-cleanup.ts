import { readdir, lstat, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { INSTANCE_DIR_NAME } from './config.js';

/** Subdirectory of the cache root that holds the per-user caches (#8860). */
export const USER_CACHE_SUBDIR = 'users';

/** The only files a per-user cache directory holds (see MetadataCache). */
const CACHE_FILES = new Set(['metadata.json', 'issue_fields.json']);

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_DIRS = 1_000;

/**
 * Removes per-user cache directories that were not written to for more than
 * `maxAgeMs`, and beyond `maxDirs` the oldest ones. Only looks inside
 * `usersDir`, and only at real directories (no symlinks) named like a cache
 * directory that hold nothing but cache files — service caches of other
 * configurations, which may hold a search index, live outside it, and a search
 * index pointed into it is kept. Returns the number of directories removed.
 */
export async function pruneUserCacheDirs(
  usersDir: string,
  { now = Date.now(), maxAgeMs = MAX_AGE_MS, maxDirs = MAX_DIRS } = {},
): Promise<number> {
  let entries;
  try {
    entries = await readdir(usersDir, { withFileTypes: true });
  } catch {
    return 0; // no per-user cache yet
  }

  const dirs: { path: string; lastWrite: number }[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() || !INSTANCE_DIR_NAME.test(entry.name)) continue;
    const path = join(usersDir, entry.name);
    const written = await lastCacheWrite(path).catch(() => undefined); // vanished meanwhile: skip
    if (written !== undefined) dirs.push({ path, lastWrite: written });
  }

  // Newest first: what is past maxDirs or too old goes.
  dirs.sort((a, b) => b.lastWrite - a.lastWrite);
  const doomed = dirs.filter((dir, i) => i >= maxDirs || now - dir.lastWrite > maxAgeMs);
  for (const dir of doomed) {
    await rm(dir.path, { recursive: true, force: true });
  }
  return doomed.length;
}

/**
 * Newest mtime of the directory and its files, or undefined when it holds
 * anything but cache files. Overwriting metadata.json leaves the directory's
 * own mtime alone, so the files must be looked at too.
 */
async function lastCacheWrite(dir: string): Promise<number | undefined> {
  let newest = (await lstat(dir)).mtimeMs;
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isFile() || !CACHE_FILES.has(entry.name)) return undefined;
    newest = Math.max(newest, (await lstat(join(dir, entry.name))).mtimeMs);
  }
  return newest;
}
