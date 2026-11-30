import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createHash, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingHttpHeaders, type Server, type ServerResponse } from 'node:http';

import { parseMaxBodySize, readBody } from './http-body.js';
import type { StartupConfig } from './config.js';
import type { MantisClient } from './client.js';
import { requestContext } from './context.js';
import { createKeyedTtlCache } from './key-cache.js';

type HttpAuthResult =
  | { authorized: true; apiKey?: string }
  | { authorized: false; error: string };

function extractBearerToken(authHeader: string | undefined): string | undefined {
  return authHeader?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim() || undefined;
}

/**
 * Compares a token in constant time, so the response time does not reveal how
 * many leading characters were right. Hashing first gives both sides the equal
 * length that timingSafeEqual requires.
 */
function tokenMatches(given: string | undefined, expected: string): boolean {
  if (given === undefined) return false;
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/**
 * A header that is sent but empty — e.g. an unresolved `${USER_KEY}` — must
 * not silently fall back to another key, which may have more rights.
 */
const EMPTY_X_API_KEY: HttpAuthResult = { authorized: false, error: 'Unauthorized: X-Mantis-Api-Key is empty.' };

/**
 * Who may call /mcp, and with which MantisBT key. `apiKey` is only set for a
 * caller's own key; without it the request runs with MANTIS_API_KEY.
 */
function resolveHttpRequestAuth(
  headers: IncomingHttpHeaders,
  startupConfig: Pick<StartupConfig, 'httpAuthMode' | 'httpToken'>,
): HttpAuthResult {
  const bearerToken = extractBearerToken(headers['authorization']);
  // Node joins repeated custom headers into one string.
  const xApiKeyRaw = headers['x-mantis-api-key'];
  const xApiKey = typeof xApiKeyRaw === 'string' ? xApiKeyRaw.trim() : undefined;

  if (startupConfig.httpAuthMode === 'mantis-key') {
    if (xApiKey === '') return EMPTY_X_API_KEY;
    const userApiKey = xApiKey ?? bearerToken;
    if (!userApiKey) {
      return {
        authorized: false,
        error: 'Unauthorized: MantisBT API key required. Provide via Authorization: Bearer <token> or X-Mantis-Api-Key.',
      };
    }
    return { authorized: true, apiKey: userApiKey };
  }

  // Default ('token') mode: MCP_HTTP_TOKEN is a strict access gate.
  if (!startupConfig.httpToken || !tokenMatches(bearerToken, startupConfig.httpToken)) {
    return { authorized: false, error: 'Unauthorized' };
  }
  // Checked behind the gate, so only authorized callers see the reason.
  if (xApiKey === '') return EMPTY_X_API_KEY;
  return { authorized: true, apiKey: xApiKey };
}

/**
 * Checks per-user MantisBT keys for MCP_HTTP_AUTH_MODE=mantis-key. MantisBT
 * does not reject an unknown token while anonymous login is enabled — it
 * serves the request as the anonymous account — so a key only counts as valid
 * when GET users/me reports the login method "api-token". Results are cached
 * per key hash for a few minutes, so a caller pays the round trip once. A
 * failed round trip (network, timeout) rejects and is not cached.
 */
export function createApiKeyVerifier(
  client: Pick<MantisClient, 'getLoginMethod'>,
): (apiKey: string) => Promise<boolean> {
  // Valid and rejected keys are cached apart, so a flood of rejected keys
  // cannot push valid ones out (#8875). Parallel requests with one key share
  // the pending check.
  const valid = createKeyedTtlCache<true>();
  const rejected = createKeyedTtlCache<true>();
  // Only holds checks that are running; emptied as soon as each settles.
  const pending = new Map<string, Promise<boolean>>();
  return (apiKey) => {
    if (valid.get(apiKey)) return Promise.resolve(true);
    if (rejected.get(apiKey)) return Promise.resolve(false);
    const inFlight = pending.get(apiKey);
    if (inFlight) return inFlight;

    const check = requestContext.run({ apiKey }, () => client.getLoginMethod())
      .then(method => {
        const ok = method === 'api-token';
        (ok ? valid : rejected).set(apiKey, true);
        return ok;
      })
      .finally(() => pending.delete(apiKey));
    pending.set(apiKey, check);
    return check;
  };
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

export function createHttpServer(
  server: McpServer,
  startupConfig: StartupConfig,
  version: string,
  client: Pick<MantisClient, 'getLoginMethod'>,
): Server {
  const maxBodySize = parseMaxBodySize(startupConfig.httpMaxBodySize);
  const verifyApiKey = createApiKeyVerifier(client);

  // Serialize stateless requests: each request waits for the previous transport
  // to be fully closed before connecting a new one. Without this, concurrent
  // requests (e.g. from MCP Inspector sending resources/list + resources/read +
  // tools/list in parallel) would cause server.close() to kill the transport of
  // a still-running request, leaving those responses never sent.
  let requestQueue: Promise<void> = Promise.resolve();

  return createServer(async (req, res) => {
    if (req.method === 'POST' && req.url === '/mcp') {
      const auth = resolveHttpRequestAuth(req.headers, startupConfig);
      if (!auth.authorized) {
        sendJson(res, 401, { error: auth.error });
        return;
      }

      // Checked before the body is read, so an unknown key costs no buffering
      // and never reaches the request queue.
      if (startupConfig.httpAuthMode === 'mantis-key') {
        let valid: boolean;
        try {
          valid = await verifyApiKey(auth.apiKey!);
        } catch {
          sendJson(res, 502, { error: 'Could not verify the MantisBT API key' });
          return;
        }
        if (!valid) {
          sendJson(res, 401, { error: 'Unauthorized: MantisBT did not accept the API key.' });
          return;
        }
      }

      const raw = await readBody(req, res, maxBodySize);
      if (raw === undefined) return; // aborted, or 413 already sent
      // Parsed before queueing, so the raw bytes are not held while waiting.
      let body: unknown;
      try {
        body = JSON.parse(raw.toString('utf8'));
      } catch {
        sendJson(res, 400, { error: 'Bad Request' });
        return;
      }

      const prev = requestQueue;
      let releaseLock!: () => void;
      requestQueue = new Promise<void>(resolve => { releaseLock = resolve; });

      // The lock is released at the end of the chain, so nothing that throws
      // on the way (server.close(), the error response) can keep every later
      // request waiting or escape as an unhandled rejection.
      void prev
        .then(() => requestContext.run({ apiKey: auth.apiKey }, async () => {
          try {
            const transport = new StreamableHTTPServerTransport({
              sessionIdGenerator: undefined,
              enableJsonResponse: true,
            });
            await server.connect(transport);
            await transport.handleRequest(req, res, body);
          } catch (err) {
            console.error('[HTTP handler error]', err instanceof Error ? err.stack : err);
            if (!res.headersSent) sendJson(res, 400, { error: 'Bad Request' });
          } finally {
            await server.close();
          }
        }))
        .catch((err: unknown) => console.error('[HTTP request error]', err instanceof Error ? err.stack : err))
        .finally(releaseLock);
    } else if (req.method === 'GET' && req.url === '/health') {
      sendJson(res, 200, { status: 'ok', server: 'mantisbt-mcp-server', version });
    } else {
      res.writeHead(404);
      res.end();
    }
  });
}
