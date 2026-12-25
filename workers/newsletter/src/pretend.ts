/** Stands in for Cloudflare and beehiiv on a computer and in tests. Nothing leaves the machine, and nobody is written to. */
import type { Newsletter } from './newsletter.ts';
import type { Verify } from './turnstile.ts';

/** What the test site key makes. https://developers.cloudflare.com/turnstile/troubleshooting/testing/ */
export const TEST_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';
export const pretendVerify: Verify = async (token) => (token === TEST_TOKEN ? 'passed' : 'refused');
/** Takes everyone, except one address that shows what happens when the service is down. */
export const pretendNewsletter: Newsletter = { subscribe: async ({ email }) => (email.startsWith('down@') ? 'unavailable' : 'accepted') };
