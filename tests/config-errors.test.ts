import { describe, it, expect, vi, afterEach } from 'vitest';

// vi.mock is hoisted — must be at module top level. Keeps a local .env.local
// from filling in the variables a test leaves out.
vi.mock('node:fs/promises');

import { createServer, type Server } from 'node:http';
import { listen } from './helpers/listen.js';
import { makeResponse } from './helpers/mock-server.js';

// ---------------------------------------------------------------------------
// Configuration and connection errors (#9084): a broken configuration must be
// named as such before any request is sent, a failed connection must say what
// failed, and neither may contain credentials — the text goes to the model.
// ---------------------------------------------------------------------------

const KEY = 'SECRETKEY';
const URL_OK = 'https://mantis.example.com';

/** Message of the first API call with the given environment, wired like the server does it. */
async function firstCallError(env: { url?: string; key?: string }): Promise<string> {
  vi.stubEnv('MANTIS_BASE_URL', env.url);
  vi.stubEnv('MANTIS_API_KEY', env.key);
  vi.stubEnv('TRANSPORT', undefined);
  vi.resetModules();
  const { getConfig } = await import('../src/config.js');
  const { MantisClient } = await import('../src/client.js');
  const error: unknown = await new MantisClient(getConfig).get('issues/1').then(() => undefined, (e: unknown) => e);
  expect(error).toBeInstanceOf(Error);
  return (error as Error).message;
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('broken configuration', () => {
  it.each([
    { name: 'base URL missing', url: undefined, key: KEY, expected: /^Missing .*configuration: MANTIS_BASE_URL\./ },
    { name: 'API key missing', url: URL_OK, key: undefined, expected: /^Missing .*configuration: MANTIS_API_KEY\./ },
    { name: 'both missing', url: undefined, key: undefined, expected: /^Missing .*configuration: MANTIS_BASE_URL, MANTIS_API_KEY\./ },
    { name: 'both blank', url: '  ', key: ' ', expected: /^Missing .*configuration: MANTIS_BASE_URL, MANTIS_API_KEY\./ },
    { name: 'base URL without scheme', url: 'mantis.internal', key: KEY, expected: /^Invalid .*configuration: MANTIS_BASE_URL .*https:\/\// },
    { name: 'base URL with port but no scheme', url: 'mantis.internal:8080', key: KEY, expected: /^Invalid .*configuration: MANTIS_BASE_URL .*https:\/\// },
    { name: 'credentials in the base URL', url: 'https://bob:hunter2@mantis.internal', key: KEY, expected: /^Invalid .*configuration: MANTIS_BASE_URL .*user name or password/ },
    { name: 'line break in the API key', url: URL_OK, key: 'SECRET\nKEY', expected: /API key .*characters/ },
    { name: 'typographic character in the API key', url: URL_OK, key: 'SECRETKEY…', expected: /API key .*characters/ },
  ])('$name: names the setting, sends nothing, reveals nothing', async ({ url, key, expected }) => {
    // Stands in for the network only; header and URL checks of the real fetch
    // are what used to put credentials into the message.
    const fetchMock = vi.fn(async (input: string, init: RequestInit) => {
      new Request(input, init);
      return makeResponse(200, '{}');
    });
    vi.stubGlobal('fetch', fetchMock);

    const message = await firstCallError({ url, key });

    expect(message).toMatch(expected);
    expect(message).not.toMatch(/SECRET|KEY…|hunter2|mantis\.internal/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('failed connection', () => {
  let server: Server | undefined;

  afterEach(async () => {
    server?.closeAllConnections();
    if (server) await new Promise(resolve => server!.close(resolve));
    server = undefined;
  });

  function start(handler: Parameters<typeof createServer>[1]): Promise<number> {
    server = createServer(handler);
    return listen(server);
  }

  it('names a refused connection', async () => {
    const port = await start(() => undefined);
    await new Promise(resolve => server!.close(resolve));
    server = undefined;

    const message = await firstCallError({ url: `http://127.0.0.1:${port}`, key: KEY });

    expect(message).toMatch(/could not be reached.*refused.*ECONNREFUSED.*MANTIS_BASE_URL/i);
    expect(message).not.toContain(KEY);
  });

  it('names a TLS problem', async () => {
    const port = await start((_req, res) => res.end('plain http'));

    expect(await firstCallError({ url: `https://127.0.0.1:${port}`, key: KEY })).toMatch(/TLS.*ERR_SSL/);
  });

  it.each([
    ['ENOTFOUND', /host name/],
    ['CERT_HAS_EXPIRED', /TLS/],
    ['DEPTH_ZERO_SELF_SIGNED_CERT', /TLS/],
    ['UNABLE_TO_VERIFY_LEAF_SIGNATURE', /TLS/],
    ['ERR_TLS_CERT_ALTNAME_INVALID', /TLS/],
    ['UND_ERR_CONNECT_TIMEOUT', /timed out/],
    ['ECONNRESET', /closed/],
  ])('explains %s without the details of the cause', async (code, expected) => {
    const cause = Object.assign(new Error('internal detail 10.0.0.5'), { code });
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('fetch failed', { cause })));

    const message = await firstCallError({ url: URL_OK, key: KEY });

    expect(message).toMatch(expected);
    expect(message).toContain(code);
    expect(message).not.toContain('internal detail');
  });

  it('says after a timeout that the request may have been processed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('The operation was aborted due to timeout', 'TimeoutError')));

    expect(await firstCallError({ url: URL_OK, key: KEY })).toMatch(/timed out.*may still/);
  });

  it('explains a connection that breaks off during the answer', async () => {
    const port = await start((_req, res) => {
      res.writeHead(200, { 'Content-Length': '1000' });
      res.write('{"issues":');
      setTimeout(() => res.destroy(), 20);
    });

    expect(await firstCallError({ url: `http://127.0.0.1:${port}`, key: KEY })).toMatch(/connection was closed.*UND_ERR_SOCKET/);
  });

  it('points at the base URL when the answer is a web page instead of JSON', async () => {
    const port = await start((_req, res) => res.end('<!DOCTYPE html><title>Private Intranet</title>'));

    const message = await firstCallError({ url: `http://127.0.0.1:${port}`, key: KEY });

    expect(message).toMatch(/no JSON.*MANTIS_BASE_URL/);
    expect(message).not.toMatch(/DOCTYPE|Intranet/);
  });

  it.each([[401, 'Valid API token required'], [403, 'Access denied']])('keeps reporting %i as an API error', async (status, text) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(makeResponse(status, JSON.stringify({ message: text }))));

    expect(await firstCallError({ url: URL_OK, key: KEY })).toBe(`MantisBT API error ${status}: ${text}`);
  });
});
