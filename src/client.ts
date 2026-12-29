import { requestContext } from './context.js';
import { rethrowNetworkError } from './network-error.js';
import { parseVersion, compareVersions } from './version-hint.js';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Recognises a MANTIS_BASE_URL that already points at the REST API, with or
 * without the index.php front controller. Single source of truth for both
 * stripping the suffix and detecting the entry point, so the two can never
 * disagree. Case-insensitive: MantisBT is commonly hosted on case-insensitive
 * servers, which is exactly the IIS/Apache-without-rewrite crowd this matters
 * for.
 */
const REST_API_SUFFIX = /\/api\/rest(\/index\.php)?\/?$/i;

/**
 * Normalise a MANTIS_BASE_URL so that it never ends with "/api/rest",
 * "/api/rest/index.php", or a trailing slash. The client appends the REST API
 * prefix itself, so URLs that already include it must not produce a doubled
 * prefix.
 *
 * The "/index.php" part is stripped regardless of the useIndexPhp flag — this
 * function only produces the bare host prefix. Whether requests then route
 * through index.php is answered by usesIndexPhpEntryPoint() on the
 * *unnormalised* URL.
 */
export function normalizeBaseUrl(url: string): string {
  return url.replace(REST_API_SUFFIX, '').replace(/\/$/, '');
}

/**
 * True when an unnormalised base URL already routes through the index.php
 * front controller. Used by the config layer to default MANTIS_USE_INDEX_PHP
 * for users who paste their full REST URL.
 */
export function usesIndexPhpEntryPoint(url: string): boolean {
  return REST_API_SUFFIX.exec(url)?.[1] !== undefined;
}

export function buildIssueViewUrl(baseUrl: string, issueId: number): string {
  return `${baseUrl}/view.php?id=${issueId}`;
}

export function buildNoteViewUrl(baseUrl: string, issueId: number, noteId: number): string {
  return `${baseUrl}/view.php?id=${issueId}#bugnote${noteId}`;
}

/** MantisBT sends download_url for attachments only via SOAP, so the REST tools build it themselves. */
export function buildAttachmentDownloadUrl(baseUrl: string, fileId: number): string {
  return `${baseUrl}/file_download.php?file_id=${fileId}&type=bug`;
}

// ---------------------------------------------------------------------------
// MantisApiError
// ---------------------------------------------------------------------------

export class MantisApiError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(`MantisBT API error ${statusCode}: ${message}`);
    this.name = 'MantisApiError';
  }
}

// ---------------------------------------------------------------------------
// MantisClient
// ---------------------------------------------------------------------------

type ResponseObserver = (response: Response) => void;
type Credentials = { baseUrl: string; apiKey: string; useIndexPhp?: boolean };
type ResolvedCredentials = { baseUrl: string; apiKey: string; useIndexPhp: boolean };
type CredentialFactory = () => Promise<Credentials>;

/**
 * MantisBT 2.29 expects the API token as "Bearer <token>" and marks the bare
 * token as deprecated (#8733). Older versions only know the bare token. They
 * do not reject "Bearer <token>" but fall through to cookie/anonymous login,
 * so a write could silently run as the anonymous user. Hence the client sends
 * the bare token until a response reports 2.29 or newer.
 */
const BEARER_MIN_VERSION: [number, number, number] = [2, 29, 0];

let deprecationNoticeLogged = false;

/** Allows the once-per-process deprecation notice again. Intended for use in tests. */
export function resetDeprecationNotice(): void {
  deprecationNoticeLogged = false;
}

function logDeprecationOnce(response: Response): void {
  const deprecation = response.headers.get('Deprecation');
  if (!deprecation || deprecationNoticeLogged) return;
  deprecationNoticeLogged = true;
  const link = response.headers.get('Link');
  console.error(
    `[mantisbt-client] MantisBT reports a deprecated API usage (Deprecation: ${deprecation}` +
    `${link ? `; Link: ${link}` : ''}). Please report this to the mantisbt-mcp-server project.`,
  );
}

