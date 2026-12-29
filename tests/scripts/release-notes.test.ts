import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// Both release workflows (.gitea, .github) take the release text from here.

const script = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'scripts', 'release-notes.mjs');

const CHANGELOG = `# Changelog

---

## [1.2.0] – 2026-01-02

### Added

+ New tool

---

## [1.1.0] – 2026-01-01

### Fixed

+ Old bug
`;

let tmp: string;

beforeEach(() => {
  tmp = mkdtempSync(join(tmpdir(), 'release-notes-'));
  writeFileSync(join(tmp, 'CHANGELOG.md'), CHANGELOG);
});

afterEach(() => {
  rmSync(tmp, { recursive: true, force: true });
});

const notes = (tag: string) => spawnSync(process.execPath, [script, tag], { cwd: tmp, encoding: 'utf-8' });

describe('release-notes.mjs', () => {
  it('prints the section of the tag without heading and separator', () => {
    expect(notes('v1.2.0').stdout).toBe('### Added\n\n+ New tool\n');
  });

  it('prints the last section of the file', () => {
    expect(notes('v1.1.0').stdout).toBe('### Fixed\n\n+ Old bug\n');
  });

  it.each(['v1.3.0', 'v1x2.0', ''])('fails without a section for "%s"', tag => {
    const result = notes(tag);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain('no section');
  });
});
