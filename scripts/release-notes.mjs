#!/usr/bin/env node
// Prints the CHANGELOG.md section of a release tag, the text of the Codeberg
// and GitHub releases. Fails when there is none.
//
// Usage: node scripts/release-notes.mjs v1.2.3

import { readFileSync } from 'node:fs';

const version = (process.argv[2] ?? '').replace(/^v/, '');
const section = readFileSync('CHANGELOG.md', 'utf-8')
  .split(/^(?=## \[)/m)
  .find(part => part.startsWith(`## [${version}]`));

if (!section) {
  console.error(`release-notes: CHANGELOG.md has no section [${version}]`);
  process.exit(1);
}

console.log(section.replace(/^.*\n/, '').replace(/\n---\s*$/, '').trim());
