import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MantisClient } from '../../src/client.js';
import { registerFileTools } from '../../src/tools/files.js';
import { requestContext } from '../../src/context.js';
import { MockMcpServer, makeResponse } from '../helpers/mock-server.js';

vi.mock('node:fs/promises', () => ({
  readFile: vi.fn(),
  // No links in these tests: every path is its own real path.
  // Symlink handling is covered with the real filesystem in files-symlink.test.ts.
  realpath: vi.fn(async (p: string) => p),
}));

// Import after mock so the mock is in place
import { readFile } from 'node:fs/promises';

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

let mockServer: MockMcpServer;
let client: MantisClient;

beforeEach(() => {
  mockServer = new MockMcpServer();
  client = new MantisClient('https://mantis.example.com', 'test-token');
  registerFileTools(mockServer as never, client, undefined);
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// list_issue_files
// ---------------------------------------------------------------------------

describe('list_issue_files', () => {
  it('is registered', () => {
    expect(mockServer.hasToolRegistered('list_issue_files')).toBe(true);
  });

  it('returns an attachment array', async () => {
    const apiResponse = {
      issues: [{
        id: 42,
        attachments: [
          { id: 1, file_name: 'screenshot.png', size: 12345, content_type: 'image/png' },
        ],
      }],
    };
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify(apiResponse)));

    const result = await mockServer.callTool('list_issue_files', { issue_id: 42 });

    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]!.text) as Array<{ file_name: string }>;
    expect(Array.isArray(parsed)).toBe(true);
    expect(parsed[0]!.file_name).toBe('screenshot.png');
  });

  it('adds download_url to each attachment (MantisBT sends it only via SOAP)', async () => {
    const apiResponse = { issues: [{ id: 42, attachments: [{ id: 7, filename: 'log.txt', size: 10, content_type: 'text/plain' }] }] };
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify(apiResponse)));

    const result = await mockServer.callTool('list_issue_files', { issue_id: 42 });

    const parsed = JSON.parse(result.content[0]!.text) as Array<{ download_url: string }>;
    expect(parsed[0]!.download_url).toBe('https://mantis.example.com/file_download.php?file_id=7&type=bug');
  });

  it('returns an empty array when there are no attachments', async () => {
    const apiResponse = { issues: [{ id: 42 }] };
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify(apiResponse)));

    const result = await mockServer.callTool('list_issue_files', { issue_id: 42 });

    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]!.text) as unknown[];
    expect(parsed).toEqual([]);
  });

  it('calls the correct endpoint', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ issues: [{ id: 42 }] })));

    await mockServer.callTool('list_issue_files', { issue_id: 42 });

    const calledUrl = vi.mocked(fetch).mock.calls[0]![0] as string;
    expect(calledUrl).toContain('issues/42');
  });
});

// ---------------------------------------------------------------------------
// upload_file – file_path mode
// ---------------------------------------------------------------------------

