import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { coerceBool, coerceJson } from '../coerce.js';
import { MantisClient } from '../client.js';
import type { MantisCategory, MantisIdName } from '../types.js';
import { getVersionHint } from '../version-hint.js';
import { MetadataCache } from '../cache.js';
import { requiresMantis229 } from '../mantis-features.js';
import { runEach, StepReport } from '../step-report.js';

// Project categories and custom field links via the REST endpoints of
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
/** Optional non-empty list; some clients send it as a JSON string. */
const list = <T extends z.ZodTypeAny>(item: T, what: string) =>
  z.preprocess(coerceJson, z.array(item).min(1).optional()).describe(what);
const ids = (what: string) => list(z.coerce.number().int().positive(), what);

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

/** Drops undefined values so the request only carries what the caller set. */
function definedFields(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).filter(([, v]) => v !== undefined));
}

/** Reduced to what the metadata cache stores for a category. */
const cachedCategory = ({ id, name, project }: ApiCategory): MantisCategory => ({ id, name, ...(project && { project }) });

export function registerProjectAdminTools(server: McpServer, client: MantisClient, cache?: MetadataCache): void {

  const endpoint = <T>(feature: string, call: () => Promise<T>) => requiresMantis229(client, feature, call);

  // ---------------------------------------------------------------------------
  // update_project
  // ---------------------------------------------------------------------------

  server.registerTool(
    'update_project',
    {
      title: 'Update Project',
      description: `Add or change categories of a MantisBT project and link custom fields to it. ${PERMISSION_NOTE}

- add_categories: [{ name, handler?: { id } | { name }, enabled? }] — returns the created categories under "categories_added".
- update_categories: [{ id, name?, handler?: { id } | { name } | null, enabled? }] — returns the changed categories under "categories_updated". The category must belong to project_id itself (global categories: project_id 0).
- link_fields: [{ id, sequence? }] — links custom fields to the project (an already linked field only gets the new sequence); returns their IDs under "fields_linked".

To delete categories or unlink custom fields use remove_project_items.

Steps run in order: add_categories, update_categories, link_fields; each entry is sent on its own. Once one entry went through, failures are reported inline ("add_categories_error", "update_categories_error", "link_fields_error") instead of failing the call — do not retry what went through. Only if nothing succeeded is the call an error.`,
      inputSchema: z.object({
        project_id: projectIdSchema,
        add_categories: list(newCategory, 'Categories to create'),
        update_categories: list(categoryChange, 'Categories to change'),
        link_fields: list(fieldLink, 'Custom fields to link to the project'),
      }),
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
      },
    },
    async ({ project_id, add_categories, update_categories, link_fields }) => {
      if (!add_categories && !update_categories && !link_fields) {
        return {
          content: [{ type: 'text', text: errorText('Nothing to change — pass add_categories, update_categories or link_fields.') }],
          isError: true,
        };
      }

      const report = new StepReport(`Project #${project_id}`, { project_id });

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
