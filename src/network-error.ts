/** What went wrong, by error code of the failed connection; the first match wins. */
const CAUSES: ReadonlyArray<[RegExp, string]> = [
  [/^(ENOTFOUND|EAI_)/, 'the host name could not be resolved'],
  [/^ECONNREFUSED$/, 'the connection was refused'],
  [/TIMEOUT|ETIMEDOUT/, 'the connection timed out'],
  [/^(ECONNRESET|EPIPE|UND_ERR_SOCKET)$/, 'the connection was closed'],
  [/^(ENETUNREACH|EHOSTUNREACH)$/, 'there is no route to the host'],
  [/SSL|TLS|CERT|SIGNATURE|^EPROTO$/, 'the TLS connection failed; check the certificate and whether the server uses https'],
];

/**
 * Rejection handler for fetch() and for reading the response: throws an error
 * that says what failed (#9084), where fetch only reports "fetch failed". Just
 * the code of the original error is passed on — its message can hold internal
 * addresses or, for a request fetch refused to build, credentials.
 */
export function rethrowNetworkError(err: unknown): never {
  if (err instanceof Error && err.name === 'TimeoutError') {
    throw new Error('The request to MantisBT timed out. MantisBT may still have processed it — check before repeating a change.');
  }
  const code = ((err as Error | undefined)?.cause as NodeJS.ErrnoException | undefined)?.code;
  const reason = code && CAUSES.find(([pattern]) => pattern.test(code))?.[1];
  throw new Error(
    `MantisBT could not be reached: ${reason ?? 'the connection failed'}${code ? ` (${code})` : ''}. ` +
    'Check MANTIS_BASE_URL and the network connection of the machine the MCP server runs on.',
  );
}
