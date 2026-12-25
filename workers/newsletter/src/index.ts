/** The Worker for staging and production. It has no way to pretend: that is only in local.ts, which is not part of it. */
import { beehiiv } from './beehiiv.ts';
import { answer, report, type Limiter } from './handler.ts';
import { turnstile } from './turnstile.ts';

export interface Env { HOSTNAMES?: string; LIMITER?: Limiter; MAILBOX?: Limiter; TURNSTILE_SECRET?: string; BEEHIIV_API_KEY?: string; BEEHIIV_PUBLICATION_ID?: string }

/** Everything, or nothing. */
const partsOf = ({ HOSTNAMES, LIMITER, MAILBOX, TURNSTILE_SECRET, BEEHIIV_API_KEY, BEEHIIV_PUBLICATION_ID }: Env) => {
  const hosts = HOSTNAMES?.split(',').map((host) => host.trim()).filter(Boolean);
  if (!hosts?.length || !LIMITER || !MAILBOX || !TURNSTILE_SECRET || !BEEHIIV_API_KEY || !/^pub_[\w-]+$/.test(BEEHIIV_PUBLICATION_ID ?? '')) return;
  return { hosts, limiter: LIMITER, mailbox: MAILBOX, verify: turnstile({ secret: TURNSTILE_SECRET, report }), newsletter: beehiiv({ key: BEEHIIV_API_KEY, publication: BEEHIIV_PUBLICATION_ID!, report }) };
};

export default { fetch: (request: Request, env: Env) => answer(request, partsOf(env)) };
