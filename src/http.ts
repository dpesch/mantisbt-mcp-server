import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createHash } from 'node:crypto';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';

import { parseMaxBodySize, readBody } from './http-body.js';
import type { StartupConfig } from './config.js';
import { normalizeBaseUrl, type MantisClient } from './client.js';
import { requestContext } from './context.js';

export type HttpAuthResult =
  | { authorized: true; apiKey?: string }
  | { authorized: false; error: string };

export function extractBearerToken(authHeader: string | string[] | undefined): string | undefined {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw) return undefined;
  const match = raw.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();
  return token ? token : undefined;
}

export function resolveHttpRequestAuth(
  headers: IncomingHttpHeaders,
  startupConfig: Pick<StartupConfig, 'httpAuthMode' | 'httpToken'>,
  fallbackApiKey: string | undefined = process.env.MANTIS_API_KEY,
): HttpAuthResult {
  const bearerToken = extractBearerToken(headers['authorization']);
  const xApiKeyRaw = headers['x-mantis-api-key'];
  const xApiKey = (Array.isArray(xApiKeyRaw) ? xApiKeyRaw[0] : xApiKeyRaw)?.trim() || undefined;

  if (startupConfig.httpAuthMode === 'mantis-key') {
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
  if (!startupConfig.httpToken || bearerToken !== startupConfig.httpToken) {
    return { authorized: false, error: 'Unauthorized' };
  }

  return {
    authorized: true,
    apiKey: xApiKey ?? (fallbackApiKey?.trim() || undefined),
  };
}

const KEY_CHECK_TTL_MS = 5 * 60_000;
const KEY_CHECK_MAX_ENTRIES = 1_000;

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
  ttlMs = KEY_CHECK_TTL_MS,
): (apiKey: string) => Promise<boolean> {
  const checked = new Map<string, { valid: Promise<boolean>; expires: number }>();
  return (apiKey) => {
    const id = createHash('sha256').update(apiKey).digest('hex');
    const now = Date.now();
    const hit = checked.get(id);
    if (hit && hit.expires > now) return hit.valid;

    if (checked.size >= KEY_CHECK_MAX_ENTRIES) checked.clear();
    const valid = requestContext.run({ apiKey }, () => client.getLoginMethod())
      .then(method => method === 'api-token');
    checked.set(id, { valid, expires: now + ttlMs });
    valid.catch(() => checked.delete(id));
    return valid;
  };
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
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: auth.error }));
        return;
      }

      // Checked before the body is read, so an unknown key costs no buffering
      // and never reaches the request queue.
      if (startupConfig.httpAuthMode === 'mantis-key') {
        let valid: boolean;
        try {
          valid = await verifyApiKey(auth.apiKey!);
        } catch {
          res.writeHead(502, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Could not verify the MantisBT API key' }));
          return;
        }
        if (!valid) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Unauthorized: MantisBT did not accept the API key.' }));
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
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Bad Request' }));
        return;
      }

      const prev = requestQueue;
      let releaseLock!: () => void;
      requestQueue = new Promise<void>(resolve => { releaseLock = resolve; });

      const baseUrl = normalizeBaseUrl(process.env.MANTIS_BASE_URL ?? '');

      void prev.then(async () => {
        await requestContext.run({ apiKey: auth.apiKey, baseUrl }, async () => {
          try {
            const transport = new StreamableHTTPServerTransport({
              sessionIdGenerator: undefined,
              enableJsonResponse: true,
            });
            await server.connect(transport);
            await transport.handleRequest(req, res, body);
          } catch (err) {
            console.error('[HTTP handler error]', err instanceof Error ? err.stack : err);
            if (!res.headersSent) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'Bad Request' }));
            }
          } finally {
            await server.close();
            releaseLock();
          }
        });
      });
    } else if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', server: 'mantisbt-mcp-server', version }));
    } else {
      res.writeHead(404);
      res.end();
    }
  });
}
