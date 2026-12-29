#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

import { loadBuildInfo } from './build-info.js';
import { getStartupConfig, assertHttpAuthConfigured } from './config.js';
import { createMcpServer } from './server.js';
import { createHttpServer } from './http.js';

// ---------------------------------------------------------------------------
// Version of the running build (dist/build-info.json, see build-info.ts)
// ---------------------------------------------------------------------------

const build = loadBuildInfo(dirname(fileURLToPath(import.meta.url)));
const version = build.version;

// ---------------------------------------------------------------------------
// Transport: stdio (default) or HTTP
// ---------------------------------------------------------------------------

async function runStdio(): Promise<void> {
  const { server } = await createMcpServer('stdio', build);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error(`MantisBT MCP Server v${version} running (stdio)`);

  // Exit when the parent process (Claude) closes stdin. Without this, a
  // background search sync keeps the process alive after the session ends,
  // causing multiple stale instances to accumulate over time.
  process.stdin.once('close', () => process.exit(0));
}

async function runHttp(): Promise<void> {
  const startupConfig = await getStartupConfig();
  assertHttpAuthConfigured(startupConfig.httpToken, startupConfig.httpAuthMode);
  const { server, client } = await createMcpServer('http', build, startupConfig);
  const httpServer = createHttpServer(server, startupConfig, version, client);
  const port = startupConfig.httpPort;

  httpServer.listen(port, startupConfig.httpHost, () => {
    console.error(`MantisBT MCP Server v${version} running on http://${startupConfig.httpHost}:${port}/mcp`);
  });
}

// ---------------------------------------------------------------------------
// Start
// ---------------------------------------------------------------------------

const transport = process.env.TRANSPORT ?? 'stdio';

if (transport === 'http') {
  runHttp().catch((err: unknown) => {
    console.error('Server startup error:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
} else {
  runStdio().catch((err: unknown) => {
    console.error('Server startup error:', err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
