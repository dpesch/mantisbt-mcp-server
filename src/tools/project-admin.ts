import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { coerceBool, optionalList } from '../coerce.js';
import { MantisApiError, MantisClient } from '../client.js';
import type { MantisCategory, MantisIdName, MantisProject } from '../types.js';
import { getVersionHint } from '../version-hint.js';
import { MetadataCache } from '../cache.js';
import { MANTIS_PROJECT_STATUS_IDS, MANTIS_VIEW_STATE_IDS } from '../constants.js';
import { requiresMantis229 } from '../mantis-features.js';
import { messageOf, runEach, StepReport } from '../step-report.js';
import { normalizeProject } from './metadata.js';

// Creating and renaming projects (#9077); every supported MantisBT version can
// do that. Project categories and custom field links via the REST endpoints of
// MantisBT 2.29 (#8832). Adding and changing lives in update_project;
// deleting and unlinking in remove_project_items, which is marked destructive
// so MCP clients ask first and MANTIS_DISABLE_DESTRUCTIVE hides it.

function errorText(msg: string): string {
  const vh = getVersionHint();
  vh?.triggerLatestVersionFetch();
  const hint = vh?.getUpdateHint();
  return hint ? `Error: ${msg}\n\n${hint}` : `Error: ${msg}`;
}

/** A category as the 2.29 category endpoints return it. */
interface ApiCategory extends MantisCategory {
  enabled?: boolean;
  handler?: MantisIdName;
}

const PERMISSION_NOTE = 'Requires MantisBT 2.29 or newer and the manage_project_threshold access level (MantisBT default: manager); linking or unlinking custom fields also needs custom_field_link_threshold.';

const ref = z.object({ id: z.coerce.number().int().positive().optional(), name: z.string().min(1).optional() })
  .refine(o => o.id !== undefined || o.name !== undefined, { message: "At least one of 'id' or 'name' must be provided" });
const boolFlag = z.preprocess(coerceBool, z.boolean().optional());
const ids = (what: string) => optionalList(z.coerce.number().int().positive(), what);

const projectIdSchema = z.coerce.number().int().min(0).describe('Numeric project ID — use list_projects to discover project IDs. 0 means "All Projects": global categories live there.');

const newCategory = z.object({
  name: z.string().min(1).describe('Category name, unique within the project'),
  handler: ref.optional().describe('Default assignee for new issues in this category: { id } or { name }'),
  enabled: boolFlag.describe('false creates the category disabled (default true)'),
}).strict();

const categoryChange = z.object({
  id: z.coerce.number().int().positive().describe('Category ID — use get_project with include: ["categories"]'),
  name: z.string().min(1).optional().describe('New name'),
  handler: z.union([ref, z.null()]).optional().describe('New default assignee: { id } or { name }; null removes it'),
  enabled: boolFlag.describe('Enable or disable the category'),
}).strict();

const fieldLink = z.object({
  id: z.coerce.number().int().positive().describe('Custom field ID — use get_issue_schema or get_metadata to discover custom fields'),
  sequence: z.coerce.number().int().optional().describe('Display order in the project; default: after the fields already linked'),
}).strict();

const projectName = z.string().trim().min(1).max(128);

/** Enum given by name, sent by ID: MantisBT replaces a name it does not know by a default value. */
const enumById = <K extends string>(idsByName: Readonly<Record<K, number>>) =>
  z.enum(Object.keys(idsByName) as [K, ...K[]]).transform(name => ({ id: idsByName[name] }));

// The REST API of MantisBT ignored a create_project_threshold set for one user (seen on 2.30-dev)
const CREATE_THRESHOLD_HINT = '. MantisBT may ignore a value that is set for this user only, even if get_config shows it; ' +
  'see "Create a project" in the cookbook of this MCP server for a way to allow it for a single account';

type CreatedProject = MantisProject & { inherit_global?: boolean };

/**
 * Creates a project. MantisBT (seen on 2.30-dev) creates a private project of a
 * non-administrator, but then answers 403 "Access denied to get categories":
 * it reads the project for the response with access rights cached before the
 * user became a member. The project is looked up in that case.
 */
async function createProject(client: MantisClient, name: string, payload: Record<string, unknown>): Promise<CreatedProject> {
  try {
    return (await client.post<{ project: CreatedProject }>('projects', payload)).project;
  } catch (error) {
    if (!isResponseDenied(error)) throw error;
    const listed = await client.get<{ projects?: CreatedProject[] }>('projects').catch(() => undefined);
    const project = listed?.projects?.find(p => p.name === name);
    if (project) return project;
    throw new Error(`${messageOf(error)} — the project may have been created nevertheless. Check list_projects before trying again`);
  }
}

const isResponseDenied = (error: unknown) =>
  error instanceof MantisApiError && error.statusCode === 403 && /access denied to get /i.test(error.message);

