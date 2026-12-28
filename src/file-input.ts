import { readFile, realpath } from 'node:fs/promises';
import { basename, resolve, sep } from 'node:path';
import { z } from 'zod';
import { requestContext } from './context.js';

/**
 * File input shared by upload_file and add_note (#9079): a local path or
 * Base64 content, turned into the file entry MantisBT expects in "files".
 * One implementation keeps the file_path rules in one place.
 */

export const fileInputFields = {
  file_path: z.string().min(1).optional().describe('Preferred: absolute path to the local file to upload — use this whenever the file exists on disk (mutually exclusive with content)'),
  content: z.string().min(1).optional().describe('Fallback: Base64-encoded file content — only use when file_path is not available (mutually exclusive with file_path)'),
  filename: z.string().min(1).optional().describe('File name for the attachment (required when using content; overrides the derived name when using file_path)'),
  content_type: z.string().optional().describe('MIME type of the file, e.g. "image/png" (default: "application/octet-stream")'),
};

export type FileInput = z.infer<z.ZodObject<typeof fileInputFields>>;

/** A file as MantisBT takes it in the "files" array of issue and note requests. */
export interface MantisFile {
  name: string;
  type: string;
  content: string;
}

/** A file input the caller has to correct; the message is meant for the agent. */
export class FileInputError extends Error {}

/** Error text for a failed file tool call: input errors plain, others with the update hint. */
export function fileToolErrorText(error: unknown, errorText: (msg: string) => string): string {
  const msg = error instanceof Error ? error.message : String(error);
  return error instanceof FileInputError ? `Error: ${msg}` : errorText(msg);
}

export type FileInputReader = (input: FileInput) => Promise<MantisFile>;

export function createFileInputReader(uploadDir?: string, transport: 'stdio' | 'http' = 'stdio'): FileInputReader {
  const uploadRoot = uploadDir ? resolve(uploadDir) : undefined;
  // file_path reads from the server's own filesystem. Over stdio the caller is
  // the trusted local agent (same machine, same user), so any path is fine. Over
  // HTTP a remote client neither controls nor should reach server-local paths —
  // it must send Base64 via `content`. Only allow file_path in HTTP mode when an
  // explicit MANTIS_UPLOAD_DIR sandboxes it.
  const filePathAllowed = transport === 'stdio' || uploadRoot !== undefined;

  async function readAllowedPath(filePath: string): Promise<Buffer> {
    if (!filePathAllowed) {
      throw new FileInputError('file_path is disabled over the HTTP transport. Send the file via the "content" parameter (Base64), or set MANTIS_UPLOAD_DIR to permit server-local paths within that directory.');
    }
    // MANTIS_UPLOAD_DIR is one directory for all callers: with their own
    // key, one user could attach — and so read — files another user or the
    // operator put there (#8871).
    if (requestContext.getStore()?.apiKey) {
      throw new FileInputError('file_path is disabled for per-user API keys because the upload directory is shared per server instance. Send the file via the "content" parameter (Base64).');
    }
    if (!uploadRoot) return readFile(filePath);

    const denied = new FileInputError('file_path is not allowed — access restricted to the designated upload directory');
    if (!resolve(filePath).startsWith(uploadRoot + sep)) throw denied;
    // The textual check alone is not enough: a link inside the directory
    // must not lead the read outside, so compare the real targets (#8618).
    const [realTarget, realRoot] = await Promise.all([realpath(filePath), realpath(uploadRoot)]);
    if (!realTarget.startsWith(realRoot + sep)) throw denied;
    return readFile(realTarget);
  }

  return async ({ file_path, content, filename, content_type }) => {
    if (!file_path && !content) throw new FileInputError('Either file_path or content must be provided');
    if (file_path && content) throw new FileInputError('Only one of file_path or content may be provided');

    const type = content_type ?? 'application/octet-stream';
    if (file_path) {
      const buffer = await readAllowedPath(file_path);
      return { name: filename ?? basename(file_path), type, content: buffer.toString('base64') };
    }
    if (!filename) throw new FileInputError('filename is required when using content');
    return { name: filename, type, content: content! };
  };
}
