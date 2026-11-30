import { readFile, realpath } from 'node:fs/promises';
import { basename, resolve, sep } from 'node:path';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { MantisClient } from '../client.js';
import { enrichIssue } from '../issue-enrich.js';
import { getVersionHint } from '../version-hint.js';
import { firstIssue, type IssueEnvelope } from '../issue-envelope.js';
import { deprecationNote } from '../deprecation.js';
import { requiresMantis229 } from '../mantis-features.js';
import { requestContext } from '../context.js';

function errorText(msg: string): string {
  const vh = getVersionHint();
  vh?.triggerLatestVersionFetch();
  const hint = vh?.getUpdateHint();
  return hint ? `Error: ${msg}\n\n${hint}` : `Error: ${msg}`;
}

export function registerFileTools(
  server: McpServer,
  client: MantisClient,
  uploadDir?: string,
  transport: 'stdio' | 'http' = 'stdio',
): void {
  const uploadRoot = uploadDir ? resolve(uploadDir) : undefined;
  // file_path reads from the server's own filesystem. Over stdio the caller is
  // the trusted local agent (same machine, same user), so any path is fine. Over
  // HTTP a remote client neither controls nor should reach server-local paths —
  // it must send Base64 via `content`. Only allow file_path in HTTP mode when an
  // explicit MANTIS_UPLOAD_DIR sandboxes it.
  const filePathAllowed = transport === 'stdio' || uploadRoot !== undefined;

  // ---------------------------------------------------------------------------
  // list_issue_files
  // ---------------------------------------------------------------------------

  server.registerTool(
    'list_issue_files',
    {
      title: 'List Issue File Attachments',
      description: `${deprecationNote('list_issue_files', 'get_issue with select: "attachments"')}

List all file attachments of a MantisBT issue. Returns an array of attachment objects, each containing id, filename, size in bytes, content_type, and download_url. Returns an empty array if the issue has no attachments.`,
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
          client.get<IssueEnvelope>(`issues/${issue_id}`, { select: 'id,attachments' }),
          client.getBaseUrl(),
        ]);
        const issue = firstIssue(result);
        const attachments = (issue && enrichIssue(issue, baseUrl, issue_id).attachments) ?? [];
        return {
          content: [{ type: 'text', text: JSON.stringify(attachments, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    }
  );

  // ---------------------------------------------------------------------------
  // upload_file
  // ---------------------------------------------------------------------------

  server.registerTool(
    'upload_file',
    {
      title: 'Upload File Attachment',
      description: `Upload a file as an attachment to a MantisBT issue. Adds the file to the issue without modifying any issue fields or status. Returns the created attachment metadata on success.

Provide exactly one of the two input modes:
- file_path (preferred): absolute path to a local file — use this whenever the file exists on disk; the server reads and encodes it automatically; filename is derived from the path. Note: file_path reads from the server's filesystem and is disabled over the HTTP transport unless MANTIS_UPLOAD_DIR is configured, and always for requests with the caller's own MantisBT API key — HTTP clients should use content instead.
- content: Base64-encoded file content — only use this when the file is not accessible via a path (e.g. in-memory data); filename must be supplied explicitly via the filename parameter

The optional content_type sets the MIME type (e.g. "image/png"); defaults to "application/octet-stream". Use the optional description to annotate the attachment.

Use this tool to attach files such as logs, screenshots, or patches to an existing issue. To list existing attachments, use get_issue with select: "attachments".`,
      inputSchema: z.object({
        issue_id: z.coerce.number().int().positive().describe('Numeric issue ID'),
        file_path: z.string().min(1).optional().describe('Preferred: absolute path to the local file to upload — use this whenever the file exists on disk (mutually exclusive with content)'),
        content: z.string().min(1).optional().describe('Fallback: Base64-encoded file content — only use when file_path is not available (mutually exclusive with file_path)'),
        filename: z.string().min(1).optional().describe('File name for the attachment (required when using content; overrides the derived name when using file_path)'),
        content_type: z.string().optional().describe('MIME type of the file, e.g. "image/png" (default: "application/octet-stream")'),
        description: z.string().optional().describe('Optional description for the attachment'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async ({ issue_id, file_path, content, filename, content_type, description }) => {
      try {
        if (!file_path && !content) {
          return { content: [{ type: 'text', text: 'Error: Either file_path or content must be provided' }], isError: true };
        }
        if (file_path && content) {
          return { content: [{ type: 'text', text: 'Error: Only one of file_path or content may be provided' }], isError: true };
        }

        let base64Content: string;
        let fileName: string;

        if (file_path) {
          if (!filePathAllowed) {
            return { content: [{ type: 'text', text: errorText('file_path is disabled over the HTTP transport. Send the file via the "content" parameter (Base64), or set MANTIS_UPLOAD_DIR to permit server-local paths within that directory.') }], isError: true };
          }
          // MANTIS_UPLOAD_DIR is one directory for all callers: with their own
          // key, one user could attach — and so read — files another user or the
          // operator put there (#8871).
          if (requestContext.getStore()?.apiKey) {
            return { content: [{ type: 'text', text: errorText('file_path is disabled for per-user API keys because the upload directory is shared per server instance. Send the file via the "content" parameter (Base64).') }], isError: true };
          }
          let readPath = file_path;
          if (uploadRoot) {
            const denied = { content: [{ type: 'text' as const, text: errorText('file_path is not allowed — access restricted to the designated upload directory') }], isError: true };
            if (!resolve(file_path).startsWith(uploadRoot + sep)) return denied;
            // The textual check alone is not enough: a link inside the directory
            // must not lead the read outside, so compare the real targets (#8618).
            const [realTarget, realRoot] = await Promise.all([realpath(file_path), realpath(uploadRoot)]);
            if (!realTarget.startsWith(realRoot + sep)) return denied;
            readPath = realTarget;
          }
          const fileBuffer = await readFile(readPath);
          base64Content = fileBuffer.toString('base64');
          fileName = filename ?? basename(file_path);
        } else {
          if (!filename) {
            return { content: [{ type: 'text', text: 'Error: filename is required when using content' }], isError: true };
          }
          base64Content = content!;
          fileName = filename;
        }

        const body = {
          files: [{ name: fileName, type: content_type ?? 'application/octet-stream', content: base64Content }],
          ...(description && { description }),
        };
        const result = await client.post<unknown>(`issues/${issue_id}/files`, body);
        return {
          content: [{ type: 'text', text: JSON.stringify(result ?? { success: true }, null, 2) }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    }
  );

  // ---------------------------------------------------------------------------
  // delete_file
  // ---------------------------------------------------------------------------

  server.registerTool(
    'delete_file',
    {
      title: 'Delete File Attachment',
      description: `Permanently delete a file attachment from a MantisBT issue. This action is irreversible — the file cannot be recovered.

Requires MantisBT 2.29 or newer; older servers get an error saying so. Returns a plain-text confirmation on success. Returns an error if the attachment does not belong to the issue or the current user lacks permission to delete it.

Prerequisites: obtain file_id from get_issue (attachments[].id).`,
      inputSchema: z.object({
        issue_id: z.coerce.number().int().positive().describe('Numeric issue ID that owns the attachment'),
        file_id: z.coerce.number().int().positive().describe('Numeric attachment ID to delete — obtain from get_issue (attachments[].id)'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
      },
    },
    async ({ issue_id, file_id }) => {
      try {
        await requiresMantis229(client, 'Deleting an attachment (delete_file)',
          () => client.delete<unknown>(`issues/${issue_id}/files/${file_id}`));
        return {
          content: [{ type: 'text', text: `Attachment #${file_id} deleted from issue #${issue_id}.` }],
        };
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        return { content: [{ type: 'text', text: errorText(msg) }], isError: true };
      }
    }
  );
}
