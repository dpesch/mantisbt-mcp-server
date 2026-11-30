import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MantisClient, MantisApiError, buildIssueViewUrl, buildNoteViewUrl, resetDeprecationNotice } from '../src/client.js';
import { makeResponse } from './helpers/mock-server.js';
import { requestContext } from '../src/context.js';

// ---------------------------------------------------------------------------
// Setup
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// URL building
// ---------------------------------------------------------------------------

describe('MantisClient – URL building', () => {
  it('appends /api/rest/<path> to the base URL', () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token123');
    return client.get('issues/42').then(() => {
      const calledUrl: string = fetchMock.mock.calls[0][0] as string;
      expect(calledUrl).toBe('https://mantis.example.com/api/rest/issues/42');
    });
  });

  it('strips trailing slash from base URL', () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com/', 'token123');
    return client.get('issues').then(() => {
      const calledUrl: string = fetchMock.mock.calls[0][0] as string;
      expect(calledUrl).toBe('https://mantis.example.com/api/rest/issues');
    });
  });

  it('strips /api/rest suffix when user includes it in the base URL', () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com/api/rest', 'token123');
    return client.get('issues/42').then(() => {
      const calledUrl: string = fetchMock.mock.calls[0][0] as string;
      expect(calledUrl).toBe('https://mantis.example.com/api/rest/issues/42');
    });
  });

  it('strips /api/rest/ (with trailing slash) from base URL', () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com/api/rest/', 'token123');
    return client.get('issues/42').then(() => {
      const calledUrl: string = fetchMock.mock.calls[0][0] as string;
      expect(calledUrl).toBe('https://mantis.example.com/api/rest/issues/42');
    });
  });

  it('uses /api/rest/index.php/<path> when index.php routing is enabled', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token123', true);
    await client.get('issues/42');

    const calledUrl: string = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toBe('https://mantis.example.com/api/rest/index.php/issues/42');
  });

  it('normalizes an /api/rest/index.php suffix when index.php routing is enabled', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient(
      'https://mantis.example.com/api/rest/index.php/',
      'token123',
      true,
    );
    await client.get('issues');

    const calledUrl: string = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toBe('https://mantis.example.com/api/rest/index.php/issues');
  });

  it('normalizes an /API/REST suffix regardless of case', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com/API/REST', 'token123');
    await client.get('issues');

    const calledUrl: string = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toBe('https://mantis.example.com/api/rest/issues');
  });

  it('accepts a responseObserver alongside the index.php flag', async () => {
    const observer = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token123', true, observer);
    await client.get('issues');

    const calledUrl: string = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toBe('https://mantis.example.com/api/rest/index.php/issues');
    expect(observer).toHaveBeenCalledOnce();
  });

  it('appends defined query parameters', () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token123');
    return client.get('issues', { page_size: 10, page: 1 }).then(() => {
      const calledUrl: string = fetchMock.mock.calls[0][0] as string;
      const url = new URL(calledUrl);
      expect(url.searchParams.get('page_size')).toBe('10');
      expect(url.searchParams.get('page')).toBe('1');
    });
  });

  it('omits undefined query parameters', () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token123');
    return client.get('issues', { page_size: 10, filter_id: undefined }).then(() => {
      const calledUrl: string = fetchMock.mock.calls[0][0] as string;
      const url = new URL(calledUrl);
      expect(url.searchParams.has('filter_id')).toBe(false);
      expect(url.searchParams.get('page_size')).toBe('10');
    });
  });
});

// ---------------------------------------------------------------------------
// Request headers
// ---------------------------------------------------------------------------

describe('MantisClient – request headers', () => {
  it('sends Authorization and Content-Type headers', () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'myApiKey');
    return client.get('issues').then(() => {
      const options = fetchMock.mock.calls[0][1] as RequestInit;
      const headers = options.headers as Record<string, string>;
      expect(headers['Authorization']).toBe('myApiKey');
      expect(headers['Content-Type']).toBe('application/json');
    });
  });
});

// ---------------------------------------------------------------------------
// Authorization scheme (#8733): bare token until the server reports 2.29+
// ---------------------------------------------------------------------------

