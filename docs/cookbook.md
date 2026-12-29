# Cookbook

Tool-oriented recipes for the MantisBT MCP server — each recipe shows exactly which tool to call and with which parameters. For natural language prompt examples, see [examples.md](examples.md).

---

+ [Connection setup](#connection-setup)
  + [Connect to an installation without URL rewriting](#connect-to-an-installation-without-url-rewriting)
  + [Offer only some tool groups](#offer-only-some-tool-groups)
+ [Discovering your instance](#discovering-your-instance)
  + [Get all projects](#get-all-projects)
  + [Valid select fields and enum values](#valid-select-fields-and-enum-values)
  + [Read configuration options](#read-configuration-options)
+ [Issues](#issues)
  + [Fetch a single issue](#fetch-a-single-issue)
  + [Fetch multiple issues in one call](#fetch-multiple-issues-in-one-call)
  + [List issues (paginated)](#list-issues-paginated)
  + [Reduce response size with `select`](#reduce-response-size-with-select)
  + [Filter by status](#filter-by-status)
  + [Filter by assignee or reporter](#filter-by-assignee-or-reporter)
  + [Apply a saved filter](#apply-a-saved-filter)
  + [Count issues per status, handler, priority or category](#count-issues-per-status-handler-priority-or-category)
  + [Create an issue](#create-an-issue)
  + [Status changes as in the web interface](#status-changes-as-in-the-web-interface)
  + [Close an issue (status + resolution)](#close-an-issue-status--resolution)
  + [Resolve an issue with a reason note (single call)](#resolve-an-issue-with-a-reason-note-single-call)
  + [Get a short response instead of the whole issue](#get-a-short-response-instead-of-the-whole-issue)
  + [Set custom fields](#set-custom-fields)
  + [Reassign an issue](#reassign-an-issue)
  + [Set fix version](#set-fix-version)
  + [Move an issue to another project](#move-an-issue-to-another-project)
+ [Notes](#notes)
  + [Get notes for an issue](#get-notes-for-an-issue)
  + [Add a public note](#add-a-public-note)
  + [Add a private note](#add-a-private-note)
  + [Delete a note](#delete-a-note)
  + [Edit a note](#edit-a-note)
+ [File Attachments](#file-attachments)
  + [Upload a local file](#upload-a-local-file)
  + [Upload file content (base64)](#upload-file-content-base64)
  + [List attachments](#list-attachments)
  + [Read an attachment](#read-an-attachment)
  + [Delete an attachment](#delete-an-attachment)
+ [Relationships](#relationships)
  + [Mark as duplicate](#mark-as-duplicate)
  + [Link as related](#link-as-related)
  + [Set a blocking relationship](#set-a-blocking-relationship)
  + [Remove a relationship](#remove-a-relationship)
+ [Tags](#tags)
  + [Attach tags by name](#attach-tags-by-name)
  + [Detach a tag](#detach-a-tag)
+ [Monitors (Watchers)](#monitors-watchers)
  + [Change watchers via update_issue](#change-watchers-via-update_issue)
  + [Add a watcher (deprecated)](#add-a-watcher-deprecated)
  + [Remove a watcher (deprecated)](#remove-a-watcher-deprecated)
+ [Semantic Search](#semantic-search)
  + [Build the initial index](#build-the-initial-index)
  + [Incremental index update](#incremental-index-update)
  + [Check index status](#check-index-status)
  + [Search by meaning](#search-by-meaning)
  + [Search for an identifier](#search-for-an-identifier)
  + [Search with field enrichment](#search-with-field-enrichment)
  + [Search with keyword highlights](#search-with-keyword-highlights)
+ [Projects & Categories](#projects--categories)
  + [Get a project with categories, users and versions](#get-a-project-with-categories-users-and-versions)
  + [List project categories](#list-project-categories)
  + [Find a project member](#find-a-project-member)
  + [Create a project version](#create-a-project-version)
  + [Update a project version](#update-a-project-version)
  + [Release a version and create the next bugfix placeholder (deprecated)](#release-a-version-and-create-the-next-bugfix-placeholder-deprecated)
  + [Delete a project version](#delete-a-project-version)
  + [Add and change project categories](#add-and-change-project-categories)
  + [Delete categories and unlink custom fields](#delete-categories-and-unlink-custom-fields)
+ [Metadata](#metadata)
  + [Get a metadata summary](#get-a-metadata-summary)
  + [Refresh the metadata cache](#refresh-the-metadata-cache)
  + [Get the full metadata cache](#get-the-full-metadata-cache)
+ [Version & Diagnostics](#version--diagnostics)
  + [Get versions (MCP server and MantisBT)](#get-versions-mcp-server-and-mantisbt)
  + [Get the current user](#get-the-current-user)
+ [Resources](#resources)
  + [Read the current user profile](#read-the-current-user-profile)
  + [Read all projects](#read-all-projects)
  + [Read a single project with all details](#read-a-single-project-with-all-details)
  + [Read issue enum values](#read-issue-enum-values)
+ [Prompts](#prompts)
  + [Create a bug report](#create-a-bug-report)
  + [Create a feature request](#create-a-feature-request)
  + [Summarize an issue](#summarize-an-issue)
  + [Project status report](#project-status-report)
+ [Destructive Operations](#destructive-operations)
  + [Delete an issue](#delete-an-issue)

---

## Connection setup

### Connect to an installation without URL rewriting

Some MantisBT installations serve the REST API only through its front controller — typically Apache without `mod_rewrite`, or IIS without a rewrite module. There, `/api/rest/issues` returns 404 while `/api/rest/index.php/issues` works.

**Option A — set the flag explicitly:**

```json
{
  "env": {
    "MANTIS_BASE_URL": "https://mantis.example.com",
    "MANTIS_API_KEY": "your-api-token",
    "MANTIS_USE_INDEX_PHP": "true"
  }
}
```

**Option B — paste the full REST URL and let the server detect it:**

```json
{
  "env": {
    "MANTIS_BASE_URL": "https://mantis.example.com/api/rest/index.php",
    "MANTIS_API_KEY": "your-api-token"
  }
}
```

When `MANTIS_BASE_URL` ends with `/api/rest/index.php`, index.php routing is enabled automatically. An explicitly set `MANTIS_USE_INDEX_PHP` always wins over the detection — setting it to `false` alongside such a URL forces plain `/api/rest/` routing and logs a warning on stderr.

**Verify:** call `get_version`. A successful response means the routing is correct.

---

### Offer only some tool groups

By default 44 tools are active (search and `create_project` off). Restrict them with `MANTIS_TOOLSETS` to keep the model's context shorter and load only what is needed for the task. Use `MANTIS_DISABLE_DESTRUCTIVE=true` to hide every destructive tool regardless of the active groups; `update_issue` then also rejects `remove_monitors`.

Valid group names: `issues`, `notes`, `links`, `files`, `projects`, `versions`, `meta`, `search`. An unknown name stops the server at startup with a message listing the valid ones. Deprecated tools belong to the same group as their replacement, except `attach_tags` and `detach_tag`, which stay in `links`. For the complete group-to-tool mapping see [Limit the offered tools in the README](../README.md#limit-the-offered-tools).

**Example A — triage setup** (`issues`, `notes`, `meta`; no destructive operations):

```json
{
  "env": {
    "MANTIS_BASE_URL": "https://mantis.example.com",
    "MANTIS_API_KEY": "your-api-token",
    "MANTIS_TOOLSETS": "issues,notes,meta",
    "MANTIS_DISABLE_DESTRUCTIVE": "true"
  }
}
```

**Example B — all groups, delete-protection only** (37 of the 44 default tools):

```json
{
  "env": {
    "MANTIS_BASE_URL": "https://mantis.example.com",
    "MANTIS_API_KEY": "your-api-token",
    "MANTIS_DISABLE_DESTRUCTIVE": "true"
  }
}
```

The `search` group additionally requires `MANTIS_SEARCH_ENABLED=true`. Without the `search` group in `MANTIS_TOOLSETS`, the search module — index, embedding model, background sync — is not started at all, even if `MANTIS_SEARCH_ENABLED=true` is set.

> **HTTP server:** for a standalone server with `TRANSPORT=http` — token or per-user MantisBT key authentication, per-user metadata caches, upload restrictions — see [HTTP mode in the README](../README.md#http-mode). With a caller's own key, semantic search is unavailable.

---

## Discovering your instance

### Get all projects

Returns the full list of projects accessible with your API key.

**Tool:** `list_projects`

**Parameters:** _(none)_

**Request:**

```json
{}
```

**Response:**

```json
[
  { "id": 3, "name": "Webshop", "status": { "id": 10, "name": "development" }, "enabled": true },
  { "id": 5, "name": "Backend API", "status": { "id": 10, "name": "development" }, "enabled": true }
]
```

---

### Valid select fields and enum values

Returns the valid `select` field names and the enum values (severity, status, priority, resolution, reproducibility) for this MantisBT server in one call. Use this before building a `select` string or before setting enum fields on `create_issue` / `update_issue`.

**Tool:** `get_issue_schema`

**Parameters:**
+ `project_id` — _(optional)_ restrict the field discovery sample to a specific project

**Request:**

```json
{}
```

**Response:**

```json
{
  "fields": [
    "additional_information", "attachments", "category", "created_at",
    "description", "fixed_in_version", "handler", "id", "notes",
    "priority", "project", "relationships", "reporter", "resolution",
    "severity", "status", "summary", "tags", "target_version",
    "updated_at", "version", "view_state"
  ],
  "fields_source": "live",
  "enums": {
    "severity": [
      { "id": 10, "name": "feature" },
      { "id": 20, "name": "trivial" },
      { "id": 50, "name": "major" },
      { "id": 60, "name": "crash" }
    ],
    "status": [
      { "id": 10, "name": "new" },
      { "id": 50, "name": "assigned" },
      { "id": 80, "name": "resolved" },
      { "id": 90, "name": "closed" }
    ],
    "priority": [
      { "id": 10, "name": "none" },
      { "id": 20, "name": "low" },
      { "id": 30, "name": "normal" },
      { "id": 40, "name": "high" },
      { "id": 50, "name": "urgent" },
      { "id": 60, "name": "immediate" }
    ],
    "resolution": [
      { "id": 10, "name": "open" },
      { "id": 20, "name": "fixed" },
      { "id": 60, "name": "duplicate" }
    ],
    "reproducibility": [
      { "id": 10, "name": "always" },
      { "id": 30, "name": "sometimes" },
      { "id": 70, "name": "have not tried" }
    ]
  }
}
```

`fields_source` is `"cache"`, `"live"`, or `"static"`. On localized installations each enum entry may include a `label` (localized) and a `canonical_name` (standard English). `create_issue` accepts both — pass the canonical English name (e.g. `minor`) or the localized name; the server resolves it automatically.

> **Deprecated:** `get_issue_fields` (fields only) and `get_issue_enums` (enums only) are superseded by `get_issue_schema` — they will be removed in 2.0.0. The resource `mantis://enums` stays.

---

### Read configuration options

Returns the raw value of one or more MantisBT configuration options, for example the status workflow — which status may follow which. The server passes MantisBT's answer through unchanged.

**Tool:** `get_config`

**Parameters:**
+ `options` — array of configuration option names, e.g. `"status_enum_workflow"`, `"status_enum_string"`, `"view_state_enum_string"`, `"access_levels_enum_string"`

**Request:**

```json
{
  "options": ["status_enum_workflow"]
}
```

**Response (excerpt):**

```json
{
  "configs": [
    {
      "option": "status_enum_workflow",
      "value": {
        "10": "20:feedback,30:acknowledged,40:confirmed,50:assigned,80:resolved",
        "50": "10:new,20:feedback,80:resolved"
        // ...
      }
    }
  ]
}
```

Each key of `value` is a current status ID, the string lists the statuses reachable from it as `id:name` pairs.

---

## Issues

### Fetch a single issue

Retrieves a single issue by its numeric ID including notes, attachments, tags, and relationships.

**Tool:** `get_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `select` — _(optional)_ comma-separated field list (server-side projection); significantly reduces response size for large issues, e.g. `"id,summary,status,notes"`

> **Deprecated:** `id` is the former name of `issue_id` — it still works but will be removed in 2.0.0. If both are given with different values, the call fails.

**Request:**

```json
{
  "issue_id": 1042
}
```

Compact variant (only the fields you need):

```json
{
  "issue_id": 1042,
  "select": "id,summary,status,handler"
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login button unresponsive on mobile Safari",
  "description": "Tapping the login button on iPhone 14 / Safari 17 does nothing.",
  "project": { "id": 3, "name": "Webshop" },
  "category": { "id": 1, "name": "UI" },
  "status": { "id": 50, "name": "assigned" },
  "resolution": { "id": 10, "name": "open" },
  "priority": { "id": 30, "name": "normal" },
  "severity": { "id": 50, "name": "major" },
  "reporter": { "id": 4, "name": "jsmith" },
  "handler": { "id": 7, "name": "jdoe" },
  "created_at": "2024-11-03T09:14:22+00:00",
  "updated_at": "2024-11-05T14:02:11+00:00",
  "tags": [],
  "notes": [],
  "attachments": [],
  "relationships": [],
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

---

### Fetch multiple issues in one call

Fetches up to 50 issues in a single MCP call. Requests run in parallel (max 5 concurrent). Missing or inaccessible IDs return `null` at their position — the call never fails due to individual missing IDs.

**Tool:** `get_issue`

**Parameters:**
+ `issue_ids` — array of numeric issue IDs (1–50)
+ `select` — _(optional)_ comma-separated field list

> **Deprecated:** `ids` is the former name of `issue_ids` — it still works but will be removed in 2.0.0.

**Request:**

```json
{
  "issue_ids": [1042, 1041, 9999]
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login button unresponsive on mobile Safari",
      "status": { "id": 50, "name": "assigned" },
      "view_url": "https://mantis.example.com/view.php?id=1042"
    },
    {
      "id": 1041,
      "summary": "Checkout total rounds incorrectly",
      "status": { "id": 40, "name": "confirmed" },
      "view_url": "https://mantis.example.com/view.php?id=1041"
    },
    null
  ],
  "requested": 3,
  "found": 2,
  "failed": 1
}
```

> **Note:** `null` entries indicate IDs that were not found or could not be accessed. Check `failed` to see how many IDs could not be retrieved.

> **Deprecated:** `get_issues` provides the same functionality but is deprecated — use `get_issue` with `issue_ids` as shown above; `get_issues` will be removed in 2.0.0.

---

### List issues (paginated)

Returns a paginated list of issues, optionally scoped to a project.

**Tool:** `list_issues`

**Parameters:**
+ `project_id` — _(optional)_ numeric project ID
+ `page` — _(optional)_ page number, default 1
+ `page_size` — _(optional)_ issues per page, default 50

**Request:**

```json
{
  "project_id": 3,
  "page": 1,
  "page_size": 25
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login button unresponsive on mobile Safari",
      "status": { "id": 50, "name": "assigned" },
      "handler": { "id": 7, "name": "jdoe" },
      "view_url": "https://mantis.example.com/view.php?id=1042"
    },
    {
      "id": 1041,
      "summary": "Checkout total rounds incorrectly",
      "status": { "id": 40, "name": "confirmed" },
      "handler": { "id": 4, "name": "jsmith" },
      "view_url": "https://mantis.example.com/view.php?id=1041"
    }
    // ...
  ]
}
```

---

### Reduce response size with `select`

Pass a comma-separated list of field names to receive only the fields you need. Significantly reduces payload size for large lists.

**Tool:** `list_issues`

**Parameters:**
+ `project_id` — _(optional)_ numeric project ID
+ `select` — comma-separated field names

**Request:**

```json
{
  "project_id": 3,
  "select": "id,summary,status,handler"
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login button unresponsive on mobile Safari",
      "status": { "id": 50, "name": "assigned" },
      "handler": { "id": 7, "name": "jdoe" },
      "view_url": "https://mantis.example.com/view.php?id=1042"
    }
    // ...
  ]
}
```

> **Note:** Use `get_issue_schema()` to see all available field names.

> **Note:** `view_url` is always present in all issue responses — it is injected by the MCP server and is not affected by the `select` parameter.

---

### Filter by status

Returns only issues with a specific status. The filter is applied client-side — the tool scans up to 500 issues internally. If that limit ends the search before the page is full, the response contains `"truncated": true`.

**Tool:** `list_issues`

**Parameters:**
+ `project_id` — _(optional)_ numeric project ID
+ `status` — status name string (e.g. `"new"`, `"assigned"`, `"resolved"`)

**Request:**

```json
{
  "project_id": 3,
  "status": "assigned"
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login button unresponsive on mobile Safari",
      "status": { "id": 50, "name": "assigned" },
      "handler": { "id": 7, "name": "jdoe" }
    }
    // ...
  ]
}
```

> **Note:** Canonical status names (e.g. `"new"`, `"resolved"`) are resolved to their numeric ID and matched by `issue.status.id` — this works correctly even on localized installations where the API returns translated status names. Localized names passed directly (e.g. `"Neu"`) are matched by name as a fallback. The `"open"` shorthand (all statuses with id < 80) is always available regardless of installation language.

> **Note:** For large projects with many issues, use a pre-saved MantisBT filter via `filter_id` instead — client-side filtering only scans the first 500 issues (10 pages × 50). With `sort` all matching issues are scanned, see [Sort issues](#sort-issues).

---

### Filter by assignee or reporter

Returns issues filtered by the assigned user or reporter. Both filters are applied client-side.

**Tool:** `list_issues`

**Parameters:**
+ `project_id` — _(optional)_ numeric project ID
+ `assigned_to` — _(optional)_ numeric user ID of the assignee
+ `reporter_id` — _(optional)_ numeric user ID of the reporter

**Request:**

```json
{
  "project_id": 3,
  "assigned_to": 7
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login button unresponsive on mobile Safari",
      "status": { "id": 50, "name": "assigned" },
      "handler": { "id": 7, "name": "jdoe" }
    }
    // ...
  ]
}
```

---

### Apply a saved filter

Use a pre-saved MantisBT filter by its ID. This is the recommended approach for large datasets.

**Step 1 — List available filters:**

**Tool:** `list_filters`

**Request:**

```json
{}
```

**Response:**

```json
[
  { "id": 12, "name": "My open issues", "owner": { "id": 4, "name": "jsmith" } },
  { "id": 15, "name": "Critical bugs", "owner": { "id": 4, "name": "jsmith" } }
]
```

**Step 2 — Fetch issues using the filter ID:**

**Tool:** `list_issues`

**Parameters:**
+ `filter_id` — numeric filter ID from step 1

**Request:**

```json
{
  "filter_id": 12
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 1042,
      "summary": "Login button unresponsive on mobile Safari",
      "status": { "id": 50, "name": "assigned" },
      "handler": { "id": 7, "name": "jdoe" }
    }
    // ...
  ]
}
```

---

### Sort issues

Returns the matching issues in the requested order, e.g. the open issues that have been untouched the longest. The MCP server sorts them itself, because the MantisBT REST API does not support sorting.

**Tool:** `list_issues`

**Parameters:**
+ `sort` — _(optional)_ `"id"`, `"updated_at"` (alias `"last_updated"`), `"created_at"`, `"priority"`, `"severity"`, `"status"`, `"resolution"`, `"summary"`, `"category"`, `"handler"` or `"reporter"`; other values are rejected
+ `direction` — _(optional)_ `"ASC"` or `"DESC"` (default); without `sort` it applies to `"updated_at"`
+ all filters, `page`, `page_size` and `select` as usual

**Request:**

```json
{
  "project_id": 3,
  "status": "open",
  "sort": "updated_at",
  "direction": "ASC",
  "page_size": 2,
  "select": "id,summary,updated_at"
}
```

**Response:**

```json
{
  "issues": [
    {
      "id": 212,
      "summary": "Export drops the last CSV column",
      "updated_at": "2024-03-11T09:14:52+01:00",
      "view_url": "https://mantis.example.com/view.php?id=212"
    },
    {
      "id": 347,
      "summary": "Tooltip hidden behind the dialog",
      "updated_at": "2024-06-02T16:40:07+02:00",
      "view_url": "https://mantis.example.com/view.php?id=347"
    }
  ]
}
```

> **Note:** Priority, severity, status and resolution are sorted by their numeric ID, not by name. Issues without a value (e.g. no handler) come last in both directions; equal values are ordered by issue ID.

> **Note:** Without `sort` and `direction` the last updated issue comes first. A saved filter (`filter_id`) keeps its own order unless one of the two is given.

> **Note:** All matching issues are loaded before sorting, up to a limit of 50,000 (about 1 s for 8,300 issues); if the limit is reached, the response contains `"truncated": true`. A `select` without long fields such as `description` or `notes` saves one request per returned issue.

---

### Count issues per status, handler, priority or category

Returns the number of matching issues grouped by a single field instead of listing individual issues — far fewer tokens than reading all pages.

**Tool:** `list_issues`

**Parameters:**
+ `project_id` — _(optional)_ numeric project ID
+ `group_by` — `"status"`, `"handler"`, `"priority"`, or `"category"`
+ `status`, `assigned_to`, `reporter_id`, date filters — _(optional)_ all filters still apply; `page`, `page_size`, `select`, `sort`, and `direction` are ignored

**Request:**

```json
{
  "project_id": 3,
  "group_by": "status"
}
```

**Response:**

```json
{
  "group_by": "status",
  "total": 604,
  "groups": [
    { "id": 80, "name": "resolved", "label": "resolved", "count": 412 },
    { "id": 50, "name": "assigned", "label": "assigned", "count": 98 },
    { "id": 40, "name": "confirmed", "label": "confirmed", "count": 57 },
    { "id": 20, "name": "feedback", "label": "feedback", "count": 37 }
  ]
}
```

Groups are sorted by count descending, then by name ascending. The `label` field contains the localized display name and is omitted for groups that have no label (e.g. handler).

**Request (handler, open issues only):**

```json
{
  "project_id": 3,
  "group_by": "handler",
  "status": "open"
}
```

**Response:**

```json
{
  "group_by": "handler",
  "total": 185,
  "groups": [
    { "id": 7, "name": "jdoe", "count": 72 },
    { "id": 4, "name": "jsmith", "count": 68 },
    { "id": null, "name": "(unassigned)", "count": 45 }
  ]
}
```

> **Note:** The server scans all matching issues up to a limit of 50,000. If the limit is reached, the response contains `"truncated": true` and the counts are incomplete. This is a much larger scan than the 500-issue limit of client-side filters in `list_issues`.

---

### Create an issue

Creates a new issue in MantisBT.

**Tool:** `create_issue`

**Parameters:**
+ `summary` — issue title; a single line of at most 128 characters (MantisBT 2.29 rejects line breaks and longer titles, so the server checks this before the request — put details into `description`)
+ `project_id` — numeric project ID
+ `category` — category name string
+ `description` — detailed description (required)
+ `priority` — _(optional)_ priority: canonical English name (`none`, `low`, `normal`, `high`, `urgent`, `immediate`) or localized label. Default: `"normal"`. Use `get_issue_schema()` to see all available values.
+ `severity` — _(optional)_ severity: canonical English name (`feature`, `trivial`, `text`, `tweak`, `minor`, `major`, `crash`, `block`) or localized label. Default: `"minor"`. Use `get_issue_schema()` to see all available values.
+ `handler` — _(optional)_ assignee username (resolved to ID automatically)
+ `handler_id` — _(optional)_ assignee numeric user ID (alternative to `handler`)

**Request:**

```json
{
  "summary": "Login button unresponsive on mobile Safari",
  "project_id": 3,
  "category": "UI",
  "description": "Tapping the login button on iPhone 14 / Safari 17 does nothing.",
  "severity": "major",
  "handler": "jsmith"
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login button unresponsive on mobile Safari",
  "description": "Tapping the login button on iPhone 14 / Safari 17 does nothing.",
  "project": { "id": 3, "name": "Webshop" },
  "category": { "id": 1, "name": "UI" },
  "status": { "id": 10, "name": "new" },
  "resolution": { "id": 10, "name": "open" },
  "priority": { "id": 30, "name": "normal" },
  "severity": { "id": 50, "name": "major" },
  "reporter": { "id": 4, "name": "jsmith" },
  "handler": { "id": 4, "name": "jsmith" },
  "created_at": "2024-11-03T09:14:22+00:00",
  "updated_at": "2024-11-03T09:14:22+00:00",
  "tags": [],
  "notes": [],
  "attachments": [],
  "relationships": [],
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

**Error: unknown severity or priority**

The server first checks canonical English names, then falls back to a live enum lookup. An error is only returned if the value matches neither:

> Error: Invalid severity "xyz". Valid canonical names: feature, trivial, text, tweak, minor, major, crash, block. Call get_issue_schema to see localized labels.

Use `get_issue_schema` to discover all accepted values — both canonical and localized names work.

---

### Status changes as in the web interface

The MantisBT web interface adjusts further fields when the status changes, the REST API does not. `update_issue` makes up for that:

| Change | What `update_issue` adds |
|---|---|
| Handler set on an issue without one, status below "assigned" | Status "assigned", if the project uses `auto_set_status_to_assigned` and the workflow allows it |
| Resolved or closed without a resolution | Resolution "fixed", or "duplicate" if the issue is linked as a duplicate |
| Reopened, i.e. from resolved to "feedback" or lower | Resolution "reopened" |
| Status "feedback" together with `note` | Nothing, but the note is added first: with `reassign_on_feedback`, MantisBT would otherwise end "feedback" right away. If the call also changes `view_state`, the visibility goes first and the note last |

Values you pass always win. The settings of the issue's project apply; if they cannot be read, only the given fields are sent. `dry_run` shows the added values. If MantisBT rejects the status "assigned", the issue is still assigned and the response contains `status_error`.

Set `MANTIS_STATUS_AUTOMATION=false` to turn all of this off and send exactly the given fields.

---

### Close an issue (status + resolution)

Resolves an issue. If `resolution` is missing, `update_issue` sets "fixed" — pass it for any other outcome. With `MANTIS_STATUS_AUTOMATION=false`, always set both fields, otherwise the resolution stays "open".

**Tool:** `update_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `fields.status` — status object with name
+ `fields.resolution` — resolution object with id

> **Deprecated:** `id` is the former name of `issue_id` — it still works but will be removed in 2.0.0. Without an issue ID the call fails with `Pass "issue_id" (the numeric issue ID).`

> **Note:** All enum fields (`status`, `priority`, `severity`, `resolution`, `reproducibility`) accept the canonical English name, a localized name, or a numeric `id`. The server resolves names to IDs automatically — IDs are always sent to the API, ensuring language-independence.

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "status": { "name": "resolved" },
    "resolution": { "id": 20 }
  }
}
```

**Response (excerpt):**

```json
{
  "id": 1042,
  "summary": "Login button unresponsive on mobile Safari",
  "status": { "id": 80, "name": "resolved" },
  "resolution": { "id": 20, "name": "fixed" },
  "updated_at": "2024-11-06T10:30:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Note:** Resolution ID 20 is "fixed" in a default MantisBT installation. Use `get_issue_schema()` to confirm the correct ID for your instance.

> **Note:** The status change must follow the status workflow of your instance. If MantisBT 2.29 rejects a transition, the error message lists the allowed next statuses — set one of those first (the workflow can be read with `get_config`, see [Read configuration options](#read-configuration-options)).

---

### Resolve an issue with a reason note (single call)

Changes the status and appends a note explaining the change — in one `update_issue` call, no separate `add_note` needed.

**Tool:** `update_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `fields` — fields to change
+ `note` — note text appended after a successful update
+ `note_view_state` — _(optional)_ `"public"` (default) or `"private"`

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "status": { "name": "resolved" },
    "resolution": { "id": 20 }
  },
  "note": "Fixed in commit abc123 — the touch event handler was missing on iOS."
}
```

**Response:** the updated issue plus a `note` object with its `view_url`.

> **Note:** If the update succeeds but the note fails, the response contains `note_error` instead of failing the whole call — retry with `add_note`. For a note without field changes use `add_note` directly.

---

### Get a short response instead of the whole issue

By default `update_issue` and `create_issue` return the whole issue, including description, notes and history — several thousand tokens on a busy issue. With `response: "short"` you get only what confirms the change.

**Tool:** `update_issue` (works the same way for `create_issue`)

**Parameters:**
+ `response` — _(optional)_ `"full"` (default) or `"short"`. The default changes to `"short"` in 2.0.0.

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "status": { "name": "resolved" },
    "resolution": { "id": 20 }
  },
  "note": "Fixed in commit abc123.",
  "response": "short"
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login fails on iOS",
  "status": { "id": 80, "name": "resolved", "label": "resolved" },
  "resolution": { "id": 20, "name": "fixed", "label": "fixed" },
  "updated_at": "2026-11-09T13:21:00+01:00",
  "view_url": "https://mantis.example.com/view.php?id=1042",
  "note": { "id": 4957, "view_url": "https://mantis.example.com/view.php?id=1042#bugnote4957" }
}
```

`update_issue` returns `id`, `summary`, `status`, `resolution`, `updated_at`, `view_url` and every field you changed; `custom_fields` and `notes` (edits via `fields.notes`) are narrowed to the entries you changed, an appended note to `id` and `view_url`. `monitors` and the `*_error` keys appear as with `"full"`. `create_issue` returns `id`, `summary`, `project`, `category`, `status`, `handler`, `created_at` and `view_url`.

---

### Set custom fields

Writes custom field values on create or update. The same `custom_fields` format works for both `create_issue` and `update_issue` (inside `fields`).

**Tool:** `update_issue`

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "custom_fields": [
      { "field": { "name": "Customer" }, "value": "ACME Corp" },
      { "field": { "id": 3 }, "value": "2026-07-01" }
    ]
  }
}
```

> **Note:** Only the listed custom fields are changed — others stay untouched. Use `get_issue_schema()` or `get_metadata()` to discover available custom fields per project. Values are always strings.

---

### Reassign an issue

Changes the handler (assignee) of an existing issue.

**Tool:** `update_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `fields.handler` — user reference: `{ "name": "<username>" }` or `{ "id": <user_id> }`

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "handler": { "name": "jdoe" }
  }
}
```

**Response (excerpt):**

```json
{
  "id": 1042,
  "summary": "Login button unresponsive on mobile Safari",
  "status": { "id": 50, "name": "assigned" },
  "handler": { "id": 7, "name": "jdoe" },
  "updated_at": "2024-11-06T11:00:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Note:** If the issue has no handler yet and its status is below "assigned", it also moves to "assigned", see [Status changes as in the web interface](#status-changes-as-in-the-web-interface).

---

### Set fix version

Sets the `fixed_in_version` field on an issue.

**Tool:** `update_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `fields.fixed_in_version` — version reference: `{ "name": "<version name>" }` or `{ "id": <version_id> }`

**Request:**

```json
{
  "issue_id": 1042,
  "fields": {
    "fixed_in_version": { "name": "2.1.0" }
  }
}
```

**Response (excerpt):**

```json
{
  "id": 1042,
  "summary": "Login button unresponsive on mobile Safari",
  "fixed_in_version": { "name": "2.1.0" },
  "updated_at": "2024-11-06T11:15:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Note:** Use `get_project` with `include: ["versions"]` to list valid version names for a project.

---

### Move an issue to another project

Moves an issue to another project and sets a category of the target project in the same call. Requires MantisBT 2.29 or newer; older servers get an error saying so.

**Tool:** `update_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `move_to_project` — target project as `{ "id": <project_id> }` or `{ "name": "<project name>" }`
+ `fields` — _(optional)_ fields to change after the move, e.g. a category or version of the target project
+ `note` — _(optional)_ note added after the move

**Request:**

```json
{
  "issue_id": 1042,
  "move_to_project": { "id": 12 },
  "fields": { "category": { "name": "Backend" } },
  "note": "Belongs to the backend project.",
  "response": "short"
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login button unresponsive on mobile Safari",
  "project": { "id": 12, "name": "Backend Services" },
  "category": { "id": 31, "name": "Backend" },
  "status": { "id": 50, "name": "assigned" },
  "resolution": { "id": 10, "name": "open" },
  "updated_at": "2024-11-06T11:30:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042",
  "note": { "id": 5521, "view_url": "https://mantis.example.com/view.php?id=1042#bugnote5521" }
}
```

> **Note:** The move runs before every other step. If it fails (for example because the user lacks `move_bug_threshold` in the current project or `report_bug_threshold` in the target project), nothing else is changed. If the fields fail after a successful move, the response reports `fields_error` — do not retry the move. The steps run in the order move, fields, monitors, note; a later failure is reported inline (`fields_error`, `notes_error`, `monitors_error`, `note_error`).

---

## Notes

### Get notes for an issue

Retrieves only the notes of an issue using server-side field projection. This is the preferred alternative to the deprecated `list_notes` tool.

**Tool:** `get_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `select` — `"id,notes"` (include `id` so `view_url` is always set even when the projection omits it)

**Request:**

```json
{
  "issue_id": 1042,
  "select": "id,notes"
}
```

**Response:**

```json
{
  "id": 1042,
  "notes": [
    {
      "id": 88,
      "reporter": { "id": 7, "name": "jdoe" },
      "text": "Reproduced on version 2.0.3. Root cause identified in the auth middleware.",
      "view_state": { "id": 10, "name": "public" },
      "created_at": "2024-11-05T14:02:11+00:00",
      "view_url": "https://mantis.example.com/view.php?id=1042#bugnote88"
    }
  ],
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Deprecated:** `list_notes` will be removed in 2.0.0 — use `get_issue` with `select: "id,notes"` as shown above.

---

### Add a public note

Adds a publicly visible note to an issue.

**Tool:** `add_note`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `text` — note content
+ `view_state` — _(optional)_ `"public"` (default) or `"private"`

**Request:**

```json
{
  "issue_id": 1042,
  "text": "Reproduced on version 2.0.3. Root cause identified in the auth middleware."
}
```

**Response:**

```json
{
  "id": 88,
  "reporter": { "id": 7, "name": "jdoe" },
  "text": "Reproduced on version 2.0.3. Root cause identified in the auth middleware.",
  "view_state": { "id": 10, "name": "public" },
  "created_at": "2024-11-05T14:02:11+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042#bugnote88"
}
```

---

### Add a private note

Adds a note visible only to developers and managers.

**Tool:** `add_note`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `text` — note content
+ `view_state` — `"private"`

**Request:**

```json
{
  "issue_id": 1042,
  "text": "Internal: this is caused by the session token not being refreshed.",
  "view_state": "private"
}
```

**Response:**

```json
{
  "id": 89,
  "reporter": { "id": 7, "name": "jdoe" },
  "text": "Internal: this is caused by the session token not being refreshed.",
  "view_state": { "id": 50, "name": "private" },
  "created_at": "2024-11-05T14:05:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042#bugnote89"
}
```

---

### Add a note with a screenshot

Adds a note and attaches files to the note itself, so MantisBT shows them under the comment instead of only in the issue's file list.

**Tool:** `add_note`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `text` — note content
+ `files` — list of files; each with `file_path` (preferred, a local file) or `content` (Base64) + `filename`, optionally `content_type`

`file_path` follows the same rules as for `upload_file`: disabled over HTTP unless `MANTIS_UPLOAD_DIR` is set, and for requests with the caller's own MantisBT API key.

**Request:**

```json
{
  "issue_id": 1042,
  "text": "Error after login, see screenshot.",
  "files": [
    { "file_path": "/home/jdoe/screenshots/login-error.png", "content_type": "image/png" }
  ]
}
```

**Response:**

```json
{
  "id": 91,
  "reporter": { "id": 7, "name": "jdoe" },
  "text": "Error after login, see screenshot.",
  "view_state": { "id": 10, "name": "public" },
  "created_at": "2024-11-05T14:10:00+00:00",
  "view_url": "https://mantis.example.com/view.php?id=1042#bugnote91",
  "attached_files": ["login-error.png"]
}
```

> **Note:** MantisBT refuses files when the user may not upload files or when the note needs moderation.

---

### Delete a note

Permanently removes a note from an issue.

**Tool:** `delete_note`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `note_id` — numeric note ID (from `get_issue`)

**Request:**

```json
{
  "issue_id": 1042,
  "note_id": 88
}
```

**Response:**

```
"Note #88 deleted from issue #1042."
```

> **Note:** This action is permanent and cannot be undone.

---

### Edit a note

Edits the text and/or visibility of an existing note via `update_issue`. The note ID comes from `get_issue`. At least one of `text` or `view_state` must be given. Multiple notes can be edited in a single call.

**Tool:** `update_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `fields.notes` — array of note edits: `{ id, text?, view_state? }`; omitting `view_state` keeps the note's current visibility

**Request:** _(text-only edit)_

```json
{
  "issue_id": 1042,
  "fields": {
    "notes": [
      { "id": 88, "text": "Reproduced on version 2.0.4 — auth middleware is missing a null check." }
    ]
  }
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login button unresponsive on mobile Safari",
  "notes": [
    {
      "id": 88,
      "text": "Reproduced on version 2.0.4 — auth middleware is missing a null check.",
      "view_state": { "id": 10, "name": "public" },
      "updated_at": "2024-11-06T12:00:00+00:00"
    }
  ],
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Note:** Unknown note IDs are rejected before any write. If MantisBT did not apply an edit, the response contains `notes_error` with the details instead of failing the call — only when the note edit was the only requested change does the call return an error. To add a new note use the `note` parameter or `add_note`.

---

## File Attachments

### Upload a local file

Attaches a file from the local filesystem to an issue.

**Tool:** `upload_file`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `file_path` — absolute path to the file

**Request:**

```json
{
  "issue_id": 1042,
  "file_path": "/home/user/screenshots/login-error.png"
}
```

**Response:**

```json
{
  "id": 101,
  "file_name": "login-error.png",
  "size": 14523,
  "content_type": "image/png"
}
```

> **Note:** If the MantisBT instance does not return file metadata, the response is `{ "success": true }`.

> **Note:** If `MANTIS_UPLOAD_DIR` is set, `file_path` must point to a file inside that directory. Paths outside the directory, path traversal attempts (`../`) and symbolic links that lead outside are rejected with an error. Setting it is recommended in stdio mode as well, so that a prompt injection in issue text cannot make the model upload arbitrary local files; starting with 2.0.0, `file_path` requires it. Over the HTTP transport `file_path` is disabled unless `MANTIS_UPLOAD_DIR` is set, and always for callers with their own MantisBT key (the upload directory is shared by all callers) — send the file via `content` (base64) instead. See [Security considerations](../README.md#security-considerations).

---

### Upload file content (base64)

Attaches a file by passing its base64-encoded content directly. Use this **only** as a fallback when the file is not accessible via a path on the server filesystem (e.g. in-memory data or files generated on the client side). Prefer `file_path` whenever the file exists on disk — the server reads and encodes it automatically. Over the HTTP transport a request may be at most 64 MB by default, which fits files up to about 48 MB; `MCP_HTTP_MAX_BODY_SIZE` changes the limit.

**Tool:** `upload_file`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `content` — base64-encoded file content
+ `filename` — filename including extension (required when using `content`)
+ `content_type` — _(optional)_ MIME type
+ `description` — _(optional)_ attachment description

**Request:**

```json
{
  "issue_id": 1042,
  "content": "iVBORw0KGgoAAAANSUhEUgAA...",
  "filename": "screenshot.png",
  "content_type": "image/png",
  "description": "Login error on mobile Safari"
}
```

**Response:**

```json
{
  "id": 101,
  "file_name": "screenshot.png",
  "size": 14523,
  "content_type": "image/png"
}
```

> **Note:** If the MantisBT instance does not return file metadata, the response is `{ "success": true }`.

---

### List attachments

Returns all file attachments for an issue using server-side field projection. Each attachment includes a `download_url` built from the MantisBT file download endpoint.

**Tool:** `get_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `select` — `"id,attachments"`

**Request:**

```json
{
  "issue_id": 1042,
  "select": "id,attachments"
}
```

**Response:**

```json
{
  "id": 1042,
  "attachments": [
    {
      "id": 23,
      "filename": "login-error.png",
      "size": 42318,
      "content_type": "image/png",
      "created_at": "2024-11-05T15:30:00+00:00",
      "reporter": { "id": 4, "name": "jsmith" },
      "download_url": "https://mantis.example.com/file_download.php?file_id=23&type=bug"
    }
  ],
  "view_url": "https://mantis.example.com/view.php?id=1042"
}
```

> **Deprecated:** `list_issue_files` will be removed in 2.0.0 — use `get_issue` with `select: "id,attachments"` as shown above.

---

### Read an attachment

Returns the content of one attachment, such as a log or a screenshot. This also works for files attached to a note; their IDs are in `notes[].attachments`.

**Tool:** `get_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `file_id` — attachment ID (from `get_issue`, fields `attachments` and `notes[].attachments`); cannot be combined with `issue_ids` or `select`

**Request:**

```json
{
  "issue_id": 1042,
  "file_id": 24
}
```

**Response:** two content blocks — first the metadata:

```json
{
  "id": 24,
  "filename": "error.log",
  "size": 58,
  "content_type": "text/plain",
  "created_at": "2024-11-05T15:32:00+00:00",
  "reporter": { "id": 4, "name": "jsmith" },
  "download_url": "https://mantis.example.com/file_download.php?file_id=24&type=bug"
}
```

then the content:

```
2024-11-05 15:29:58 ERROR Login failed: token has expired
```

| File | Returned as |
|---|---|
| PNG, JPEG, GIF, WebP up to 2 MB | image |
| Text files up to 100 KB (UTF-8 or Windows-1252) | text |
| Larger files, other formats such as PDF or ZIP, empty files | metadata only, with the reason in `content_omitted` |

> **Note:** Files over the limit are not downloaded from MantisBT. To see them, open `download_url` in a browser where you are logged in to MantisBT.

> **Note:** Attachments are written by whoever can report or comment in your MantisBT. Treat their content as untrusted input, see [Security considerations](../README.md#security-considerations).

---

### Delete an attachment

Permanently deletes one attachment of an issue. Requires MantisBT 2.29 or newer; older servers get an error saying so. The tool is hidden when the server runs with `MANTIS_DISABLE_DESTRUCTIVE=true`.

**Tool:** `delete_file`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `file_id` — attachment ID (from `get_issue`, field `attachments`)

**Request:**

```json
{
  "issue_id": 1042,
  "file_id": 23
}
```

**Response:**

```
Attachment #23 deleted from issue #1042.
```

---

## Relationships

### Mark as duplicate

Links issue A as a duplicate of issue B.

**Tool:** `add_relationship`

**Parameters:**
+ `issue_id` — ID of the duplicate issue (A)
+ `target_id` — ID of the original issue (B)
+ `type_name` — `"duplicate_of"`
+ `response` — _(optional)_ `"short"`: only the source issue and the new relationship. The default `"full"` returns the whole source issue including its history; it changes to `"short"` in 2.0.0.

**Request:**

```json
{
  "issue_id": 1055,
  "target_id": 1042,
  "type_name": "duplicate_of",
  "response": "short"
}
```

**Response:**

```json
{
  "id": 1055,
  "summary": "Login fails after password reset",
  "view_url": "https://mantis.example.com/view.php?id=1055",
  "relationship": {
    "id": 5,
    "type": { "id": 0, "name": "duplicate-of", "label": "duplicate of" },
    "issue": { "id": 1042, "summary": "Session token not refreshed" }
  }
}
```

---

### Link as related

Creates a non-directional "related to" link between two issues.

**Tool:** `add_relationship`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `target_id` — numeric ID of the related issue
+ `type_name` — `"related_to"`
+ `response` — _(optional)_ `"short"`: only the source issue and the new relationship. The default `"full"` returns the whole source issue including its history; it changes to `"short"` in 2.0.0.

**Request:**

```json
{
  "issue_id": 1042,
  "target_id": 1038,
  "type_name": "related_to",
  "response": "short"
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Session token not refreshed",
  "view_url": "https://mantis.example.com/view.php?id=1042",
  "relationship": {
    "id": 6,
    "type": { "id": 1, "name": "related-to", "label": "related to" },
    "issue": { "id": 1038, "summary": "Token refresh endpoint missing" }
  }
}
```

---

### Set a blocking relationship

Marks issue A as blocking issue B (B cannot proceed until A is done). The direction matters — read carefully.

**Tool:** `add_relationship`

**Parameters:**
+ `issue_id` — ID of the blocking issue (A)
+ `target_id` — ID of the blocked issue (B)
+ `type_name` — `"child_of"` (A blocks B; alias `"blocks"`) or `"parent_of"` (A depends on B; alias `"depends_on"`)
+ `response` — _(optional)_ `"short"`: only the source issue and the new relationship. The default `"full"` returns the whole source issue including its history; it changes to `"short"` in 2.0.0.

**Example — A blocks B:**

**Request:**

```json
{
  "issue_id": 1038,
  "target_id": 1042,
  "type_name": "child_of",
  "response": "short"
}
```

**Response:**

```json
{
  "id": 1038,
  "summary": "Token refresh endpoint missing",
  "view_url": "https://mantis.example.com/view.php?id=1038",
  "relationship": {
    "id": 7,
    "type": { "id": 3, "name": "child-of", "label": "child of" },
    "issue": { "id": 1042, "summary": "Session token not refreshed" }
  }
}
```

Accepted values for `type_name`:
+ `duplicate_of` / `has_duplicate`
+ `related_to` / `related-to`
+ `parent_of` / `parent-of` / `depends_on`
+ `child_of` / `child-of` / `blocks`

> **Note:** "A `child_of` B" means A blocks B. "A `parent_of` B" means A depends on B (B must be done first). Aliases `depends_on` (→ `parent_of`) and `blocks` (→ `child_of`) are also accepted. Dash variants (e.g. `related-to`, `parent-of`) work as well. Getting the direction wrong inverts the dependency.

---

### Remove a relationship

Removes a relationship from an issue.

**Step 1 — Get the relationship ID:**

**Tool:** `get_issue`

**Request:**

```json
{
  "issue_id": 1042
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login button unresponsive on mobile Safari",
  "relationships": [
    { "id": 5, "type": { "id": 0, "name": "duplicate of" }, "issue": { "id": 1055 } }
  ]
}
```

Read `relationships[].id` from the response.

**Step 2 — Remove the relationship:**

**Tool:** `remove_relationship`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `relationship_id` — numeric relationship ID from step 1

**Request:**

```json
{
  "issue_id": 1042,
  "relationship_id": 5
}
```

**Response:**

```json
{ "success": true }
```

> **Note:** `relationship_id` is the ID of the relationship record itself, not the type ID or the target issue ID.

---

## Tags

### Change tags via update_issue

Attaches and/or detaches tags of an issue in a single `update_issue` call. `fields` may be omitted. Names are matched case-insensitively, so no tag ID has to be looked up first.

**Tool:** `update_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `add_tags` — _(optional)_ array of `{ "name": "..." }` or `{ "id": N }`; unknown names are created if you have the `tag_create_threshold` access level
+ `remove_tags` — _(optional)_ array of `{ "name": "..." }` or `{ "id": N }`; tags that are not attached are listed in `not_attached`

**Request:**

```json
{
  "issue_id": 1042,
  "add_tags": [{ "name": "regression" }],
  "remove_tags": [{ "name": "needs-review" }],
  "response": "short"
}
```

**Response:**

```json
{
  "id": 1042,
  "view_url": "https://your-mantis.example.com/view.php?id=1042",
  "tags": {
    "added": [{ "id": 17, "name": "regression" }],
    "removed": [{ "id": 14, "name": "needs-review" }],
    "not_attached": [],
    "current": [{ "id": 17, "name": "regression" }]
  }
}
```

> **Note:** `added` also lists requested tags the issue already had. If only part of the changes went through, the response contains `tags_error` next to them.

---

### Attach tags by name

> **Deprecated:** use `update_issue` with `add_tags` instead — `attach_tags` will be removed in 2.0.0.

Attaches one or more tags to an issue by name. Unknown tag names are automatically created.

**Tool:** `attach_tags`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `tags` — array of tag objects; use `{name: "..."}` to reference by name or `{id: N}` to reference by ID

**Request:**

```json
{
  "issue_id": 1042,
  "tags": [
    { "name": "needs-review" },
    { "name": "regression" }
  ]
}
```

**Response:**

```
"Tags successfully attached to issue #1042."
```

---

### Detach a tag

> **Deprecated:** use `update_issue` with `remove_tags` instead — `detach_tag` will be removed in 2.0.0.

Removes a tag from an issue. Requires the numeric tag ID.

**Step 1 — Get the tag ID:**

**Tool:** `get_issue`

**Request:**

```json
{
  "issue_id": 1042
}
```

**Response:**

```json
{
  "id": 1042,
  "summary": "Login button unresponsive on mobile Safari",
  "tags": [
    { "id": 14, "name": "needs-review" },
    { "id": 17, "name": "regression" }
  ]
}
```

Read `tags[].id` from the response.

**Step 2 — Detach the tag:**

**Tool:** `detach_tag`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `tag_id` — numeric tag ID from step 1

**Request:**

```json
{
  "issue_id": 1042,
  "tag_id": 14
}
```

**Response:**

```
"Tag #14 successfully removed from issue #1042."
```

> **Note:** `detach_tag` requires a numeric ID, not the tag name. There is no lookup by name — always retrieve the ID first via `get_issue` or `list_tags`.

---

## Monitors (Watchers)

### Change watchers via update_issue

Adds and/or removes watchers (monitors) of an issue in a single `update_issue` call. `fields` may be omitted — only `add_monitors`, `remove_monitors`, or both are required. Names are matched case-insensitively.

**Tool:** `update_issue`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `add_monitors` — _(optional)_ array of MantisBT login names to add as watchers
+ `remove_monitors` — _(optional)_ array of MantisBT login names to remove from watchers; names not currently watching are silently skipped
+ A user listed in both arrays is rejected.

**Request:** _(add one watcher)_

```json
{
  "issue_id": 1042,
  "add_monitors": ["jsmith"]
}
```

**Response:**

```json
{
  "id": 1042,
  "view_url": "https://mantis.example.com/view.php?id=1042",
  "monitors": {
    "added": ["jsmith"],
    "current": ["asmith", "jsmith"]
  }
}
```

**Request:** _(remove one watcher)_

```json
{
  "issue_id": 1042,
  "remove_monitors": ["jsmith"]
}
```

**Response:**

```json
{
  "id": 1042,
  "view_url": "https://mantis.example.com/view.php?id=1042",
  "monitors": {
    "removed": ["jsmith"],
    "not_monitoring": [],
    "current": ["asmith"]
  }
}
```

`monitors.current` always lists all remaining watchers. `monitors.added` lists names successfully added; `monitors.removed` lists names successfully removed; `monitors.not_monitoring` lists names that were not watching and were therefore skipped. Adding or removing other users requires the `monitor_add_others_bug_threshold` / `monitor_delete_others_bug_threshold` access level. The steps run in order — move, `fields`, monitors, `note`. Once one of them succeeded, a later failure is reported inline as `fields_error`, `notes_error`, `monitors_error` or `note_error` (nothing is rolled back); only when every requested step failed does the call return an error. If only some of the watcher changes went through, the response contains both `monitors` and `monitors_error`.

---

### Add a watcher (deprecated)

> **Deprecated:** use `update_issue` with `add_monitors` instead — `add_monitor` will be removed in 2.0.0.

Subscribes a user to notifications for an issue.

**Tool:** `add_monitor`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `username` — MantisBT login name

**Request:**

```json
{
  "issue_id": 1042,
  "username": "jsmith"
}
```

**Response:**

```json
{
  "success": true,
  "monitors": ["asmith", "jsmith"]
}
```

`monitors` lists all users now watching the issue. Adding a user who already watches it changes nothing and still succeeds. Adding another user requires the `monitor_add_others_bug_threshold` access level.

---

### Remove a watcher (deprecated)

> **Deprecated:** use `update_issue` with `remove_monitors` instead — `remove_monitor` will be removed in 2.0.0.

Unsubscribes a user from notifications for an issue.

**Tool:** `remove_monitor`

**Parameters:**
+ `issue_id` — numeric issue ID
+ `username` — MantisBT login name (case-insensitive)

**Request:**

```json
{
  "issue_id": 1042,
  "username": "jsmith"
}
```

**Response:**

```json
{
  "success": true,
  "removed": true,
  "monitors": ["asmith"]
}
```

`monitors` lists the users still watching the issue. If `jsmith` was not a monitor, nothing is changed and the response contains `"removed": false` plus a `message`. Removing another user requires the `monitor_delete_others_bug_threshold` access level; without it the tool returns an error.

---

## Semantic Search

> **Note:** All tools in this section require `MANTIS_SEARCH_ENABLED=true` in the server configuration and the package `@huggingface/transformers`, which is not installed with the server — see [Semantic search in the README](../README.md#semantic-search-optional) for how to add it.

> **Note:** Over the HTTP transport, semantic search is unavailable for callers who use their own MantisBT key (`MCP_HTTP_AUTH_MODE=mantis-key` or an `X-Mantis-Api-Key` header) — the search index is built with `MANTIS_API_KEY` and shared per server instance. `search_issues`, `rebuild_search_index` and `get_search_index_status` then return an error. See [HTTP mode in the README](../README.md#http-mode).

### Build the initial index

Builds the full vector search index from scratch. Run this once after enabling semantic search.

The server also rebuilds the index by itself when it was made with another embedding model or in another way — after `MANTIS_SEARCH_MODEL` was changed, or after an update that changes how issues are embedded. A full rebuild of 7,700 issues took about 6 minutes with the default of 1 thread and less than 3 minutes with `MANTIS_SEARCH_THREADS=4`.

**Tool:** `rebuild_search_index`

**Parameters:**
+ `full` — set to `true` to clear the existing index before rebuilding

**Request:**

```json
{
  "full": true
}
```

**Response:**

```json
{
  "indexed": 312,
  "skipped": 0,
  "removed": 0,
  "total": 312,
  "duration_ms": 48203
}
```

---

### Incremental index update

Updates the index with issues added or changed since the last sync. Faster than a full rebuild: only issues changed since then are fetched and re-embedded.

Only one server process syncs the shared index at a time. If another process (for example another client session) is already syncing, the tool returns an error ("A search index sync is already running") — try again once that sync has finished. A sync limited to `project_id` removes nothing and does not advance `last_synced_at`, so changes in other projects are still picked up by the next sync. A sync over all projects also removes issues that were deleted in MantisBT or that the account can no longer see (`removed`); it lists the visible issue IDs for that, about 1 s for 7,800 issues. If the index was made with another embedding model or version, the sync rebuilds it for all projects, even with `project_id`.

**Tool:** `rebuild_search_index`

**Parameters:**
+ `project_id` — _(optional)_ limit to a single project
+ `full` — omit or set to `false` for incremental mode

**Request:**

```json
{
  "project_id": 3
}
```

**Response:**

```json
{
  "indexed": 14,
  "skipped": 0,
  "removed": 0,
  "total": 312,
  "duration_ms": 2104
}
```

---

### Check index status

Returns the number of indexed issues, total issue count, and the timestamp of the last sync. `last_synced_at` is the newest `updated_at` the MantisBT server reported at that sync (server time), so it can lie before the actual time of the sync.

**Tool:** `get_metadata`

**Parameters:** _(none)_

**Request:**

```json
{}
```

**Response (relevant excerpt):**

```json
{
  "projects": 24,
  "tags": 15,
  "byProject": { "3": { "name": "Webshop", "users": 8, "versions": 12, "categories": 4 } },
  "cached_at": "2026-03-27T09:00:00.000Z",
  "ttl_seconds": 82800,
  "search_index": {
    "summary": "312/312 (100 %)",
    "indexed": 312,
    "total": 312,
    "percent": 100,
    "last_synced_at": "2024-11-05T14:00:00+01:00"
  }
}
```

> **Deprecated:** `get_search_index_status` will be removed in 2.0.0 — use `get_metadata` (field `search_index`) as shown above.

> **Note:** With a caller's own MantisBT key over HTTP, `get_metadata` omits `search_index` altogether (see the note at the top of this section).

---

### Search by meaning

Finds issues semantically similar to a natural language query, combined with keyword matching so that exact terms (identifiers, error codes, version numbers) are found as well. Returns issue IDs and relevance scores. `score` is the semantic similarity; the order follows the combined ranking, so a result with an exact keyword match can come before one with a higher `score`. Issues that contain an identifier from the query as a whole — an order number, a CVE, a version, a code name such as `MANTIS_SEARCH_DIR` — are listed before all others, unless the identifier occurs in more than 20 issues.

**Tool:** `search_issues`

**Parameters:**
+ `query` — natural language search query
+ `top_n` — _(optional)_ number of results to return; default 10
+ `created_after`, `created_before`, `updated_after`, `updated_before` — _(optional)_ ISO-8601 timestamps (exclusive); only issues created or updated in that range are returned. The filter is applied to the `top_n` best matches, so fewer results can come back
+ `highlight` — _(optional)_ when `true`, adds keyword-matched excerpts to each result; default `false`

**Request:**

```json
{
  "query": "authentication fails after password reset",
  "top_n": 5
}
```

**Response:**

```json
[
  { "id": 1042, "score": 0.91, "view_url": "https://mantis.example.com/view.php?id=1042" },
  { "id": 987,  "score": 0.84, "view_url": "https://mantis.example.com/view.php?id=987" },
  { "id": 1015, "score": 0.79, "view_url": "https://mantis.example.com/view.php?id=1015" }
]
```

> **Note:** Semantic search returns the top-N most similar issues — it does not guarantee exhaustive recall. It is not suitable for "find all issues about X" census queries. The exception is a query for a rare identifier: the issues that contain it come first (see below), so with a large enough `top_n` they are all listed.

---

### Search for an identifier

A query for an order number, a CVE, a version or a code name lists every issue that contains it as a whole before all other results. Identifiers are recognised by their form: an underscore, a capital inside the word, letters with digits, five or more digits, or parts joined by `-` `.` `:` `/` with a digit. `1.15` does not match `1.15.2`, and `CVE-2026-1234` does not match `CVE-2026-12345`. Plain words and short numbers keep the combined ranking, as does an identifier that occurs in more than 20 issues.

**Tool:** `search_issues`

**Request:**

```json
{
  "query": "CVE-2026-1234",
  "top_n": 5
}
```

**Response:**

```json
[
  { "id": 2210, "score": 0.58, "view_url": "https://mantis.example.com/view.php?id=2210" },
  { "id": 2211, "score": 0.47, "view_url": "https://mantis.example.com/view.php?id=2211" },
  { "id": 2084, "score": 0.65, "view_url": "https://mantis.example.com/view.php?id=2084" },
  { "id": 1977, "score": 0.63, "view_url": "https://mantis.example.com/view.php?id=1977" },
  { "id": 2150, "score": 0.61, "view_url": "https://mantis.example.com/view.php?id=2150" }
]
```

Issues 2210 and 2211 contain `CVE-2026-1234` and come first, although issue 2084 has the higher `score`.

---

### Search with field enrichment

Enriches search results with specific fields fetched from MantisBT. Without `select`, only `id` and score are returned.

**Tool:** `search_issues`

**Parameters:**
+ `query` — natural language search query
+ `top_n` — _(optional)_ number of results
+ `select` — comma-separated field names to fetch for each result
+ `highlight` — _(optional)_ when `true`, adds keyword-matched excerpts to each result; default `false`

**Request:**

```json
{
  "query": "authentication fails after password reset",
  "top_n": 10,
  "select": "id,summary,status,handler"
}
```

**Response:**

```json
[
  {
    "id": 1042,
    "score": 0.91,
    "summary": "Login button unresponsive on mobile Safari",
    "status": { "id": 50, "name": "assigned" },
    "handler": { "id": 7, "name": "jdoe" },
    "view_url": "https://mantis.example.com/view.php?id=1042"
  }
  // ...
]
```

> **Note:** Using `select` triggers additional API calls to MantisBT for each result. Keep `top_n` small when using enrichment to avoid excessive requests.

---

### Search with keyword highlights

Shows which part of an issue matched the search query. Each result that has keyword overlap with the query receives a `highlights` field with bold-marked excerpts. Highlights are keyword-based (lexical), not semantic — results with no lexical overlap will not have a `highlights` field.

**Tool:** `search_issues`

**Parameters:**
+ `query` — natural language search query
+ `top_n` — _(optional)_ number of results; default 10
+ `highlight` — set to `true` to enable highlights

**Request:**

```json
{
  "query": "login error after password reset",
  "top_n": 5,
  "highlight": true
}
```

**Response:**

```json
[
  {
    "id": 1042,
    "score": 0.91,
    "view_url": "https://mantis.example.com/view.php?id=1042",
    "highlights": {
      "summary": "**Login** button unresponsive after **password** **reset** on mobile Safari",
      "description": "…user taps **login** and nothing happens. Reproducible after a **password** **reset** flow…"
    }
  },
  {
    "id": 987,
    "score": 0.84,
    "view_url": "https://mantis.example.com/view.php?id=987",
    "highlights": {
      "summary": "**Login** fails with 401 — token invalidated"
    }
  },
  {
    "id": 1015,
    "score": 0.79,
    "view_url": "https://mantis.example.com/view.php?id=1015"
  }
]
```

> **Note:** Only results with at least one keyword match in `summary` or `description` receive a `highlights` field. The `description` excerpt is approximately 300 characters, centred around the first match. When `select` is also set and includes `summary` or `description`, highlights are generated from the fetched fields; otherwise they come from the indexed metadata.

---

## Projects & Categories

### Get a project with categories, users and versions

Retrieves a project's master data plus any combination of its categories, users and versions in one call. Categories come without the `[All Projects]` prefix — ready for use in `create_issue`. `member_query` filters users by a case-insensitive substring in login name, real name or email, and returns all matches.

**Tool:** `get_project`

**Parameters:**
+ `project_id` — numeric project ID (use `list_projects` to discover)
+ `include` — _(optional)_ array of `"categories"`, `"users"`, `"versions"` (any combination)
+ `access_level` — _(optional)_ only users at or above this level (10=viewer, 25=reporter, 40=updater, 55=developer, 70=manager, 90=administrator); implies `"users"`
+ `member_query` — _(optional)_ case-insensitive substring; implies `"users"`, returns all matches
+ `obsolete` — _(optional)_ include obsolete versions; implies `"versions"`
+ `inherit` — _(optional)_ include versions inherited from parent projects; implies `"versions"`

**Request:** _(master data + categories + users + versions)_

```json
{
  "project_id": 3,
  "include": ["categories", "users", "versions"]
}
```

**Response:**

```json
{
  "id": 3,
  "name": "Webshop",
  "description": "Main customer-facing storefront",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "view_state": { "id": 10, "name": "public" },
  "categories": [
    { "id": 1, "name": "General" },
    { "id": 2, "name": "UI" },
    { "id": 3, "name": "Backend" }
  ],
  "users": [
    { "id": 4, "name": "jsmith", "real_name": "John Smith", "email": "jsmith@example.com", "access_level": { "id": 55, "name": "developer" } },
    { "id": 7, "name": "jdoe", "real_name": "Jane Doe", "email": "jdoe@example.com", "access_level": { "id": 70, "name": "manager" } }
  ],
  "versions": [
    { "id": 42, "name": "1.2.0", "released": false, "obsolete": false, "timestamp": "2026-10-31T00:00:00+00:00" },
    { "id": 43, "name": "1.2.1", "released": false, "obsolete": false, "timestamp": "2026-10-31T00:00:00+00:00" }
  ]
}
```

**Request:** _(member search)_

```json
{
  "project_id": 3,
  "member_query": "smith"
}
```

**Response:**

```json
{
  "id": 3,
  "name": "Webshop",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "users": [
    { "id": 4, "name": "jsmith", "real_name": "John Smith", "email": "jsmith@example.com", "access_level": { "id": 55, "name": "developer" } },
    { "id": 11, "name": "asmith", "real_name": "Alice Smith", "email": "asmith@example.com", "access_level": { "id": 40, "name": "updater" } }
  ]
}
```

> **Note:** `get_project_categories`, `get_project_users`, `get_project_versions`, and `find_project_member` are deprecated in favour of `get_project` with `include` / `member_query` and will be removed in 2.0.0.

---

### List project categories

Returns all categories available for a MantisBT project. Use the returned names directly when creating issues.

**Tool:** `get_project`

**Parameters:**
+ `project_id` — numeric project ID
+ `include` — `["categories"]`

**Request:**

```json
{
  "project_id": 3,
  "include": ["categories"]
}
```

**Response:**

```json
{
  "id": 3,
  "name": "Webshop",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "categories": [
    { "id": 1, "name": "General" },
    { "id": 2, "name": "UI" },
    { "id": 3, "name": "Backend" }
  ]
}
```

> **Note:** Category names prefixed with `[All Projects]` (inherited from the global project) have the prefix automatically stripped in the response.

> **Deprecated:** `get_project_categories` will be removed in 2.0.0 — use `get_project` with `include: ["categories"]` as shown above.

---

### Find a project member

Searches project members by name, real name, or email. The search is case-insensitive and matches any substring. All matching users are returned — there is no `limit`.

**Tool:** `get_project`

**Parameters:**
+ `project_id` — numeric project ID
+ `member_query` — substring to match against `name`, `real_name`, or `email`

**Request:**

```json
{
  "project_id": 3,
  "member_query": "smith"
}
```

**Response:**

```json
{
  "id": 3,
  "name": "Webshop",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "users": [
    { "id": 4, "name": "jsmith", "real_name": "John Smith", "email": "jsmith@example.com", "access_level": { "id": 55, "name": "developer" } },
    { "id": 11, "name": "asmith", "real_name": "Alice Smith", "email": "asmith@example.com", "access_level": { "id": 40, "name": "updater" } }
  ]
}
```

> **Deprecated:** `find_project_member` will be removed in 2.0.0 — use `get_project` with `member_query` as shown above. Unlike `find_project_member`, `get_project` has no `limit` and returns all matching users.

---

### Create a project version

Creates a new version in a MantisBT project. Without `timestamp`, MantisBT uses the current date. Version names must be unique within the project.

> **Permission required:** `manage_project_threshold` (MantisBT default: manager).

**Tool:** `create_version`

**Parameters:**
+ `project_id` — numeric project ID
+ `name` — version name, e.g. `"2.0.0"`
+ `description` — _(optional)_ version description
+ `released` — _(optional)_ mark the version as released; default `false`
+ `obsolete` — _(optional)_ mark the version as obsolete; default `false`
+ `timestamp` — _(optional)_ version date as ISO 8601 string, e.g. `"2026-09-27"`

**Request:**

```json
{
  "project_id": 3,
  "name": "2.0.0",
  "description": "Major rewrite"
}
```

**Response:**

```json
{
  "id": 50,
  "name": "2.0.0",
  "description": "Major rewrite",
  "released": false,
  "obsolete": false,
  "timestamp": "2026-09-27T00:00:00+00:00"
}
```

---

### Update a project version

Updates an existing version of a MantisBT project. Only the fields you pass are changed; at least one field is required. Renaming a version also rewrites the `version`, `target_version`, and `fixed_in_version` fields of all issues that reference it (including subprojects with inherited versions).

> **Permission required:** `manage_project_threshold` (MantisBT default: manager). Versions inherited from a parent project can only be changed via the parent's `project_id`.

**Tool:** `update_version`

**Parameters:**
+ `project_id` — numeric project ID
+ `version_id` — numeric version ID (use `get_project` with `include: ["versions"]` to discover)
+ `name` — _(optional)_ new version name (must be unique within the project)
+ `description` — _(optional)_ new version description
+ `released` — _(optional)_ released flag
+ `obsolete` — _(optional)_ obsolete flag
+ `timestamp` — _(optional)_ version date as ISO 8601 string
+ `next_version` — _(optional, only with `released: true`)_ name of a follow-up version to create as an unreleased placeholder, e.g. `"1.2.1"`; used as-is — no automatic numbering

**Request:** _(mark a version as obsolete)_

```json
{
  "project_id": 3,
  "version_id": 21,
  "obsolete": true
}
```

**Response:**

```json
{
  "id": 21,
  "name": "1.9.0",
  "released": true,
  "obsolete": true,
  "timestamp": "2025-06-01T00:00:00+00:00"
}
```

**Request:** _(release a version and create a follow-up placeholder)_

```json
{
  "project_id": 3,
  "version_id": 42,
  "released": true,
  "timestamp": "2026-10-31",
  "next_version": "1.2.1"
}
```

**Response:**

```json
{
  "version": {
    "id": 42,
    "name": "1.2.0",
    "released": true,
    "obsolete": false,
    "timestamp": "2026-10-31T00:00:00+00:00"
  },
  "next_version": {
    "id": 43,
    "name": "1.2.1",
    "released": false,
    "obsolete": false,
    "timestamp": "2026-10-31T00:00:00+00:00"
  }
}
```

Setting `released=true` does not change the version date — always pass `timestamp` with the release date. If creating the follow-up version fails, the update itself stays in effect and the error is reported as `next_version_error` in the response.

---

### Release a version and create the next bugfix placeholder (deprecated)

> **Deprecated:** use `update_version` with `released: true`, `timestamp`, and optionally `next_version` instead — `release_version` will be removed in 2.0.0. See [Update a project version](#update-a-project-version) for the replacement recipe.

Marks a version as released (setting its date) and creates a follow-up version placeholder in the same call. The follow-up version name is used as-is — no automatic numbering. If the follow-up creation fails, the release stays in effect and the error is reported in `next_version_error`.

> **Permission required:** `manage_project_threshold` (MantisBT default: manager). Versions inherited from a parent project can only be changed via the parent's `project_id`.

**Tool:** `release_version`

**Parameters:**
+ `project_id` — numeric project ID
+ `version_id` — numeric version ID of the version to release
+ `timestamp` — _(optional)_ release date as ISO 8601 string; default: now
+ `next_version` — _(optional)_ name of the follow-up version to create as an unreleased placeholder

**Request:**

```json
{
  "project_id": 3,
  "version_id": 42,
  "timestamp": "2026-09-27",
  "next_version": "1.2.1"
}
```

**Response:**

```json
{
  "released": {
    "id": 42,
    "name": "1.2.0",
    "released": true,
    "obsolete": false,
    "timestamp": "2026-09-27T00:00:00+00:00"
  },
  "next_version": {
    "id": 43,
    "name": "1.2.1",
    "released": false,
    "obsolete": false,
    "timestamp": "2026-09-27T00:00:00+00:00"
  }
}
```

> **Note:** Setting `released=true` via `update_version` does not change the version date — always pass `timestamp` for the release date. Use `next_version` to create a follow-up version in the same call.

---

### Delete a project version

Permanently deletes a version from a MantisBT project. This action is irreversible. MantisBT clears the `version`, `target_version`, and `fixed_in_version` fields of all issues that reference the deleted version. To retire a version without touching issues, use `update_version` with `obsolete=true` instead.

> **Permission required:** `manage_project_threshold` (MantisBT default: manager). Versions inherited from a parent project can only be deleted via the parent's `project_id`.

**Tool:** `delete_version`

**Parameters:**
+ `project_id` — numeric project ID
+ `version_id` — numeric version ID

**Request:**

```json
{
  "project_id": 3,
  "version_id": 7
}
```

**Response:**

```
Version 7 deleted successfully.
```

---

### Create a project

Creates a new project. The tool is off by default: it is only offered when the server runs with `MANTIS_CREATE_PROJECT=true`, and MantisBT must allow the account to create projects (`create_project_threshold`, default: administrator). See [Allow a single account to create projects](#allow-a-single-account-to-create-projects).

**Tool:** `create_project`

**Parameters:**
+ `name` — project name, unique among all projects, at most 128 characters
+ `description` — _(optional)_ project description
+ `view_state` — _(optional)_ `"public"` or `"private"`; default: `default_project_view_status` of the installation, normally public
+ `status` — _(optional)_ `"development"` (default), `"release"`, `"stable"` or `"obsolete"`
+ `enabled` — _(optional)_ `false` creates the project disabled, default `true`
+ `inherit_global` — _(optional)_ whether the global categories are available, default `true`

**Request:**

```json
{
  "name": "Customer Portal",
  "description": "Self-service portal for customers",
  "view_state": "private"
}
```

**Response:**

```json
{
  "id": 27,
  "name": "Customer Portal",
  "description": "Self-service portal for customers",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "view_state": { "id": 50, "name": "private" },
  "access_level": { "id": 70, "label": "manager" },
  "inherit_global": true
}
```

> **Note:** Project names are unique, also across projects you cannot see. Without manager access to the new project, for example a private one, MantisBT adds you to it as a member. The MCP server cannot delete projects; that takes the MantisBT web interface.

#### Allow a single account to create projects

By default only administrators may create projects. Neither lowering `create_project_threshold` to 70 (that allows every manager) nor making the account an administrator is necessary: an access level of its own between manager and administrator is enough.

1. Add the level in `config/config_inc.php` of MantisBT and require it for creating projects. If your installation already changes the access levels, extend that list instead:

```php
$g_access_levels_enum_string = '10:viewer,25:reporter,40:updater,55:developer,70:manager,75:project_creator,90:administrator';
$g_create_project_threshold = 75;
```

2. Give the level a name in `config/custom_strings_inc.php`, otherwise the web interface shows `@75@`:

```php
$s_access_levels_enum_string = '10:viewer,25:reporter,40:updater,55:developer,70:manager,75:project creator,90:administrator';
```

3. In the configuration report of the MantisBT administration (`adm_config_report.php`), delete existing entries for `create_project_threshold` and `access_levels_enum_string`: values in the database take precedence over the file. Alternatively, set both options there instead of in step 1, each for "All Users" and "All Projects", and delete only entries for single users or projects. The name from step 2 always belongs in the file.
4. In the user management, give the account the global access level "project creator". Thresholds set to manager or lower still apply to it.
5. Enable the tool in the `env` block of the MCP configuration and restart the client:

```json
"env": {
  "MANTIS_CREATE_PROJECT": "true"
}
```

> **Note:** Do not set `create_project_threshold` in the database for the single user only. `get_config` then shows the new value, but creating a project through the REST API was still denied with 403 (seen on MantisBT 2.30-dev). Thresholds that are configured as a list of levels, such as `[70, 90]`, do not include 75; add it there if needed.

---

### Rename a project

Requires `manage_project_threshold` in the project. Can be combined with the category changes below.

**Tool:** `update_project`

**Parameters:**
+ `project_id` — numeric project ID (not `0`)
+ `name` — new name, unique among all projects

**Request:**

```json
{
  "project_id": 27,
  "name": "Customer Self-Service"
}
```

**Response:**

```json
{
  "project_id": 27,
  "name": "Customer Self-Service"
}
```

---

### Add and change project categories

Creates categories, renames or disables existing ones and links custom fields to the project in one call. Requires MantisBT 2.29 or newer and `manage_project_threshold`; linking custom fields also needs `custom_field_link_threshold`. Use `project_id: 0` for global categories ("All Projects").

**Tool:** `update_project`

**Parameters:**
+ `project_id` — numeric project ID (`0` = All Projects)
+ `add_categories` — _(optional)_ `[{ "name": "...", "handler": { "name": "jdoe" }, "enabled": true }]`
+ `update_categories` — _(optional)_ `[{ "id": 31, "name": "...", "handler": null, "enabled": false }]`; `handler: null` removes the default assignee
+ `link_fields` — _(optional)_ `[{ "id": 3, "sequence": 20 }]`; custom field IDs come from `get_issue_schema`

**Request:**

```json
{
  "project_id": 12,
  "add_categories": [{ "name": "Payments", "handler": { "name": "jdoe" } }],
  "update_categories": [{ "id": 31, "name": "Legacy", "enabled": false }],
  "link_fields": [{ "id": 3 }]
}
```

**Response:**

```json
{
  "project_id": 12,
  "categories_added": [
    { "id": 44, "name": "Payments", "project": { "id": 12, "name": "Backend Services" }, "enabled": true, "handler": { "id": 7, "name": "jdoe" } }
  ],
  "categories_updated": [
    { "id": 31, "name": "Legacy", "project": { "id": 12, "name": "Backend Services" }, "enabled": false }
  ],
  "fields_linked": [3]
}
```

> **Note:** Each entry is sent on its own. If one fails (for example a duplicate category name), the others still go through and the response reports `name_error`, `add_categories_error`, `update_categories_error` or `link_fields_error`. A category can only be changed through the project it belongs to.

---

### Delete categories and unlink custom fields

Permanently deletes categories and unlinks custom fields from a project. Requires MantisBT 2.29 or newer and `manage_project_threshold`; custom fields also need `custom_field_link_threshold`. The tool is hidden when the server runs with `MANTIS_DISABLE_DESTRUCTIVE=true`.

**Tool:** `remove_project_items`

**Parameters:**
+ `project_id` — numeric project ID (`0` = All Projects)
+ `delete_categories` — _(optional)_ category IDs
+ `unlink_fields` — _(optional)_ custom field IDs

**Request:**

```json
{
  "project_id": 12,
  "delete_categories": [31],
  "unlink_fields": [3]
}
```

**Response:**

```json
{
  "project_id": 12,
  "categories_deleted": [31],
  "fields_unlinked": [3]
}
```

> **Note:** MantisBT refuses to delete a category that issues still use; move those issues to another category first. Unlinking a custom field hides its values in the project's issues but keeps them in the database.

---

## Metadata

### Get a metadata summary

Returns a compact overview of all cached metadata: total project and tag counts, and per-project counts for users, versions, and categories. Use this to get a quick overview without transferring large arrays.

**Tool:** `get_metadata`

**Parameters:**
+ `detail` — _(optional)_ `"summary"` (default) for counts only; `"full"` for the complete raw cache
+ `refresh` — _(optional)_ `true` to re-fetch all metadata from MantisBT before answering; default `false`

**Request:** _(summary, from cache)_

```json
{}
```

**Response:**

```json
{
  "projects": 24,
  "tags": 15,
  "byProject": {
    "3": { "name": "Webshop", "users": 8, "versions": 12, "categories": 4 },
    "5": { "name": "Backend API", "users": 5, "versions": 7, "categories": 3 }
  },
  "cached_at": "2026-03-27T09:00:00.000Z",
  "ttl_seconds": 82800
}
```

With `MANTIS_SEARCH_ENABLED=true` the response also contains a `search_index` block (with `detail: "full"` as well). It is omitted when the caller uses their own MantisBT key over HTTP, because the search index is shared per server instance:

```json
{
  "projects": 24,
  "tags": 15,
  "byProject": { "3": { "name": "Webshop", "users": 8, "versions": 12, "categories": 4 } },
  "cached_at": "2026-03-27T09:00:00.000Z",
  "ttl_seconds": 82800,
  "search_index": {
    "summary": "312/312 (100 %)",
    "indexed": 312,
    "total": 312,
    "percent": 100,
    "last_synced_at": "2026-03-27T08:55:00+01:00"
  }
}
```

> **Note:** For full lists use `list_projects`, `get_project` (with `include`), or `list_tags`.

---

### Refresh the metadata cache

Forces a fresh fetch of all metadata from MantisBT before returning the summary.

**Tool:** `get_metadata`

**Parameters:**
+ `refresh` — `true`

**Request:**

```json
{ "refresh": true }
```

**Response:** same shape as the summary above, with `cached_at` updated to now.

> **Deprecated:** `sync_metadata` will be removed in 2.0.0 — use `get_metadata` with `refresh: true` as shown above.

---

### Get the full metadata cache

Returns the complete raw metadata cache as minified JSON. The cache structure is `{ timestamp, projects, byProject: {"<id>": { users, versions, categories }}, tags }`.

**Tool:** `get_metadata`

**Parameters:**
+ `detail` — `"full"`

**Request:**

```json
{ "detail": "full" }
```

**Response:**

```json
{
  "timestamp": 1743066000000,
  "projects": [
    { "id": 3, "name": "Webshop", "status": { "id": 10, "name": "development" }, "enabled": true }
  ],
  "byProject": {
    "3": {
      "users": [
        { "id": 4, "name": "jsmith", "real_name": "John Smith", "email": "jsmith@example.com" }
      ],
      "versions": [
        { "id": 21, "name": "2.4.0", "released": false, "obsolete": false }
      ],
      "categories": [
        { "id": 1, "name": "General" },
        { "id": 2, "name": "UI" }
      ]
    }
  },
  "tags": [
    { "id": 1, "name": "regression" },
    { "id": 2, "name": "hotfix" }
  ]
}
```

> **Deprecated:** `get_metadata_full` will be removed in 2.0.0 — use `get_metadata` with `detail: "full"` as shown above.

---

## Version & Diagnostics

### Get versions (MCP server and MantisBT)

Returns the version of this mantisbt-mcp-server and of the connected MantisBT installation in one response. With `check_latest: true` (default) the MantisBT version is compared against the latest release on GitHub (outbound HTTPS, up to 5 s). If MantisBT cannot be reached, `mantis` holds an `error` and the MCP server version is still returned.

**Tool:** `get_version`

**Parameters:**
+ `check_latest` — _(optional)_ compare MantisBT against the latest GitHub release; default `true`

**Request:**

```json
{}
```

**Response:**

```json
{
  "mcp_server": { "version": "1.19.0", "commit": "9ebef4c", "built_at": "2026-11-09T12:00:00.000Z" },
  "mantis": {
    "installed_version": "2.27.0",
    "latest_version": "2.27.1",
    "status": "update-available"
  }
}
```

Possible values for `status`: `up-to-date`, `update-available`, `newer-than-release`, `unknown`. Set `check_latest: false` to skip the GitHub comparison.

`mcp_server` describes the running build, not the current `package.json`: `version` is the version it was built from, `commit` the short commit hash (with `-dirty` if there were uncommitted changes), `built_at` the build time. Only a published release reports a plain version; a local build, `npm run dev` or code run straight from `src/` reports e.g. `1.19.0-dev`. Without git, `commit` is left out; code run from `src/` has neither `commit` nor `built_at`.

> **Deprecated:** `get_mcp_version` and `get_mantis_version` will be removed in 2.0.0 — use `get_version` as shown above.

---

### Get the current user

Returns the profile of the user associated with the configured API key. Useful to verify the connection and confirm which account is being used. The `language` field tells you which MantisBT language is configured for this user — use it as a hint for the language to write issue texts and notes in, and expect localized enum labels in that language.

**Tool:** `get_current_user`

**Parameters:** _(none)_

**Request:**

```json
{}
```

**Response:**

```json
{
  "id": 4,
  "name": "jsmith",
  "real_name": "John Smith",
  "email": "jsmith@example.com",
  "language": "english",
  "access_level": { "id": 55, "name": "developer" }
}
```

> **Deprecated:** `list_languages` will be removed in 2.0.0 — use `get_current_user` (field `language`) as shown above.

---

## Resources

MCP Resources are URI-addressable, read-only data. Clients that support Resources can fetch them directly by URI — no tool call required. Note that Resource support is less widely implemented in MCP clients than Tools; check your client's documentation.

> **Note:** Resources are read-only. Writing to them is not possible via the Resource primitive — use the corresponding tool (`create_issue`, `update_issue`, etc.) for write operations.

### Read the current user profile

Returns the profile of the authenticated API user.

**Resource URI:** `mantis://me`

**Fetch behaviour:** Always live — calls `GET /users/me` on every access.

**Response:**

```json
{
  "id": 4,
  "name": "jsmith",
  "real_name": "John Smith",
  "email": "jsmith@example.com",
  "access_level": { "id": 55, "name": "developer" }
}
```

> **Tip:** The `get_current_user` tool provides the same data for clients that do not support Resources.

---

### Read all projects

Returns all MantisBT projects accessible with the configured API key.

**Resource URI:** `mantis://projects`

**Fetch behaviour:** Served from the MetadataCache (default TTL 24 h). Falls back to a live API call when the cache is empty. Run `get_metadata` with `refresh: true` to force a refresh.

**Response:**

```json
[
  { "id": 3, "name": "Webshop", "status": { "id": 10, "name": "development" }, "enabled": true },
  { "id": 5, "name": "Backend API", "status": { "id": 10, "name": "development" }, "enabled": true }
]
```

> **Tip:** The `list_projects` tool provides the same data for clients that do not support Resources.

---

### Read a single project with all details

Returns a combined view of a single project: its fields plus all members, versions, and categories in one call. Served from the metadata cache when available; falls back to three parallel API calls on a cold cache. Clients that support Resource list can enumerate all available project URIs.

**Resource URI:** `mantis://projects/{id}` (replace `{id}` with the numeric project ID)

**Fetch behaviour:** Cache-first (MetadataCache, default TTL 24 h). Falls back to live API calls when the cache is empty.

**Example URI:** `mantis://projects/42`

**Response:**

```json
{
  "id": 3,
  "name": "Webshop",
  "status": { "id": 10, "name": "development" },
  "enabled": true,
  "users": [
    { "id": 4, "name": "jsmith", "real_name": "John Smith", "email": "jsmith@example.com", "access_level": { "id": 55, "name": "developer" } }
  ],
  "versions": [
    { "id": 21, "name": "2.4.0", "released": false, "obsolete": false }
  ],
  "categories": [
    { "id": 1, "name": "General" },
    { "id": 2, "name": "UI" }
  ]
}
```

> **Tip:** Use `mantis://projects` to get a compact list of all projects, then fetch individual project details via `mantis://projects/{id}`.

---

### Read issue enum values

Returns valid ID/name pairs for all issue enum fields (severity, priority, status, resolution, reproducibility). For `create_issue`, both the canonical English name and the localized `name`/`label` are accepted — this resource helps discover all available values.

**Resource URI:** `mantis://enums`

**Fetch behaviour:** Always live — calls the MantisBT config endpoint on every access.

**Response:**

```json
{
  "priority": [
    { "id": 10, "name": "none" },
    { "id": 20, "name": "low" },
    { "id": 30, "name": "normal" },
    { "id": 40, "name": "high" },
    { "id": 50, "name": "urgent" },
    { "id": 60, "name": "immediate" }
  ],
  "severity": [
    { "id": 10, "name": "feature" },
    { "id": 20, "name": "trivial" },
    { "id": 50, "name": "major" },
    { "id": 60, "name": "crash" }
  ],
  "status": [
    { "id": 10, "name": "new" },
    { "id": 50, "name": "assigned" },
    { "id": 80, "name": "resolved" },
    { "id": 90, "name": "closed" }
  ],
  "resolution": [
    { "id": 10, "name": "open" },
    { "id": 20, "name": "fixed" },
    { "id": 60, "name": "duplicate" }
  ],
  "reproducibility": [
    { "id": 10, "name": "always" },
    { "id": 30, "name": "sometimes" },
    { "id": 70, "name": "have not tried" }
  ]
}
```

> **Tip:** The `get_issue_schema` tool provides enum values for clients that do not support Resources (and also returns the valid `select` fields).

---

## Prompts

MCP prompt templates initiate a guided conversation — the client sends the prompt arguments and the server returns a pre-filled message that instructs the LLM to call the appropriate tools. For natural language equivalents, see [examples.md](examples.md).

### Create a bug report

Collects structured bug data and calls `create_issue`.

**Prompt:** `create-bug-report`

**Required arguments:**
+ `project_id` — numeric project ID
+ `category` — category name string
+ `summary` — issue title
+ `description` — detailed description of the bug

**Optional arguments:**
+ `steps_to_reproduce` — step-by-step reproduction instructions
+ `expected` — expected behavior
+ `actual` — actual (observed) behavior
+ `environment` — environment details (OS, browser, version, etc.)

**What happens:** The prompt returns a message that instructs the LLM to call `get_issue_schema` (to resolve valid severity/priority values) and then `create_issue` with the provided data.

**Example call:**

```json
{
  "project_id": 3,
  "category": "UI",
  "summary": "Login button unresponsive on mobile Safari",
  "description": "Tapping the login button on iPhone 14 / Safari 17 does nothing.",
  "steps_to_reproduce": "1. Open login page on iPhone 14\n2. Tap 'Login'\n3. Nothing happens",
  "expected": "User is logged in and redirected to dashboard",
  "actual": "Page stays on login form, no error message",
  "environment": "iPhone 14, iOS 17, Safari 17"
}
```

---

### Create a feature request

Collects feature details and calls `create_issue`.

**Prompt:** `create-feature-request`

**Required arguments:**
+ `project_id` — numeric project ID
+ `category` — category name string
+ `summary` — feature title
+ `description` — detailed description of the feature

**Optional arguments:**
+ `use_case` — concrete use case or motivation for the feature

**What happens:** The prompt returns a message that instructs the LLM to call `create_issue` with severity `feature`.

**Example call:**

```json
{
  "project_id": 5,
  "category": "UX",
  "summary": "Dark mode for user settings",
  "description": "Add a dark mode toggle to the user settings page.",
  "use_case": "Users working in low-light environments report eye strain with the current bright UI."
}
```

---

### Summarize an issue

Fetches a single issue and returns a concise summary.

**Prompt:** `summarize-issue`

**Required arguments:**
+ `issue_id` — numeric issue ID

**What happens:** The prompt returns a message that instructs the LLM to call `get_issue` and summarize the result — including status, priority, recent notes, and suggested next steps.

**Example call:**

```json
{
  "issue_id": 1042
}
```

---

### Project status report

Lists all issues for a project and generates a status report grouped by severity.

**Prompt:** `project-status`

**Required arguments:**
+ `project_id` — numeric project ID

**What happens:** The prompt returns a message that instructs the LLM to call `list_issues` for the project and produce a structured report: open issue count, breakdown by severity, breakdown by handler, and a list of the most critical or longest-open items.

**Example call:**

```json
{
  "project_id": 3
}
```

---

## Destructive Operations

> To hide all destructive tools at once — e.g. for a session that should never delete anything — set `MANTIS_DISABLE_DESTRUCTIVE=true`; see [Offer only some tool groups](#offer-only-some-tool-groups).

### Delete an issue

Permanently deletes a MantisBT issue. This action cannot be undone.

**Tool:** `delete_issue`

**Parameters:**
+ `issue_id` — numeric issue ID

> **Deprecated:** `id` is the former name of `issue_id` — it still works but will be removed in 2.0.0. Without an issue ID the call fails with `Pass "issue_id" (the numeric issue ID).`

**Request:**

```json
{
  "issue_id": 42
}
```

**Response:**

```
"Issue #42 deleted successfully."
```

> **Warning:** This action is permanent and cannot be undone.

---
