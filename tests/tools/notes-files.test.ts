/**
 * add_note with files (#9079): files go along with the note in one
 * POST issues/{id}/notes, so MantisBT shows them under the note. The
 * file_path rules are the same as for upload_file.
 */
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MantisClient } from '../../src/client.js';
import { registerNoteTools } from '../../src/tools/notes.js';
import { requestContext } from '../../src/context.js';
import { MockMcpServer, makeResponse } from '../helpers/mock-server.js';

vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
  realpath: vi.fn(async (p: string) => p),
}));

import { readFile, realpath } from 'node:fs/promises';

const NOTE_RESPONSE = { note: { id: 77, text: 'See screenshot', view_state: { id: 10, name: 'public' } } };

let client: MantisClient;

function serverWith(options: Parameters<typeof registerNoteTools>[2] = {}): MockMcpServer {
  const server = new MockMcpServer();
  registerNoteTools(server as never, client, options);
  return server;
}

function sentBody(): { text: string; files?: Array<{ name: string; type: string; content: string }> } {
  const init = vi.mocked(fetch).mock.calls[0]![1] as RequestInit;
  return JSON.parse(init.body as string);
}

beforeEach(() => {
  client = new MantisClient('https://mantis.example.com', 'test-token');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(makeResponse(201, JSON.stringify(NOTE_RESPONSE))));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('add_note with files', () => {
  it('sends no files key without files', async () => {
    await serverWith().callTool('add_note', { issue_id: 42, text: 'Hi' });

    expect(sentBody()).not.toHaveProperty('files');
  });

  it('sends Base64 content along with the note and lists the attached files', async () => {
    const result = await serverWith().callTool('add_note', {
      issue_id: 42,
      text: 'See screenshot',
      files: [{ content: 'aGVsbG8=', filename: 'shot.png', content_type: 'image/png' }],
    });

    expect(result.isError).toBeUndefined();
    expect(vi.mocked(fetch).mock.calls[0]![0]).toContain('issues/42/notes');
    expect(sentBody().files).toEqual([{ name: 'shot.png', type: 'image/png', content: 'aGVsbG8=' }]);
    const note = JSON.parse(result.content[0]!.text);
    expect(note.id).toBe(77);
    expect(note.attached_files).toEqual(['shot.png']);
  });

  it('reads file_path and derives the name', async () => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('log line') as never);

    await serverWith().callTool('add_note', { issue_id: 42, text: 'Log', files: [{ file_path: '/tmp/app.log' }] });

    expect(readFile).toHaveBeenCalledWith('/tmp/app.log');
    expect(sentBody().files).toEqual([
      { name: 'app.log', type: 'application/octet-stream', content: Buffer.from('log line').toString('base64') },
    ]);
  });

  it('rejects content without filename before calling MantisBT', async () => {
    const result = await serverWith().callTool('add_note', { issue_id: 42, text: 'x', files: [{ content: 'aGk=' }] });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('filename is required');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('blocks file_path over HTTP without an upload directory', async () => {
    const result = await serverWith({ transport: 'http' }).callTool('add_note', {
      issue_id: 42, text: 'x', files: [{ file_path: '/etc/passwd' }],
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('file_path is disabled over the HTTP transport');
    expect(readFile).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('blocks file_path outside the upload directory', async () => {
    const uploadDir = path.resolve('/tmp/uploads');
    const result = await serverWith({ uploadDir }).callTool('add_note', {
      issue_id: 42, text: 'x', files: [{ file_path: path.resolve('/tmp/uploads/../secret.txt') }],
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('restricted to the designated upload directory');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('blocks file_path for a caller with its own MantisBT key', async () => {
    const server = serverWith({ uploadDir: path.resolve('/tmp/uploads'), transport: 'http' });

    const result = await requestContext.run({ apiKey: 'user-a' }, () =>
      server.callTool('add_note', { issue_id: 42, text: 'x', files: [{ file_path: path.resolve('/tmp/uploads/a.txt') }] }));

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('file_path is disabled for per-user API keys');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('reads the real target of file_path inside the upload directory over HTTP', async () => {
    const uploadDir = path.resolve('/tmp/uploads');
    const filePath = path.join(uploadDir, 'shot.png');
    vi.mocked(readFile).mockResolvedValue(Buffer.from('png') as never);

    const result = await serverWith({ uploadDir, transport: 'http' }).callTool('add_note', {
      issue_id: 42, text: 'x', files: [{ file_path: filePath }],
    });

    expect(result.isError).toBeUndefined();
    expect(realpath).toHaveBeenCalledWith(filePath);
    expect(readFile).toHaveBeenCalledWith(filePath);
    expect(sentBody().files).toEqual([{ name: 'shot.png', type: 'application/octet-stream', content: Buffer.from('png').toString('base64') }]);
  });

  it('blocks a link inside the upload directory that leads outside', async () => {
    const uploadDir = path.resolve('/tmp/uploads');
    const link = path.join(uploadDir, 'link.txt');
    vi.mocked(realpath).mockImplementation(async p => (p === link ? path.resolve('/etc/passwd') : String(p)));

    const result = await serverWith({ uploadDir }).callTool('add_note', { issue_id: 42, text: 'x', files: [{ file_path: link }] });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('restricted to the designated upload directory');
    expect(readFile).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
    vi.mocked(realpath).mockImplementation(async p => String(p));
  });

  it('posts nothing when a later file is invalid', async () => {
    const result = await serverWith().callTool('add_note', {
      issue_id: 42, text: 'x', files: [{ content: 'aGk=', filename: 'ok.txt' }, { content: 'aGk=' }],
    });

    expect(result.isError).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects file_path and content in the same entry', async () => {
    const result = await serverWith().callTool('add_note', {
      issue_id: 42, text: 'x', files: [{ file_path: '/tmp/a.txt', content: 'aGk=', filename: 'a.txt' }],
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Only one of file_path or content');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('rejects more than 10 files', async () => {
    const files = Array.from({ length: 11 }, (_, i) => ({ content: 'aGk=', filename: `f${i}.txt` }));

    const result = await serverWith().callTool('add_note', { issue_id: 42, text: 'x', files }, { validate: true });

    expect(result.isError).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('passes the MantisBT refusal for moderated notes through', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(400, JSON.stringify({
      message: 'Files cannot be attached to notes that require moderation.',
    })));

    const result = await serverWith().callTool('add_note', {
      issue_id: 42, text: 'x', files: [{ content: 'aGk=', filename: 'a.txt' }],
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('require moderation');
  });
});
