import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeBaseUrl, usesIndexPhpEntryPoint } from './client.js';
import { parseToolsets, type Toolset } from './toolsets.js';

// ---------------------------------------------------------------------------
// Config shape
// ---------------------------------------------------------------------------

export type HttpAuthMode = 'token' | 'mantis-key';

export interface SearchConfig {
  enabled: boolean;
  backend: 'vectra' | 'sqlite-vec';
  dir: string;
  modelName: string;
  numThreads: number;
}

/**
 * Values that only exist once MantisBT credentials are configured. useIndexPhp
 * belongs here because it is partly derived from MANTIS_BASE_URL — it cannot be
 * answered before the base URL is known.
 */
export interface ConnectionConfig {
  baseUrl: string;
  apiKey: string;
  useIndexPhp: boolean;
}

/**
 * Values readable at server startup without any credentials, so the MCP
 * transport can connect and answer tools/list on an unconfigured install.
 */
export interface StartupConfig {
  cacheDir: string;
  /** Root cache directory before per-instance subdirectories (used for per-user HTTP cache isolation). */
  cacheRootDir: string;
  cacheTtl: number;
  uploadDir?: string;
  httpHost: string;
  httpPort: number;
  httpToken?: string;
  httpAuthMode: HttpAuthMode;
  /** MCP_HTTP_MAX_BODY_SIZE as given; parsed by runHttp (parseMaxBodySize). */
  httpMaxBodySize?: string;
  search: SearchConfig;
  testEnvironment: boolean;
  /** Active tool groups (MANTIS_TOOLSETS); all groups when unset. */
  toolsets: ReadonlySet<Toolset>;
  /** Hide tools with destructiveHint (MANTIS_DISABLE_DESTRUCTIVE=true). */
  disableDestructive: boolean;
  /** Offer create_project (MANTIS_CREATE_PROJECT=true); off by default. */
  createProject: boolean;
  /** update_issue adjusts status and resolution like the web interface (off: MANTIS_STATUS_AUTOMATION=false). */
  statusAutomation: boolean;
}

export type MantisConfig = ConnectionConfig & StartupConfig;

// ---------------------------------------------------------------------------
// .env.local loader
// ---------------------------------------------------------------------------

let cachedDotEnvLocal: Promise<void> | null = null;

/**
 * Loads .env.local at most once per process. Both getStartupConfig() and
 * getConfig() need it, and the HTTP transport calls them on separate paths —
 * without memoising, the file is read twice on every startup. Caching the
 * promise (not a boolean) also makes concurrent callers share one read.
 */
function loadDotEnvLocal(): Promise<void> {
  if (!cachedDotEnvLocal) cachedDotEnvLocal = readDotEnvLocal().then(trimCredentials);
  return cachedDotEnvLocal;
}

/** Drops whitespace pasted around the credentials, so every reader of these variables sees one value. */
function trimCredentials(): void {
  for (const name of ['MANTIS_BASE_URL', 'MANTIS_API_KEY']) {
    if (process.env[name] !== undefined) process.env[name] = process.env[name].trim();
  }
}

