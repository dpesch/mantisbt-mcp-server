import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MantisClient } from '../client.js';
import type { MantisIdName } from '../types.js';
import { firstIssue, type IssueEnvelope } from '../issue-envelope.js';
import { getVersionHint } from '../version-hint.js';
import { deprecationNote } from '../deprecation.js';
import { messageOf, runEach } from '../step-report.js';

function errorText(msg: string): string {
  const vh = getVersionHint();
  vh?.triggerLatestVersionFetch();
  const hint = vh?.getUpdateHint();
  return hint ? `Error: ${msg}\n\n${hint}` : `Error: ${msg}`;
}

// ---------------------------------------------------------------------------
// Tag helpers
// ---------------------------------------------------------------------------

export const tagRefSchema = z.object({
  id: z.coerce.number().int().positive().optional().describe('Tag ID'),
  name: z.string().min(1).optional().describe('Tag name'),
}).refine(t => t.id !== undefined || t.name !== undefined, {
  message: 'Each tag must have at least an id or a name',
});
export type TagRef = z.infer<typeof tagRefSchema>;

/** Whether both name the same tag, by ID or by name (case-insensitive, as in MantisBT). */
export const isSameTag = (a: TagRef, b: TagRef): boolean =>
  (a.id !== undefined && a.id === b.id)
  || (a.name !== undefined && a.name.toLowerCase() === b.name?.toLowerCase());

const tagsOf = (response: IssueEnvelope | undefined): MantisIdName[] => firstIssue(response)?.tags ?? [];

const attachTags = (client: MantisClient, issueId: number, tags: TagRef[]) =>
  client.post<IssueEnvelope>(`issues/${issueId}/tags`, { tags });

const detachTag = (client: MantisClient, issueId: number, tagId: number) =>
  client.delete<unknown>(`issues/${issueId}/tags/${tagId}`);

export interface TagChanges {
  added?: MantisIdName[];
  removed?: MantisIdName[];
  not_attached?: TagRef[];
  current: MantisIdName[];
}

/**
 * Applies a combined add/remove of tags (update_issue add_tags / remove_tags).
 * Never throws: API errors are returned as `problems`, next to the changes
 * that went through. Uses the tag endpoints, because a PATCH with "tags"
 * replaces the whole list and does not create unknown tags. `knownTags` (e.g.
 * from a preceding field PATCH) skips the GET when only removing.
 */
export async function applyTagChanges(
  client: MantisClient,
  issueId: number,
  add: TagRef[] | undefined,
  remove: TagRef[] | undefined,
  knownTags?: MantisIdName[],
): Promise<{ changes?: TagChanges; problems: string[] }> {
  const result: Omit<TagChanges, 'current'> = {};
  const problems: string[] = [];
  let current = knownTags;

  if (add) {
    try {
      current = tagsOf(await attachTags(client, issueId, add));
      result.added = current.filter(tag => add.some(ref => isSameTag(ref, tag)));
    } catch (error) {
      problems.push(messageOf(error));
    }
  }

  if (remove) {
    try {
      const before = current ?? tagsOf(await client.get<IssueEnvelope>(`issues/${issueId}`, { select: 'id,tags' }));
      const outcome = await runEach(
        before.filter(tag => remove.some(ref => isSameTag(ref, tag))),
        tag => `tag "${tag.name}"`,
        tag => detachTag(client, issueId, tag.id).then(() => tag),
      );
      problems.push(...outcome.problems);
      current = before.filter(tag => !outcome.done.includes(tag));
      result.removed = outcome.done;
      result.not_attached = remove.filter(ref => !before.some(tag => isSameTag(ref, tag)));
    } catch (error) {
      problems.push(messageOf(error));
    }
  }

  // Without a problem there is always something to report, even if nothing had to change
  const succeeded = problems.length === 0 || result.added !== undefined || Boolean(result.removed?.length);
  return { ...(succeeded && { changes: { ...result, current: current ?? [] } }), problems };
}

export function registerTagTools(server: McpServer, client: MantisClient): void {

  // ---------------------------------------------------------------------------
  // attach_tags
  // ---------------------------------------------------------------------------

  server.registerTool(
    'attach_tags',
    {
      title: 'Attach Tags to Issue',
      description: `${deprecationNote('attach_tags', 'update_issue with add_tags')}

Attach one or more tags to a MantisBT issue.

Each tag can be specified either by ID or by name. If a tag name is provided
that does not exist yet, MantisBT will create it automatically (requires
tag_create_threshold permission, default: REPORTER).

Requires tag_attach_threshold permission (default: REPORTER).`,
      inputSchema: z.object({
        issue_id: z.coerce.number().int().positive().describe('Numeric issue ID'),
        tags: z.array(tagRefSchema).min(1).describe('Tags to attach — each entry needs at least id or name'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async ({ issue_id, tags }) => {
      try {
        await attachTags(client, issue_id, tags);
        return {
          content: [{ type: 'text', text: `Tags successfully attached to issue #${issue_id}.` }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    }
  );

  // ---------------------------------------------------------------------------
  // detach_tag
  // ---------------------------------------------------------------------------

  server.registerTool(
    'detach_tag',
    {
      title: 'Detach Tag from Issue',
      description: `${deprecationNote('detach_tag', 'update_issue with remove_tags')}

Remove a tag from a MantisBT issue.

Requires tag_detach_own_threshold (default: REPORTER) for own tags,
or tag_detach_threshold (default: DEVELOPER) for tags attached by others.`,
      inputSchema: z.object({
        issue_id: z.coerce.number().int().positive().describe('Numeric issue ID'),
        tag_id: z.coerce.number().int().positive().describe('Numeric tag ID to remove'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ issue_id, tag_id }) => {
      try {
        await detachTag(client, issue_id, tag_id);
        return {
          content: [{ type: 'text', text: `Tag #${tag_id} successfully removed from issue #${issue_id}.` }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    }
  );
}
