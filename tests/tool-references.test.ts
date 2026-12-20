/**
 * Tool descriptions may only name tools the server actually offers (#9074).
 * Glama marked the server down for descriptions that mention search_issues
 * while semantic search is off and the tool is not registered.
 */
import { describe, it, expect, vi } from 'vitest';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { MantisClient } from '../src/client.js';
import type { MetadataCache } from '../src/cache.js';
import { VersionHintService } from '../src/version-hint.js';
import { registerAllTools } from '../src/tools/index.js';
import { registerSearchTools } from '../src/search/tools.js';
import { TOOL_GROUPS } from '../src/toolsets.js';
import { MockMcpServer } from './helpers/mock-server.js';
import { makeMockStore, makeMockEmbedder } from './helpers/search-mocks.js';

function registerTools(withSearch: boolean): MockMcpServer {
  const server = new MockMcpServer();
  const s = server as unknown as McpServer;
  const client = new MantisClient('https://mantis.example.com', 'test-token');
  const cache = { loadIfValid: vi.fn(async () => null) } as unknown as MetadataCache;
  // As in createMcpServer: the search module registers its tools and hands
  // its index status to the other tools.
  const searchIndexStatus = withSearch ? async () => undefined : undefined;
  if (withSearch) registerSearchTools(s, client, makeMockStore(), makeMockEmbedder());
  registerAllTools(s, {
    client, cache, versionHint: new VersionHintService(), build: { version: '0.0.0-test' }, searchIndexStatus,
  });
  return server;
}

/** "tool: referenced tool" for every description that names a tool which is not registered. */
function danglingReferences(server: MockMcpServer): string[] {
  const registered = new Set(server.registeredToolNames());
  return [...registered].flatMap(tool => {
    const description = server.toolDescription(tool) ?? '';
    return Object.keys(TOOL_GROUPS)
      .filter(other => !registered.has(other) && new RegExp(`\\b${other}\\b`).test(description))
      .map(other => `${tool}: ${other}`);
  });
}

describe('tool descriptions', () => {
  it('name no unregistered tool when semantic search is off', () => {
    expect(danglingReferences(registerTools(false))).toEqual([]);
  });

  it('name no unregistered tool when semantic search is on', () => {
    expect(danglingReferences(registerTools(true))).toEqual([]);
  });

  it('point to search_issues when semantic search is on', () => {
    const server = registerTools(true);

    expect(server.toolDescription('add_note')).toContain('search_issues');
    expect(server.toolDescription('get_issue_schema')).toContain('search_issues');
  });
});
