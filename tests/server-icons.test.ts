/**
 * Server icon (#9070): the icon must reach clients in serverInfo and match the
 * entry in server.json, which the MCP registry validates (HTTPS, at most 255
 * characters, sizes in WxH format).
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { createMcpServer, SERVER_ICONS } from '../src/server.js';

const BUILD = { version: '1.0.0-test', built_at: '2026-01-01T00:00:00Z' };
const repoFile = (path: string) => new URL(`../${path}`, import.meta.url);

/** Width and height from a PNG's IHDR chunk. */
function pngSize(path: string): string {
  const png = readFileSync(repoFile(path));
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('server icon', () => {
  it('is sent to clients in serverInfo', async () => {
    const cacheDir = mkdtempSync(join(tmpdir(), 'mantis-icons-'));
    vi.stubEnv('MANTIS_BASE_URL', 'https://mantis.example.com');
    vi.stubEnv('MANTIS_SEARCH_ENABLED', 'false');
    vi.stubEnv('MANTIS_CACHE_DIR', cacheDir);

    const { server } = await createMcpServer('stdio', BUILD);
    const client = new Client({ name: 'test-client', version: '0.0.0' });
    try {
      const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
      await server.connect(serverTransport);
      await client.connect(clientTransport);

      expect(client.getServerVersion()?.icons).toEqual(SERVER_ICONS);
    } finally {
      await client.close();
      await server.close();
      rmSync(cacheDir, { recursive: true, force: true });
    }
  });

  it('matches the icons in server.json', () => {
    const serverJson = JSON.parse(readFileSync(repoFile('server.json'), 'utf8')) as { icons?: unknown };

    expect(serverJson.icons).toEqual(SERVER_ICONS);
  });

  it.each(SERVER_ICONS)('meets the registry schema and points at a file in the repository: $src', (icon) => {
    expect(icon.src).toMatch(/^https:\/\//);
    expect(icon.src.length).toBeLessThanOrEqual(255);
    expect(icon.mimeType).toBe('image/png');

    // raw.githubusercontent.com/<owner>/<repo>/<tag>/<path>: the path must exist locally.
    const path = new URL(icon.src).pathname.split('/').slice(4).join('/');
    expect(icon.sizes).toEqual([pngSize(path)]);
  });
});
