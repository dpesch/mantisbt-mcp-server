import type { MantisIssue } from './types.js';

// Sorting for list_issues (#9145). GET /issues reads neither "sort" nor
// "direction": it returns the last updated issue first, or the order stored in
// a saved filter. The MCP server therefore sorts the issues itself.

type SortValue = string | number | undefined;

const timestamp = (value: string | undefined): SortValue => {
  const ms = value === undefined ? NaN : Date.parse(value);
  return Number.isNaN(ms) ? undefined : ms;
};

/** Sort value per field. Enums compare by ID, since their names are localized. */
const SORT_VALUES = {
  id: issue => issue.id,
  updated_at: issue => timestamp(issue.updated_at),
  created_at: issue => timestamp(issue.created_at),
  priority: issue => issue.priority?.id,
  severity: issue => issue.severity?.id,
  status: issue => issue.status?.id,
  resolution: issue => issue.resolution?.id,
  summary: issue => issue.summary,
  category: issue => issue.category?.name,
  handler: issue => issue.handler?.name,
  reporter: issue => issue.reporter?.name,
} satisfies Partial<Record<keyof MantisIssue, (issue: MantisIssue) => SortValue>>;

export type IssueSortField = keyof typeof SORT_VALUES;
export type SortDirection = 'ASC' | 'DESC';

export const ISSUE_SORT_FIELDS = Object.keys(SORT_VALUES) as [IssueSortField, ...IssueSortField[]];

/** MantisBT's column name for updated_at, named in the tool description before 1.23.0. */
export const UPDATED_AT_ALIAS = 'last_updated';

export interface IssueSort {
  field: IssueSortField;
  direction: SortDirection;
}

/** The requested order, or undefined when neither parameter is given. */
export function resolveIssueSort(
  sort: IssueSortField | typeof UPDATED_AT_ALIAS | undefined,
  direction: SortDirection | undefined,
): IssueSort | undefined {
  if (sort === undefined && direction === undefined) return undefined;
  return {
    field: sort === undefined || sort === UPDATED_AT_ALIAS ? 'updated_at' : sort,
    direction: direction ?? 'DESC',
  };
}

const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/**
 * Sorts the issues in place. Issues without a value come last in both
 * directions; the issue ID decides ties, so pages never overlap.
 */
export function sortIssues(issues: MantisIssue[], { field, direction }: IssueSort): MantisIssue[] {
  const valueOf: (issue: MantisIssue) => SortValue = SORT_VALUES[field];
  const sign = direction === 'ASC' ? 1 : -1;
  return issues.sort((a, b) => {
    const [x, y] = [valueOf(a), valueOf(b)];
    if (x === undefined || y === undefined) {
      if (x !== y) return x === undefined ? 1 : -1;
    } else {
      const order = typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y));
      if (order !== 0) return sign * order;
    }
    return sign * (a.id - b.id);
  });
}