describe('MantisClient – authorization scheme', () => {
  const authOf = (fetchMock: ReturnType<typeof vi.fn>, call: number): string =>
    ((fetchMock.mock.calls[call][1] as RequestInit).headers as Record<string, string>)['Authorization'];

  beforeEach(() => {
    resetDeprecationNotice();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('serverVersionAtLeast is false until a response reports the version', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(makeResponse(200, '{}', { 'X-Mantis-Version': '2.29.0' })));
    const client = new MantisClient('https://mantis.example.com', 'tok');

    expect(client.serverVersionAtLeast([2, 29, 0])).toBe(false);
    await client.get('issues');
    expect(client.serverVersionAtLeast([2, 29, 0])).toBe(true);
    expect(client.serverVersionAtLeast([2, 29, 1])).toBe(false);
  });

  // 2.28 does not understand Bearer: it falls back to anonymous login instead of rejecting it.
  it.each([
    ['2.29.0', 'Bearer tok'],
    ['3.0.1', 'Bearer tok'],
    ['2.28.1', 'tok'],
  ])('starts bare and then sends what MantisBT %s expects', async (version, expected) => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}', { 'X-Mantis-Version': version }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'tok');
    await client.get('issues');
    await client.get('projects');

    expect(authOf(fetchMock, 0)).toBe('tok');
    expect(authOf(fetchMock, 1)).toBe(expected);
  });

  it('keeps the bare token when the version header is missing or unparseable', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(makeResponse(200, '{}'))
      .mockResolvedValueOnce(makeResponse(200, '{}', { 'X-Mantis-Version': 'unknown' }))
      .mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'tok');
    await client.get('issues');
    await client.get('issues');
    await client.get('issues');

    expect(authOf(fetchMock, 1)).toBe('tok');
    expect(authOf(fetchMock, 2)).toBe('tok');
  });

  it('learns the version from an error response too', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(makeResponse(404, '{"message":"Issue not found"}', { 'X-Mantis-Version': '2.29.0' }))
      .mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'tok');
    await expect(client.get('issues/9999')).rejects.toMatchObject({ statusCode: 404 });
    await client.get('issues');

    expect(authOf(fetchMock, 1)).toBe('Bearer tok');
  });

  it('retries a rejected bare token once with Bearer when the 401 reports 2.29+', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(makeResponse(401, '', { 'X-Mantis-Version': '3.0.0' }))
      .mockResolvedValueOnce(makeResponse(201, '{"id":1}', { 'X-Mantis-Version': '3.0.0' }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'tok');
    const payload = { summary: 'x' };
    const result = await client.post<{ id: number }>('issues', payload);

    expect(result).toEqual({ id: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(authOf(fetchMock, 0)).toBe('tok');
    expect(authOf(fetchMock, 1)).toBe('Bearer tok');
    expect((fetchMock.mock.calls[1][1] as RequestInit).body).toBe(JSON.stringify(payload));
  });

  it('does not retry a 401 from a server below 2.29', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(401, '', { 'X-Mantis-Version': '2.28.0' }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'tok');
    await expect(client.get('issues')).rejects.toMatchObject({ statusCode: 401 });
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('surfaces a 401 for a Bearer request without retrying', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(makeResponse(200, '{}', { 'X-Mantis-Version': '2.29.0' }))
      .mockResolvedValue(makeResponse(401, '', { 'X-Mantis-Version': '2.29.0' }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'tok');
    await client.get('issues');
    await expect(client.get('issues')).rejects.toMatchObject({ statusCode: 401 });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(authOf(fetchMock, 1)).toBe('Bearer tok');
  });

  it('retries at most once when the Bearer retry is rejected as well', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(401, '', { 'X-Mantis-Version': '2.29.0' }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'tok');
    await expect(client.get('issues')).rejects.toMatchObject({ statusCode: 401 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('getVersion() follows the learned scheme', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}', { 'X-Mantis-Version': '2.29.0' }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'tok');
    expect(await client.getVersion()).toBe('2.29.0');
    await client.getVersion();

    expect(authOf(fetchMock, 1)).toBe('Bearer tok');
  });

  it('does not log the deprecation triggered by its own first bare request on 2.29', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}', {
      'X-Mantis-Version': '2.29.0',
      'Deprecation': '@1788480117',
    }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'tok');
    await client.get('issues');

    expect(errorSpy).not.toHaveBeenCalled();
  });

  it('logs any other Deprecation header once, with its Link and without the token', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}', {
      'X-Mantis-Version': '2.30.0',
      'Deprecation': '@1800000000',
      'Link': '<https://mantisbt.org/docs/x>; rel="deprecation"',
    }));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'secret-token');
    await client.get('issues'); // own bare request → expected, not logged
    await client.get('issues'); // Bearer request → logged
    await client.get('issues'); // already logged → silent

    expect(errorSpy).toHaveBeenCalledOnce();
    const message = String(errorSpy.mock.calls[0][0]);
    expect(message).toContain('https://mantisbt.org/docs/x');
    expect(message).not.toContain('secret-token');
  });
});

