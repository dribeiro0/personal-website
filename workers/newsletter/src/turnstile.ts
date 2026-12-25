/** Asks Cloudflare whether a token is real. https://developers.cloudflare.com/turnstile/get-started/server-side-validation/ */
import type { Report } from './newsletter.ts';
import { ACTION } from './shared.ts';

/** `refused`: this token is no good, another one may be. `unavailable`: it could not be asked, so nobody gets in. */
export type Verdict = 'passed' | 'refused' | 'unavailable';
export type Verify = (token: string, host: string) => Promise<Verdict>;

/** What is wrong with the token itself. Any other code is a fault on our side or theirs. */
const REFUSALS = ['missing-input-response', 'invalid-input-response', 'timeout-or-duplicate'];
export const turnstile = ({ secret, report, patience = 5000 }: { secret: string; report: Report; patience?: number }): Verify => async (token, host) => {
  try {
    // The visitor's IP may be sent along, but does not have to be. It is not
    const answer = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret, response: token }),
      redirect: 'manual',
      signal: AbortSignal.timeout(patience),
    });
    const said = await answer.json() as { success?: unknown; hostname?: unknown; action?: unknown; 'error-codes'?: unknown } | null;
    if (said?.success === true) {
      // Made for another site or another form. Test secrets end here too: they always answer example.com, without an action
      if (said.hostname !== host) { report('challenge_other_host'); return 'refused'; }
      if (said.action !== ACTION) { report('challenge_other_action'); return 'refused'; }
      return 'passed';
    }
    const codes = Array.isArray(said?.['error-codes']) ? said['error-codes'] : [];
    if (codes.length && codes.every((code) => REFUSALS.includes(code))) return 'refused';
    report('challenge_unavailable', answer.status);
  } catch { report('challenge_unavailable'); }
  return 'unavailable';
};
