import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { coerceBool } from '../coerce.js';
import { buildIssueViewUrl, MantisApiError, type MantisClient } from '../client.js';
import type { VectorStore } from './store.js';
import type { SearchIndexStatus } from '../types.js';
import type { Embedder } from './embedder.js';
import { SearchSyncService } from './sync.js';
import { getVersionHint } from '../version-hint.js';
import { firstIssue, type IssueEnvelope } from '../issue-envelope.js';
import { deprecationNote } from '../deprecation.js';
import { dateFilterSchema, matchesDateFilter, hasDateFilter, type DateFilter } from '../date-filter.js';
import { extractTerms, highlightText, extractSnippet, hasTermMatch } from './highlight.js';
import { requestContext } from '../context.js';

/**
 * The index is built with MANTIS_API_KEY and shared per server instance; a
 * caller's own key must neither search it nor see its status.
 */
function sharedSearchAllowed(): boolean {
  return !requestContext.getStore()?.apiKey;
}

function assertSharedSearchAllowed(): void {
  if (!sharedSearchAllowed()) {
    throw new Error(
      'Semantic search is disabled for per-user API keys because the search index is shared per server instance.'
    );
  }
}

function buildHighlights(
  summary: string | undefined,
  description: string | undefined,
  terms: string[],
): Record<string, string> | null {
  const h: Record<string, string> = {};
  if (summary) {
    const highlighted = highlightText(summary, terms);
    if (highlighted !== summary) h['summary'] = highlighted;
  }
  if (description && hasTermMatch(description, terms)) {
    h['description'] = extractSnippet(description, terms);
  }
  return Object.keys(h).length > 0 ? h : null;
}

function errorText(msg: string): string {
  const vh = getVersionHint();
  vh?.triggerLatestVersionFetch();
  const hint = vh?.getUpdateHint();
  return hint ? `Error: ${msg}\n\n${hint}` : `Error: ${msg}`;
}

// ---------------------------------------------------------------------------
// registerSearchTools
// ---------------------------------------------------------------------------

/** Fill level of the search index (shared by get_metadata and get_search_index_status). */
export async function getSearchIndexStatus(store: VectorStore): Promise<SearchIndexStatus> {
  const [indexed, lastSyncedAt, total] = await Promise.all([
    store.count(),
    store.getLastSyncedAt(),
    store.getLastKnownTotal(),
  ]);
  const percent = total !== null ? (total > 0 ? Math.round((indexed / total) * 100) : 0) : null;
  const summary = total !== null ? `${indexed}/${total} (${percent} %)` : `${indexed}/? (total unknown)`;
  return { summary, indexed, total, percent, last_synced_at: lastSyncedAt };
}

/**
 * Status provider for get_metadata: the index status, or undefined for a
 * caller's own key (see sharedSearchAllowed).
 */
export function sharedSearchIndexStatus(store: VectorStore): () => Promise<SearchIndexStatus | undefined> {
  return async () => (sharedSearchAllowed() ? getSearchIndexStatus(store) : undefined);
}

/** API answers that mean the issue is not (or no longer) visible to this account. */
const HIDDEN_ISSUE_STATUSES = new Set([401, 403, 404]);

