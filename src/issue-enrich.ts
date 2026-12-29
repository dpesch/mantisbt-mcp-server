import { buildAttachmentDownloadUrl, buildIssueViewUrl, buildNoteViewUrl } from './client.js';
import type { MantisFile, MantisIssue } from './types.js';

/**
 * Adds the links MantisBT's REST API leaves out: view_url for the issue and
 * each note, download_url for each attachment of the issue and its notes
 * (MantisBT sends it only via SOAP).
 * issueId is the fallback when a select projection excluded the id field.
 */
export function enrichIssue(issue: MantisIssue, baseUrl: string, issueId?: number): MantisIssue {
  const id = issue.id ?? issueId;
  if (id === undefined) return issue;
  const withDownloadUrl = (file: MantisFile): MantisFile => ({
    ...file,
    download_url: buildAttachmentDownloadUrl(baseUrl, file.id),
  });
  return {
    ...issue,
    view_url: buildIssueViewUrl(baseUrl, id),
    notes: issue.notes?.map(note => ({
      ...note,
      ...(note.attachments && { attachments: note.attachments.map(withDownloadUrl) }),
      view_url: buildNoteViewUrl(baseUrl, id, note.id),
    })),
    attachments: issue.attachments?.map(withDownloadUrl),
  };
}
