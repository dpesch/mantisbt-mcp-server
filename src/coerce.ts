import { z } from 'zod';

/**
 * Turns the strings "true"/"false" into booleans before zod validation. Some
 * MCP clients send boolean tool arguments as strings. Anything else is passed
 * through unchanged, so zod still rejects invalid input.
 *
 * Use as z.preprocess(coerceBool, z.boolean()…).
 */
export const coerceBool = (val: unknown): unknown =>
  val === 'true' ? true : val === 'false' ? false : val;

/**
 * Parses a JSON string before zod validation. Some MCP clients send object
 * tool arguments as JSON strings. Anything that is not valid JSON is passed
 * through unchanged, so zod still rejects it.
 *
 * Use as z.preprocess(coerceJson, z.object({…})…).
 */
export const coerceJson = (val: unknown): unknown => {
  if (typeof val !== 'string') return val;
  try { return JSON.parse(val); } catch { return val; }
};

/** Optional non-empty list parameter; some clients send it as a JSON string. */
export const optionalList = <T extends z.ZodTypeAny>(item: T, what: string) =>
  z.preprocess(coerceJson, z.array(item).min(1).optional()).describe(what);