async function readDotEnvLocal(): Promise<void> {
  try {
    const envPath = join(dirname(fileURLToPath(import.meta.url)), '..', '.env.local');
    const content = await readFile(envPath, 'utf-8');
    for (const line of content.split('\n')) {
      const match = line.match(/^([^#=\s][^=]*)=(.*)/);
      if (match) {
        const key = match[1]!.trim();
        const value = match[2]!.trim().replace(/^["']|["']$/g, '');
        if (!process.env[key]?.trim()) process.env[key] = value;
      }
    }
  } catch {
    // .env.local not present — use environment variables directly
  }
}

// ---------------------------------------------------------------------------
// Non-credential config (safe to read at startup without credentials)
// ---------------------------------------------------------------------------

export const DEFAULT_SEARCH_MODEL = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';

/**
 * Subdirectory of the cache and search directories for one MantisBT instance
 * and account (#8625), so configurations sharing a directory never read each
 * other's data. The host keeps it recognisable; the hash covers URL and API
 * key, never the key itself. Without credentials: an empty folder of its own.
 */
/** Matches every name instanceDirName() builds from credentials: `<host>-<hash16>` or `<hash16>`. */
export const INSTANCE_DIR_NAME = /^(?:[a-z0-9.-]+-)?[0-9a-f]{16}$/i;

export function instanceDirName(baseUrl: string | undefined, apiKey: string | undefined): string {
  if (!baseUrl || !apiKey) return 'unconfigured';
  const url = normalizeBaseUrl(baseUrl);
  const hash = createHash('sha256').update(`${url}\n${apiKey}`).digest('hex').slice(0, 16);
  // The regex also drops the [ ] : of IPv6 hosts, not allowed in Windows paths.
  const host = URL.canParse(url) ? new URL(url).hostname.replace(/[^a-z0-9.-]/gi, '') : '';
  return host ? `${host}-${hash}` : hash;
}

export function parseHttpAuthMode(raw: string | undefined): HttpAuthMode {
  if (raw === undefined || raw.trim() === '') return 'token';
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'token' || normalized === 'mantis-key') return normalized;
  throw new Error(
    `Invalid MCP_HTTP_AUTH_MODE="${raw}". Expected "token" (default) or "mantis-key".`
  );
}

function readNonCredentialConfig(): StartupConfig {
  const defaultCacheDir = join(homedir(), '.cache', 'mantisbt-mcp');
  const cacheRootDir = process.env.MANTIS_CACHE_DIR ?? defaultCacheDir;
  const instance = instanceDirName(process.env.MANTIS_BASE_URL, process.env.MANTIS_API_KEY);
  const cacheDir = join(cacheRootDir, instance);
  const cacheTtl = process.env.MANTIS_CACHE_TTL
    ? parseInt(process.env.MANTIS_CACHE_TTL, 10)
    : 3600;

  const searchEnabled = process.env.MANTIS_SEARCH_ENABLED === 'true';
  const searchBackendRaw = process.env.MANTIS_SEARCH_BACKEND ?? 'vectra';
  if (searchBackendRaw !== 'vectra' && searchBackendRaw !== 'sqlite-vec') {
    process.stderr.write(`[mantisbt-config] Unknown MANTIS_SEARCH_BACKEND="${searchBackendRaw}", falling back to "vectra"\n`);
  }
  const searchBackend: 'vectra' | 'sqlite-vec' =
    searchBackendRaw === 'sqlite-vec' ? 'sqlite-vec' : 'vectra';
  const searchDir = process.env.MANTIS_SEARCH_DIR
    ? join(process.env.MANTIS_SEARCH_DIR, instance)
    : join(cacheDir, 'search');
  const searchModelName = process.env.MANTIS_SEARCH_MODEL ?? DEFAULT_SEARCH_MODEL;
  const searchNumThreads = Math.max(1, parseInt(process.env.MANTIS_SEARCH_THREADS ?? '', 10) || 1);

  return {
    cacheDir,
    cacheRootDir,
    cacheTtl,
    uploadDir: process.env.MANTIS_UPLOAD_DIR,
    httpHost: process.env.MCP_HTTP_HOST ?? '127.0.0.1',
    httpPort: parseInt(process.env.PORT ?? '3000', 10),
    httpToken: process.env.MCP_HTTP_TOKEN,
    httpAuthMode: parseHttpAuthMode(process.env.MCP_HTTP_AUTH_MODE),
    httpMaxBodySize: process.env.MCP_HTTP_MAX_BODY_SIZE,
    search: {
      enabled: searchEnabled,
      backend: searchBackend,
      dir: searchDir,
      modelName: searchModelName,
      numThreads: searchNumThreads,
    },
    testEnvironment: process.env.MCP_TEST_ENVIRONMENT === 'true',
    toolsets: parseToolsets(process.env.MANTIS_TOOLSETS),
    disableDestructive: process.env.MANTIS_DISABLE_DESTRUCTIVE === 'true',
    createProject: process.env.MANTIS_CREATE_PROJECT === 'true',
    statusAutomation: process.env.MANTIS_STATUS_AUTOMATION !== 'false',
  };
}

/** Rejects an unusable MANTIS_BASE_URL without quoting it: the value may hold credentials. */
function assertValidBaseUrl(baseUrl: string): void {
  if (!/^https?:\/\//i.test(baseUrl) || !URL.canParse(baseUrl)) {
    throw new Error(
      'Invalid MantisBT configuration: MANTIS_BASE_URL is not a valid URL. ' +
      'It has to start with https:// or http://, e.g. https://mantis.example.com.'
    );
  }
  const { username, password } = new URL(baseUrl);
  if (username || password) {
    throw new Error('Invalid MantisBT configuration: MANTIS_BASE_URL must not contain a user name or password.');
  }
}

/**
 * Resolves index.php routing from MANTIS_USE_INDEX_PHP and the shape of
 * MANTIS_BASE_URL. An explicitly set env var always wins; the URL suffix is
 * only consulted when the user said nothing, so copying the full REST URL
 * from a MantisBT installation without URL rewriting just works. A base URL
 * that contradicts an explicit "false" is reported on stderr — silently
 * ignoring it would look like a broken server, not a misconfiguration.
 */
function resolveUseIndexPhp(rawBaseUrl: string): boolean {
  const explicit = process.env.MANTIS_USE_INDEX_PHP;
  const urlImpliesIndexPhp = usesIndexPhpEntryPoint(rawBaseUrl);

  if (explicit === undefined || explicit.trim() === '') return urlImpliesIndexPhp;

  const enabled = explicit === 'true';
  if (urlImpliesIndexPhp && !enabled) {
    process.stderr.write(
      `[mantisbt-config] MANTIS_BASE_URL ends with /api/rest/index.php, but MANTIS_USE_INDEX_PHP="${explicit}" — ` +
      `using plain /api/rest/ routing as configured. Unset MANTIS_USE_INDEX_PHP to route through index.php.\n`
    );
  }
  return enabled;
}

/**
 * Returns all non-credential config values. Never throws, even when
 * MANTIS_BASE_URL / MANTIS_API_KEY are absent. Use this at server startup
 * so the MCP transport can connect and respond to tools/list without
 * requiring credentials to be configured. The credentials, when present,
 * still pick the instance subdirectory of the cache and search paths.
 */
export async function getStartupConfig(): Promise<StartupConfig> {
  await loadDotEnvLocal();
  return readNonCredentialConfig();
}

/**
 * Enforces authentication for the HTTP transport. Without a token, every tool
 * (including writes like create_issue, delete_issue and upload_file) would be
 * reachable unauthenticated by any process that can reach the port. Aborts
 * startup when the token is missing or blank so HTTP mode is never exposed open.
 * In mantis-key mode, where each caller's key is the gate, it only warns about a
 * token left over from token mode.
 */
export function assertHttpAuthConfigured(
  httpToken: string | undefined,
  httpAuthMode: HttpAuthMode = 'token',
): void {
  const tokenSet = httpToken !== undefined && httpToken.trim() !== '';
  if (httpAuthMode === 'mantis-key') {
    if (tokenSet) {
      process.stderr.write(
        '[mantisbt-config] Warning: MCP_HTTP_TOKEN is set but has no effect with MCP_HTTP_AUTH_MODE=mantis-key; ' +
        'clients still sending it as Bearer pass it on to MantisBT as a key. ' +
        'Remove MCP_HTTP_TOKEN, or use MCP_HTTP_AUTH_MODE=token.\n'
      );
    }
    return;
  }
  if (!tokenSet) {
    throw new Error(
      'HTTP transport requires authentication: set MCP_HTTP_TOKEN to a secret value.\n' +
      'Without it, all tools would be exposed unauthenticated. ' +
      'Set MCP_HTTP_AUTH_MODE=mantis-key for per-user MantisBT key auth, or use stdio transport.'
    );
  }
}

// ---------------------------------------------------------------------------
// Full config (credentials required)
// ---------------------------------------------------------------------------

let cachedConfig: MantisConfig | null = null;

export async function getConfig(): Promise<MantisConfig> {
  if (cachedConfig) return cachedConfig;

  await loadDotEnvLocal();

  const baseUrl = process.env.MANTIS_BASE_URL ?? '';
  const apiKey = process.env.MANTIS_API_KEY ?? '';

  const missing: string[] = [];
  if (!baseUrl) missing.push('MANTIS_BASE_URL');
  if (!apiKey && process.env.TRANSPORT !== 'http') {
    missing.push('MANTIS_API_KEY');
  }

  if (missing.length > 0) {
    throw new Error(
      `Missing required MantisBT configuration: ${missing.join(', ')}.\n` +
      `Set the environment variable${missing.length > 1 ? 's' : ''} ${missing.join(' and ')}.`
    );
  }
  assertValidBaseUrl(baseUrl);

  cachedConfig = {
    baseUrl: normalizeBaseUrl(baseUrl),
    apiKey,
    useIndexPhp: resolveUseIndexPhp(baseUrl),
    ...readNonCredentialConfig(),
  };

  return cachedConfig;
}