// ---------------------------------------------------------------------------
// handleResponse
// ---------------------------------------------------------------------------

describe('MantisClient – handleResponse', () => {
  it('returns parsed JSON on 200', () => {
    const fetchMock = vi.fn().mockResolvedValue(
      makeResponse(200, JSON.stringify({ id: 42 })),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token');
    return client.get<{ id: number }>('issues/42').then((result) => {
      expect(result).toEqual({ id: 42 });
    });
  });

  it('returns undefined on 204 No Content', () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(204, ''));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token');
    return client.delete('issues/42').then((result) => {
      expect(result).toBeUndefined();
    });
  });

  it('throws MantisApiError with statusCode on 4xx', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      makeResponse(404, JSON.stringify({ message: 'Issue not found' })),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token');
    await expect(client.get('issues/9999')).rejects.toMatchObject({
      statusCode: 404,
      name: 'MantisApiError',
    });
  });

  it('uses raw body as message when JSON has no message field', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      makeResponse(403, JSON.stringify({ detail: 'forbidden' })),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token');
    // When body is JSON but has no `message` key, the raw body string is used
    await expect(client.get('issues')).rejects.toThrow('{"detail":"forbidden"}');
  });

  it('MantisApiError is instanceof Error', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      makeResponse(401, JSON.stringify({ message: 'Unauthorized' })),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token');
    await expect(client.get('issues')).rejects.toBeInstanceOf(MantisApiError);
  });
});

// ---------------------------------------------------------------------------
// HTTP methods
// ---------------------------------------------------------------------------

describe('MantisClient – HTTP methods', () => {
  it('sends POST with JSON body', () => {
    const fetchMock = vi.fn().mockResolvedValue(
      makeResponse(201, JSON.stringify({ id: 1 })),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token');
    const payload = { summary: 'New issue', project: { id: 1 } };
    return client.post('issues', payload).then(() => {
      const options = fetchMock.mock.calls[0][1] as RequestInit;
      expect(options.method).toBe('POST');
      expect(options.body).toBe(JSON.stringify(payload));
    });
  });

  it('sends PATCH request', () => {
    const fetchMock = vi.fn().mockResolvedValue(
      makeResponse(200, JSON.stringify({ id: 1 })),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token');
    return client.patch('issues/1', { summary: 'Updated' }).then(() => {
      const options = fetchMock.mock.calls[0][1] as RequestInit;
      expect(options.method).toBe('PATCH');
    });
  });

  it('sends DELETE request', () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(204, ''));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token');
    return client.delete('issues/1').then(() => {
      const options = fetchMock.mock.calls[0][1] as RequestInit;
      expect(options.method).toBe('DELETE');
    });
  });
});

// ---------------------------------------------------------------------------
// Credential factory (lazy constructor)
// ---------------------------------------------------------------------------

describe('MantisClient – credential factory', () => {
  it('does not call the factory until the first API method', async () => {
    const factory = vi.fn().mockResolvedValue({
      baseUrl: 'https://lazy.example.com',
      apiKey: 'lazy-key',
    });

    new MantisClient(factory);

    expect(factory).not.toHaveBeenCalled();
  });

  it('calls the factory on first API method and uses the returned credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const factory = vi.fn().mockResolvedValue({
      baseUrl: 'https://lazy.example.com',
      apiKey: 'lazy-key',
    });

    const client = new MantisClient(factory);
    await client.get('issues');

    expect(factory).toHaveBeenCalledOnce();
    const calledUrl: string = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toBe('https://lazy.example.com/api/rest/issues');
    const options = fetchMock.mock.calls[0][1] as RequestInit;
    expect((options.headers as Record<string, string>)['Authorization']).toBe('lazy-key');
  });

  it('uses index.php routing returned by the credential factory', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient(async () => ({
      baseUrl: 'https://lazy.example.com',
      apiKey: 'lazy-key',
      useIndexPhp: true,
    }));
    await client.get('issues');

    const calledUrl: string = fetchMock.mock.calls[0][0] as string;
    expect(calledUrl).toBe('https://lazy.example.com/api/rest/index.php/issues');
  });

  it('caches credentials after the first call and does not call the factory again', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const factory = vi.fn().mockResolvedValue({
      baseUrl: 'https://lazy.example.com',
      apiKey: 'lazy-key',
    });

    const client = new MantisClient(factory);
    await client.get('issues');
    await client.get('projects');

    expect(factory).toHaveBeenCalledOnce();
  });

  it('forwards the responseObserver when using factory constructor', async () => {
    const observer = vi.fn();
    const fakeResponse = makeResponse(200, '{}');
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse);
    vi.stubGlobal('fetch', fetchMock);

    const factory = vi.fn().mockResolvedValue({
      baseUrl: 'https://lazy.example.com',
      apiKey: 'lazy-key',
    });

    const client = new MantisClient(factory, observer);
    await client.get('issues');

    expect(observer).toHaveBeenCalledOnce();
    expect(observer).toHaveBeenCalledWith(fakeResponse);
  });
});

