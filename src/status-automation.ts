import type { MantisClient } from './client.js';
import {
  MANTIS_ASSIGNED_STATUS_ID,
  MANTIS_DUPLICATE_RESOLUTION_ID,
  MANTIS_FEEDBACK_STATUS_ID,
  MANTIS_FIXED_RESOLUTION_ID,
  MANTIS_REOPENED_RESOLUTION_ID,
  MANTIS_RESOLVED_STATUS_ID,
  RELATIONSHIP_TYPES,
} from './constants.js';
import { firstIssue, type IssueEnvelope } from './issue-envelope.js';
import type { MantisIssue } from './types.js';
import { nextStatuses, readConfigOptions } from './tools/config.js';

/** A requested update, as far as it matters for the status. */
export interface StatusRequest {
  /** The update sets a handler. */
  assigns: boolean;
  /** Requested status; undefined when the update does not name one. */
  statusId: number | undefined;
  hasResolution: boolean;
  hasNote: boolean;
}

export interface StatusAutomation {
  /** To be sent along with the requested fields. */
  fields: { status?: { id: number }; resolution?: { id: number } };
  /** Add the note before the fields change. */
  noteFirst: boolean;
}

export const NO_AUTOMATION: StatusAutomation = { fields: {}, noteFirst: false };

/** Every setting the automation depends on. MantisBT leaves out what it does not know or disclose; its defaults apply then. */
const OPTIONS = [
  'auto_set_status_to_assigned', 'bug_assigned_status', 'status_enum_workflow',
  'bug_resolved_status_threshold', 'bug_reopen_status', 'bug_feedback_status', 'reassign_on_feedback',
  'bug_resolution_fixed_threshold', 'bug_duplicate_resolution', 'bug_reopen_resolution',
];
type Config = Record<string, unknown>;

const setting = (config: Config, option: string, fallback: number) => Number(config[option] ?? fallback);

/**
 * What MantisBT's web interface does along with a status change and
 * PATCH /issues/{id} does not (#9085, #9127). The settings of the issue's
 * project apply. A failed lookup changes nothing, so that it never prevents
 * the update itself.
 *
 * Pass knownIssue if the issue has just been read, to save the lookup.
 */
export async function statusAutomation(client: MantisClient, issueId: number, request: StatusRequest, knownIssue?: MantisIssue): Promise<StatusAutomation> {
  const { assigns, statusId, hasResolution, hasNote } = request;
  const relevant = statusId === undefined ? assigns : !hasResolution || hasNote;
  if (!relevant) return NO_AUTOMATION;

  try {
    const issue = knownIssue?.status
      ? knownIssue
      : firstIssue(await client.get<IssueEnvelope>(`issues/${issueId}`, { select: 'status,handler,project,resolution,relationships' }));
    if (!issue?.status || issue.status.id === statusId) return NO_AUTOMATION;
    if (statusId === undefined && issue.handler?.id) return NO_AUTOMATION;

    const config = await readConfigOptions(client, OPTIONS, issue.project?.id);
    if (statusId === undefined) {
      const status = statusOnAssign(issue.status.id, config);
      return { fields: status === undefined ? {} : { status: { id: status } }, noteFirst: false };
    }
    const resolution = hasResolution ? undefined : resolutionFor(issue, statusId, config);
    return {
      fields: resolution === undefined ? {} : { resolution: { id: resolution } },
      // reassign_on_feedback: a note by the reporter ends "feedback". The web
      // interface does not apply it to a note that comes with the status.
      noteFirst: hasNote
        && statusId === setting(config, 'bug_feedback_status', MANTIS_FEEDBACK_STATUS_ID)
        && setting(config, 'reassign_on_feedback', 1) !== 0,
    };
  } catch {
    return NO_AUTOMATION;
  }
}

/** Status of an unassigned issue that gets a handler, as bug_get_status_for_assign(); undefined to keep it. */
function statusOnAssign(current: number, config: Config): number | undefined {
  const assigned = setting(config, 'bug_assigned_status', MANTIS_ASSIGNED_STATUS_ID);
  if (setting(config, 'auto_set_status_to_assigned', 1) === 0 || current >= assigned) return undefined;
  const allowed = nextStatuses(config['status_enum_workflow'], current);
  return !allowed || allowed.some(next => next.id === assigned) ? assigned : undefined;
}

/** Resolution that goes with a new status, as bug_change_status_page.php and bug_update.php; undefined to keep it. */
function resolutionFor(issue: MantisIssue, statusId: number, config: Config): number | undefined {
  const resolved = setting(config, 'bug_resolved_status_threshold', MANTIS_RESOLVED_STATUS_ID);
  const reopened = setting(config, 'bug_reopen_resolution', MANTIS_REOPENED_RESOLUTION_ID);

  if (statusId < resolved) {
    const reopens = (issue.status?.id ?? 0) >= resolved && statusId <= setting(config, 'bug_reopen_status', MANTIS_FEEDBACK_STATUS_ID);
    return reopens ? reopened : undefined;
  }

  const fixed = setting(config, 'bug_resolution_fixed_threshold', MANTIS_FIXED_RESOLUTION_ID);
  const present = issue.resolution?.id ?? 0;
  if (present >= fixed && present !== reopened) return undefined;
  const duplicate = issue.relationships?.some(r => r.type.id === RELATIONSHIP_TYPES.DUPLICATE_OF);
  return duplicate ? setting(config, 'bug_duplicate_resolution', MANTIS_DUPLICATE_RESOLUTION_ID) : fixed;
}
