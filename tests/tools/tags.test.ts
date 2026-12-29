import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MantisClient } from '../../src/client.js';
import type { MetadataCache } from '../../src/cache.js';
import { registerIssueTools } from '../../src/tools/issues.js';
import { registerTagTools } from '../../src/tools/tags.js';
import { MockMcpServer, makeResponse, fetchCall, type ToolResult } from '../helpers/mock-server.js';

// ---------------------------------------------------------------------------
// update_issue – tags (#9078): replacement for attach_tags / detach_tag
// ---------------------------------------------------------------------------

const REVIEW = { id: 14, name: 'needs-review' };
const REGRESSION = { id: 17, name: 'regression' };

const tagsResponse = (tags: Array<{ id: number; name: string }>, status = 200) =>
  makeResponse(status, JSON.stringify({ issues: [{ id: 42, summary: 'Issue', tags }] }));
const denied = () => makeResponse(403, JSON.stringify({ message: 'Access denied to detach tags' }));

interface TagResult {
  summary?: string;
  tags: { added?: unknown[]; removed?: unknown[]; not_attached?: unknown[]; current: unknown[] };
  tags_error?: string;
  note?: { id: number };
}
const parse = (result: ToolResult) => JSON.parse(result.content[0]!.text) as TagResult;

let mockServer: MockMcpServer;
const update = (args: Record<string, unknown>) => mockServer.callTool('update_issue', { issue_id: 42, ...args }, { validate: true });

