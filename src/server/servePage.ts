import sirv from 'sirv';
import type { PageHandler } from './startServer.ts';

/** Serves the built client. Browsers check for a new version on every visit. */
export function servePage(directory: string): PageHandler {
  return sirv(directory, { etag: true, maxAge: 0 });
}
