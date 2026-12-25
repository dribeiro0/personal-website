import type { Subscription } from './shared.ts';

/** All the site knows of whoever keeps the addresses. Another service means another file like beehiiv.ts, and nothing else. */
export interface Newsletter {
  /**
   * Asks for a confirmation email to be sent. `accepted` says only that the service took the request: whether the
   * address was new, known, waiting or had left is never passed on.
   */
  subscribe(request: Subscription): Promise<'accepted' | 'unavailable'>;
}
/** Tells the log what went wrong, in a word from this code. Never anything a visitor or a service sent. */
export type Report = (what: string, status?: number) => void;