export function registerSearchTools(
  server: McpServer,
  client: MantisClient,
  store: VectorStore,
  embedder: Embedder,
  lockDir?: string,
): void {

  // ---------------------------------------------------------------------------
  // search_issues
  // ---------------------------------------------------------------------------

  server.registerTool(
    'search_issues',
    {
      title: 'Semantic Issue Search',
      description:
        'Search MantisBT issues using natural language. Returns the most relevant issues ' +
        'by combining semantic similarity with keyword matching, so exact terms such as identifiers, ' +
        'error codes or version numbers are found as well. "score" is the semantic similarity; results ' +
        'are ordered by the combined ranking, so a keyword match can precede a higher score. ' +
        'Issues that contain an identifier from the query as a whole (order number, CVE, version, ' +
        'code name such as MANTIS_SEARCH_DIR) are listed before all others, unless the identifier is common. ' +
        'The search index must be populated first via rebuild_search_index.',
      inputSchema: z.object({
        query: z.string().describe('Natural language search query'),
        top_n: z
          .coerce.number()
          .int()
          .positive()
          .max(50)
          .default(10)
          .describe('Number of results to return (default: 10, max: 50)'),
        select: z.string().optional().describe(
          'Comma-separated list of fields to include for each result (e.g. "id,summary,status,handler,priority"). ' +
          'When provided, each matching issue is fetched from MantisBT and enriched with the requested fields. ' +
          'The relevance score is always included. Issues that MantisBT reports as inaccessible or deleted are left out. ' +
          'Without this parameter only id and score are returned.'
        ),
        highlight: z
          .preprocess(coerceBool, z.boolean().default(false))
          .describe(
            'If true, adds a "highlights" field per result with query terms bolded (**term**) ' +
            'in the issue summary and a short description snippet. ' +
            'Note: highlights are keyword-based, not semantic — some results may have no highlighted terms.'
          ),
        ...dateFilterSchema,
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ query, top_n, select, highlight, updated_after, updated_before, created_after, created_before }) => {
      try {
        assertSharedSearchAllowed();
        const count = await store.count();
        if (count === 0) {
          return {
            content: [
              {
                type: 'text',
                text: 'Search index is empty. Run rebuild_search_index first.',
              },
            ],
            isError: true,
          };
        }

        const dateFilter: DateFilter = { updated_after, updated_before, created_after, created_before };
        const filterActive = hasDateFilter(dateFilter);
        const terms = highlight ? extractTerms(query) : [];
        const [queryVector, baseUrl] = await Promise.all([
          embedder.embed(query),
          client.getBaseUrl(),
        ]);
        const results = await store.search(queryVector, top_n, query);

        if (!select) {
          // For filtering or highlighting we need store metadata per result
          if (!filterActive && !terms.length) {
            return {
              content: [{ type: 'text', text: JSON.stringify(
                results.map(({ id, score }) => ({ id, score, view_url: buildIssueViewUrl(baseUrl, id) })),
                null, 2,
              ) }],
            };
          }
          const filtered = await Promise.all(
            results.map(async ({ id, score }) => {
              const item = await store.getItem(id);
              if (filterActive && !matchesDateFilter(item?.metadata ?? {}, dateFilter)) return null;
              const result: Record<string, unknown> = { id, score, view_url: buildIssueViewUrl(baseUrl, id) };
              if (terms.length > 0 && item) {
                const h = buildHighlights(item.metadata.summary, item.metadata.description, terms);
                if (h) result['highlights'] = h;
              }
              return result;
            })
          );
          return {
            content: [{ type: 'text', text: JSON.stringify(filtered.filter(Boolean), null, 2) }],
          };
        }

        const fields = select.split(',').map(f => f.trim()).filter(Boolean);
        const enriched = await Promise.all(
          results.map(async ({ id, score }) => {
            try {
              const issueResult = await client.get<IssueEnvelope>(`issues/${id}`);
              const issue = (firstIssue(issueResult) ?? {}) as Record<string, unknown>;
              if (filterActive && !matchesDateFilter(issue as { updated_at?: string; created_at?: string }, dateFilter)) {
                return null;
              }
              const projected: Record<string, unknown> = { id, score, view_url: buildIssueViewUrl(baseUrl, id) };
              for (const field of fields) {
                if (field !== 'id' && field in issue) {
                  projected[field] = issue[field];
                }
              }
              if (terms.length > 0) {
                const summary = typeof issue['summary'] === 'string' ? issue['summary'] : undefined;
                const description = typeof issue['description'] === 'string' ? issue['description'] : undefined;
                const h = buildHighlights(summary, description, terms);
                if (h) projected['highlights'] = h;
              }
              return projected;
            } catch (error) {
              // Denied or deleted: MantisBT has the final say, so indexed text
              // must not leak through the fallback below (#8617).
              if (error instanceof MantisApiError && HIDDEN_ISSUE_STATUSES.has(error.statusCode)) {
                return null;
              }
              const result: Record<string, unknown> = { id, score, view_url: buildIssueViewUrl(baseUrl, id) };
              if (terms.length > 0) {
                const item = await store.getItem(id);
                if (item) {
                  const h = buildHighlights(item.metadata.summary, item.metadata.description, terms);
                  if (h) result['highlights'] = h;
                }
              }
              return result;
            }
          })
        );

        return {
          content: [{ type: 'text', text: JSON.stringify(enriched.filter(Boolean), null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    },
  );

  // ---------------------------------------------------------------------------
  // get_search_index_status
  // ---------------------------------------------------------------------------

  server.registerTool(
    'get_search_index_status',
    {
      title: 'Search Index Status',
      description:
        `${deprecationNote('get_search_index_status', 'get_metadata')}\n\n` +
        'Returns the current fill level of the semantic search index: how many issues are ' +
        'indexed vs. the total number of issues in MantisBT, plus the timestamp of the last sync.',
      inputSchema: z.object({}),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async () => {
      try {
        assertSharedSearchAllowed();
        return {
          content: [{ type: 'text', text: JSON.stringify(await getSearchIndexStatus(store), null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    },
  );

  // ---------------------------------------------------------------------------
  // rebuild_search_index
  // ---------------------------------------------------------------------------

  server.registerTool(
    'rebuild_search_index',
    {
      title: 'Rebuild Semantic Search Index',
      description:
        'Build or update the semantic search index for MantisBT issues. ' +
        'Use full: true to clear the existing index and rebuild from scratch.',
      inputSchema: z.object({
        project_id: z
          .coerce.number()
          .int()
          .positive()
          .optional()
          .describe('Optional: only index issues from this project'),
        full: z
          .boolean()
          .default(false)
          .describe('If true, clears the existing index and rebuilds from scratch'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ project_id, full }) => {
      try {
        assertSharedSearchAllowed();
        const startMs = Date.now();
        const syncService = new SearchSyncService(client, store, embedder, lockDir);
        const { indexed, skipped, removed, total } = await syncService.sync(project_id, { full });
        const duration_ms = Date.now() - startMs;

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ indexed, skipped, removed, total, duration_ms }, null, 2),
            },
          ],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    },
  );
}
