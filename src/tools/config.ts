import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MantisClient } from '../client.js';
import { MetadataCache } from '../cache.js';
import { ISSUE_ENUM_OPTIONS, MANTIS_CANONICAL_ENUM_NAMES } from '../constants.js';
import { getVersionHint } from '../version-hint.js';
import type { MantisEnumEntry } from '../types.js';
import { deprecationNote } from '../deprecation.js';
import { requestContext } from '../context.js';
import { createKeyedTtlCache } from '../key-cache.js';

// MantisBT config API: enum values may be a pre-parsed array (2.x) or legacy "id:name,..." string
type EnumEntry = { id: number; name: string; label?: string };

function errorText(msg: string): string {
  const vh = getVersionHint();
  vh?.triggerLatestVersionFetch();
  const hint = vh?.getUpdateHint();
  return hint ? `Error: ${msg}\n\n${hint}` : `Error: ${msg}`;
}

// Parse a MantisBT enum string ("10:feature,20:trivial,...") into {id, name}[]
export function parseEnumString(raw: string): Array<{ id: number; name: string }> {
  return raw
    .split(',')
    .map((entry) => {
      const colonIdx = entry.indexOf(':');
      if (colonIdx === -1) return null;
      const id = parseInt(entry.slice(0, colonIdx), 10);
      const name = entry.slice(colonIdx + 1).trim();
      return isNaN(id) ? null : { id, name };
    })
    .filter((e): e is { id: number; name: string } => e !== null);
}

/**
 * Values of MantisBT configuration options, for one project if given. Options
 * the server does not know or does not disclose are missing from the result.
 */
export async function readConfigOptions(client: MantisClient, options: readonly string[], projectId?: number): Promise<Record<string, unknown>> {
  const params: Record<string, string | number | undefined> = { project_id: projectId };
  options.forEach((option, i) => { params[`option[${i}]`] = option; });
  const { configs = [] } = await client.get<{ configs?: Array<{ option: string; value: unknown }> }>('config', params);
  return Object.fromEntries(configs.map(({ option, value }) => [option, value]));
}

/** Statuses reachable from the given one, or undefined when the workflow does not restrict it. */
export function nextStatuses(workflow: unknown, statusId: number | string): Array<{ id: number; name: string }> | undefined {
  const next = (workflow as Record<string, string> | undefined)?.[statusId];
  return next === undefined ? undefined : parseEnumString(next);
}

function resolveCanonicalName(id: number, name: string, canonicalMap: Record<number, string>): string | undefined {
  const canonical = canonicalMap[id];
  return canonical !== undefined && canonical !== name ? canonical : undefined;
}

export async function fetchIssueEnums(
  client: MantisClient,
): Promise<Record<string, MantisEnumEntry[]>> {
  const params: Record<string, string | number | boolean | undefined> = {};
  ISSUE_ENUM_OPTIONS.forEach((opt, i) => {
    params[`option[${i}]`] = opt;
  });

  const result = await client.get<{ configs: Array<{ option: string; value: string | EnumEntry[] }> }>('config', params);
  const configs = result.configs ?? [];

  const keyMap: Record<string, string> = {
    severity_enum_string: 'severity',
    status_enum_string: 'status',
    priority_enum_string: 'priority',
    resolution_enum_string: 'resolution',
    reproducibility_enum_string: 'reproducibility',
  };

  const enums: Record<string, MantisEnumEntry[]> = {};
  for (const { option, value } of configs) {
    const key = keyMap[option];
    if (!key) continue;
    const canonicalMap = MANTIS_CANONICAL_ENUM_NAMES[key] ?? {};
    if (typeof value === 'string') {
      enums[key] = parseEnumString(value).map(({ id, name }) => {
        const entry: MantisEnumEntry = { id, name };
        const canonical_name = resolveCanonicalName(id, name, canonicalMap);
        if (canonical_name !== undefined) entry.canonical_name = canonical_name;
        return entry;
      });
    } else if (Array.isArray(value)) {
      enums[key] = value.map(({ id, name, label }) => {
        const entry: MantisEnumEntry = { id, name };
        if (label && label !== name) entry.label = label;
        const canonical_name = resolveCanonicalName(id, name, canonicalMap);
        if (canonical_name !== undefined) entry.canonical_name = canonical_name;
        return entry;
      });
    }
  }

  return enums;
}

/** One entry per caller key: the labels depend on the language of the account behind it. */
const enumDataCache = createKeyedTtlCache<Record<string, MantisEnumEntry[]>>();

export async function fetchIssueEnumsWithCache(
  client: MantisClient,
): Promise<Record<string, MantisEnumEntry[]>> {
  const apiKey = requestContext.getStore()?.apiKey;
  const hit = enumDataCache.get(apiKey);
  if (hit) return hit;

  const data = await fetchIssueEnums(client);
  enumDataCache.set(apiKey, data);
  return data;
}

/** Resets the in-memory enum cache. Intended for use in tests. */
export function clearIssueEnumCache(): void {
  enumDataCache.clear();
}

