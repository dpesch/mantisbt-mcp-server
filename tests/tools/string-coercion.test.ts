/**
 * Regression tests for string-to-number coercion in MCP tool schemas.
 *
 * The MCP protocol allows clients to pass numeric IDs as strings (e.g. "1940"
 * instead of 1940). Without z.coerce.number(), the Zod schema would reject
 * these inputs with error -32602 (Invalid params).
 *
 * These tests use { validate: true } to run args through the Zod schema —
 * exactly as the real MCP server does — before passing them to the handler.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MantisClient } from '../../src/client.js';
import { registerIssueTools } from '../../src/tools/issues.js';
import { MetadataCache } from '../../src/cache.js';
import { registerNoteTools } from '../../src/tools/notes.js';
import { registerFileTools } from '../../src/tools/files.js';
import { registerMonitorTools } from '../../src/tools/monitors.js';
import { registerRelationshipTools } from '../../src/tools/relationships.js';
import { registerTagTools } from '../../src/tools/tags.js';
import { registerProjectTools } from '../../src/tools/projects.js';
import { registerProjectVersionTools } from '../../src/tools/project-versions.js';
import { registerVersionTools } from '../../src/tools/version.js';
import { VersionHintService } from '../../src/version-hint.js';
import { MockMcpServer, makeResponse } from '../helpers/mock-server.js';

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

let mockServer: MockMcpServer;
let client: MantisClient;

beforeEach(() => {
  mockServer = new MockMcpServer();
  client = new MantisClient('https://mantis.example.com', 'test-token');
  const stubCache = { loadIfValid: vi.fn(async () => null) } as unknown as MetadataCache;
  registerIssueTools(mockServer as never, client, stubCache);
  registerNoteTools(mockServer as never, client);
  registerFileTools(mockServer as never, client);
  registerMonitorTools(mockServer as never, client);
  registerRelationshipTools(mockServer as never, client);
  registerTagTools(mockServer as never, client);
  registerProjectTools(mockServer as never, client);
  registerProjectVersionTools(mockServer as never, client);
  registerVersionTools(mockServer as never, client, new VersionHintService(), { version: '0.0.0-test' });
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Issues
// ---------------------------------------------------------------------------

describe('string-coercion – get_issue', () => {
  it('accepts issue_id as string "1940"', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse(200, JSON.stringify({ issues: [{ id: 1940, summary: 'Test' }] }))
    );

    const result = await mockServer.callTool('get_issue', { id: '1940' }, { validate: true });

    expect(result.isError).toBeUndefined();
    const calledUrl = vi.mocked(fetch).mock.calls[0]![0] as string;
    expect(calledUrl).toContain('1940');
  });

  it('rejects a non-numeric string', async () => {
    const result = await mockServer.callTool('get_issue', { id: 'abc' }, { validate: true });
    expect(result.isError).toBe(true);
  });
});

describe('string-coercion – list_issues', () => {
  it('accepts project_id as string', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse(200, JSON.stringify({ issues: [], total_count: 0 }))
    );

    const result = await mockServer.callTool(
      'list_issues',
      { project_id: '5', page: '1', page_size: '10' },
      { validate: true },
    );

    expect(result.isError).toBeUndefined();
  });
});

describe('string-coercion – update_issue', () => {
  it('accepts id as string', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ issues: [{ id: 99, summary: 'Updated' }] })));

    const result = await mockServer.callTool(
      'update_issue',
      { id: '99', fields: { summary: 'Updated' } },
      { validate: true },
    );

    expect(result.isError).toBeUndefined();
  });
});

describe('string-coercion – delete_issue', () => {
  it('accepts id as string', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(204, ''));

    const result = await mockServer.callTool('delete_issue', { id: '42' }, { validate: true });

    expect(result.isError).toBeUndefined();
  });
});

describe('string-coercion – issue_id / issue_ids (#9011)', () => {
  it.each([
    ['get_issue', { issue_id: '42' }],
    ['get_issue', { issue_ids: ['42', '43'] }],
    ['update_issue', { issue_id: '42', fields: { summary: 'Updated' } }],
    ['delete_issue', { issue_id: '42' }],
  ])('%s accepts %j', async (tool, args) => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ issues: [{ id: 42, summary: 'Updated' }] })));

    const result = await mockServer.callTool(tool, args, { validate: true });

    expect(result.isError).toBeUndefined();
    expect(vi.mocked(fetch).mock.calls[0]![0] as string).toContain('issues/42');
  });
});

// ---------------------------------------------------------------------------
// Notes
// ---------------------------------------------------------------------------

describe('string-coercion – list_notes', () => {
  it('accepts issue_id as string', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ issues: [{ notes: [] }] })));

    const result = await mockServer.callTool('list_notes', { issue_id: '1940' }, { validate: true });

    expect(result.isError).toBeUndefined();
  });
});

describe('string-coercion – delete_note', () => {
  it('accepts issue_id and note_id as strings', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(204, ''));

    const result = await mockServer.callTool(
      'delete_note',
      { issue_id: '1940', note_id: '77' },
      { validate: true },
    );

    expect(result.isError).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Files
// ---------------------------------------------------------------------------

describe('string-coercion – list_issue_files', () => {
  it('accepts issue_id as string', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ issues: [{ attachments: [] }] })));

    const result = await mockServer.callTool('list_issue_files', { issue_id: '1940' }, { validate: true });

    expect(result.isError).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Monitors
// ---------------------------------------------------------------------------

describe('string-coercion – add_monitor', () => {
  it('accepts issue_id as string', async () => {
    vi.mocked(fetch).mockResolvedValue(
      makeResponse(201, JSON.stringify({ issues: [{ id: 1940, monitors: [{ id: 7, name: 'jdoe' }] }] })),
    );

    const result = await mockServer.callTool(
      'add_monitor',
      { issue_id: '1940', username: 'jdoe' },
      { validate: true },
    );

    expect(result.isError).toBeUndefined();
  });
});

describe('string-coercion – remove_monitor', () => {
  it('accepts issue_id as string', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(204, ''));

    const result = await mockServer.callTool(
      'remove_monitor',
      { issue_id: '1940', username: 'jdoe' },
      { validate: true },
    );

    expect(result.isError).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Relationships
// ---------------------------------------------------------------------------

describe('string-coercion – add_relationship', () => {
  it('accepts issue_id, target_id and type_id as strings', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 1 })));

    const result = await mockServer.callTool(
      'add_relationship',
      { issue_id: '1940', target_id: '1941', type_id: '1' },
      { validate: true },
    );

    expect(result.isError).toBeUndefined();
  });
});

describe('string-coercion – remove_relationship', () => {
  it('accepts issue_id and relationship_id as strings', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(204, ''));

    const result = await mockServer.callTool(
      'remove_relationship',
      { issue_id: '1940', relationship_id: '55' },
      { validate: true },
    );

    expect(result.isError).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------

describe('string-coercion – detach_tag', () => {
  it('accepts issue_id and tag_id as strings', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(204, ''));

    const result = await mockServer.callTool(
      'detach_tag',
      { issue_id: '1940', tag_id: '7' },
      { validate: true },
    );

    expect(result.isError).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Projects
// ---------------------------------------------------------------------------

describe('string-coercion – get_project_versions', () => {
  it('accepts project_id as string', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ projects: [{ versions: [] }] })));

    const result = await mockServer.callTool(
      'get_project_versions',
      { project_id: '3' },
      { validate: true },
    );

    expect(result.isError).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Boolean-Parameter als String
// ---------------------------------------------------------------------------

describe('string-coercion – update_issue fields as JSON string', () => {
  it('accepts fields as JSON string', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ issues: [{ id: 99, summary: 'Updated' }] })));
    const result = await mockServer.callTool(
      'update_issue',
      { id: 99, fields: '{"summary":"Updated"}' },
      { validate: true },
    );
    expect(result.isError).toBeUndefined();
  });

  it('rejects invalid JSON in fields with a validation error (not an uncaught exception)', async () => {
    const result = await mockServer.callTool(
      'update_issue',
      { id: 99, fields: '{invalid json' },
      { validate: true },
    );
    expect(result.isError).toBe(true);
  });
});

describe('string-coercion – update_issue dry_run as string', () => {
  it('accepts dry_run "true" as boolean true', async () => {
    const result = await mockServer.callTool(
      'update_issue',
      { id: 99, fields: { summary: 'x' }, dry_run: 'true' },
      { validate: true },
    );
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain('"dry_run": true');
  });
});

describe('string-coercion – get_project_versions boolean flags', () => {
  it('accepts obsolete "true" and inherit "false" as booleans', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ projects: [{ versions: [] }] })));
    const result = await mockServer.callTool(
      'get_project_versions',
      { project_id: 3, obsolete: 'true', inherit: 'false' },
      { validate: true },
    );
    expect(result.isError).toBeUndefined();
  });
});

describe('string-coercion – get_mantis_version check_latest as string', () => {
  it('accepts check_latest "false" as boolean false', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ version: '2.26.0' })));
    const result = await mockServer.callTool(
      'get_mantis_version',
      { check_latest: 'false' },
      { validate: true },
    );
    expect(result.isError).toBeUndefined();
  });
});

describe('string-coercion – project version write tools', () => {
  const versionBody = JSON.stringify({ version: { id: 42, name: '1.2.0', released: true, obsolete: false } });

  it('update_version accepts project_id/version_id as string and released "false"', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, versionBody));
    const result = await mockServer.callTool(
      'update_version',
      { project_id: '3', version_id: '42', released: 'false' },
      { validate: true },
    );
    expect(result.isError).toBeUndefined();
    const body = JSON.parse((vi.mocked(fetch).mock.calls[0]![1] as RequestInit).body as string);
    expect(body).toEqual({ released: false });
  });

  it('create_version accepts obsolete "true"', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(201, versionBody));
    const result = await mockServer.callTool(
      'create_version',
      { project_id: '3', name: '1.2.0', obsolete: 'true' },
      { validate: true },
    );
    expect(result.isError).toBeUndefined();
  });

  it('release_version and delete_version accept IDs as strings', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(makeResponse(200, versionBody)).mockResolvedValueOnce(makeResponse(204, ''));
    const released = await mockServer.callTool('release_version', { project_id: '3', version_id: '42' }, { validate: true });
    const deleted = await mockServer.callTool('delete_version', { project_id: '3', version_id: '42' }, { validate: true });
    expect(released.isError).toBeUndefined();
    expect(deleted.isError).toBeUndefined();
  });
});