export class MantisClient {
  private readonly credentialFactory?: CredentialFactory;
  private readonly responseObserver?: ResponseObserver;
  /** Configured credentials; the API key is the default when no caller key is in the request context. */
  private defaults?: ResolvedCredentials;
  /** MantisBT version from the last X-Mantis-Version header, null until one arrives. */
  private serverVersion: [number, number, number] | null = null;

  constructor(baseUrl: string, apiKey: string, responseObserver?: ResponseObserver);
  constructor(baseUrl: string, apiKey: string, useIndexPhp: boolean, responseObserver?: ResponseObserver);
  constructor(credentialFactory: CredentialFactory, responseObserver?: ResponseObserver);
  constructor(
    baseUrlOrFactory: string | CredentialFactory,
    apiKeyOrObserver?: string | ResponseObserver,
    useIndexPhpOrObserver?: boolean | ResponseObserver,
    responseObserver?: ResponseObserver,
  ) {
    if (typeof baseUrlOrFactory === 'string') {
      const useIndexPhp = typeof useIndexPhpOrObserver === 'boolean' ? useIndexPhpOrObserver : false;
      this.defaults = {
        baseUrl: normalizeBaseUrl(baseUrlOrFactory),
        apiKey: apiKeyOrObserver as string,
        useIndexPhp,
      };
      this.responseObserver = typeof useIndexPhpOrObserver === 'function'
        ? useIndexPhpOrObserver
        : responseObserver;
    } else {
      this.credentialFactory = baseUrlOrFactory;
      this.responseObserver = apiKeyOrObserver as ResponseObserver | undefined;
    }
  }

  // ---------------------------------------------------------------------------
  // Private helpers
  // ---------------------------------------------------------------------------

  /** Credentials of the current call: the caller's key from the request context (HTTP), else the default key. */
  private async getCredentials(): Promise<ResolvedCredentials> {
    if (!this.defaults) {
      const { baseUrl, apiKey, useIndexPhp = false } = await this.credentialFactory!();
      this.defaults = { baseUrl: normalizeBaseUrl(baseUrl), apiKey, useIndexPhp };
    }

    const apiKey = requestContext.getStore()?.apiKey || this.defaults.apiKey;
    if (!apiKey) {
      throw new Error(
        'Missing MantisBT API key. Set MANTIS_API_KEY in the environment or provide it in your HTTP request.'
      );
    }
    // fetch would reject such a key with a message that quotes it (#9084)
    if (/[^\t\x20-\x7e\x80-\xff]/.test(apiKey)) {
      throw new Error(
        'The MantisBT API key contains characters that are not allowed, such as a line break or a typographic character. ' +
        'Copy the token from MantisBT again and check MANTIS_API_KEY.'
      );
    }
    return { ...this.defaults, apiKey };
  }

  async getBaseUrl(): Promise<string> {
    return (await this.getCredentials()).baseUrl;
  }

