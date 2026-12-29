import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MantisClient } from '../../src/client.js';
import { registerIssueTools } from '../../src/tools/issues.js';
import type { MetadataCache } from '../../src/cache.js';
import { MockMcpServer, makeResponse } from '../helpers/mock-server.js';

// list_issues sort / direction (#9145): GET /issues ignores both parameters,
// so the MCP server loads all matching issues and sorts them itself.

type Row = Record<string, unknown> & { id: number };

let mockServer: MockMcpServer;

beforeEach(() => {
  mockServer = new MockMcpServer();
  const client = new MantisClient('https://mantis.example.com', 'test-token');
  const cache = { loadIfValid: vi.fn(async () => null) } as unknown as MetadataCache;
  registerIssueTools(mockServer as never, client, cache, { statusAutomation: false });
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const requests = () => vi.mocked(fetch).mock.calls.map(([input]) => new URL(String(input)));
const listRequests = () => requests().filter(u => /\/issues$/.test(u.pathname));
const detailRequests = () => requests().filter(u => /\/issues\/\d+$/.test(u.pathname));

/** Serves rows in the given order like MantisBT: paged, projected, single issues by ID. */
function serve(rows: Row[], failing: Record<number, number> = {}): void {
  vi.mocked(fetch).mockImplementation(async (input) => {
    const url = new URL(String(input));
    const fields = url.searchParams.get('select')?.split(',').map(f => f.trim());
    const project = (row: Row) => fields ? Object.fromEntries(Object.entries(row).filter(([k]) => fields.includes(k))) : row;
    const id = Number(/\/issues\/(\d+)$/.exec(url.pathname)?.[1]);
    if (id) {
      if (failing[id]) return makeResponse(failing[id], JSON.stringify({ message: 'failed' }));
      return makeResponse(200, JSON.stringify({ issues: rows.filter(r => r.id === id).map(project) }));
    }
    const size = Number(url.searchParams.get('page_size'));
    const page = Number(url.searchParams.get('page'));
    return makeResponse(200, JSON.stringify({ issues: rows.slice((page - 1) * size, page * size).map(project) }));
  });
}

async function list(args: Record<string, unknown>) {
  const result = await mockServer.callTool('list_issues', args, { validate: true });
  expect(result.isError, result.content[0]!.text).toBeUndefined();
  return JSON.parse(result.content[0]!.text!) as { issues: Row[]; truncated?: boolean };
}
const idsOf = async (args: Record<string, unknown>) => (await list(args)).issues.map(i => i.id);

const day = (n: number) => new Date(Date.UTC(2026, 0, 1) + n * 86_400_000).toISOString();
const NEW = { id: 10, name: 'new' };
const CLOSED = { id: 90, name: 'closed' };

// Newest update first, as MantisBT returns them.
const ROWS: Row[] = [
  { id: 3, summary: 'item 10', description: 'c', updated_at: day(9), created_at: day(2), priority: { id: 20, name: 'zz' }, handler: { id: 2, name: 'zoe' } },
  { id: 1, summary: 'Item 9', description: 'a', updated_at: day(8), created_at: day(1), priority: { id: 60, name: 'aa' } },
  { id: 4, summary: 'alpha', description: 'd', updated_at: day(7), created_at: day(4), priority: { id: 30, name: 'mm' }, handler: { id: 9, name: 'Adam' } },
  { id: 2, summary: 'beta', description: 'b', updated_at: day(6), created_at: day(3), priority: { id: 30, name: 'mm' }, handler: { id: 2, name: 'zoe' } },
];

describe('list_issues – sort order', () => {
  beforeEach(() => serve(ROWS));

  it.each([
    ['id ascending', { sort: 'id', direction: 'ASC' }, [1, 2, 3, 4]],
    ['id descending', { sort: 'id', direction: 'DESC' }, [4, 3, 2, 1]],
    ['descending by default', { sort: 'created_at' }, [4, 2, 3, 1]],
    ['updated_at ascending', { sort: 'updated_at', direction: 'ASC' }, [2, 4, 1, 3]],
    ['last_updated as alias of updated_at', { sort: 'last_updated', direction: 'ASC' }, [2, 4, 1, 3]],
    ['updated_at when only direction is given', { direction: 'ASC' }, [2, 4, 1, 3]],
    ['enum fields by ID with the issue ID as tie-breaker', { sort: 'priority', direction: 'ASC' }, [3, 2, 4, 1]],
    ['the tie-breaker in the same direction', { sort: 'priority', direction: 'DESC' }, [1, 4, 2, 3]],
    ['text without case, numbers by value', { sort: 'summary', direction: 'ASC' }, [4, 2, 1, 3]],
    ['names, missing values last', { sort: 'handler', direction: 'ASC' }, [4, 2, 3, 1]],
    ['names descending, missing values still last', { sort: 'handler', direction: 'DESC' }, [3, 2, 4, 1]],
  ])('sorts by %s', async (_name, args, expected) => {
    expect(await idsOf(args)).toEqual(expected);
  });

  it('compares timestamps, not their text', async () => {
    serve([
      { id: 1, updated_at: day(5), created_at: '2026-10-25T02:30:00+02:00' },
      { id: 2, updated_at: day(4), created_at: '2026-10-25T02:10:00+01:00' },
    ]);
    expect(await idsOf({ sort: 'created_at', direction: 'ASC' })).toEqual([1, 2]);
  });

  it('rejects an unknown sort field and names the valid ones', async () => {
    const result = await mockServer.callTool('list_issues', { sort: 'nonsense' }, { validate: true });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('updated_at');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('list_issues – sorting covers all matching issues', () => {
  it('finds the oldest open issue beyond the 500-issue scan limit', async () => {
    serve(Array.from({ length: 1203 }, (_, i) => ({ id: 2000 - i, updated_at: day(2000 - i), status: i > 600 && i < 1200 ? NEW : CLOSED })));

    const result = await list({ sort: 'updated_at', direction: 'ASC', status: 'open', page_size: 2, select: 'id' });

    expect(result.issues.map(i => i.id)).toEqual([801, 802]);
    expect(result).not.toHaveProperty('truncated');
    expect(listRequests()).toHaveLength(2);
  });

  it('is complete for the newest-first order as well when filters are active', async () => {
    serve(Array.from({ length: 700 }, (_, i) => ({ id: 1000 - i, updated_at: day(1000 - i), status: i === 650 ? NEW : CLOSED })));

    const result = await list({ sort: 'updated_at', direction: 'DESC', status: 'open' });

    expect(result.issues.map(i => i.id)).toEqual([350]);
    expect(result).not.toHaveProperty('truncated');
  });

  it('ends the scan of the newest-first order once the page is full', async () => {
    serve(Array.from({ length: 1500 }, (_, i) => ({ id: 2000 - i, updated_at: day(2000 - i), status: NEW })));

    expect(await idsOf({ sort: 'updated_at', status: 'open', page: 2, page_size: 2, select: 'id' })).toEqual([1998, 1997]);
    expect(listRequests()).toHaveLength(1);
  });

  it('pages through the sorted list', async () => {
    serve(ROWS);
    expect(await idsOf({ sort: 'id', direction: 'ASC', page: 2, page_size: 3 })).toEqual([4]);
    expect(await idsOf({ sort: 'id', direction: 'ASC', page: 3, page_size: 3 })).toEqual([]);
  });

  it('says truncated when the scan limit is reached', async () => {
    vi.mocked(fetch).mockImplementation(async () =>
      makeResponse(200, JSON.stringify({ issues: Array.from({ length: 1000 }, (_, i) => ({ id: i + 1 })) })));

    const result = await list({ sort: 'id', select: 'id', page_size: 1 });

    expect(result.truncated).toBe(true);
    expect(listRequests()).toHaveLength(50);
  });
});

describe('list_issues – what a sorted listing loads', () => {
  beforeEach(() => serve(ROWS));

  it('scans with a narrow select and loads only the requested page in full', async () => {
    const { issues } = await list({ project_id: 7, sort: 'created_at', direction: 'ASC', page_size: 2 });

    expect(issues).toMatchObject([{ id: 1, description: 'a' }, { id: 3, description: 'c' }]);
    expect(issues[0]!.view_url).toBe('https://mantis.example.com/view.php?id=1');
    expect(listRequests()).toHaveLength(1);
    const params = listRequests()[0]!.searchParams;
    expect(params.get('select')!.split(',').sort()).toEqual(['created_at', 'id']);
    expect(params.get('project_id')).toBe('7');
    expect(detailRequests()).toHaveLength(2);
  });

  it('needs no second step for a select of light fields and returns only those', async () => {
    const { issues } = await list({ sort: 'created_at', direction: 'ASC', page_size: 1, select: 'summary, priority, project' });

    expect(issues).toEqual([{ summary: 'Item 9', priority: { id: 60, name: 'aa' }, view_url: 'https://mantis.example.com/view.php?id=1' }]);
    expect(detailRequests()).toHaveLength(0);
  });

  it('passes a select of heavy fields on to the second step', async () => {
    const { issues } = await list({ sort: 'id', direction: 'ASC', page_size: 1, select: 'summary,description' });

    expect(issues).toEqual([{ summary: 'Item 9', description: 'a', view_url: 'https://mantis.example.com/view.php?id=1' }]);
    expect(listRequests()[0]!.searchParams.get('select')).toBe('id');
    expect(detailRequests()[0]!.searchParams.get('select')).toBe('summary,description');
  });

  it('leaves out an issue deleted between the two steps', async () => {
    serve(ROWS, { 2: 404 });
    expect(await idsOf({ sort: 'id', direction: 'ASC' })).toEqual([1, 3, 4]);
  });

  it('fails instead of silently dropping issues on any other error', async () => {
    serve(ROWS, { 2: 500 });
    const result = await mockServer.callTool('list_issues', { sort: 'id' }, { validate: true });
    expect(result.isError).toBe(true);
  });

  it.each([
    ['no sort', {}],
    ['updated_at DESC', { sort: 'updated_at', direction: 'DESC' }],
    ['last_updated', { sort: 'last_updated' }],
    ['direction DESC', { direction: 'DESC' }],
  ])('uses one plain request when MantisBT already returns that order: %s', async (_name, args) => {
    expect(await idsOf({ ...args, page_size: 2 })).toEqual([3, 1]);
    expect(requests()).toHaveLength(1);
  });
});

describe('list_issues – saved filters have their own order', () => {
  // Ordered by ID, not by last update: an old issue comes before a recent one.
  const recent = (id: number) => ({ id, updated_at: day(100), status: NEW });
  const old = (id: number) => ({ id, updated_at: day(1), status: NEW });

  it('keeps the order of the filter without sort', async () => {
    serve([...ROWS].sort((a, b) => a.id - b.id));
    expect(await idsOf({ filter_id: 12 })).toEqual([1, 2, 3, 4]);
    expect(requests()).toHaveLength(1);
  });

  it('sorts by updated_at although the filter orders differently', async () => {
    serve([...ROWS].sort((a, b) => a.id - b.id));
    expect(await idsOf({ filter_id: 12, sort: 'updated_at' })).toEqual([3, 1, 4, 2]);
    expect(listRequests()[0]!.searchParams.get('filter_id')).toBe('12');
  });

  it('does not end the updated_after search at the first old issue', async () => {
    serve([...Array.from({ length: 50 }, (_, i) => old(i + 1)), recent(51)]);
    expect(await idsOf({ filter_id: 12, updated_after: day(50) })).toEqual([51]);
  });

  it('does not end the updated_after count of group_by at the first old issue', async () => {
    serve([...Array.from({ length: 1000 }, (_, i) => old(i + 1)), recent(1001)]);
    const result = await mockServer.callTool('list_issues', { filter_id: 12, updated_after: day(50), group_by: 'status' }, { validate: true });
    expect(JSON.parse(result.content[0]!.text!)).toMatchObject({ total: 1 });
  });

  it('still ends the search early without a saved filter', async () => {
    serve([recent(2000), ...Array.from({ length: 1500 }, (_, i) => old(1500 - i))]);
    expect(await idsOf({ sort: 'id', updated_after: day(50), select: 'id' })).toEqual([2000]);
    expect(listRequests()).toHaveLength(1);
  });
});
