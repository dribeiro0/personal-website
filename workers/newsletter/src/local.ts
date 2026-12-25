/** The Worker on a computer. Only the `local` environment in wrangler.jsonc uses this file, and it answers to nobody but localhost. */
import { answer, type Limiter } from './handler.ts';
import { pretendNewsletter, pretendVerify } from './pretend.ts';

export default {
  fetch: (request: Request, { LIMITER, MAILBOX }: { LIMITER: Limiter; MAILBOX: Limiter }) => answer(request, { hosts: ['localhost', '127.0.0.1'], limiter: LIMITER, mailbox: MAILBOX, verify: pretendVerify, newsletter: pretendNewsletter }),
};
