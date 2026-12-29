import type { MantisClient } from './client.js';
import { enrichIssue } from './issue-enrich.js';
import { firstIssue, type IssueEnvelope } from './issue-envelope.js';
import type { MantisFile, MantisIssue } from './types.js';

// Content of a single attachment for get_issue with file_id (#9076)

/** Upper limits, so that a large log or picture does not fill the model's context. */
const IMAGE = { maxBytes: 2 * 1024 * 1024, tooLarge: 'The image is larger than 2 MB.' };
const TEXT = { maxBytes: 100 * 1024, tooLarge: 'The file is larger than 100 KB.' };

export type AttachmentBlock =
  | { type: 'text'; text: string }
  | { type: 'image'; data: string; mimeType: string };

/** The image formats MCP clients can commonly show, by signature. */
function imageType(bytes: Buffer): string | undefined {
  const has = (signature: string, offset = 0) =>
    bytes.toString('latin1', offset, offset + signature.length) === signature;
  if (has('\x89PNG\r\n\x1a\n')) return 'image/png';
  if (has('\xff\xd8\xff')) return 'image/jpeg';
  if (has('GIF87a') || has('GIF89a')) return 'image/gif';
  if (has('RIFF') && has('WEBP', 8)) return 'image/webp';
  return undefined;
}

/** Whether the stored type or the name suggest an image; the bytes decide later. */
const mayBeImage = (file: MantisFile): boolean =>
  /^image\/(png|jpe?g|gif|webp)\b/i.test(file.content_type ?? '') || /\.(png|jpe?g|gif|webp)$/i.test(file.filename);

/** The text of a file, undefined for binary data. Older logs are often Windows-1252 instead of UTF-8. */
function decodeText(bytes: Buffer, contentType: string | undefined): string | undefined {
  if (bytes.includes(0)) return undefined;
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return contentType?.startsWith('text/') ? new TextDecoder('windows-1252').decode(bytes) : undefined;
  }
}

/** The content as a block, or the reason why it is left out. */
function toBlock(bytes: Buffer, contentType: string | undefined): AttachmentBlock | string {
  if (bytes.length === 0) return 'The file is empty.';

  const mimeType = imageType(bytes);
  const { maxBytes, tooLarge } = mimeType ? IMAGE : TEXT;
  if (bytes.length > maxBytes) return tooLarge;
  if (mimeType) return { type: 'image', data: bytes.toString('base64'), mimeType };

  const text = decodeText(bytes, contentType);
  return text === undefined
    ? 'The file is neither text nor a PNG, JPEG, GIF or WebP image.'
    : { type: 'text', text };
}

/**
 * Downloads the content of an attachment, or returns the reason why it is left
 * out. The size is checked before the download. The type is taken from the
 * bytes, as the stored content_type is only what the uploader claimed.
 */
async function loadContent(client: MantisClient, issueId: number, file: MantisFile): Promise<AttachmentBlock | string> {
  const { maxBytes, tooLarge } = mayBeImage(file) ? IMAGE : TEXT;
  if (file.size > maxBytes) return tooLarge;

  // Never without the file ID: MantisBT would send the content of all attachments
  const { files } = await client.get<{ files?: Array<MantisFile & { content?: string }> }>(`issues/${issueId}/files/${file.id}`);
  const loaded = files?.find(f => f.id === file.id);
  if (loaded?.content === undefined) return 'The file is missing on the MantisBT server.';
  return toBlock(Buffer.from(loaded.content, 'base64'), loaded.content_type);
}

/**
 * Reads one attachment of an issue or of its notes: a JSON block with the
 * metadata, followed by the content as text or image. Content that is too
 * large or binary is left out, with the reason in "content_omitted".
 */
export async function readAttachment(client: MantisClient, issueId: number, fileId: number): Promise<AttachmentBlock[]> {
  const [response, baseUrl] = await Promise.all([
    client.get<IssueEnvelope>(`issues/${issueId}`, { select: 'id,attachments,notes' }),
    client.getBaseUrl(),
  ]);
  const issue = enrichIssue(firstIssue(response) ?? ({} as MantisIssue), baseUrl, issueId);
  // MantisBT lists the files of a note only with that note
  const file = [issue, ...(issue.notes ?? [])].flatMap(owner => owner.attachments ?? []).find(f => f.id === fileId);
  if (!file) {
    throw new Error(`Attachment #${fileId} not found in issue #${issueId}. get_issue lists the IDs in attachments and notes[].attachments.`);
  }

  const content = await loadContent(client, issueId, file);
  const omitted = typeof content === 'string';
  const metadata = omitted ? { ...file, content_omitted: content } : file;
  const head: AttachmentBlock = { type: 'text', text: JSON.stringify(metadata, null, 2) };
  return omitted ? [head] : [head, content];
}
