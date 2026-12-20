import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MantisClient, buildNoteViewUrl } from '../client.js';
import type { MantisNote } from '../types.js';
import { getVersionHint } from '../version-hint.js';
import { firstIssue, type IssueEnvelope } from '../issue-envelope.js';
import { deprecationNote } from '../deprecation.js';
import { enrichIssue } from '../issue-enrich.js';
import { createFileInputReader, fileInputFields, fileToolErrorText, type MantisFile } from '../file-input.js';

function errorText(msg: string): string {
  const vh = getVersionHint();
  vh?.triggerLatestVersionFetch();
  const hint = vh?.getUpdateHint();
  return hint ? `Error: ${msg}\n\n${hint}` : `Error: ${msg}`;
}

// Shared with update_issue (note parameter) — posts a note and returns it enriched with view_url.
// Files sent along are attached to the note itself, not only to the issue (#9079).
export async function postNote(
  client: MantisClient,
  issueId: number,
  text: string,
  viewState: 'public' | 'private',
  files: MantisFile[] = [],
): Promise<MantisNote> {
  const body = {
    text,
    view_state: { name: viewState },
    ...(files.length > 0 && { files }),
  };
  const [result, baseUrl] = await Promise.all([
    client.post<{ note: MantisNote }>(`issues/${issueId}/notes`, body),
    client.getBaseUrl(),
  ]);
  const note = result.note ?? (result as unknown as MantisNote);
  return { ...note, view_url: buildNoteViewUrl(baseUrl, issueId, note.id) };
}

// ---------------------------------------------------------------------------
// Note edits via PATCH /issues/{id} (update_issue fields.notes)
// ---------------------------------------------------------------------------

// Edit of an existing note. Without id MantisBT would create a new note, so
// id is required here.
const noteEdit = z.object({
  id: z.coerce.number().int().positive().describe('ID of the note to edit (from get_issue)'),
  text: z.string().min(1).optional().describe('New note text'),
  view_state: z.enum(['public', 'private']).optional().describe('New visibility; omitted = keep the current one'),
}).strict().refine(e => e.text !== undefined || e.view_state !== undefined, { message: "A note edit needs 'text' or 'view_state'" });

export type NoteEdit = z.infer<typeof noteEdit>;

/** Schema of update_issue fields.notes. */
export const noteEditsSchema = z.array(noteEdit).min(1).superRefine((edits, ctx) => {
  // Linear on purpose: this runs before any access check (#8622).
  const seen = new Set<number>();
  const twice = new Set<number>();
  for (const { id } of edits) {
    if (seen.has(id)) twice.add(id);
    else seen.add(id);
  }
  if (twice.size > 0) ctx.addIssue({ code: 'custom', message: `Note ${[...twice].join(', ')} listed more than once` });
});

/** A note edit as sent to MantisBT — view_state is always set. */
export interface NotePatch {
  id: number;
  text?: string;
  view_state: { name: string };
}

/**
 * Turns note edits into the PATCH payload. MantisBT has no REST route for
 * editing a note, but PATCH /issues/{id} edits notes by id. The current notes
 * are read first: unknown IDs throw before anything is written, and a
 * missing view_state is filled with the note's current one, so an edit keeps
 * the note's visibility unless the caller changes it.
 */
export async function prepareNoteEdits(
  client: MantisClient,
  issueId: number,
  edits: NoteEdit[],
): Promise<NotePatch[]> {
  const result = await client.get<IssueEnvelope>(`issues/${issueId}`, { select: 'id,notes' });
  const current = new Map((firstIssue(result)?.notes ?? []).map(n => [n.id, n]));
  const unknown = edits.filter(e => !current.has(e.id)).map(e => e.id);
  if (unknown.length > 0) {
    throw new Error(`Note(s) ${unknown.join(', ')} do not belong to issue ${issueId} or are not visible to you — use get_issue to look up note IDs.`);
  }
  return edits.map(({ id, text, view_state }) => ({
    id,
    ...(text !== undefined && { text }),
    view_state: { name: view_state ?? current.get(id)!.view_state?.name ?? 'public' },
  }));
}

const normalizeText = (text: string): string => text.replace(/\r\n/g, '\n').trim();

/** Compares the notes in the PATCH response with the edits; returns one message per edit MantisBT did not apply. */
export function verifyNoteEdits(edits: NotePatch[], notes: MantisNote[] | undefined): string[] {
  const byId = new Map((notes ?? []).map(n => [n.id, n]));
  return edits.flatMap(edit => {
    const note = byId.get(edit.id);
    if (!note) return [`note ${edit.id} is missing from the updated issue`];
    const problems: string[] = [];
    if (edit.text !== undefined && normalizeText(note.text) !== normalizeText(edit.text)) {
      problems.push(`the text of note ${edit.id} was not changed`);
    }
    if (note.view_state?.name !== edit.view_state.name) {
      problems.push(`note ${edit.id} is ${note.view_state?.name ?? 'unknown'} instead of ${edit.view_state.name}`);
    }
    return problems;
  });
}

