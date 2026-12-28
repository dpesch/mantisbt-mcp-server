import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

// ---------------------------------------------------------------------------
// Bundled server (#9117): dist/bundle.mjs has to run from a folder without
// node_modules, next to nothing but build-info.json. The Claude Code plugin
// ships exactly these files. The CI runs the tests before the build, so the
// suite builds its own bundle instead of reading dist/.
// ---------------------------------------------------------------------------

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

let tmp: string;
let appDir: string;
let mantis: Server;
let requests: Array<{ method?: string; url?: string; body: string }>;
let env: Record<string, string>;

function runScript(name: string, args: string[]) {
  return spawnSync(process.execPath, [join(root, 'scripts', name), ...args], { cwd: root, encoding: 'utf-8' });
}

/** Starts a server over stdio, runs `use` with a connected client, stops it. */
async function withServer<T>(args: string[], extraEnv: Record<string, string>, use: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ name: 'bundle-test', version: '1.0.0' });
  await client.connect(new StdioClientTransport({
    command: process.execPath, args, cwd: appDir, env: { ...env, ...extraEnv }, stderr: 'ignore',
  }));
  try {
    return await use(client);
  } finally {
    await client.close();
  }
}

const withBundle = <T>(extraEnv: Record<string, string>, use: (client: Client) => Promise<T>) =>
  withServer([join(appDir, 'bundle.mjs')], extraEnv, use);

/** Starts listening on a free local port and returns it. */
async function listen(server: Server): Promise<number> {
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  return (server.address() as AddressInfo).port;
}

const textOf = (result: unknown) => (result as { content: Array<{ text: string }> }).content[0]!.text;

beforeAll(async () => {
  tmp = mkdtempSync(join(tmpdir(), 'mantis-bundle-'));
  appDir = join(tmp, 'server');
  mkdirSync(appDir);

  const bundled = runScript('bundle.mjs', ['--out', appDir]);
  expect(bundled.status, bundled.stderr).toBe(0);
  writeFileSync(join(appDir, 'build-info.json'), JSON.stringify({ version: '9.8.7' }));

  requests = [];
  mantis = createServer((req, res) => {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      requests.push({ method: req.method, url: req.url, body });
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(req.method === 'POST'
        ? { note: { id: 7, text: 'Hello' } }
        : { issues: [{ id: 42, summary: 'From the stub' }] }));
    });
  });

  env = {
    MANTIS_BASE_URL: `http://127.0.0.1:${await listen(mantis)}`,
    MANTIS_API_KEY: 'test-key',
    MANTIS_CACHE_DIR: join(tmp, 'cache'),
    MANTIS_SEARCH_ENABLED: 'false',
  };
}, 60_000);

afterAll(async () => {
  if (mantis) await new Promise(resolve => mantis.close(resolve));
  rmSync(tmp, { recursive: true, force: true, maxRetries: 5 });
});

describe('dist/bundle.mjs', { timeout: 30_000 }, () => {
  it('starts without node_modules and reports the version from build-info.json', async () => {
    const info = await withBundle({}, async client => client.getServerVersion());

    expect(info).toMatchObject({ name: 'mantisbt-mcp-server', version: '9.8.7' });
  });

  it('offers the same tools as the unbundled server', async () => {
    const list = (client: Client) => client.listTools().then(({ tools }) => tools);
    const search = { MANTIS_SEARCH_ENABLED: 'true' };
    const tsx = import.meta.resolve('tsx');

    const [bundled, unbundled] = await Promise.all([
      withBundle(search, list),
      withServer(['--import', tsx, join(root, 'src', 'index.ts')], search, list),
    ]);

    expect(unbundled.map(tool => tool.name)).toContain('search_issues');
    expect(bundled).toEqual(unbundled);
  });

  it('reads from and writes to MantisBT', async () => {
    await withBundle({}, async client => {
      const issue = await client.callTool({ name: 'get_issue', arguments: { issue_id: 42 } });
      expect(textOf(issue)).toContain('From the stub');

      const note = await client.callTool({ name: 'add_note', arguments: { issue_id: 42, text: 'Hello' } });
      expect(note.isError).toBeFalsy();
    });

    const post = requests.find(request => request.method === 'POST');
    expect(post?.url).toBe('/api/rest/issues/42/notes');
    expect(JSON.parse(post!.body)).toMatchObject({ text: 'Hello' });
  });

  it('explains how to install the semantic search package it does not contain', async () => {
    const result = await withBundle({ MANTIS_SEARCH_ENABLED: 'true' }, client =>
      client.callTool({ name: 'rebuild_search_index', arguments: {} }));

    expect(result.isError).toBe(true);
    expect(textOf(result)).toContain('npm install @huggingface/transformers');
  });

  it('starts in HTTP mode', async () => {
    const probe = createServer();
    const port = await listen(probe);
    await new Promise(resolve => probe.close(resolve));

    const server = spawn(process.execPath, [join(appDir, 'bundle.mjs')], {
      cwd: appDir,
      env: { ...process.env, ...env, TRANSPORT: 'http', PORT: String(port), MCP_HTTP_HOST: '127.0.0.1', MCP_HTTP_TOKEN: 'secret' },
      stdio: ['ignore', 'ignore', 'pipe'],
    });
    try {
      await new Promise<void>((resolve, reject) => {
        let log = '';
        server.stderr.on('data', chunk => {
          log += chunk;
          if (log.includes('running on http')) resolve();
        });
        server.once('exit', () => reject(new Error(`Server exited: ${log}`)));
      });
      const health = await fetch(`http://127.0.0.1:${port}/health`);
      expect(await health.json()).toMatchObject({ status: 'ok', version: '9.8.7' });
    } finally {
      server.kill();
    }
  });
});

describe('dist/THIRD-PARTY-LICENSES.txt', () => {
  it('holds the licenses of the bundled packages, direct and transitive, and only of those', () => {
    const licenses = readFileSync(join(appDir, 'THIRD-PARTY-LICENSES.txt'), 'utf-8');

    for (const name of ['@modelcontextprotocol/sdk', 'zod', 'ajv']) {
      const { version } = JSON.parse(readFileSync(join(root, 'node_modules', name, 'package.json'), 'utf-8')) as { version: string };
      expect(licenses).toContain(`${name}@${version}`);
    }
    expect(licenses).toContain('Permission is hereby granted, free of charge');
    expect(licenses).not.toMatch(/@huggingface|rolldown|vitest/);
  });
});

describe('scripts/check-release-build.mjs', () => {
  const FILES = ['bundle.mjs', 'THIRD-PARTY-LICENSES.txt'];

  /** Checks a package folder whose dist/ holds build-info.json and the given files. */
  function check(files: string[], builtVersion = '9.8.7') {
    const pkgDir = mkdtempSync(join(tmp, 'pkg-'));
    mkdirSync(join(pkgDir, 'dist'));
    writeFileSync(join(pkgDir, 'package.json'), JSON.stringify({ version: '9.8.7' }));
    for (const file of files) writeFileSync(join(pkgDir, 'dist', file), '');
    writeFileSync(join(pkgDir, 'dist', 'build-info.json'), JSON.stringify({ version: builtVersion }));
    return runScript('check-release-build.mjs', ['--root', pkgDir]);
  }

  it('accepts a complete release build', () => {
    expect(check(FILES).status).toBe(0);
  });

  it('refuses a -dev build', () => {
    expect(check(FILES, '9.8.7-dev').status).toBe(1);
  });

  it.each(FILES)('refuses a build without %s', missing => {
    const result = check(FILES.filter(file => file !== missing));

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(missing);
  });
});