beforeEach(() => {
  mockServer = new MockMcpServer();
  const client = new MantisClient('https://mantis.example.com', 'test-token');
  const cache = { loadIfValid: vi.fn(async () => null) } as unknown as MetadataCache;
  registerIssueTools(mockServer as never, client, cache);
  registerTagTools(mockServer as never, client);
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('update_issue – tags', () => {
  it('adds tags without fields: one POST, no PATCH', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(tagsResponse([REVIEW, REGRESSION], 201));

    const result = await update({ add_tags: [{ name: 'Regression' }] });

    expect(result.isError).toBeUndefined();
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
    expect(fetchCall(0)).toMatchObject({ method: 'POST', body: { tags: [{ name: 'Regression' }] } });
    expect(fetchCall(0).url).toContain('issues/42/tags');
    expect(parse(result).tags).toEqual({ added: [REGRESSION], current: [REVIEW, REGRESSION] });
  });

  it('removes tags by name and by ID: the IDs come from the issue', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(tagsResponse([REVIEW, REGRESSION]))
      .mockResolvedValueOnce(tagsResponse([REGRESSION]))
      .mockResolvedValueOnce(tagsResponse([]));

    const result = await update({ remove_tags: [{ name: 'NEEDS-review' }, { id: 17 }] });

    expect(fetchCall(1)).toMatchObject({ method: 'DELETE' });
    expect(fetchCall(1).url).toMatch(/issues\/42\/tags\/14$/);
    expect(fetchCall(2).url).toMatch(/issues\/42\/tags\/17$/);
    expect(parse(result).tags).toEqual({ removed: [REVIEW, REGRESSION], not_attached: [], current: [] });
  });

  it('sends one DELETE when ID and name mean the same tag', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(tagsResponse([REVIEW]))
      .mockResolvedValueOnce(tagsResponse([]));

    await update({ remove_tags: [{ id: 14 }, { name: 'needs-review' }] });

    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2);
  });

  it('reports tags that are not attached without an error or a DELETE', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(tagsResponse([REGRESSION]));

    const result = await update({ remove_tags: [{ name: 'wontfix' }] });

    expect(result.isError).toBeUndefined();
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
    expect(parse(result).tags).toEqual({ removed: [], not_attached: [{ name: 'wontfix' }], current: [REGRESSION] });
  });

  it('adds first, then removes, reusing the tags from the POST response', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(tagsResponse([REVIEW, REGRESSION], 201))
      .mockResolvedValueOnce(tagsResponse([REGRESSION]));

    const result = await update({ add_tags: [{ id: 17 }], remove_tags: [{ id: 14 }] });

    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(2);
    expect(parse(result).tags).toEqual({ added: [REGRESSION], removed: [REVIEW], not_attached: [], current: [REGRESSION] });
  });

  it('takes the current tags from the field PATCH, no extra GET', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(tagsResponse([REVIEW]))
      .mockResolvedValueOnce(tagsResponse([]));

    const result = await update({ fields: { summary: 'Issue' }, remove_tags: [{ id: 14 }] });

    expect(fetchCall(0)).toMatchObject({ method: 'PATCH', body: { summary: 'Issue' } });
    expect(fetchCall(1)).toMatchObject({ method: 'DELETE' });
    expect(parse(result)).toMatchObject({ summary: 'Issue', tags: { removed: [REVIEW] } });
  });

  it('keeps what went through and reports the rest as tags_error', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(tagsResponse([REVIEW, REGRESSION], 201))
      .mockResolvedValueOnce(denied());

    const result = await update({ add_tags: [{ id: 17 }], remove_tags: [{ id: 14 }] });

    expect(result.isError).toBeUndefined();
    expect(parse(result).tags).toEqual({ added: [REGRESSION], removed: [], not_attached: [], current: [REVIEW, REGRESSION] });
    expect(parse(result).tags_error).toContain('needs-review');
    expect(parse(result).tags_error).toContain('Access denied');
  });

  it.each([
    ['adding', { add_tags: [{ name: 'new-tag' }] }, [denied]],
    ['removing', { remove_tags: [{ id: 14 }] }, [() => tagsResponse([REVIEW]), denied]],
    ['adding, with nothing to remove,', { add_tags: [{ name: 'new-tag' }], remove_tags: [{ id: 14 }] }, [denied, () => tagsResponse([])]],
  ])('is an error when %s tags was the only step and nothing went through', async (_what, args, responses) => {
    for (const response of responses) vi.mocked(fetch).mockResolvedValueOnce(response());

    const result = await update(args);

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Changing tags failed');
  });

  it('still adds the note when the tags fail', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(denied())
      .mockResolvedValueOnce(makeResponse(201, JSON.stringify({ note: { id: 5, text: 'Reason' } })));

    const result = await update({ add_tags: [{ name: 'new-tag' }], note: 'Reason' });

    expect(result.isError).toBeUndefined();
    expect(parse(result).note?.id).toBe(5);
    expect(parse(result).tags_error).toContain('Access denied');
  });

  it.each([
    [{ add_tags: [{ name: 'a' }], remove_tags: [{ name: 'A' }] }],
    [{ add_tags: [{ id: 14 }], remove_tags: [{ id: 14 }] }],
  ])('rejects a tag in both lists before any request: %j', async (args) => {
    const result = await update(args);

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('both add_tags and remove_tags');
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it('lists the tag changes in a dry run', async () => {
    const result = await update({ add_tags: [{ name: 'a' }], remove_tags: [{ id: 14 }], dry_run: true });

    expect(JSON.parse(result.content[0]!.text)).toMatchObject({ would_add_tags: [{ name: 'a' }], would_remove_tags: [{ id: 14 }] });
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });

  it('accepts lists as JSON strings and IDs as strings', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(tagsResponse([REVIEW], 201));

    const result = await update({ add_tags: '[{"id":"14"}]' });

    expect(result.isError).toBeUndefined();
    expect(fetchCall(0).body).toEqual({ tags: [{ id: 14 }] });
  });
});

describe('deprecated tag tools (#9078)', () => {
  it.each([
    ['attach_tags', 'update_issue with add_tags'],
    ['detach_tag', 'update_issue with remove_tags'],
  ])('%s is marked deprecated and points to %s', (tool, replacement) => {
    const description = mockServer.toolDescription(tool);
    expect(description).toMatch(/^Deprecated: use /);
    expect(description).toContain(replacement);
    expect(description).toContain('will be removed in 2.0.0');
  });
});
