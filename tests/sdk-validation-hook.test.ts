/**
 * The validation hook against the real MCP SDK (#9012). MockMcpServer builds
 * its own validation message and never runs the SDK path, so these tests use
 * McpServer with a client over the in-memory transport.
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { MantisClient } from '../src/client.js';
import { registerNoteTools } from '../src/tools/notes.js';
import { installValidationHints } from '../src/sdk-validation-hook.js';
import { makeResponse } from './helpers/mock-server.js';

async function connect(withHints: boolean): Promise<Client> {
  const server = new McpServer({ name: 'test', version: '0.0.0' });
  if (withHints) expect(installValidationHints(server)).toBe(true);
  registerNoteTools(server, new MantisClient('https://mantis.example.com', 'test-token'));
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'test-client', version: '0.0.0' });
  await client.connect(clientTransport);
  return client;
}

function textOf(result: Awaited<ReturnType<Client['callTool']>>): string {
  return (result.content as Array<{ text: string }>)[0]!.text;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('installValidationHints', () => {
  it('appends the hint to the SDK validation message', async () => {
    const client = await connect(true);

    const result = await client.callTool({ name: 'add_note', arguments: { id: 42, text: 'Hi' } });

    expect(result.isError).toBe(true);
    const text = textOf(result);
    expect(text).toContain('Input validation error: Invalid arguments for tool add_note');
    expect(text).toContain('Unknown parameter "id" — did you mean "issue_id"?');
  });

  it('leaves a valid call with an extra key untouched', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(
      makeResponse(201, JSON.stringify({ note: { id: 7, text: 'Hi', view_state: { name: 'public' } } })),
    ));
    const client = await connect(true);

    const result = await client.callTool({ name: 'add_note', arguments: { issue_id: 42, text: 'Hi', extra: true } });

    expect(result.isError).toBeFalsy();
    expect(textOf(result)).not.toContain('Unknown parameter');
  });

  it('keeps the SDK message as is when only a value is wrong', async () => {
    const client = await connect(true);

    const result = await client.callTool({ name: 'add_note', arguments: { issue_id: 'abc', text: 'Hi' } });

    expect(result.isError).toBe(true);
    expect(textOf(result)).not.toContain('Unknown parameter');
    expect(textOf(result)).not.toContain('Missing required parameter');
  });

  it('does not change what tools/list reports', async () => {
    const [withHints, without] = await Promise.all([connect(true), connect(false)]);

    expect(await withHints.listTools()).toEqual(await without.listTools());
  });
});