describe('upload_file', () => {
  it('is registered', () => {
    expect(mockServer.hasToolRegistered('upload_file')).toBe(true);
  });

  it('reads the file and posts to the correct endpoint', async () => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('file content') as never);
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 5, file_name: 'report.pdf' })));

    await mockServer.callTool('upload_file', { issue_id: 42, file_path: '/tmp/report.pdf' });

    expect(readFile).toHaveBeenCalledWith('/tmp/report.pdf');
    const calledUrl = vi.mocked(fetch).mock.calls[0]![0] as string;
    expect(calledUrl).toContain('issues/42/files');
  });

  it('sends a POST request with a JSON body', async () => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('content') as never);
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 5 })));

    await mockServer.callTool('upload_file', { issue_id: 42, file_path: '/tmp/test.txt' });

    const options = vi.mocked(fetch).mock.calls[0]![1] as RequestInit;
    expect(options.method).toBe('POST');
    const body = JSON.parse(options.body as string) as { files: Array<{ name: string; type: string; content: string }> };
    expect(Array.isArray(body.files)).toBe(true);
    expect(body.files[0]!.name).toBe('test.txt');
  });

  it('sets Content-Type header to application/json', async () => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('content') as never);
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 5 })));

    await mockServer.callTool('upload_file', { issue_id: 42, file_path: '/tmp/test.txt' });

    const options = vi.mocked(fetch).mock.calls[0]![1] as RequestInit;
    const headers = options.headers as Record<string, string>;
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('includes description in JSON body when provided', async () => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('content') as never);
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 5 })));

    await mockServer.callTool('upload_file', { issue_id: 42, file_path: '/tmp/test.txt', description: 'My attachment' });

    const options = vi.mocked(fetch).mock.calls[0]![1] as RequestInit;
    const body = JSON.parse(options.body as string) as { description: string };
    expect(body.description).toBe('My attachment');
  });

  it('returns the API response', async () => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('content') as never);
    const apiResponse = { id: 5, file_name: 'report.pdf', size: 7 };
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify(apiResponse)));

    const result = await mockServer.callTool('upload_file', { issue_id: 42, file_path: '/tmp/report.pdf' });

    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]!.text) as { file_name: string };
    expect(parsed.file_name).toBe('report.pdf');
  });

  it('returns isError when the file is not found', async () => {
    vi.mocked(readFile).mockRejectedValue(new Error("ENOENT: no such file or directory, open '/tmp/missing.txt'") as never);

    const result = await mockServer.callTool('upload_file', { issue_id: 42, file_path: '/tmp/missing.txt' });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Error:');
  });

  it('returns isError on API error', async () => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('content') as never);
    vi.mocked(fetch).mockResolvedValue(makeResponse(403, JSON.stringify({ message: 'Forbidden' })));

    const result = await mockServer.callTool('upload_file', { issue_id: 42, file_path: '/tmp/test.txt' });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Error:');
  });

  it('overrides the filename when filename is provided', async () => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('content') as never);
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 5 })));

    await mockServer.callTool('upload_file', { issue_id: 42, file_path: '/tmp/report.pdf', filename: 'custom-name.pdf' });

    const options = vi.mocked(fetch).mock.calls[0]![1] as RequestInit;
    const body = JSON.parse(options.body as string) as { files: Array<{ name: string }> };
    expect(body.files[0]!.name).toBe('custom-name.pdf');
  });
});

// ---------------------------------------------------------------------------
// upload_file – Base64 mode
// ---------------------------------------------------------------------------

describe('upload_file (Base64)', () => {
  it('decodes Base64 content and uploads it', async () => {
    const originalContent = 'Hello, World!';
    const base64Content = Buffer.from(originalContent).toString('base64');
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 7, file_name: 'hello.txt' })));

    const result = await mockServer.callTool('upload_file', {
      issue_id: 42,
      content: base64Content,
      filename: 'hello.txt',
    });

    expect(result.isError).toBeUndefined();
    expect(readFile).not.toHaveBeenCalled();
    const calledUrl = vi.mocked(fetch).mock.calls[0]![0] as string;
    expect(calledUrl).toContain('issues/42/files');
  });

  it('uses the provided filename', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 7 })));

    await mockServer.callTool('upload_file', {
      issue_id: 42,
      content: Buffer.from('data').toString('base64'),
      filename: 'export.csv',
    });

    const options = vi.mocked(fetch).mock.calls[0]![1] as RequestInit;
    const body = JSON.parse(options.body as string) as { files: Array<{ name: string }> };
    expect(body.files[0]!.name).toBe('export.csv');
  });

  it('sets the content_type when provided', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 7 })));

    await mockServer.callTool('upload_file', {
      issue_id: 42,
      content: Buffer.from('data').toString('base64'),
      filename: 'image.png',
      content_type: 'image/png',
    });

    const options = vi.mocked(fetch).mock.calls[0]![1] as RequestInit;
    const body = JSON.parse(options.body as string) as { files: Array<{ type: string }> };
    expect(body.files[0]!.type).toBe('image/png');
  });

  it('returns isError when neither file_path nor content is provided', async () => {
    const result = await mockServer.callTool('upload_file', { issue_id: 42 });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Either file_path or content');
  });

  it('returns isError when both file_path and content are provided', async () => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('x') as never);

    const result = await mockServer.callTool('upload_file', {
      issue_id: 42,
      file_path: '/tmp/test.txt',
      content: Buffer.from('x').toString('base64'),
      filename: 'test.txt',
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Only one of');
  });

  it('returns isError when content is provided without filename', async () => {
    const result = await mockServer.callTool('upload_file', {
      issue_id: 42,
      content: Buffer.from('data').toString('base64'),
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('filename is required');
  });

  it('returns isError on API error', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(500, JSON.stringify({ message: 'Internal Server Error' })));

    const result = await mockServer.callTool('upload_file', {
      issue_id: 42,
      content: Buffer.from('data').toString('base64'),
      filename: 'test.txt',
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Error:');
  });
});

