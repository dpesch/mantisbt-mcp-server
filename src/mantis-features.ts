import { MantisApiError, type MantisClient } from './client.js';

/**
 * First MantisBT release with the REST endpoints for moving issues, deleting
 * attachments, project categories and custom field links (#8735).
 */
const ENDPOINTS_2_29: [number, number, number] = [2, 29, 0];

/** The server is too old for the endpoint; retrying with other input is pointless. */
export class UnsupportedByMantisError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedByMantisError';
  }
}

/**
 * Runs a call to an endpoint that MantisBT added in 2.29. Older servers
 * answer 404 (no route) or 405 (the path exists for other methods only, e.g.
 * GET /issues/{id}/files/{file_id}); both become a clear hint instead. The
 * version is checked after the call: MantisBT reports it on error responses
 * too, so a 404 for a missing issue on 2.29 stays a plain 404.
 */
export async function requiresMantis229<T>(client: MantisClient, feature: string, call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    const missingEndpoint = error instanceof MantisApiError && (error.statusCode === 404 || error.statusCode === 405);
    if (missingEndpoint && !client.serverVersionAtLeast(ENDPOINTS_2_29)) {
      throw new UnsupportedByMantisError(`${feature} requires MantisBT 2.29 or newer. ${error.message}`);
    }
    throw error;
  }
}
