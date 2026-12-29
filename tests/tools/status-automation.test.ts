import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MantisClient } from '../../src/client.js';
import { registerIssueTools } from '../../src/tools/issues.js';
import type { MetadataCache } from '../../src/cache.js';
import { MockMcpServer, makeResponse } from '../helpers/mock-server.js';

// ---------------------------------------------------------------------------
// Status changes (#9085, #9127): the MantisBT web interface adjusts further
// fields along with them, PATCH /issues/{id} does not. update_issue makes up
// for that, following the configuration of the issue's project.
// ---------------------------------------------------------------------------

const NEW = { id: 10, name: 'new' };
const FEEDBACK = { id: 20, name: 'feedback' };
const ASSIGNED = { id: 50, name: 'assigned' };
const RESOLVED = { id: 80, name: 'resolved' };
const OPEN = { id: 10, name: 'open' };
const FIXED = { id: 20, name: 'fixed' };
const DOM = { id: 2, name: 'dom' };

interface Mantis {
  issue: Record<string, unknown>;
  config: Record<string, unknown>;
  configStatus: number;
  /** Error message MantisBT answers with when a PATCH sets the status. */
  rejectStatus?: string;
  rejectNote?: boolean;
  /** Project the issue is in after POST /move. */
  moveTo?: { id: number; name: string };
}

let mantis: Mantis;
let server: MockMcpServer;
let patches: Array<Record<string, unknown>>;
let configUrls: URL[];
/** The writing requests in order: PATCH, POST. */
let writes: string[];

/** Answers like MantisBT: GET issue, GET config, PATCH issue and POST note. */
function serve(input: string, init: RequestInit): Response {
  const url = new URL(input);
  if (url.pathname.endsWith('/config')) {
    configUrls.push(url);
    if (mantis.configStatus !== 200) return makeResponse(mantis.configStatus, '{"message":"broken"}');
    const wanted = [...url.searchParams].filter(([key]) => key.startsWith('option')).map(([, value]) => value);
    const configs = wanted.filter(option => option in mantis.config).map(option => ({ option, value: mantis.config[option] }));
    return makeResponse(200, JSON.stringify({ configs }));
  }
  if (init.method !== 'GET') writes.push(init.method!);
  if (init.method === 'POST' && url.pathname.endsWith('/notes')) {
    return mantis.rejectNote ? makeResponse(403, '{"message":"no notes"}') : makeResponse(201, '{"note":{"id":5,"text":"Why?"}}');
  }
  if (init.method === 'POST' && url.pathname.endsWith('/move')) mantis.issue['project'] = mantis.moveTo;
  if (init.method === 'PATCH') {
    const patch = JSON.parse(init.body as string) as Record<string, unknown>;
    patches.push(patch);
    if (mantis.rejectStatus && patch['status']) return makeResponse(403, JSON.stringify({ message: mantis.rejectStatus }));
    Object.assign(mantis.issue, patch);
  }
  return makeResponse(200, JSON.stringify({ issues: [mantis.issue] }));
}

async function update(args: Record<string, unknown>) {
  const result = await server.callTool('update_issue', { issue_id: 42, ...args }, { validate: true });
  return { isError: result.isError, text: result.content[0]!.text };
}