// ---------------------------------------------------------------------------
// upload_file – Path Traversal protection (uploadDir)
// ---------------------------------------------------------------------------

describe('upload_file (uploadDir restriction)', () => {
  const uploadDir = path.resolve('/tmp/uploads');

  beforeEach(() => {
    // Override the server registered in the outer beforeEach with one that
    // has uploadDir set.
    mockServer = new MockMcpServer();
    client = new MantisClient('https://mantis.example.com', 'test-token');
    registerFileTools(mockServer as never, client, uploadDir);
    vi.stubGlobal('fetch', vi.fn());
  });

  it('allows file_path inside uploadDir', async () => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('content') as never);
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 5 })));

    const result = await mockServer.callTool('upload_file', {
      issue_id: 42,
      file_path: path.join(uploadDir, 'report.pdf'),
    });

    expect(result.isError).toBeUndefined();
    expect(readFile).toHaveBeenCalled();
  });

  it('blocks file_path outside uploadDir', async () => {
    const result = await mockServer.callTool('upload_file', {
      issue_id: 42,
      file_path: '/etc/passwd',
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('not allowed');
    expect(readFile).not.toHaveBeenCalled();
  });

  it('blocks path traversal escaping uploadDir', async () => {
    const result = await mockServer.callTool('upload_file', {
      issue_id: 42,
      file_path: path.join(uploadDir, '..', 'secret.txt'),
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('not allowed');
    expect(readFile).not.toHaveBeenCalled();
  });

  it('allows any file_path when uploadDir is undefined (no restriction)', async () => {
    // This uses the outer beforeEach server (uploadDir = undefined).
    const unrestrictedServer = new MockMcpServer();
    registerFileTools(unrestrictedServer as never, client, undefined);

    vi.mocked(readFile).mockResolvedValue(Buffer.from('content') as never);
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 5 })));

    const result = await unrestrictedServer.callTool('upload_file', {
      issue_id: 42,
      file_path: '/etc/passwd',
    });

    expect(result.isError).toBeUndefined();
    expect(readFile).toHaveBeenCalledWith('/etc/passwd');
  });
});

// ---------------------------------------------------------------------------
// upload_file – HTTP transport (file_path refers to the SERVER filesystem)
// ---------------------------------------------------------------------------