export interface NoteToolOptions {
  /** search_issues is registered, so descriptions may point to it (#9074). */
  searchAvailable?: boolean;
  /** MANTIS_UPLOAD_DIR and transport: the file_path rules for files on add_note, as for upload_file. */
  uploadDir?: string;
  transport?: 'stdio' | 'http';
}

export function registerNoteTools(server: McpServer, client: MantisClient, options: NoteToolOptions = {}): void {
  const { searchAvailable = false } = options;
  const readFileInput = createFileInputReader(options.uploadDir, options.transport);

  // ---------------------------------------------------------------------------
  // list_notes
  // ---------------------------------------------------------------------------

  server.registerTool(
    'list_notes',
    {
      title: 'List Issue Notes',
      description: `${deprecationNote('list_notes', 'get_issue with select: "notes"')}

List all notes (comments) attached to a MantisBT issue.`,
      inputSchema: z.object({
        issue_id: z.coerce.number().int().positive().describe('Numeric issue ID'),
      }),
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
      },
    },
    async ({ issue_id }) => {
      try {
        const [result, baseUrl] = await Promise.all([
          client.get<IssueEnvelope>(`issues/${issue_id}`, { select: 'id,notes' }),
          client.getBaseUrl(),
        ]);
        const issue = firstIssue(result);
        const notes = (issue && enrichIssue(issue, baseUrl, issue_id).notes) ?? [];
        return {
          content: [{ type: 'text', text: JSON.stringify(notes, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    }
  );

  // ---------------------------------------------------------------------------
  // add_note
  // ---------------------------------------------------------------------------

  server.registerTool(
    'add_note',
    {
      title: 'Add Note to Issue',
      description: `Add a note (comment) to an existing MantisBT issue. Returns the created note object including id, created_at, reporter, text, view_state, and a view_url linking directly to the note in the MantisBT web UI.

Full UTF-8 text is supported. Markdown syntax is stored as-is — rendering depends on the MantisBT instance's configured text renderer.

Use view_state="private" to restrict the note to users with reporter-level access or higher; public notes are visible to all users who can view the issue.

Use files to attach screenshots, logs or other files to the note itself — MantisBT then shows them under the note instead of only in the issue's file list. Each entry takes file_path (preferred, a local file) or content (Base64) + filename; content_type is optional. file_path is disabled over the HTTP transport unless MANTIS_UPLOAD_DIR is set, and always for requests with the caller's own MantisBT API key. The response then lists their names in attached_files. MantisBT refuses files when the user may not upload files or when the note needs moderation.

Prerequisites: obtain issue_id from ${searchAvailable ? 'list_issues, get_issue, or search_issues' : 'list_issues or get_issue'}.`,
      inputSchema: z.object({
        issue_id: z.coerce.number().int().positive().describe('Numeric issue ID — use list_issues or get_issue to obtain issue IDs'),
        text: z.string().min(1).describe('Note text (minimum 1 character). Full UTF-8 including emoji is supported. Markdown is stored as-is.'),
        view_state: z.enum(['public', 'private']).default('public').describe('Visibility of the note: "public" (visible to all, default) or "private" (visible only to users with sufficient access level).'),
        files: z.array(z.object(fileInputFields)).min(1).max(10).optional().describe('Files to attach to the note (at most 10): each with file_path, or content (Base64) + filename; content_type optional'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async ({ issue_id, text, view_state, files }) => {
      try {
        // Read every file before the note is posted, so a bad entry adds nothing.
        const mantisFiles = await Promise.all((files ?? []).map(readFileInput));
        const note = await postNote(client, issue_id, text, view_state, mantisFiles);
        const output = mantisFiles.length > 0 ? { ...note, attached_files: mantisFiles.map(f => f.name) } : note;
        return {
          content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
        };
      } catch (error) {
        return { content: [{ type: 'text', text: fileToolErrorText(error, errorText) }], isError: true };
      }
    }
  );

  // ---------------------------------------------------------------------------
  // delete_note
  // ---------------------------------------------------------------------------

  server.registerTool(
    'delete_note',
    {
      title: 'Delete Note',
      description: `Permanently delete a note from a MantisBT issue. This action is irreversible — deleted notes cannot be recovered.

Returns a plain-text confirmation message on success. Returns an error if the note does not exist or the current user lacks permission to delete it (MantisBT enforces access control: users can typically only delete their own notes unless they have manager-level access or higher).

Prerequisites: obtain note_id from get_issue (notes[].id).`,
      inputSchema: z.object({
        issue_id: z.coerce.number().int().positive().describe('Numeric issue ID that owns the note'),
        note_id: z.coerce.number().int().positive().describe('Numeric note ID to delete — obtain from get_issue (notes[].id)'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
      },
    },
    async ({ issue_id, note_id }) => {
      try {
        await client.delete<unknown>(`issues/${issue_id}/notes/${note_id}`);
        return {
          content: [{ type: 'text', text: `Note #${note_id} deleted from issue #${issue_id}.` }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    }
  );
}