beforeEach(() => {
  mantis = {
    issue: { id: 42, summary: 'Test', project: { id: 7, name: 'Demo' }, status: NEW },
    config: { auto_set_status_to_assigned: 1, bug_assigned_status: 50, status_enum_workflow: [] },
    configStatus: 200,
  };
  patches = [];
  configUrls = [];
  writes = [];
  vi.stubGlobal('fetch', vi.fn(async (input: string, init: RequestInit) => serve(input, init)));
  server = new MockMcpServer();
  registerIssueTools(server as never, new MantisClient('https://mantis.example.com', 'key'), {} as MetadataCache);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('update_issue – status when assigning', () => {
  it('moves a new issue to "assigned" in the same PATCH', async () => {
    const result = await update({ fields: { handler: { id: 2 } } });

    expect(result.isError).toBeUndefined();
    expect(patches).toEqual([{ handler: { id: 2 }, status: { id: 50 } }]);
  });

  it('also moves an issue in another status below "assigned"', async () => {
    mantis.issue['status'] = FEEDBACK;

    await update({ fields: { handler: { id: 2 } } });

    expect(patches).toEqual([{ handler: { id: 2 }, status: { id: 50 } }]);
  });

  it('reads the configuration of the project the issue belongs to', async () => {
    mantis.config['bug_assigned_status'] = 45;

    await update({ fields: { handler: { name: 'dom' } } });

    expect(configUrls[0]!.searchParams.get('project_id')).toBe('7');
    expect(patches[0]!['status']).toEqual({ id: 45 });
  });

  it('uses the MantisBT defaults for settings the server does not disclose', async () => {
    mantis.config = {};

    await update({ fields: { handler: { id: 2 } } });

    expect(patches[0]!['status']).toEqual({ id: 50 });
  });

  it.each([
    ['the automatic is off', () => { mantis.config['auto_set_status_to_assigned'] = 0; }],
    ['the issue is already past "assigned"', () => { mantis.issue['status'] = RESOLVED; }],
    ['the issue is "assigned" to nobody', () => { mantis.issue['status'] = ASSIGNED; }],
    ['the issue already has a handler', () => { mantis.issue['handler'] = DOM; }],
    ['the workflow does not allow the step', () => { mantis.config['status_enum_workflow'] = { 10: '20:feedback,30:acknowledged' }; }],
    ['the configuration cannot be read', () => { mantis.configStatus = 500; }],
  ])('only assigns when %s', async (_case, prepare) => {
    prepare();

    const result = await update({ fields: { handler: { id: 3 } } });

    expect(result.isError).toBeUndefined();
    expect(patches).toEqual([{ handler: { id: 3 } }]);
  });

  it('follows a workflow that allows the step', async () => {
    mantis.config['status_enum_workflow'] = { 10: '20:feedback,50:assigned' };

    await update({ fields: { handler: { id: 2 } } });

    expect(patches[0]!['status']).toEqual({ id: 50 });
  });

  it('keeps an explicit status', async () => {
    await update({ fields: { handler: { id: 2 }, status: { id: 40 } } });

    expect(patches).toEqual([{ handler: { id: 2 }, status: { id: 40 } }]);
  });

  it.each([[{ id: 0 }], [{ name: '' }]])('leaves the status alone when the handler is removed with %j', async handler => {
    await update({ fields: { handler } });

    expect(patches).toEqual([{ handler }]);
  });

  it('sends no extra request when no handler is set', async () => {
    await update({ fields: { summary: 'Other' } });

    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    'Access denied to change the status',
    "Status transition from 'new' (10) to 'assigned' (50) is not allowed.",
  ])('still assigns when MantisBT rejects the status, and says so: %s', async message => {
    mantis.rejectStatus = message;

    const result = await update({ fields: { handler: { id: 2 } } });

    expect(result.isError).toBeUndefined();
    expect(patches.at(-1)).toEqual({ handler: { id: 2 } });
    expect((JSON.parse(result.text) as { status_error: string }).status_error).toContain(message);
  });

  it('shows the status in a dry run without writing', async () => {
    const result = await update({ fields: { handler: { id: 2 } }, dry_run: true });

    expect((JSON.parse(result.text) as { would_patch: unknown }).would_patch).toEqual({ handler: { id: 2 }, status: { id: 50 } });
    expect(patches).toEqual([]);
  });

  it('returns the new status', async () => {
    const result = await update({ fields: { handler: { id: 2 } }, response: 'short' });

    expect(JSON.parse(result.text)).toMatchObject({ status: { id: 50 }, handler: { id: 2 } });
  });
});

describe('update_issue – resolution when the status changes', () => {
  it.each([
    ['resolving sets "fixed"', NEW, OPEN, { id: 80 }, { id: 20 }],
    ['closing sets "fixed"', NEW, OPEN, { id: 90 }, { id: 20 }],
    ['resolving a reopened issue sets "fixed"', FEEDBACK, { id: 30, name: 'reopened' }, { id: 80 }, { id: 20 }],
    ['reopening sets "reopened"', RESOLVED, FIXED, { id: 20 }, { id: 30 }],
    ['a status name works as well', NEW, OPEN, { name: 'resolved' }, { id: 20 }],
  ])('%s', async (_case, status, resolution, target, expected) => {
    Object.assign(mantis.issue, { status, resolution });

    await update({ fields: { status: target } });

    expect(patches[0]!['resolution']).toEqual(expected);
  });

  it('resolves a duplicate as "duplicate"', async () => {
    mantis.issue['relationships'] = [{ id: 1, type: { id: 0, name: 'duplicate-of' }, issue: { id: 7 } }];

    await update({ fields: { status: { id: 80 } } });

    expect(patches[0]!['resolution']).toEqual({ id: 60 });
  });

  it('uses the configured values', async () => {
    Object.assign(mantis.config, { bug_resolved_status_threshold: 75, bug_resolution_fixed_threshold: 25 });

    await update({ fields: { status: { id: 75 } } });

    expect(patches[0]!['resolution']).toEqual({ id: 25 });
  });

  it.each([
    ['closing an issue that has a resolution', RESOLVED, { id: 90, name: 'won\'t fix' }, { id: 90 }],
    ['moving a resolved issue back to "assigned"', RESOLVED, FIXED, { id: 50 }],
    ['a change between open statuses', NEW, OPEN, { id: 30 }],
    ['a status that stays the same', RESOLVED, OPEN, { id: 80 }],
  ])('leaves the resolution alone for %s', async (_case, status, resolution, target) => {
    Object.assign(mantis.issue, { status, resolution });

    await update({ fields: { status: target } });

    expect(patches).toEqual([{ status: target }]);
  });

  it('keeps an explicit resolution, without an extra request', async () => {
    await update({ fields: { status: { id: 80 }, resolution: { id: 90 } } });

    expect(patches).toEqual([{ status: { id: 80 }, resolution: { id: 90 } }]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('changes just the status when the lookup fails', async () => {
    mantis.configStatus = 500;

    const result = await update({ fields: { status: { id: 80 } } });

    expect(result.isError).toBeUndefined();
    expect(patches).toEqual([{ status: { id: 80 } }]);
  });

  it('shows the resolution in a dry run', async () => {
    const result = await update({ fields: { status: { id: 80 } }, dry_run: true });

    expect((JSON.parse(result.text) as { would_patch: unknown }).would_patch).toEqual({ status: { id: 80 }, resolution: { id: 20 } });
  });
});

// Every value the automation relies on is configurable in MantisBT.
describe('update_issue – customised status and resolution settings', () => {
  it('reopens up to bug_reopen_status with bug_reopen_resolution', async () => {
    Object.assign(mantis.issue, { status: RESOLVED, resolution: FIXED });
    Object.assign(mantis.config, { bug_reopen_status: 40, bug_reopen_resolution: 35 });

    await update({ fields: { status: { id: 40 } } });

    expect(patches[0]!['resolution']).toEqual({ id: 35 });
  });

  it('uses bug_duplicate_resolution for a duplicate', async () => {
    mantis.issue['relationships'] = [{ id: 1, type: { id: 0, name: 'duplicate-of' }, issue: { id: 7 } }];
    mantis.config['bug_duplicate_resolution'] = 65;

    await update({ fields: { status: { id: 80 } } });

    expect(patches[0]!['resolution']).toEqual({ id: 65 });
  });

  it('adds the note first for bug_feedback_status', async () => {
    mantis.config['bug_feedback_status'] = 25;

    await update({ fields: { status: { id: 25 } }, note: 'Why?' });

    expect(writes).toEqual(['POST', 'PATCH']);
  });
});

// With reassign_on_feedback, MantisBT hands an issue in "feedback" back to its
// handler as soon as the reporter adds a note.
describe('update_issue – "feedback" together with a note', () => {
  const ask = () => update({ fields: { status: { id: 20 } }, note: 'Why?' });

  it('adds the note before the status changes', async () => {
    const result = await ask();

    expect(writes).toEqual(['POST', 'PATCH']);
    expect(JSON.parse(result.text)).toMatchObject({ status: { id: 20 }, note: { id: 5 } });
  });

  it.each([
    ['MantisBT does not hand issues back', () => { mantis.config['reassign_on_feedback'] = 0; }],
    ['the issue already is in "feedback"', () => { mantis.issue['status'] = FEEDBACK; }],
  ])('keeps the usual order when %s', async (_case, prepare) => {
    prepare();

    await ask();

    expect(writes).toEqual(['PATCH', 'POST']);
  });

  // The note must not go out while the issue is still visible to more people.
  it('changes the visibility before it adds the note', async () => {
    await update({ fields: { status: { id: 20 }, view_state: { name: 'private' } }, note: 'Why?' });

    expect(writes).toEqual(['PATCH', 'POST']);
  });

  it('adds no note when the new visibility is rejected', async () => {
    mantis.rejectStatus = 'Access denied';

    const result = await update({ fields: { status: { id: 20 }, view_state: { name: 'private' } }, note: 'Why?' });

    expect(result.isError).toBe(true);
    expect(writes).toEqual(['PATCH']);
  });

  it('adds no note after a move either when the new visibility is rejected', async () => {
    Object.assign(mantis, { moveTo: { id: 9, name: 'Target' }, rejectStatus: 'Access denied' });

    const result = await update({ move_to_project: { id: 9 }, fields: { status: { id: 20 }, view_state: { name: 'private' } }, note: 'Why?' });

    expect(writes).toEqual(['POST', 'PATCH']); // the move and the rejected change
    expect(JSON.parse(result.text)).toMatchObject({
      fields_error: expect.stringContaining('Access denied'),
      note_error: expect.stringContaining('visibility'),
    });
  });

  it('changes the status although the note fails, and says so', async () => {
    mantis.rejectNote = true;

    const result = await ask();

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.text)).toMatchObject({ status: { id: 20 }, note_error: expect.stringContaining('no notes') });
    expect(writes).toEqual(['POST', 'PATCH']);
  });

  it('reports a rejected status inline, because the note is already there', async () => {
    mantis.rejectStatus = 'Access denied';

    const result = await ask();

    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.text)).toMatchObject({ note: { id: 5 }, fields_error: expect.stringContaining('Access denied') });
  });

  it('is an error when note and status both fail', async () => {
    Object.assign(mantis, { rejectNote: true, rejectStatus: 'Access denied' });

    expect((await ask()).isError).toBe(true);
  });
});

describe('update_issue – automation and the other steps', () => {
  const gets = () => vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === 'GET').map(([url]) => new URL(url as string).pathname);

  it('looks nothing up when a call has no fields', async () => {
    const result = await update({ note: 'Why?', add_monitors: ['jsmith'] });

    expect(result.isError).toBeUndefined();
    expect(patches).toEqual([]);
    expect(configUrls).toEqual([]);
  });

  it.each([
    [{ handler: { id: 2 } }, { handler: { id: 2 }, status: { id: 50 } }],
    [{ status: { id: 80 } }, { status: { id: 80 }, resolution: { id: 20 } }],
  ])('uses the settings of the target project after a move: %j', async (fields, expected) => {
    mantis.moveTo = { id: 9, name: 'Target' };

    await update({ move_to_project: { id: 9 }, fields });

    expect(patches).toEqual([expected]);
    expect(configUrls.map(url => url.searchParams.get('project_id'))).toEqual(['9']);
    expect(gets().filter(path => path.endsWith('/issues/42'))).toEqual([]);
  });
});

describe('MANTIS_STATUS_AUTOMATION=false', () => {
  beforeEach(() => {
    server = new MockMcpServer();
    registerIssueTools(server as never, new MantisClient('https://mantis.example.com', 'key'), {} as MetadataCache, { statusAutomation: false });
  });

  it.each([
    [{ handler: { id: 2 } }],
    [{ status: { id: 80 } }],
    [{ status: { id: 20 } }],
  ])('sends %j as given, status first', async fields => {
    await update({ fields, note: 'Why?' });

    expect(patches).toEqual([fields]);
    expect(writes).toEqual(['PATCH', 'POST']);
    expect(configUrls).toEqual([]);
  });
});

describe('create_issue with a handler', () => {
  it('leaves the status to MantisBT, which sets "assigned" on its own', async () => {
    await server.callTool('create_issue', {
      summary: 'Test', description: 'Text', project_id: 7, category: 'General', handler_id: 2,
    }, { validate: true });

    const post = vi.mocked(fetch).mock.calls.find(([, init]) => init?.method === 'POST')!;
    const body = JSON.parse(post[1]!.body as string) as Record<string, unknown>;
    expect(body['handler']).toEqual({ id: 2 });
    expect(body).not.toHaveProperty('status');
  });
});
