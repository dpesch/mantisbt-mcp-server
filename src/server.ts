import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';

import type { BuildInfo } from './build-info.js';
import { getConfig, getStartupConfig, type StartupConfig } from './config.js';
import { MantisClient } from './client.js';
import { VersionHintService, setGlobalVersionHint } from './version-hint.js';
import { MetadataCache } from './cache.js';

import { registerAllTools } from './tools/index.js';
import { filterToolRegistration } from './toolsets.js';
import { installValidationHints } from './sdk-validation-hook.js';
import { registerPrompts } from './prompts/index.js';
import { registerResources } from './resources/index.js';

/**
 * Icon for clients and the MCP registry (server.json holds the same list).
 * The registry accepts only HTTPS URLs, so the icon is served from GitHub,
 * pinned to the first release tag that contains it to keep the URL stable.
 */
export const SERVER_ICONS = [
  {
    src: 'https://raw.githubusercontent.com/dpesch/mantisbt-mcp-server/v1.21.0/docs/assets/icon.png',
    mimeType: 'image/png',
    sizes: ['2048x2048'],
  },
];

export async function createMcpServer(
  transport: 'stdio' | 'http',
  build: BuildInfo,
  startupConfigOverride?: StartupConfig,
): Promise<{ server: McpServer; client: MantisClient }> {
  // Use startup config (no credentials required) so the server can connect
  // and respond to tools/list even without MANTIS_BASE_URL / MANTIS_API_KEY.
  // Credentials are resolved lazily on the first actual tool invocation.
  const startupConfig = startupConfigOverride ?? await getStartupConfig();

  // In mantis-key mode every MantisBT call must run with the caller's key from
  // the request context. Withholding MANTIS_API_KEY makes a call outside that
  // context fail instead of silently running as the service account.
  const perUserKeysOnly = transport === 'http' && startupConfig.httpAuthMode === 'mantis-key';

  const versionHint = new VersionHintService();
  setGlobalVersionHint(versionHint);
  const client = new MantisClient(
    async () => {
      const config = await getConfig();
      return {
        baseUrl: config.baseUrl,
        apiKey: perUserKeysOnly ? '' : config.apiKey,
        useIndexPhp: config.useIndexPhp,
      };
    },
    (response) => versionHint.onSuccessfulResponse(response),
  );
  const cache = new MetadataCache(
    startupConfig.cacheDir,
    startupConfig.cacheTtl,
    startupConfig.cacheRootDir,
  );
  console.error(`[mantisbt-config] cache directory: ${startupConfig.cacheDir}`);
  if (transport === 'http') void cache.pruneUserDirs();
  if (startupConfig.search.enabled) console.error(`[mantisbt-config] search index: ${startupConfig.search.dir}`);

  const server = new McpServer({
    name: 'mantisbt-mcp-server',
    version: build.version,
    icons: SERVER_ICONS,
  });
  if (!installValidationHints(server)) {
    console.error('[mantisbt-mcp] validation hints unavailable: the MCP SDK no longer has validateToolInput');
  }

  // Tools register through a filter for MANTIS_TOOLSETS, MANTIS_DISABLE_DESTRUCTIVE and MANTIS_CREATE_PROJECT;
  // prompts and resources use the server directly.
  const tools = filterToolRegistration(server, startupConfig);

  // Optional: Semantic search module — needs MANTIS_SEARCH_ENABLED=true and the
  // "search" tool group (skipping it avoids loading the model and the index).
  // Disabled in multi-user HTTP mode (when MCP_HTTP_AUTH_MODE=mantis-key or
  // MANTIS_API_KEY is unset) because the search index is shared per server instance
  // and could leak issues across accounts.
  const searchAllowed =
    transport !== 'http' ||
    (startupConfig.httpAuthMode === 'token' && Boolean(process.env.MANTIS_API_KEY));
  if (startupConfig.search.enabled && !searchAllowed) {
    console.error('[mantisbt-search] Semantic search disabled in multi-user HTTP mode to prevent cross-account index leaks');
  }
  const searchIndexStatus = startupConfig.search.enabled && startupConfig.toolsets.has('search') && searchAllowed
    ? await (await import('./search/index.js')).initializeSearchModule(tools, client, startupConfig.search)
    : undefined;

  registerAllTools(tools, {
    client,
    cache,
    versionHint,
    build,
    uploadDir: startupConfig.uploadDir,
    transport,
    disableDestructive: startupConfig.disableDestructive,
    statusAutomation: startupConfig.statusAutomation,
    searchIndexStatus,
  });
  registerPrompts(server);
  registerResources(server, client, cache, startupConfig.testEnvironment);

  return { server, client };
}