// ---------------------------------------------------------------------------
// responseObserver
// ---------------------------------------------------------------------------

describe('MantisClient – responseObserver', () => {
  it('calls responseObserver on successful response', () => {
    const observer = vi.fn();
    const fakeResponse = makeResponse(200, '{}');
    const fetchMock = vi.fn().mockResolvedValue(fakeResponse);
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token', observer);
    return client.get('issues').then(() => {
      expect(observer).toHaveBeenCalledOnce();
      expect(observer).toHaveBeenCalledWith(fakeResponse);
    });
  });

  it('does not call responseObserver on error response', async () => {
    const observer = vi.fn();
    const fetchMock = vi.fn().mockResolvedValue(
      makeResponse(500, JSON.stringify({ message: 'Internal Server Error' })),
    );
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient('https://mantis.example.com', 'token', observer);
    await expect(client.get('issues')).rejects.toBeInstanceOf(MantisApiError);
    expect(observer).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// URL helpers
// ---------------------------------------------------------------------------

describe('buildIssueViewUrl', () => {
  it('builds the correct MantisBT issue view URL', () => {
    expect(buildIssueViewUrl('https://mantis.example.com', 42))
      .toBe('https://mantis.example.com/view.php?id=42');
  });

  it('works with base URLs that have a path prefix', () => {
    expect(buildIssueViewUrl('https://example.com/mantis', 1))
      .toBe('https://example.com/mantis/view.php?id=1');
  });
});

describe('buildNoteViewUrl', () => {
  it('builds the correct MantisBT note anchor URL', () => {
    expect(buildNoteViewUrl('https://mantis.example.com', 42, 99))
      .toBe('https://mantis.example.com/view.php?id=42#bugnote99');
  });
});

describe('MantisClient – getBaseUrl', () => {
  it('returns the normalized base URL (direct constructor)', async () => {
    const client = new MantisClient('https://mantis.example.com', 'token');
    expect(await client.getBaseUrl()).toBe('https://mantis.example.com');
  });

  it('returns the base URL from the credential factory', async () => {
    const factory = vi.fn().mockResolvedValue({
      baseUrl: 'https://lazy.example.com',
      apiKey: 'key',
    });
    const client = new MantisClient(factory);
    expect(await client.getBaseUrl()).toBe('https://lazy.example.com');
  });
});

describe('MantisClient – per-request context', () => {
  it('uses the requestContext API key for each request without caching across users', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const factory = vi.fn().mockResolvedValue({
      baseUrl: 'https://mantis.example.com',
      apiKey: '',
    });
    const client = new MantisClient(factory);

    await requestContext.run({ apiKey: 'user-1-token' }, () => client.get('issues'));
    await requestContext.run({ apiKey: 'user-2-token' }, () => client.get('projects'));

    expect(factory).toHaveBeenCalledOnce();
    expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toMatchObject({ Authorization: 'user-1-token' });
    expect((fetchMock.mock.calls[1][1] as RequestInit).headers).toMatchObject({ Authorization: 'user-2-token' });
  });

  it('falls back to the default API key when requestContext has no apiKey', async () => {
    const fetchMock = vi.fn().mockResolvedValue(makeResponse(200, '{}'));
    vi.stubGlobal('fetch', fetchMock);

    const client = new MantisClient(async () => ({
      baseUrl: 'https://mantis.example.com',
      apiKey: 'default-token',
    }));

    await requestContext.run({}, () => client.get('issues'));
    expect((fetchMock.mock.calls[0][1] as RequestInit).headers).toMatchObject({ Authorization: 'default-token' });
  });

  it('throws when neither requestContext nor factory provides an API key', async () => {
    const client = new MantisClient(async () => ({
      baseUrl: 'https://mantis.example.com',
      apiKey: '',
    }));

    await expect(client.get('issues')).rejects.toThrow(/Missing MantisBT API key/);
  });
});
