import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';

import { parseMaxBodySize, readBody } from './http-body.js';
import type { StartupConfig } from './config.js';
import { normalizeBaseUrl } from './client.js';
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

export function createHttpServer(
  server: McpServer,
  startupConfig: StartupConfig,
  version: string,
): Server {
  const maxBodySize = parseMaxBodySize(startupConfig.httpMaxBodySize);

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
