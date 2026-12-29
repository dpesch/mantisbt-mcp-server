import { UnsupportedByMantisError } from './mantis-features.js';

export const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/**
 * Runs `run` for each item in turn. A failing item does not stop the others,
 * except when the server lacks the endpoint: then every further item would
 * fail the same way, so the hint is reported once.
 */
export async function runEach<T, R>(
  items: readonly T[],
  label: (item: T) => string,
  run: (item: T) => Promise<R>,
): Promise<{ done: R[]; problems: string[] }> {
  const done: R[] = [];
  const problems: string[] = [];
  for (const item of items) {
    try {
      done.push(await run(item));
    } catch (error) {
      if (error instanceof UnsupportedByMantisError) {
        problems.push(error.message);
        break;
      }
      problems.push(`${label(item)}: ${messageOf(error)}`);
    }
  }
  return { done, problems };
}

type ToolResult = { content: Array<{ type: 'text'; text: string }>; isError?: true };

/**
 * Collects the response of a tool call made of several steps, with partial
 * success: once a step went through, failures are reported inline as
 * "<step>_error" next to the results, so the caller does not retry what
 * already happened. Only if no step succeeded is the call an error.
 */
export class StepReport {
  private succeeded = false;
  private readonly failures: Array<{ key: string; what: string; detail: string }> = [];

  constructor(private readonly subject: string, private readonly response: Record<string, unknown>) {}

  /** Marks that a step went through. */
  succeed(): void {
    this.succeeded = true;
  }

  /**
   * Records a failed step as "<step>_error". `what` names the step in
   * messages ("adding categories"); the wording is fixed in finish(), once it
   * is known whether any step succeeded.
   */
  fail(step: string, what: string, detail: string): void {
    this.failures.push({ key: `${step}_error`, what, detail });
  }

  /** Records a step over several entries: what went through under `resultKey`. */
  record(step: string, what: string, resultKey: string, { done, problems }: { done: unknown[]; problems: string[] }): void {
    this.recordChanges(step, what, { changes: done.length > 0 ? done : undefined, problems }, resultKey);
  }

  /** Records a step that may succeed in part: `changes` is set when something went through. */
  recordChanges(step: string, what: string, { changes, problems }: { changes?: unknown; problems: string[] }, resultKey = step): void {
    if (changes !== undefined) {
      this.succeed();
      this.response[resultKey] = changes;
    }
    if (problems.length > 0) this.fail(step, what, `${problems.join('; ')}.`);
  }

  /** The tool result: the response, or an error when no step succeeded. */
  finish(errorText: (message: string) => string): ToolResult {
    if (!this.succeeded) {
      const message = this.failures.map(f => `${f.what.charAt(0).toUpperCase()}${f.what.slice(1)} failed: ${f.detail}`).join(' ');
      return { content: [{ type: 'text', text: errorText(message) }], isError: true };
    }
    for (const { key, what, detail } of this.failures) {
      this.response[key] = `${this.subject} was updated successfully, but ${what} failed: ${detail}`;
    }
    return { content: [{ type: 'text', text: JSON.stringify(this.response, null, 2) }] };
  }
}
