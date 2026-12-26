/** beehiiv, API v2. https://developers.beehiiv.com/api-reference/subscriptions/create */
import type { Newsletter, Report } from './newsletter.ts';

export const beehiiv = ({ key, publication, report, patience = 8000 }: { key: string; publication: string; report: Report; patience?: number }): Newsletter => ({
  async subscribe({ email, source }) {
    let answer: Response;
    const signal = AbortSignal.timeout(patience);
    try {
      answer = await fetch(`https://api.beehiiv.com/v2/publications/${publication}/subscriptions`, {
        method: 'POST',
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          email,
          // Addresses are only collected for now, and no email goes out, not even one to confirm. 'on' brings that email back:
          // docs/newsletter.md, "Before the first newsletter"
          double_opt_override: 'off',
          // Someone who left stays out. They come back by asking, not because somebody typed their address here
          reactivate_existing: false,
          send_welcome_email: false,
          utm_source: 'website',
          utm_campaign: source,
        }),
        // The key goes nowhere else
        redirect: 'manual',
        signal,
      });
    } catch { report(signal.aborted ? 'provider_timeout' : 'provider_unreachable'); return 'unavailable'; }
    if (!answer.ok) { report('provider_refused', answer.status); return 'unavailable'; }
    try {
      const said = await answer.json() as { data?: { id?: unknown } } | null;
      if (typeof said?.data?.id === 'string') return 'accepted';
    } catch {}
    report(signal.aborted ? 'provider_timeout' : 'provider_unclear', answer.status);
    return 'unavailable';
  },
});