describe('upload_file (HTTP transport)', () => {
  it('blocks file_path in http mode when no uploadDir is configured', async () => {
    const httpServer = new MockMcpServer();
    registerFileTools(httpServer as never, client, undefined, 'http');

    const result = await httpServer.callTool('upload_file', {
      issue_id: 42,
      file_path: '/etc/passwd',
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('HTTP transport');
    expect(result.content[0]!.text).toContain('content');
    expect(readFile).not.toHaveBeenCalled();
  });

  it('still accepts Base64 content in http mode', async () => {
    const httpServer = new MockMcpServer();
    registerFileTools(httpServer as never, client, undefined, 'http');
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 7 })));

    const result = await httpServer.callTool('upload_file', {
      issue_id: 42,
      content: Buffer.from('data').toString('base64'),
      filename: 'export.csv',
    });

    expect(result.isError).toBeUndefined();
    expect(readFile).not.toHaveBeenCalled();
  });

  it('allows file_path inside a configured uploadDir in http mode', async () => {
    const uploadDir = path.resolve('/srv/uploads');
    const httpServer = new MockMcpServer();
    registerFileTools(httpServer as never, client, uploadDir, 'http');
    vi.mocked(readFile).mockResolvedValue(Buffer.from('content') as never);
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 5 })));

    const result = await httpServer.callTool('upload_file', {
      issue_id: 42,
      file_path: path.join(uploadDir, 'report.pdf'),
    });

    expect(result.isError).toBeUndefined();
    expect(readFile).toHaveBeenCalled();
  });

  it('blocks file_path outside a configured uploadDir in http mode', async () => {
    const uploadDir = path.resolve('/srv/uploads');
    const httpServer = new MockMcpServer();
    registerFileTools(httpServer as never, client, uploadDir, 'http');

    const result = await httpServer.callTool('upload_file', {
      issue_id: 42,
      file_path: '/etc/passwd',
    });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('not allowed');
    expect(readFile).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// upload_file – caller's own API key (#8871): the upload directory is shared
// ---------------------------------------------------------------------------

describe('upload_file (per-user API key)', () => {
  const uploadDir = path.resolve('/srv/uploads');
  let httpServer: MockMcpServer;

  beforeEach(() => {
    httpServer = new MockMcpServer();
    registerFileTools(httpServer as never, client, uploadDir, 'http');
  });

  it('blocks file_path inside the upload directory for a caller with its own key', async () => {
    const result = await requestContext.run({ apiKey: 'user-a' }, () =>
      httpServer.callTool('upload_file', {
        issue_id: 42,
        file_path: path.join(uploadDir, 'someone-elses-report.pdf'),
      }));

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('per-user API keys');
    expect(result.content[0]!.text).toContain('content');
    expect(readFile).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it('still accepts Base64 content for a caller with its own key', async () => {
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 9 })));

    const result = await requestContext.run({ apiKey: 'user-a' }, () =>
      httpServer.callTool('upload_file', {
        issue_id: 42,
        content: Buffer.from('data').toString('base64'),
        filename: 'export.csv',
      }));

    expect(result.isError).toBeUndefined();
    expect(fetch).toHaveBeenCalled();
  });

  it('keeps file_path for requests on the configured MANTIS_API_KEY', async () => {
    vi.mocked(readFile).mockResolvedValue(Buffer.from('content') as never);
    vi.mocked(fetch).mockResolvedValue(makeResponse(200, JSON.stringify({ id: 5 })));

    // src/http.ts runs service-key requests with apiKey unset.
    const result = await requestContext.run({ apiKey: undefined }, () =>
      httpServer.callTool('upload_file', {
        issue_id: 42,
        file_path: path.join(uploadDir, 'report.pdf'),
      }));

    expect(result.isError).toBeUndefined();
    expect(readFile).toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// delete_file (#8831, MantisBT 2.29)
// ---------------------------------------------------------------------------

describe('delete_file', () => {
  it('is registered', () => {
    expect(mockServer.hasToolRegistered('delete_file')).toBe(true);
  });

  it('sends DELETE /issues/{id}/files/{file_id} and confirms', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(makeResponse(200, JSON.stringify({ issue: { id: 42 } }), { 'X-Mantis-Version': '2.29.0' }));

    const result = await mockServer.callTool('delete_file', { issue_id: 42, file_id: '7' }, { validate: true });

    expect(result.isError).toBeUndefined();
    const [url, init] = vi.mocked(fetch).mock.calls[0]! as [string, RequestInit];
    expect(url).toContain('issues/42/files/7');
    expect(init.method).toBe('DELETE');
    expect(result.content[0]!.text).toBe('Attachment #7 deleted from issue #42.');
  });

  it('passes MantisBT errors through', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(makeResponse(400, JSON.stringify({ message: 'Attachment does not belong to issue.' }), { 'X-Mantis-Version': '2.29.0' }));

    const result = await mockServer.callTool('delete_file', { issue_id: 42, file_id: 7 }, { validate: true });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('Attachment does not belong to issue.');
  });

  it('explains that MantisBT 2.29 is needed when 2.28 answers 405', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(makeResponse(405, JSON.stringify({ message: 'Method not allowed' }), { 'X-Mantis-Version': '2.28.4' }));

    const result = await mockServer.callTool('delete_file', { issue_id: 42, file_id: 7 }, { validate: true });

    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain('requires MantisBT 2.29 or newer');
  });
});
