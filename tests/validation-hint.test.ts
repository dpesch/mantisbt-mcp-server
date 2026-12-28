import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { buildValidationHint } from '../src/validation-hint.js';

const id = z.coerce.number().int().positive();

// Shapes modelled on real tools (#9012).
const addNote = z.object({
  issue_id: id.describe('Numeric issue ID'),
  text: z.string().min(1).describe('Note text. Plain text or Markdown.'),
  view_state: z.enum(['public', 'private']).optional(),
});
const addRelationship = z.object({
  issue_id: id,
  target_id: id,
  type_id: z.number().optional(),
  type_name: z.string().optional(),
});
const updateVersion = z.object({
  project_id: id,
  version_id: id,
  name: z.string().optional(),
});
const getIssue = z.object({
  issue_id: id.optional(),
  issue_ids: z.array(id).optional(),
  id: id.optional(),
  ids: z.array(id).optional(),
  select: z.string().optional(),
});

describe('buildValidationHint', () => {
  it('names an unknown parameter and suggests the prefixed one (id → issue_id)', () => {
    const hint = buildValidationHint(addNote, { id: 42, text: 'Hi' });
    expect(hint).toContain('Unknown parameter "id" — did you mean "issue_id"?');
  });

  it('suggests the unprefixed alias when only that is in the schema (issue_id → id)', () => {
    const schema = z.object({ id, note: z.string().optional() });
    expect(buildValidationHint(schema, { issue_id: 42 })).toContain('Unknown parameter "issue_id" — did you mean "id"?');
  });

  it('offers every matching parameter when the name fits several (type → type_id / type_name)', () => {
    const hint = buildValidationHint(addRelationship, { issue_id: 1, target_id: 2, type: 'related_to' });
    expect(hint).toContain('Unknown parameter "type" — did you mean "type_id" or "type_name"?');
  });

  it('suggests only parameters the call does not already use', () => {
    const hint = buildValidationHint(updateVersion, { project_id: 1, id: 7 });
    expect(hint).toContain('did you mean "version_id"?');
    expect(hint).not.toContain('"project_id" or');
  });

  it('catches typos by edit distance (sumary → summary)', () => {
    const schema = z.object({ summary: z.string().optional(), description: z.string().optional() });
    expect(buildValidationHint(schema, { sumary: 'x' })).toContain('did you mean "summary"?');
  });

  it('does not treat short unrelated names as typos (to ≠ id)', () => {
    const schema = z.object({ id, name: z.string().optional() });
    expect(buildValidationHint(schema, { to: 1 })).toContain('Unknown parameter "to" — accepted: id, name.');
  });

  it('lists the accepted parameters when nothing resembles the unknown one', () => {
    const hint = buildValidationHint(addNote, { issue_id: 1, colour: 'red' });
    expect(hint).toContain('Unknown parameter "colour" — accepted: issue_id, text, view_state.');
  });

  it('keeps quiet about an unrelated extra key when nothing is missing — a value is wrong then', () => {
    expect(buildValidationHint(addNote, { issue_id: 'abc', text: 'Hi', colour: 'red' })).toBeUndefined();
  });

  it('reports a missing required parameter by its name, with the first sentence of its description', () => {
    const hint = buildValidationHint(addNote, { issue_id: 42 });
    expect(hint).toBe('Missing required parameter "text": Note text.');
  });

  it('does not report a missing parameter again when a suggestion already points to it', () => {
    expect(buildValidationHint(addNote, { id: 42, text: 'Hi' })).toBe('Unknown parameter "id" — did you mean "issue_id"?');
  });

  it('puts unknown parameters before missing ones', () => {
    expect(buildValidationHint(addNote, { colour: 'red' })!.split('\n')).toEqual([
      'Unknown parameter "colour" — accepted: issue_id, text, view_state.',
      'Missing required parameter "issue_id": Numeric issue ID.',
      'Missing required parameter "text": Note text.',
    ]);
  });

  it('cuts the description at a dash', () => {
    const schema = z.object({ project_id: id.describe('Numeric project ID — use list_projects to discover project IDs') });
    expect(buildValidationHint(schema, {})).toBe('Missing required parameter "project_id": Numeric project ID.');
  });

  it('suggests the plural for a list (ids → issue_ids when id is taken)', () => {
    expect(buildValidationHint(getIssue, { issue_id: 1, issue_idz: [2] })).toContain('did you mean "issue_ids"?');
  });

  it('returns undefined when the problem is a value, not a name', () => {
    expect(buildValidationHint(addNote, { issue_id: 'abc', text: 'Hi' })).toBeUndefined();
  });

  it('handles missing or non-object arguments', () => {
    expect(buildValidationHint(addNote, undefined)).toContain('Missing required parameter "issue_id"');
    expect(buildValidationHint(addNote, 'oops')).toContain('Missing required parameter "text"');
  });
});
