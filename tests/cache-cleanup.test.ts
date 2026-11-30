import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, utimesSync, existsSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pruneUserCacheDirs } from '../src/cache-cleanup.js';
import { instanceDirName } from '../src/config.js';

// Runs against a real temporary directory: for code that deletes, lstat,
// symlinks and mtimes should behave as they do in production.

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 30, 12, 0, 0);
const NAME = (n: number) => `mantis.example.com-${n.toString(16).padStart(16, '0')}`;

let root: string;
let users: string;

/** Creates a per-user cache directory whose newest entry was written `ageDays` ago. */
function userDir(name: string, ageDays: number, parent = users): string {
  const dir = join(parent, name);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'metadata.json');
  writeFileSync(file, '{}');
  const time = new Date(NOW - ageDays * DAY);
  utimesSync(file, time, time);
  utimesSync(dir, time, time);
  return dir;
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'mantis-cache-cleanup-'));
  users = join(root, 'users');
  mkdirSync(users);
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('pruneUserCacheDirs', () => {
  it('removes directories unused for more than 7 days and keeps the others', async () => {
    const old = userDir(NAME(1), 8);
    const recent = userDir(NAME(2), 6);

    expect(await pruneUserCacheDirs(users, { now: NOW })).toBe(1);
    expect(existsSync(old)).toBe(false);
    expect(existsSync(recent)).toBe(true);
  });

  it('counts a recently rewritten file as use, even if the directory itself looks old', async () => {
    // Overwriting metadata.json does not change the directory's own mtime.
    const dir = userDir(NAME(1), 30);
    const fresh = new Date(NOW - DAY);
    utimesSync(join(dir, 'metadata.json'), fresh, fresh);

    expect(await pruneUserCacheDirs(users, { now: NOW })).toBe(0);
    expect(existsSync(dir)).toBe(true);
  });

  it('keeps at most maxDirs directories and removes the oldest first', async () => {
    const dirs = [1, 2, 3, 4, 5].map(n => userDir(NAME(n), n)); // NAME(1) is the newest

    expect(await pruneUserCacheDirs(users, { now: NOW, maxDirs: 3 })).toBe(2);
    expect(dirs.map(existsSync)).toEqual([true, true, true, false, false]);
  });

  it('never touches anything but matching directories inside users/', async () => {
    const outside = userDir(NAME(1), 365, root);           // e.g. another configuration's service dir with its search index
    mkdirSync(join(outside, 'search'));
    const odd = userDir('not-a-cache-dir', 365);             // name does not match <host>-<hash16>
    const file = join(users, NAME(2));                       // a file, not a directory
    writeFileSync(file, 'x');
    const target = userDir(NAME(3), 365, root);              // reached only through a link in users/
    symlinkSync(target, join(users, NAME(4)), 'junction');

    // The link itself was just created; look at it from a year later, so that only
    // the guard (and not its age) keeps it and its target alive.
    expect(await pruneUserCacheDirs(users, { now: Date.now() + 365 * DAY })).toBe(0);
    for (const path of [outside, join(outside, 'search'), odd, file, target, join(target, 'metadata.json'), join(users, NAME(4))]) {
      expect(existsSync(path), path).toBe(true);
    }
  });

  it('keeps a matching directory that holds anything but the cache files', async () => {
    // E.g. MANTIS_SEARCH_DIR or another configuration's MANTIS_CACHE_DIR pointing into users/.
    const searchIndex = userDir(NAME(1), 365);
    writeFileSync(join(searchIndex, 'index.json'), '{}');
    const serviceDir = userDir(NAME(2), 365);
    mkdirSync(join(serviceDir, 'search'));
    const cacheOnly = userDir(NAME(3), 365);
    writeFileSync(join(cacheOnly, 'issue_fields.json'), '{}');

    expect(await pruneUserCacheDirs(users, { now: Date.now() + 365 * DAY })).toBe(1);
    expect(existsSync(join(searchIndex, 'index.json'))).toBe(true);
    expect(existsSync(join(serviceDir, 'search'))).toBe(true);
    expect(existsSync(cacheOnly)).toBe(false);
  });

  it('matches the directory names instanceDirName() builds', async () => {
    for (const [url, key] of [['https://mantis.example.com', 'k1'], ['http://[::1]:8080/mantis', 'k2'], ['not a url', 'k3']]) {
      const name = instanceDirName(url, key);
      userDir(name, 365);
    }
    expect(await pruneUserCacheDirs(users, { now: NOW })).toBe(3);
  });

  it('does nothing when users/ does not exist yet', async () => {
    rmSync(users, { recursive: true });
    expect(await pruneUserCacheDirs(users, { now: NOW })).toBe(0);
  });
});
