import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { ErrorCode, McpError } from '@modelcontextprotocol/sdk/types.js';
import { ZodObject } from 'zod';
import { buildValidationHint } from './validation-hint.js';

type ValidateToolInput = (tool: { inputSchema?: unknown }, args: unknown, toolName: string) => Promise<unknown>;

/**
 * Appends buildValidationHint() to the SDK's message when tool arguments fail
 * schema validation (#9012).
 *
 * SDK 1.x validates in the private McpServer.validateToolInput before any
 * tool code runs, and offers no public hook; wrapping the input schema
 * instead would empty its JSON schema in tools/list. So this patches that
 * method on the given instance. If an SDK update removes it, the server keeps
 * the plain SDK messages and this returns false. Revisit with the SDK v2
 * migration (#8844).
 */
export function installValidationHints(server: McpServer): boolean {
  const target = server as unknown as { validateToolInput?: ValidateToolInput };
  const original = target.validateToolInput;
  if (typeof original !== 'function') return false;

  target.validateToolInput = async function (this: unknown, tool, args, toolName) {
    try {
      return await original.call(this, tool, args, toolName);
    } catch (error) {
      if (error instanceof McpError && error.code === ErrorCode.InvalidParams && tool.inputSchema instanceof ZodObject) {
        const hint = buildValidationHint(tool.inputSchema, args);
        if (hint) error.message += `\n\n${hint}`;
      }
      throw error;
    }
  };
  return true;
}
