import type { z } from 'zod';

/**
 * Hints for a tool call that failed schema validation, written for AI
 * clients (#9012). Zod strips unknown keys silently, so a mistyped parameter
 * name surfaces as a missing — or, with z.coerce, as "NaN" — value of the
 * right one. The hints name the unknown parameter and the one most likely
 * meant instead.
 *
 * Pure function of the schema and the raw arguments: it knows nothing about
 * the MCP SDK, so it survives an SDK change. Returns undefined when the
 * parameter names are fine and only a value is wrong.
 */
export function buildValidationHint(schema: z.ZodObject, args: unknown): string | undefined {
  const shape = schema.shape;
  const accepted = Object.keys(shape);
  const given = args !== null && typeof args === 'object' && !Array.isArray(args) ? Object.keys(args) : [];
  const unused = accepted.filter(key => !given.includes(key));
  const missing = unused.filter(key => !shape[key]!.isOptional());

  const lines: string[] = [];
  const suggested = new Set<string>();
  for (const key of given.filter(key => !accepted.includes(key))) {
    const matches = unused.filter(candidate => resembles(key, candidate));
    matches.forEach(match => suggested.add(match));
    if (matches.length > 0) {
      lines.push(`Unknown parameter "${key}" — did you mean ${matches.map(m => `"${m}"`).join(' or ')}?`);
    } else if (missing.length > 0) {
      // Without a missing parameter the unrelated key did not cause the
      // failure (Zod strips it); a wrong value did, and the SDK names it.
      lines.push(`Unknown parameter "${key}" — accepted: ${accepted.join(', ')}.`);
    }
  }
  for (const key of missing.filter(key => !suggested.has(key))) {
    const description = firstSentence(shape[key]!.description);
    lines.push(`Missing required parameter "${key}"${description ? `: ${description}` : '.'}`);
  }
  return lines.length > 0 ? lines.join('\n') : undefined;
}

/**
 * Same name parts (id ↔ issue_id, type ↔ type_name) or a typo (sumary ↔
 * summary). Short names allow fewer typos, otherwise "to" would match "id".
 */
function resembles(unknown: string, candidate: string): boolean {
  const a = unknown.split('_');
  const b = candidate.split('_');
  const maxTypos = Math.min(2, Math.floor(Math.min(unknown.length, candidate.length) / 3));
  return a.every(part => b.includes(part)) || b.every(part => a.includes(part)) || editDistance(unknown, candidate) <= maxTypos;
}

function firstSentence(description: string | undefined): string | undefined {
  const sentence = description?.split(/ — |(?<=\.)\s/)[0]?.trim();
  if (!sentence) return undefined;
  return sentence.endsWith('.') ? sentence : `${sentence}.`;
}

/** Levenshtein distance; parameter names are short, so the full table is cheap. */
function editDistance(a: string, b: string): number {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[b.length]!;
}
