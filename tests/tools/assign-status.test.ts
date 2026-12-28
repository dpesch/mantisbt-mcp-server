import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MantisClient } from '../../src/client.js';
import { registerIssueTools } from '../../src/tools/issues.js';
import type { MetadataCache } from '../../src/cache.js';
import { MockMcpServer, makeResponse } from '../helpers/mock-server.js';

// ---------------------------------------------------------------------------
// Assigning a new issue (#9085): the MantisBT web interface moves it to
// "assigned", PATCH /issues/{id} does not. update_issue makes up for that,
// following the configuration of the issue's project.
// ---------------------------------------------------------------------------

const NEW = { id: 10, name: 'new' };
const FEEDBACK = { id: 20, name: 'feedback' };
const DOM = { id: 2, name: 'dom' };

interface Mantis {
  issue: Record<string, unknown>;
  config: Record<string, unknown>;
  configStatus: number;
  /** Error message MantisBT answers with when a PATCH sets the status. */
  rejectStatus?: string;
}

let mantis: Mantis;
let server: MockMcpServer;
let patches: Array<Record<string, unknown>>;
let configUrls: URL[];

/** Answers like MantisBT: GET issue, GET config and PATCH issue. */
function serve(input: string, init: RequestInit): Response {
  const url = new URL(input);
  if (url.pathname.endsWith('/config')) {
    configUrls.push(url);
    if (mantis.configStatus !== 200) return makeResponse(mantis.configStatus, '{"message":"broken"}');
    const wanted = [...url.searchParams].filter(([key]) => key.startsWith('option')).map(([, value]) => value);
    const configs = wanted.filter(option => option in mantis.config).map(option => ({ option, value: mantis.config[option] }));
    return makeResponse(200, JSON.stringify({ configs }));
  }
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
    config: { auto_set_status_to_assigned: 1, bug_assigned_status: 50, bug_submit_status: 10, status_enum_workflow: [] },
    configStatus: 200,
  };
  patches = [];
  configUrls = [];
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
    ['the issue is no longer new', () => { mantis.issue['status'] = FEEDBACK; }],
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
