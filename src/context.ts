import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContext {
  /**
   * The caller's own MantisBT API key (HTTP). Unset when the request runs with
   * the configured MANTIS_API_KEY, so a set key always means "not the service key".
   */
  apiKey?: string;
}

export const requestContext = new AsyncLocalStorage<RequestContext>();
