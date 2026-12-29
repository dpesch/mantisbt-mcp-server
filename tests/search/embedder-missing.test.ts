import { describe, it, expect } from 'vitest';
import { transformersLoadError } from '../../src/search/embedder.js';

// ---------------------------------------------------------------------------
// @huggingface/transformers is an optional peer dependency (#9062). When it is
// not installed, the dynamic import fails with ERR_MODULE_NOT_FOUND and the
// error must tell how to install it.
// ---------------------------------------------------------------------------

function moduleNotFound(pkg: string): Error {
  const err = new Error(`Cannot find package '${pkg}' imported from /app/dist/search/embedder.js`) as Error & { code: string };
  err.code = 'ERR_MODULE_NOT_FOUND';
  return err;
}

describe('transformersLoadError', () => {
  it('explains how to install the package when it is missing', () => {
    const { message } = transformersLoadError(moduleNotFound('@huggingface/transformers'));

    expect(message).toMatch(/not installed/);
    expect(message).toContain('npm install @huggingface/transformers');
    expect(message).toContain('npx -p @dpesch/mantisbt-mcp-server -p @huggingface/transformers mantisbt-mcp-server');
    expect(message).toContain('MANTIS_SEARCH_ENABLED=false');
  });

  it('keeps the original message for other load errors', () => {
    const { message } = transformersLoadError(new Error('onnxruntime binding failed'));

    expect(message).toBe('Failed to load @huggingface/transformers: onnxruntime binding failed');
  });

  it('does not blame transformers when one of its own dependencies is missing', () => {
    const { message } = transformersLoadError(moduleNotFound('onnxruntime-node'));

    expect(message).not.toMatch(/not installed/);
    expect(message).toContain("Cannot find package 'onnxruntime-node'");
  });
});
