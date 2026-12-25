/** What the page and the Worker both know. Everything here is public. */
export const ADDRESS = '/api/newsletter/subscribe';
/** Named in Turnstile when the token is made, and checked when it is redeemed. */
export const ACTION = 'subscribe';
/** Where on the site someone signed up. */
export const SOURCES = ['journal'] as const;
export type Source = (typeof SOURCES)[number];
export interface Subscription { email: string; source: Source }

/** Published by Cloudflare for testing: it always passes, on any host, and only makes a token that no real secret accepts. */
export const TEST_KEY = '1x00000000000000000000AA';
/**
 * Turnstile's site key for each host. The same files are served to staging and production, so the browser chooses.
 * A host that is not here says that signing up is not possible yet. Its HOSTNAMES in wrangler.jsonc has to name it too.
 * These keys are public. Each works only on its own host, and the secret that belongs to it is only in Cloudflare.
 */
const siteKeys: Partial<Record<string, string>> = {
  localhost: TEST_KEY,
  '127.0.0.1': TEST_KEY,
  'staging.d-ribeiro.com': '0x4AAAAAAHBdGnRhEsuLqWoy',
  'd-ribeiro.com': '0x4AAAAAAHBdHXQbqgjUvaxC',
};
export const hosts = Object.keys(siteKeys);
/**
 * Whether people may sign up yet. Each sign-up sends an email, and none is to be sent before David says so. While this
 * is false the page says that it is not possible yet, on every host but this computer. The Worker is not deployed then.
 */
export const OPEN: boolean = false;
export const siteKeyFor = (host: string) => (Object.hasOwn(siteKeys, host) && (OPEN || siteKeys[host] === TEST_KEY) ? siteKeys[host] : undefined);