  private async buildUrl(path: string, params?: Record<string, string | number | boolean | undefined>): Promise<string> {
    const { baseUrl, useIndexPhp } = await this.getCredentials();
    const restPrefix = useIndexPhp ? '/api/rest/index.php/' : '/api/rest/';
    const url = new URL(`${baseUrl}${restPrefix}${path}`);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  /**
   * True once a response has reported a MantisBT version of at least `min`.
   * False while no version is known yet, so callers fall back to behaviour
   * that also works on older servers.
   */
  serverVersionAtLeast(min: [number, number, number]): boolean {
    return this.serverVersion !== null && compareVersions(this.serverVersion, min) >= 0;
  }

  private async headers(bearer: boolean): Promise<Record<string, string>> {
    const { apiKey } = await this.getCredentials();
    return {
      'Authorization': bearer ? `Bearer ${apiKey}` : apiKey,
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    };
  }

  /**
   * Sends one request with the current auth scheme and learns the scheme from
   * the X-Mantis-Version header, which MantisBT sets on error responses too.
   * A bare token rejected with 401 by a 2.29+ server is retried once with
   * Bearer, so the client keeps working once MantisBT drops the bare form.
   * A 401 changed nothing on the server, so resending is safe.
   */
  private async request(
    method: string,
    path: string,
    params?: Record<string, string | number | boolean | undefined>,
    body?: unknown,
  ): Promise<Response> {
    const url = await this.buildUrl(path, params);
    const payload = body === undefined ? undefined : JSON.stringify(body);

    /** Returns the response and whether a bare token just reached a 2.29+ server. */
    const send = async (bearer: boolean): Promise<[Response, boolean]> => {
      const response = await fetch(url, {
        method,
        headers: await this.headers(bearer),
        body: payload,
        signal: AbortSignal.timeout(MantisClient.TIMEOUT_MS),
      }).catch(rethrowNetworkError);
      const version = parseVersion(response.headers.get('X-Mantis-Version') ?? '');
      if (version) this.serverVersion = version;
      const outdatedBare = !bearer && this.serverVersionAtLeast(BEARER_MIN_VERSION);
      // Our own outdated bare token triggers a known deprecation — expected, not news.
      if (!outdatedBare) logDeprecationOnce(response);
      return [response, outdatedBare];
    };

    const [response, outdatedBare] = await send(this.serverVersionAtLeast(BEARER_MIN_VERSION));
    return response.status === 401 && outdatedBare ? (await send(true))[0] : response;
  }

  private async handleResponse<T>(response: Response): Promise<T> {
    if (response.ok) {
      this.responseObserver?.(response);
      // Some DELETE endpoints return 204 No Content
      if (response.status === 204) {
        return undefined as T;
      }
      const text = await response.text().catch(rethrowNetworkError);
      if (!text) return undefined as T;
      try {
        return JSON.parse(text) as T;
      } catch {
        // The parser quotes the text, which may be any page of that host
        throw new Error(
          'MantisBT answered with no JSON, probably a web page. Check that MANTIS_BASE_URL is the address of the ' +
          'MantisBT installation; without URL rewriting, set MANTIS_USE_INDEX_PHP=true.'
        );
      }
    }

    let message = response.statusText;
    try {
      const body = await response.text();
      if (body) {
        const parsed = JSON.parse(body) as { message?: string };
        if (parsed.message) message = parsed.message;
        else message = body;
      }
    } catch {
      // ignore parse errors — keep statusText as message
    }

    throw new MantisApiError(response.status, message);
  }

  // ---------------------------------------------------------------------------
  // Public API methods
  // ---------------------------------------------------------------------------

  private static readonly TIMEOUT_MS = 30_000;

  async get<T>(path: string, params?: Record<string, string | number | boolean | undefined>): Promise<T> {
    return this.handleResponse<T>(await this.request('GET', path, params));
  }

  async post<T>(path: string, body: unknown): Promise<T> {
    return this.handleResponse<T>(await this.request('POST', path, undefined, body));
  }

  async patch<T>(path: string, body: unknown): Promise<T> {
    return this.handleResponse<T>(await this.request('PATCH', path, undefined, body));
  }

  async delete<T>(path: string): Promise<T> {
    return this.handleResponse<T>(await this.request('DELETE', path));
  }

  async getVersion(): Promise<string> {
    const response = await this.request('GET', 'users/me');
    if (!response.ok) {
      throw new MantisApiError(response.status, response.statusText);
    }
    return response.headers.get('X-Mantis-Version') ?? 'unknown';
  }

  /**
   * How MantisBT authenticated the current credentials, read from the
   * X-Mantis-LoginMethod header of GET users/me ("api-token", "anonymous", …).
   * Null when MantisBT rejected the credentials (401/403); any other failure
   * throws, since it says nothing about the key. Needed because MantisBT does
   * not reject an unknown token while anonymous login is enabled: it serves
   * the request as the anonymous account instead.
   */
  async getLoginMethod(): Promise<string | null> {
    const response = await this.request('GET', 'users/me');
    if (response.status === 401 || response.status === 403) return null;
    if (!response.ok) throw new MantisApiError(response.status, response.statusText);
    return response.headers.get('X-Mantis-LoginMethod');
  }
}
