import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { request as httpRequest, type Server } from 'node:http';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { AddressInfo } from 'node:net';
import { makeResponse } from './helpers/mock-server.js';
import { requestContext } from '../src/context.js';
import { createApiKeyVerifier } from '../src/http.js';

import { timingSafeEqual } from 'node:crypto';

// Pass-through spy, so the tests can see that the gate compares in constant time.
vi.mock('node:crypto', async (importOriginal) => {
  const crypto = await importOriginal<typeof import('node:crypto')>();
  return { ...crypto, timingSafeEqual: vi.fn(crypto.timingSafeEqual) };
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface HttpCallResponse {
  status: number;
  body: string;
}

function postMcp(
  port: number,
  payload: unknown,
  headers: Record<string, string> = {},
): Promise<HttpCallResponse> {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(payload);
    const req = httpRequest(
      {
        hostname: '127.0.0.1',
        port,
        path: '/mcp',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json, text/event-stream',
          'Content-Length': Buffer.byteLength(data),
          ...headers,
        },
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode ?? 0,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

/**
 * Fake MantisBT. `loginMethod` decides per caller key how MantisBT would
 * authenticate it (X-Mantis-LoginMethod); null answers 401 like MantisBT with
 * anonymous login disabled.
 */
function makeMantisFetchMock(loginMethod: (apiKey: string) => string | null = () => 'api-token') {
  return vi.fn().mockImplementation(async (url: string, init: RequestInit) => {
    const auth = String((init.headers as Record<string, string>).Authorization);
    const method = loginMethod(auth.replace(/^Bearer /, ''));
    if (method === null) return makeResponse(401, '');
    const body = url.includes('users/me')
      ? JSON.stringify({ id: 7, name: 'alice', email: 'alice@example.com' })
      : JSON.stringify({});
    return makeResponse(200, body, { 'X-Mantis-LoginMethod': method });
  });
}

/** Authorization header of the n-th MantisBT call. */
function mantisAuth(mantisFetch: ReturnType<typeof makeMantisFetchMock>, index: number): unknown {
  return ((mantisFetch.mock.calls[index]![1] as RequestInit).headers as Record<string, string>).Authorization;
}

const BUILD = { version: '1.0.0-test', built_at: '2026-01-01T00:00:00Z' };

async function startTestHttpServer(): Promise<{ server: Server; port: number; mcpServer: McpServer }> {
  vi.resetModules();
  const { getStartupConfig } = await import('../src/config.js');
  const { createMcpServer } = await import('../src/server.js');
  const { createHttpServer } = await import('../src/http.js');

  const startupConfig = await getStartupConfig();
  const { server: mcpServer, client } = await createMcpServer('http', BUILD, startupConfig);
  const httpServer = createHttpServer(mcpServer, startupConfig, '1.0.0-test', client);
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', resolve));
  const { port } = httpServer.address() as AddressInfo;
  return { server: httpServer, port, mcpServer };
}

const CALL_GET_CURRENT_USER = {
  jsonrpc: '2.0',
  id: 1,
  method: 'tools/call',
  params: {
    name: 'get_current_user',
    arguments: {},
  },
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('HTTP per-user authentication (end-to-end tool calls)', () => {
  let activeServer: Server | undefined;

  beforeEach(() => {
    vi.stubEnv('TRANSPORT', 'http');
    vi.stubEnv('MANTIS_BASE_URL', 'https://mantis.example.com');
    vi.stubEnv('MANTIS_SEARCH_ENABLED', 'false');
  });

  afterEach(async () => {
    if (activeServer) {
      await new Promise<void>((resolve) => activeServer!.close(() => resolve()));
      activeServer = undefined;
    }
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  describe('default "token" mode (MCP_HTTP_TOKEN strict gate)', () => {
    beforeEach(() => {
      vi.stubEnv('MCP_HTTP_AUTH_MODE', 'token');
      vi.stubEnv('MCP_HTTP_TOKEN', 'gate-secret');
      vi.stubEnv('MANTIS_API_KEY', 'server-default-key');
    });

    it('rejects requests without matching MCP_HTTP_TOKEN even when X-Mantis-Api-Key is present', async () => {
      const mantisFetch = makeMantisFetchMock();
      vi.stubGlobal('fetch', mantisFetch);

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      const noAuth = await postMcp(port, CALL_GET_CURRENT_USER, {
        'X-Mantis-Api-Key': 'caller-key',
      });
      expect(noAuth.status).toBe(401);

      const bearerOnly = await postMcp(port, CALL_GET_CURRENT_USER, {
        'Authorization': 'Bearer caller-key',
      });
      expect(bearerOnly.status).toBe(401);

      const wrongBearer = await postMcp(port, CALL_GET_CURRENT_USER, {
        'Authorization': 'Bearer caller-key',
        'X-Mantis-Api-Key': 'caller-key',
      });
      expect(wrongBearer.status).toBe(401);
      expect(mantisFetch).not.toHaveBeenCalled();
    });

    it('rejects an empty X-Mantis-Api-Key instead of falling back to MANTIS_API_KEY', async () => {
      const mantisFetch = makeMantisFetchMock();
      vi.stubGlobal('fetch', mantisFetch);

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      for (const value of ['', '   ']) {
        const res = await postMcp(port, CALL_GET_CURRENT_USER, {
          'Authorization': 'Bearer gate-secret',
          'X-Mantis-Api-Key': value,
        });
        expect(res.status).toBe(401);
        expect(res.body).toMatch(/X-Mantis-Api-Key is empty/);
      }
      expect(mantisFetch).not.toHaveBeenCalled();
    });

    it('compares the gate token in constant time, also for tokens of another length', async () => {
      const mantisFetch = makeMantisFetchMock();
      vi.stubGlobal('fetch', mantisFetch);

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      vi.mocked(timingSafeEqual).mockClear();
      for (const token of ['gate-secre', 'gate-secrets', 'gate-secreT', 'gäte-secret']) {
        expect((await postMcp(port, CALL_GET_CURRENT_USER, { 'Authorization': `Bearer ${token}` })).status).toBe(401);
      }
      expect((await postMcp(port, CALL_GET_CURRENT_USER, { 'Authorization': 'Bearer gate-secret' })).status).toBe(200);
      expect(timingSafeEqual).toHaveBeenCalledTimes(5);
      expect(mantisFetch).toHaveBeenCalledTimes(1);
    });

    it('keeps answering requests when closing the MCP server fails', async () => {
      vi.stubGlobal('fetch', makeMantisFetchMock());
      const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

      const { server, port, mcpServer } = await startTestHttpServer();
      activeServer = server;
      // Closes the transport, then fails — e.g. an error in a close handler.
      const realClose = mcpServer.close.bind(mcpServer);
      vi.spyOn(mcpServer, 'close').mockImplementationOnce(async () => {
        await realClose();
        throw new Error('close failed');
      });

      const headers = { 'Authorization': 'Bearer gate-secret' };
      expect((await postMcp(port, CALL_GET_CURRENT_USER, headers)).status).toBe(200);
      // Before the fix the lock was never released: this request hung forever.
      expect((await postMcp(port, CALL_GET_CURRENT_USER, headers)).status).toBe(200);
      expect(consoleError).toHaveBeenCalledWith('[HTTP request error]', expect.stringContaining('close failed'));
    }, 5_000);

    it('forwards X-Mantis-Api-Key to MantisBT when MCP_HTTP_TOKEN matches, and falls back otherwise', async () => {
      const mantisFetch = makeMantisFetchMock();
      vi.stubGlobal('fetch', mantisFetch);

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      const callerRes = await postMcp(port, CALL_GET_CURRENT_USER, {
        'Authorization': 'Bearer gate-secret',
        'X-Mantis-Api-Key': 'alice-mantis-key',
      });
      expect(callerRes.status).toBe(200);
      expect(mantisFetch).toHaveBeenCalledTimes(1);
      expect(mantisAuth(mantisFetch, 0)).toBe('alice-mantis-key');

      const defaultRes = await postMcp(port, CALL_GET_CURRENT_USER, {
        'Authorization': 'Bearer gate-secret',
      });
      expect(defaultRes.status).toBe(200);
      expect(mantisFetch).toHaveBeenCalledTimes(2);
      expect(mantisAuth(mantisFetch, 1)).toBe('server-default-key');
    });
  });

  describe('opt-in "mantis-key" mode (per-user Bearer key)', () => {
    beforeEach(() => {
      vi.stubEnv('MCP_HTTP_AUTH_MODE', 'mantis-key');
      vi.stubEnv('MCP_HTTP_TOKEN', '');
      vi.stubEnv('MANTIS_API_KEY', 'server-default-key');
    });

    it('rejects unauthenticated requests with 401 without falling back to MANTIS_API_KEY', async () => {
      const mantisFetch = makeMantisFetchMock();
      vi.stubGlobal('fetch', mantisFetch);

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      const res = await postMcp(port, CALL_GET_CURRENT_USER);
      expect(res.status).toBe(401);
      expect(mantisFetch).not.toHaveBeenCalled();
    });

    it('forwards each caller Bearer key to MantisBT without leaking between requests', async () => {
      const mantisFetch = makeMantisFetchMock();
      vi.stubGlobal('fetch', mantisFetch);

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      const res1 = await postMcp(port, CALL_GET_CURRENT_USER, {
        'Authorization': 'Bearer user-one-key',
      });
      expect(res1.status).toBe(200);

      const res2 = await postMcp(port, CALL_GET_CURRENT_USER, {
        'Authorization': 'Bearer user-two-key',
      });
      expect(res2.status).toBe(200);

      // Per request: key check, then the tool call — each with the caller's key.
      expect(mantisFetch).toHaveBeenCalledTimes(4);
      expect([0, 1, 2, 3].map(i => mantisAuth(mantisFetch, i)))
        .toEqual(['user-one-key', 'user-one-key', 'user-two-key', 'user-two-key']);
    });

    it('rejects an empty X-Mantis-Api-Key instead of using the Bearer key', async () => {
      const mantisFetch = makeMantisFetchMock();
      vi.stubGlobal('fetch', mantisFetch);

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      const res = await postMcp(port, CALL_GET_CURRENT_USER, {
        'Authorization': 'Bearer user-one-key',
        'X-Mantis-Api-Key': '',
      });
      expect(res.status).toBe(401);
      expect(res.body).toMatch(/X-Mantis-Api-Key is empty/);
      expect(mantisFetch).not.toHaveBeenCalled();
    });

    it('checks a key once and serves later requests from the cache', async () => {
      const mantisFetch = makeMantisFetchMock();
      vi.stubGlobal('fetch', mantisFetch);

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      for (let i = 0; i < 2; i++) {
        const res = await postMcp(port, CALL_GET_CURRENT_USER, { 'Authorization': 'Bearer user-one-key' });
        expect(res.status).toBe(200);
      }
      // One key check plus two tool calls.
      expect(mantisFetch).toHaveBeenCalledTimes(3);
    });

    it('rejects a key that MantisBT only serves as the anonymous account', async () => {
      const mantisFetch = makeMantisFetchMock(key => (key === 'garbage' ? 'anonymous' : 'api-token'));
      vi.stubGlobal('fetch', mantisFetch);

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      const res = await postMcp(port, CALL_GET_CURRENT_USER, { 'Authorization': 'Bearer garbage' });
      expect(res.status).toBe(401);
      expect(mantisFetch).toHaveBeenCalledTimes(1); // the key check only, no tool call
    });

    it('rejects a key that MantisBT refuses', async () => {
      const mantisFetch = makeMantisFetchMock(() => null);
      vi.stubGlobal('fetch', mantisFetch);

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      const res = await postMcp(port, CALL_GET_CURRENT_USER, { 'Authorization': 'Bearer revoked-key' });
      expect(res.status).toBe(401);
      expect(mantisFetch).toHaveBeenCalledTimes(1);
    });

    it('answers 502 on a MantisBT server error and checks the key again next time', async () => {
      let failing = true;
      const mantisFetch = vi.fn().mockImplementation(async () =>
        failing
          ? makeResponse(503, '')
          : makeResponse(200, JSON.stringify({ id: 7, name: 'alice' }), { 'X-Mantis-LoginMethod': 'api-token' }),
      );
      vi.stubGlobal('fetch', mantisFetch);

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      const first = await postMcp(port, CALL_GET_CURRENT_USER, { 'Authorization': 'Bearer user-one-key' });
      expect(first.status).toBe(502);

      failing = false;
      const second = await postMcp(port, CALL_GET_CURRENT_USER, { 'Authorization': 'Bearer user-one-key' });
      expect(second.status).toBe(200);
    });

    it('answers 502 when MantisBT cannot be reached to check the key', async () => {
      vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));

      const { server, port } = await startTestHttpServer();
      activeServer = server;

      const res = await postMcp(port, CALL_GET_CURRENT_USER, { 'Authorization': 'Bearer user-one-key' });
      expect(res.status).toBe(502);
    });

    it('never falls back to MANTIS_API_KEY outside a request context', async () => {
      const mantisFetch = makeMantisFetchMock();
      vi.stubGlobal('fetch', mantisFetch);

      vi.resetModules();
      const { createMcpServer } = await import('../src/server.js');
      const { client } = await createMcpServer('http', BUILD);

      await expect(client.get('users/me')).rejects.toThrow(/Missing MantisBT API key/);
      expect(mantisFetch).not.toHaveBeenCalled();
    });
  });
});

// ---------------------------------------------------------------------------
// Key check cache (#8875): rejected keys must not push out valid ones
// ---------------------------------------------------------------------------

describe('createApiKeyVerifier', () => {
  /** Fake client: only "good-key" is an API token, everything else anonymous. */
  function fakeClient() {
    return { getLoginMethod: vi.fn(async () => 'anonymous' as string | null) };
  }

  function verifierFor(client: ReturnType<typeof fakeClient>) {
    client.getLoginMethod.mockImplementation(async () =>
      (requestContext.getStore()?.apiKey === 'good-key' ? 'api-token' : 'anonymous'));
    return createApiKeyVerifier(client);
  }

  it('keeps a valid key cached while more than 1,000 rejected keys are checked', async () => {
    const client = fakeClient();
    const verify = verifierFor(client);

    expect(await verify('good-key')).toBe(true);
    for (let i = 0; i < 1_001; i++) expect(await verify(`garbage-${i}`)).toBe(false);
    client.getLoginMethod.mockClear();

    expect(await verify('good-key')).toBe(true);
    expect(client.getLoginMethod).not.toHaveBeenCalled();
  });

  it('does not check a rejected key again within the TTL', async () => {
    const client = fakeClient();
    const verify = verifierFor(client);

    expect(await verify('garbage')).toBe(false);
    expect(await verify('garbage')).toBe(false);
    expect(client.getLoginMethod).toHaveBeenCalledTimes(1);
  });

  it('shares one check between parallel requests with the same key', async () => {
    const client = fakeClient();
    const verify = verifierFor(client);

    expect(await Promise.all([verify('good-key'), verify('good-key'), verify('good-key')])).toEqual([true, true, true]);
    expect(client.getLoginMethod).toHaveBeenCalledTimes(1);
  });

  it('does not cache a failed check', async () => {
    const client = fakeClient();
    const verify = verifierFor(client);
    client.getLoginMethod.mockRejectedValueOnce(new Error('ECONNREFUSED'));

    await expect(verify('good-key')).rejects.toThrow('ECONNREFUSED');
    expect(await verify('good-key')).toBe(true);
    expect(client.getLoginMethod).toHaveBeenCalledTimes(2);
  });
});
