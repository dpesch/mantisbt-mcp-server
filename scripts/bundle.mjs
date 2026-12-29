#!/usr/bin/env node
// Writes dist/bundle.mjs, the server and its dependencies in one file, plus
// dist/THIRD-PARTY-LICENSES.txt with the licenses of the packages inside
// (#9117). The Claude Code plugin ships the bundle, so it neither installs
// packages nor runs whatever npx finds in the user's project. Everyone else
// keeps running dist/index.js.
//
// The bundle needs build-info.json (write-build-info.mjs) next to it. It is
// not minified: people review it before the plugin is listed. Rolldown,
// because the bundle esbuild produced crashed on startup.
//
// Usage: node scripts/bundle.mjs [--out <dir>]

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const outDir = outIndex >= 0 ? resolve(args[outIndex + 1]) : join(root, 'dist');

// Optional peer dependency (#9062) with native binaries: stays an import
const EXTERNAL = '@huggingface/transformers';

/** Directory and manifest of the npm package a module belongs to. */
function packageOf(moduleId) {
  for (let dir = dirname(moduleId); dir !== dirname(dir); dir = dirname(dir)) {
    const manifest = join(dir, 'package.json');
    if (!existsSync(manifest)) continue;
    const { name, version, license } = JSON.parse(readFileSync(manifest, 'utf-8'));
    // Skip nested manifests that only set "type"
    if (name && version) return { dir, id: `${name}@${version}`, license };
  }
  throw new Error(`No package found for ${moduleId}`);
}

function licenseSection({ dir, id, license }) {
  const files = readdirSync(dir).filter(file => /^(licen[cs]e|copying|notice)/i.test(file)).sort();
  if (files.length === 0) throw new Error(`${id} has no license file`);
  const texts = files.map(file => readFileSync(join(dir, file), 'utf-8').replace(/\r\n/g, '\n').trim());
  return [`${id} (${license ?? 'see text'})`, ...texts].join('\n\n');
}

const build = await rolldown({
  input: join(root, 'src', 'index.ts'),
  platform: 'node',
  external: [EXTERNAL],
});
const { output: [chunk] } = await build.write({
  file: join(outDir, 'bundle.mjs'),
  format: 'esm',
  codeSplitting: false,
});
await build.close();

// An import Rolldown cannot resolve is only a warning, yet breaks the bundle
const leftover = [...chunk.imports, ...chunk.dynamicImports].filter(id => id !== EXTERNAL && !isBuiltin(id));
if (leftover.length > 0) throw new Error(`Not bundled: ${leftover.join(', ')}`);

const packages = new Map(chunk.moduleIds
  .filter(id => id.includes('node_modules'))
  .map(packageOf)
  .map(pkg => [pkg.id, pkg]));
const sections = [...packages.values()].sort((a, b) => a.id.localeCompare(b.id, 'en')).map(licenseSection);

writeFileSync(
  join(outDir, 'THIRD-PARTY-LICENSES.txt'),
  `${['bundle.mjs contains the following packages.', ...sections].join(`\n\n${'-'.repeat(80)}\n\n`)}\n`,
);
console.error(`bundle: ${(chunk.code.length / 1024 / 1024).toFixed(1)} MB, ${packages.size} packages`);