/** Error text for creating or renaming a project: names the taken name or the missing threshold. */
function projectErrorText(error: unknown, name: string, threshold: string, hint = ''): string {
  const message = messageOf(error);
  if (!(error instanceof MantisApiError)) return message;
  // The wording differs per version: "not unique", "already exists", or 409 "name conflict"
  if (error.statusCode === 409 || (error.statusCode === 400 && /not unique|already exists/i.test(message))) {
    return `A project named "${name}" already exists. Project names are unique in MantisBT, also across projects you cannot see`;
  }
  return error.statusCode === 403 ? `${message} — requires the ${threshold} access level${hint}` : message;
}

/** Drops undefined values so the request only carries what the caller set. */
function definedFields(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
}

/** Reduced to what the metadata cache stores for a category. */
const cachedCategory = ({ id, name, project }: ApiCategory): MantisCategory => ({ id, name, ...(project && { project }) });

export function registerProjectAdminTools(server: McpServer, client: MantisClient, cache?: MetadataCache): void {

  const endpoint = <T>(feature: string, call: () => Promise<T>) => requiresMantis229(client, feature, call);

  // ---------------------------------------------------------------------------
  // create_project
  // ---------------------------------------------------------------------------

  server.registerTool(
    'create_project',
    {
      title: 'Create Project',
      description: `Create a new MantisBT project. Returns the created project with its id, status, view_state, enabled, inherit_global and your access_level in it.

Only "name" is required; it must be unique among all projects, including those you cannot see. Check list_projects first. This server cannot delete projects, so create one only when the user asked for it.

If you would have no manager access to the new project, MantisBT adds you to it as a member. Add categories afterwards with update_project and versions with create_version.

Requires the create_project_threshold access level (MantisBT default: administrator). Only offered when the server runs with MANTIS_CREATE_PROJECT=true.`,
      inputSchema: z.object({
        name: projectName.describe('Project name (required), unique, at most 128 characters'),
        description: z.string().optional().describe('Project description'),
        view_state: enumById(MANTIS_VIEW_STATE_IDS).optional().describe('"public": visible to all users; "private": only to its members and administrators. Default: the default_project_view_status of the MantisBT installation, normally "public"'),
        status: enumById(MANTIS_PROJECT_STATUS_IDS).optional().describe('Development status of the project (default: "development")'),
        enabled: boolFlag.describe('false creates the project disabled (default true)'),
        inherit_global: boolFlag.describe('Whether the global categories are available in the project (default true)'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async (fields) => {
      try {
        const project = await createProject(client, fields.name, definedFields(fields));
        // The cache has no users of the new project, so it is fetched anew
        await cache?.invalidate();
        const result = { ...normalizeProject(project), inherit_global: project.inherit_global };
        return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
      } catch (error) {
        // Not an API error: the project may exist
        if (!(error instanceof MantisApiError)) await cache?.invalidate();
        return { content: [{ type: 'text', text: errorText(projectErrorText(error, fields.name, 'create_project_threshold', CREATE_THRESHOLD_HINT)) }], isError: true };
      }
    }
  );

  // ---------------------------------------------------------------------------
  // update_project
  // ---------------------------------------------------------------------------

  server.registerTool(
    'update_project',
    {
      title: 'Update Project',
      description: `Rename a MantisBT project, add or change its categories and link custom fields to it. ${PERMISSION_NOTE} Renaming works with every supported MantisBT version.

- name: new name of the project, unique among all projects; returned under "name".
- add_categories: [{ name, handler?: { id } | { name }, enabled? }] — returns the created categories under "categories_added".
- update_categories: [{ id, name?, handler?: { id } | { name } | null, enabled? }] — returns the changed categories under "categories_updated". The category must belong to project_id itself (global categories: project_id 0).
- link_fields: [{ id, sequence? }] — links custom fields to the project (an already linked field only gets the new sequence); returns their IDs under "fields_linked".

To delete categories or unlink custom fields use remove_project_items.

Steps run in order: name, add_categories, update_categories, link_fields; each entry is sent on its own. Once one entry went through, failures are reported inline ("name_error", "add_categories_error", "update_categories_error", "link_fields_error") instead of failing the call — do not retry what went through. Only if nothing succeeded is the call an error.`,
      inputSchema: z.object({
        project_id: projectIdSchema,
        name: projectName.optional().describe('New project name, at most 128 characters; not for project_id 0'),
        add_categories: optionalList(newCategory, 'Categories to create'),
        update_categories: optionalList(categoryChange, 'Categories to change'),
        link_fields: optionalList(fieldLink, 'Custom fields to link to the project'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async ({ project_id, name, add_categories, update_categories, link_fields }) => {
      if (name === undefined && !add_categories && !update_categories && !link_fields) {
        return {
          content: [{ type: 'text', text: errorText('Nothing to change — pass name, add_categories, update_categories or link_fields.') }],
          isError: true,
        };
      }
      if (name !== undefined && project_id === 0) {
        return { content: [{ type: 'text', text: errorText('Project 0 stands for "All Projects" and cannot be renamed.') }], isError: true };
      }

      const report = new StepReport(`Project #${project_id}`, { project_id });

      if (name !== undefined) {
        try {
          const { project } = await client.patch<{ project: MantisProject }>(`projects/${project_id}`, { name });
          // Categories and parent projects in the cache carry the name as well
          await cache?.invalidate();
          report.recordChanges('name', 'renaming the project', { changes: project.name, problems: [] });
        } catch (error) {
          report.fail('name', 'renaming the project', `${projectErrorText(error, name, 'manage_project_threshold')}.`);
        }
      }

      if (add_categories) {
        const outcome = await runEach(add_categories, c => `category "${c.name}"`, c => endpoint('Adding categories',
          () => client.post<{ category: ApiCategory }>(`projects/${project_id}/categories`, definedFields(c))).then(r => r.category));
        report.record('add_categories', 'adding categories', 'categories_added', outcome);
        // Global categories show up in every project; whether subprojects
        // inherit project categories depends on server config.
        if (outcome.done.length > 0) {
          await cache?.patchCategories((pid, categories) => (project_id === 0 || pid === project_id
            ? [...categories, ...outcome.done.map(cachedCategory)]
            : categories));
        }
      }

      if (update_categories) {
        const outcome = await runEach(update_categories, c => `category ${c.id}`, ({ id, ...fields }) => endpoint('Changing categories',
          () => client.patch<{ category: ApiCategory }>(`projects/${project_id}/categories/${id}`, definedFields(fields))).then(r => r.category));
        report.record('update_categories', 'changing categories', 'categories_updated', outcome);
        if (outcome.done.length > 0) {
          const changed = new Map(outcome.done.map(c => [c.id, cachedCategory(c)]));
          await cache?.patchCategories((_pid, categories) => categories.map(c => changed.get(c.id) ?? c));
        }
      }

      if (link_fields) {
        const outcome = await runEach(link_fields, f => `field ${f.id}`, ({ id, sequence }) => endpoint('Linking custom fields',
          () => client.post<unknown>(`projects/${project_id}/fields/${id}`, definedFields({ sequence }))).then(() => id));
        report.record('link_fields', 'linking custom fields', 'fields_linked', outcome);
      }

      return report.finish(errorText);
    }
  );

  // ---------------------------------------------------------------------------
  // remove_project_items
  // ---------------------------------------------------------------------------

  server.registerTool(
    'remove_project_items',
    {
      title: 'Remove Project Items',
      description: `Permanently delete categories of a MantisBT project and unlink custom fields from it. ${PERMISSION_NOTE}

- delete_categories: category IDs to delete. MantisBT refuses to delete a category that issues still use — move those issues to another category first (update_issue). The category must belong to project_id itself (global categories: project_id 0).
- unlink_fields: custom field IDs to unlink from the project. The values stored in the project's issues stay in the database but are no longer shown.

Returns the IDs that went through under "categories_deleted" and "fields_unlinked". Each ID is sent on its own; once one went through, failures are reported inline ("delete_categories_error", "unlink_fields_error") instead of failing the call. Only if nothing succeeded is the call an error.`,
      inputSchema: z.object({
        project_id: projectIdSchema,
        delete_categories: ids('Category IDs to delete — use get_project with include: ["categories"]'),
        unlink_fields: ids('Custom field IDs to unlink from the project'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: false,
      },
    },
    async ({ project_id, delete_categories, unlink_fields }) => {
      if (!delete_categories && !unlink_fields) {
        return {
          content: [{ type: 'text', text: errorText('Nothing to remove — pass delete_categories or unlink_fields.') }],
          isError: true,
        };
      }

      const report = new StepReport(`Project #${project_id}`, { project_id });

      if (delete_categories) {
        const outcome = await runEach(delete_categories, id => `category ${id}`, id => endpoint('Deleting categories',
          () => client.delete<unknown>(`projects/${project_id}/categories/${id}`)).then(() => id));
        report.record('delete_categories', 'deleting categories', 'categories_deleted', outcome);
        if (outcome.done.length > 0) {
          const deleted = new Set(outcome.done);
          await cache?.patchCategories((_pid, categories) => categories.filter(c => !deleted.has(c.id)));
        }
      }

      if (unlink_fields) {
        const outcome = await runEach(unlink_fields, id => `field ${id}`, id => endpoint('Unlinking custom fields',
          () => client.delete<unknown>(`projects/${project_id}/fields/${id}`)).then(() => id));
        report.record('unlink_fields', 'unlinking custom fields', 'fields_unlinked', outcome);
      }

      return report.finish(errorText);
    }
  );
}
