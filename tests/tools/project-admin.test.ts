import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('node:fs/promises');

import { readFile, writeFile } from 'node:fs/promises';
import { MantisClient } from '../../src/client.js';
import { MetadataCache, type CachedMetadata } from '../../src/cache.js';
import { registerProjectAdminTools } from '../../src/tools/project-admin.js';
import { MockMcpServer, makeResponse, fetchCall } from '../helpers/mock-server.js';

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

let mockServer: MockMcpServer;
let client: MantisClient;

beforeEach(() => {
  vi.resetAllMocks();
  mockServer = new MockMcpServer();
  client = new MantisClient('https://mantis.example.com', 'test-token');
  registerProjectAdminTools(mockServer as never, client, new MetadataCache('/tmp/test-cache-project-admin', 3600));
  vi.stubGlobal('fetch', vi.fn());
  vi.mocked(readFile).mockRejectedValue(new Error('ENOENT'));
  vi.mocked(writeFile).mockResolvedValue(undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const MANTIS_2_29 = { 'X-Mantis-Version': '2.29.0' };
const ok = (body: unknown, status = 200) => makeResponse(status, JSON.stringify(body), MANTIS_2_29);
const fail = (status: number, message: string, headers: Record<string, string> = MANTIS_2_29) =>
  makeResponse(status, JSON.stringify({ message }), headers);
const parse = (r: { content: Array<{ text: string }> }) => JSON.parse(r.content[0]!.text) as Record<string, unknown>;

const category = (id: number, name: string, projectId = 7) => ({ id, name, project: { id: projectId, name: 'P' }, enabled: true });

/** Cache with project 7 (category 1) and project 8 (category 2). */
function seedCache(): void {
  const data: CachedMetadata = {
    timestamp: 1_700_000_000_000,
    projects: [{ id: 7, name: 'P' }, { id: 8, name: 'Q' }],
    byProject: {
      7: { users: [], versions: [], categories: [{ id: 1, name: 'General' }] },
      8: { users: [], versions: [], categories: [{ id: 2, name: 'Other' }] },
    },
    tags: [],
  };
  vi.mocked(readFile).mockResolvedValue(JSON.stringify({ timestamp: data.timestamp, data }) as never);
}

function writtenCategories(): Record<number, Array<{ id: number; name: string }>> {
  const content = vi.mocked(writeFile).mock.calls[0]![1] as string;
  const { data } = JSON.parse(content) as { data: CachedMetadata };
  return Object.fromEntries(Object.entries(data.byProject).map(([pid, meta]) => [pid, meta.categories]));
}

// ---------------------------------------------------------------------------
// update_project
// ---------------------------------------------------------------------------

describe('update_project', () => {
  it('rejects a call with nothing to change', async () => {
    const result = await mockServer.callTool('update_project', { project_id: 7 }, { validate: true });

    expect(result.isError).toBe(true);
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it('adds categories one by one and returns them', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(ok({ category: category(10, 'Backend') }, 201))
      .mockResolvedValueOnce(ok({ category: category(11, 'Frontend') }, 201));

    const result = await mockServer.callTool('update_project', {
      project_id: 7,
      add_categories: [{ name: 'Backend', handler: { name: 'jdoe' } }, { name: 'Frontend', enabled: 'false' }],
    }, { validate: true });

    expect(fetchCall(0)).toMatchObject({ method: 'POST', body: { name: 'Backend', handler: { name: 'jdoe' } } });
    expect(fetchCall(0).url).toContain('projects/7/categories');
    expect(fetchCall(1).body).toEqual({ name: 'Frontend', enabled: false });
    expect(parse(result)).toEqual({ project_id: 7, categories_added: [category(10, 'Backend'), category(11, 'Frontend')] });
  });

  it('adds a new project category to that project in the cache only', async () => {
    seedCache();
    vi.mocked(fetch).mockResolvedValueOnce(ok({ category: category(10, 'Backend') }, 201));

    await mockServer.callTool('update_project', { project_id: 7, add_categories: [{ name: 'Backend' }] }, { validate: true });

    expect(writtenCategories()).toEqual({
      7: [{ id: 1, name: 'General' }, { id: 10, name: 'Backend', project: { id: 7, name: 'P' } }],
      8: [{ id: 2, name: 'Other' }],
    });
  });

  it('adds a global category (project 0) to every project in the cache', async () => {
    seedCache();
    vi.mocked(fetch).mockResolvedValueOnce(ok({ category: category(12, 'Shared', 0) }, 201));

    await mockServer.callTool('update_project', { project_id: 0, add_categories: [{ name: 'Shared' }] }, { validate: true });

    expect(fetchCall(0).url).toContain('projects/0/categories');
    const written = writtenCategories();
    expect(written[7]!.map(c => c.id)).toEqual([1, 12]);
    expect(written[8]!.map(c => c.id)).toEqual([2, 12]);
  });

  it('changes categories, passes handler null through and updates the cache', async () => {
    seedCache();
    vi.mocked(fetch).mockResolvedValueOnce(ok({ category: category(1, 'Renamed') }));

    const result = await mockServer.callTool('update_project', {
      project_id: 7, update_categories: [{ id: 1, name: 'Renamed', handler: null }],
    }, { validate: true });

    expect(fetchCall(0)).toMatchObject({ method: 'PATCH', body: { name: 'Renamed', handler: null } });
    expect(fetchCall(0).url).toContain('projects/7/categories/1');
    expect(parse(result)['categories_updated']).toEqual([category(1, 'Renamed')]);
    expect(writtenCategories()[7]).toEqual([{ id: 1, name: 'Renamed', project: { id: 7, name: 'P' } }]);
  });

  it('links custom fields with and without sequence', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(ok([])).mockResolvedValueOnce(ok([]));

    const result = await mockServer.callTool('update_project', {
      project_id: 7, link_fields: '[{"id": 3, "sequence": 20}, {"id": 4}]',
    }, { validate: true });

    expect(fetchCall(0)).toMatchObject({ method: 'POST', body: { sequence: 20 } });
    expect(fetchCall(0).url).toContain('projects/7/fields/3');
    expect(fetchCall(1).body).toEqual({});
    expect(parse(result)['fields_linked']).toEqual([3, 4]);
  });

  it('reports failed entries inline once one went through', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(fail(400, 'Category name is not unique'))
      .mockResolvedValueOnce(ok({ category: category(11, 'Frontend') }, 201));

    const result = await mockServer.callTool('update_project', {
      project_id: 7, add_categories: [{ name: 'General' }, { name: 'Frontend' }],
    }, { validate: true });

    expect(result.isError).toBeUndefined();
    const parsed = parse(result);
    expect(parsed['categories_added']).toEqual([category(11, 'Frontend')]);
    expect(parsed['add_categories_error']).toContain('category "General": ');
    expect(parsed['add_categories_error']).toContain('not unique');
  });

  it('is an error when nothing went through', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(fail(403, 'Access denied to add categories'));

    const result = await mockServer.callTool('update_project', { project_id: 7, add_categories: [{ name: 'X' }] }, { validate: true });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Adding categories failed');
  });

  it('gives the 2.29 hint once and stops when the server is older', async () => {
    vi.mocked(fetch).mockResolvedValue(fail(404, 'Not Found', { 'X-Mantis-Version': '2.28.4' }));

    const result = await mockServer.callTool('update_project', {
      project_id: 7, add_categories: [{ name: 'A' }, { name: 'B' }],
    }, { validate: true });

    expect(result.isError).toBe(true);
    expect(vi.mocked(fetch)).toHaveBeenCalledOnce();
    expect(result.content[0]!.text.match(/requires MantisBT 2\.29/g)).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// remove_project_items
// ---------------------------------------------------------------------------

describe('remove_project_items', () => {
  it('rejects a call with nothing to remove', async () => {
    const result = await mockServer.callTool('remove_project_items', { project_id: 7 }, { validate: true });

    expect(result.isError).toBe(true);
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it('deletes categories, unlinks fields and removes the categories from the cache', async () => {
    seedCache();
    vi.mocked(fetch)
      .mockResolvedValueOnce(makeResponse(204, '', MANTIS_2_29))
      .mockResolvedValueOnce(ok({}));

    const result = await mockServer.callTool('remove_project_items', {
      project_id: 7, delete_categories: ['1'], unlink_fields: [3],
    }, { validate: true });

    expect(fetchCall(0)).toMatchObject({ method: 'DELETE' });
    expect(fetchCall(0).url).toContain('projects/7/categories/1');
    expect(fetchCall(1).url).toContain('projects/7/fields/3');
    expect(parse(result)).toEqual({ project_id: 7, categories_deleted: [1], fields_unlinked: [3] });
    expect(writtenCategories()).toEqual({ 7: [], 8: [{ id: 2, name: 'Other' }] });
  });

  it('reports a category still in use inline when the field step went through', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(fail(400, 'Category is in use'))
      .mockResolvedValueOnce(ok({}));

    const result = await mockServer.callTool('remove_project_items', {
      project_id: 7, delete_categories: [1], unlink_fields: [3],
    }, { validate: true });

    expect(result.isError).toBeUndefined();
    expect(parse(result)).toMatchObject({
      fields_unlinked: [3],
      delete_categories_error: expect.stringContaining('category 1: '),
    });
  });
});