export function registerConfigTools(server: McpServer, client: MantisClient, cache: MetadataCache): void {

  // ---------------------------------------------------------------------------
  // get_config
  // ---------------------------------------------------------------------------

  server.registerTool(
    'get_config',
    {
      title: 'Get MantisBT Configuration',
      description: `Retrieve one or more MantisBT configuration options.

Common option names:
- "status_enum_string" — issue status values and their IDs
- "priority_enum_string" — priority values
- "severity_enum_string" — severity values
- "resolution_enum_string" — resolution values
- "reproducibility_enum_string" — reproducibility values
- "view_state_enum_string" — view state values
- "access_levels_enum_string" — access level values`,
      inputSchema: z.object({
        options: z.array(z.string()).min(1).describe('Array of configuration option names to retrieve'),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ options }) => {
      try {
        const params: Record<string, string | number | boolean | undefined> = {};
        options.forEach((opt, i) => {
          params[`option[${i}]`] = opt;
        });
        const result = await client.get<unknown>('config', params);
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    }
  );

  // ---------------------------------------------------------------------------
  // get_issue_enums
  // ---------------------------------------------------------------------------

  server.registerTool(
    'get_issue_enums',
    {
      title: 'Get Issue Enum Values',
      description: `${deprecationNote('get_issue_enums', 'get_issue_schema')}

Return valid ID, name, and (if available) localized label for all issue enum fields.

Use this tool before creating or updating issues to look up the correct value
for severity, status, priority, resolution, or reproducibility.

Example response (English installation):
{
  "severity":         [{"id": 10, "name": "feature"}, {"id": 50, "name": "minor"}, ...],
  "status":           [{"id": 10, "name": "new"}, {"id": 20, "name": "feedback"}, ...],
  "priority":         [{"id": 10, "name": "none"}, {"id": 30, "name": "normal"}, ...],
  "resolution":       [{"id": 10, "name": "open"}, {"id": 20, "name": "fixed"}, ...],
  "reproducibility":  [{"id": 10, "name": "always"}, {"id": 70, "name": "have not tried"}, ...]
}

Example response (localized installation, e.g. German):
{
  "status": [
    {"id": 10, "name": "new",      "label": "Neu"},
    {"id": 20, "name": "feedback", "label": "Feedback"},
    {"id": 30, "name": "acknowledged", "label": "Bestätigt"},
    ...
  ],
  ...
}

Fields:
- "id"             — numeric ID accepted by the API
- "name"           — localized or canonical name from the MantisBT database
- "label"          — UI display label (only present when it differs from "name")
- "canonical_name" — English canonical name (only present on localized installs)

For create_issue (severity, priority, reproducibility): pass the canonical English name, the
localized "name", or the "label" — all are accepted. The server resolves them to the correct ID.

For update_issue: pass either "id" or "name" in the field reference object.

Note: on some installations enum values are customized at the database level. In that case "name"
itself may be localized (e.g. "kleinerer Fehler" instead of "minor") and no "label" will be present
because there is no separate English original.`,
      inputSchema: z.object({}),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async () => {
      try {
        const enums = await fetchIssueEnums(client);
        return {
          content: [{ type: 'text', text: JSON.stringify(enums, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    }
  );

  // ---------------------------------------------------------------------------
  // list_languages
  // ---------------------------------------------------------------------------

  server.registerTool(
    'list_languages',
    {
      title: 'List Supported Languages',
      description: `${deprecationNote('list_languages', 'get_current_user (field "language")')}

Despite its name, MantisBT's GET /lang returns only the language of the current user ({ strings, language }), not a list of all languages.`,
      inputSchema: z.object({}),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async () => {
      try {
        const result = await client.get<unknown>('lang');
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    }
  );

  // ---------------------------------------------------------------------------
  // list_tags
  // ---------------------------------------------------------------------------

  server.registerTool(
    'list_tags',
    {
      title: 'List Tags',
      description: `List all tags defined in the MantisBT installation.

The MantisBT REST API exposes a GET /tags endpoint on some installations.
If that endpoint is not available, this tool falls back to the local metadata
cache populated by get_metadata.`,
      inputSchema: z.object({
        page: z.coerce.number().int().positive().default(1).describe('Page number (default: 1)'),
        page_size: z.coerce.number().int().min(1).max(200).default(50).describe('Tags per page (default: 50)'),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ page, page_size }) => {
      try {
        const result = await client.get<unknown>('tags', { page, page_size });
        return {
          content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        if (msg.includes('404')) {
          // GET /tags endpoint not available — fall back to metadata cache
          const metadata = await cache.load();
          if (metadata && Array.isArray(metadata.tags) && metadata.tags.length > 0) {
            const start = (page - 1) * page_size;
            const paginated = metadata.tags.slice(start, start + page_size);
            return {
              content: [{
                type: 'text',
                text: JSON.stringify({ tags: paginated, source: 'cache' }, null, 2),
              }],
            };
          }
          return {
            content: [{
              type: 'text',
              text: `Error: ${msg}\n\nThe GET /tags endpoint is not available in this MantisBT installation. No cached tags found either — run get_metadata with refresh: true to populate the cache if your installation provides this endpoint.`,
            }],
            isError: true,
          };
        }
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    }
  );
}
