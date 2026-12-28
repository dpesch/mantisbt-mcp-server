#!/usr/bin/env node
// prepublishOnly guard (#8547): refuses to publish unless dist/ is the release
// build of package.json's version. Any other build is marked -dev by
// scripts/write-build-info.mjs and must never reach npm. The bundle and its
// license file have to be there too, the Claude Code plugin takes them from the
// npm package (#9117).
//
// Usage: node scripts/check-release-build.mjs [--root <dir>]

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const rootIndex = args.indexOf('--root');
const root = rootIndex >= 0 ? resolve(args[rootIndex + 1]) : join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = file => JSON.parse(readFileSync(join(root, file), 'utf-8'));

const { version } = readJson('package.json');
let built;
try {
  built = readJson('dist/build-info.json').version;
} catch {
  built = '(no dist/build-info.json)';
}

if (built !== version) {
  console.error(`check-release-build: dist reports ${built}, package.json ${version}. Publish only the release build: RELEASE_TAG=v${version} npm run build`);
  process.exit(1);
}

const missing = ['bundle.mjs', 'THIRD-PARTY-LICENSES.txt'].filter(file => !existsSync(join(root, 'dist', file)));
if (missing.length > 0) {
  console.error(`check-release-build: dist lacks ${missing.join(' and ')}. Run the complete build: RELEASE_TAG=v${version} npm run build`);
  process.exit(1);
}
