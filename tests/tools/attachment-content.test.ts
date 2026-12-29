import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MantisClient } from '../../src/client.js';
import { registerIssueTools } from '../../src/tools/issues.js';
import type { MetadataCache } from '../../src/cache.js';
import type { MantisFile } from '../../src/types.js';
import { MockMcpServer, makeResponse, fetchCall } from '../helpers/mock-server.js';

// get_issue with file_id: the content of one attachment (#9076)

const KB = 1024;
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

let mockServer: MockMcpServer;

beforeEach(() => {
  mockServer = new MockMcpServer();
  registerIssueTools(mockServer as never, new MantisClient('https://mantis.example.com', 'test-token'), {} as MetadataCache);
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const metadata = (file: Partial<MantisFile> = {}) =>
  ({ id: 7, filename: 'app.log', size: 10, content_type: 'text/plain', ...file });

const reply = (body: unknown) => vi.mocked(fetch).mockResolvedValueOnce(makeResponse(200, JSON.stringify(body)));

/** Mocks the metadata request and, if `bytes` is given, the file request. */
function mockFile(file: Partial<MantisFile>, bytes?: Buffer) {
  const meta = metadata({ size: bytes?.length ?? 10, ...file });
  reply({ issues: [{ id: 42, attachments: [meta] }] });
  if (bytes) reply({ files: [{ ...meta, content: bytes.toString('base64') }] });
}

const read = (args: Record<string, unknown> = {}) =>
  mockServer.callTool('get_issue', { issue_id: 42, file_id: 7, ...args }, { validate: true });

const metaOf = (result: Awaited<ReturnType<typeof read>>) => JSON.parse(result.content[0]!.text) as Record<string, unknown>;

describe('get_issue – file_id', () => {
  it('returns a text file as text, after its metadata', async () => {
    mockFile({}, Buffer.from('Fehler: Größe'));

    const result = await read({ file_id: '7' });

    expect(result.isError).toBeUndefined();
    expect(metaOf(result)).toEqual({
      id: 7, filename: 'app.log', size: 15, content_type: 'text/plain',
      download_url: 'https://mantis.example.com/file_download.php?file_id=7&type=bug',
    });
    expect(result.content[1]).toEqual({ type: 'text', text: 'Fehler: Größe' });
    expect(fetchCall(0).url).toContain('issues/42?select=');
    expect(fetchCall(1).url).toMatch(/issues\/42\/files\/7$/);
  });

  it('returns an image as MCP image content', async () => {
    mockFile({ filename: 'shot.png', content_type: 'image/png' }, PNG);

    const result = await read();

    expect(result.content[1]).toEqual({ type: 'image', data: PNG.toString('base64'), mimeType: 'image/png' });
    expect(result.content[0]!.text).not.toContain(PNG.toString('base64'));
  });

  it('recognises an image uploaded without a content type', async () => {
    mockFile({ filename: 'shot.PNG', content_type: 'application/octet-stream' }, Buffer.concat([PNG, Buffer.alloc(200 * KB)]));

    expect((await read()).content[1]).toMatchObject({ type: 'image', mimeType: 'image/png' });
  });

  it('does not pass off other data as an image because of its declared type', async () => {
    mockFile({ filename: 'shot.png', content_type: 'image/png' }, Buffer.from('no image'));

    expect((await read()).content[1]).toEqual({ type: 'text', text: 'no image' });
  });

  it('finds an attachment of a note', async () => {
    const meta = metadata({ size: 2 });
    reply({ issues: [{ id: 42, notes: [{ id: 1 }, { id: 2, attachments: [meta] }] }] });
    reply({ files: [{ ...meta, content: 'b2s=' }] });

    expect((await read()).content[1]).toEqual({ type: 'text', text: 'ok' });
  });

  it('reads a text file in Windows-1252', async () => {
    mockFile({}, Buffer.from([0x47, 0x72, 0xf6, 0xdf, 0x65]));

    expect((await read()).content[1]).toEqual({ type: 'text', text: 'Größe' });
  });

  it.each([
    ['text over 100 KB', { size: 100 * KB + 1 }, '100 KB'],
    ['an image over 2 MB', { filename: 'shot.png', content_type: 'image/png', size: 2 * KB * KB + 1 }, '2 MB'],
  ])('does not download %s', async (_label, file, limit) => {
    mockFile(file);

    const result = await read();

    expect(result.isError).toBeUndefined();
    expect(result.content).toHaveLength(1);
    expect(metaOf(result)['content_omitted']).toContain(limit);
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });

  it('accepts an image of exactly 2 MB', async () => {
    mockFile({ filename: 'shot.png', content_type: 'image/png' }, Buffer.concat([PNG, Buffer.alloc(2 * KB * KB - PNG.length)]));

    expect((await read()).content[1]).toMatchObject({ type: 'image', mimeType: 'image/png' });
  });

  it('accepts text of exactly 100 KB', async () => {
    mockFile({}, Buffer.alloc(100 * KB, 'a'));

    expect((await read()).content[1]!.text).toHaveLength(100 * KB);
  });

  it.each([
    ['a large file that only claims to be an image', { filename: 'x.png', content_type: 'image/png' }, Buffer.alloc(100 * KB + 1, 'a'), '100 KB'],
    ['a binary file', { filename: 'x.zip', content_type: 'application/zip' }, Buffer.from([0x50, 0x4b, 3, 4, 0, 0xff]), 'neither text nor'],
    ['an empty file', {}, Buffer.alloc(0), 'empty'],
  ])('returns only the metadata of %s', async (_label, file, bytes, reason) => {
    mockFile(file, bytes);

    const result = await read();

    expect(result.isError).toBeUndefined();
    expect(result.content).toHaveLength(1);
    expect(metaOf(result)['content_omitted']).toContain(reason);
    expect(metaOf(result)).not.toHaveProperty('content');
  });

  it('says so when the file is missing on the MantisBT server', async () => {
    mockFile({});
    reply({ files: [metadata()] });

    expect(metaOf(await read())['content_omitted']).toContain('missing on the MantisBT server');
  });

  it('reports an attachment the issue does not have, without requesting files', async () => {
    reply({ issues: [{ id: 42 }] });

    const result = await read();

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Attachment #7 not found in issue #42');
    expect(vi.mocked(fetch)).toHaveBeenCalledTimes(1);
  });

  it('passes on an API error', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(makeResponse(403, JSON.stringify({ message: 'Access denied' })));

    const result = await read();

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Access denied');
  });

  it.each([
    ['issue_ids', { issue_id: undefined, issue_ids: [42] }],
    ['select', { select: 'id' }],
  ])('rejects file_id together with %s', async (_label, args) => {
    const result = await read(args);

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('file_id');
    expect(vi.mocked(fetch)).not.toHaveBeenCalled();
  });
});
