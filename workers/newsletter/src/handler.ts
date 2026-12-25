/**
 * The one thing this Worker does: takes an address and passes it on. Every way out of here is written to
 * tell a stranger nothing about who is subscribed. See docs/newsletter.md for the whole contract.
 */
import type { Newsletter, Report } from './newsletter.ts';
import { ADDRESS, SOURCES, type Source } from './shared.ts';
import type { Verify } from './turnstile.ts';

/** Cloudflare's rate limiting binding. */
export interface Limiter { limit(asked: { key: string }): Promise<{ success: boolean }> }
export interface Parts { hosts: string[]; limiter: Limiter; mailbox: Limiter; verify: Verify; newsletter: Newsletter }

/** Bytes. A token has at most 2048 characters and an address 254. */
const MOST = 4096;
const HEADERS = {
  'cache-control': 'no-store',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  'cross-origin-resource-policy': 'same-origin',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-robots-tag': 'noindex',
};
const say = (status: number, body: object, more = {}) => Response.json(body, { status, headers: { ...HEADERS, ...more } });
const no = (status: number, error: string, more = {}) => say(status, { error }, more);

/** The log gets these words and a status, and nothing that came with the request. */
export const report: Report = (what, status) => console.log({ at: 'newsletter', what, ...(status && { status }) });

/** What people have, not all that the standards allow: no quotes, no comments, no local domains, nothing that could end a header. */
const LOCAL = /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*$/i, DOMAIN = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/i;
/** The address as it was typed, without the spaces around it. Capitals stay: what they mean is the provider's business. */
export const addressIn = (typed: string) => {
  const email = typed.trim(), at = email.lastIndexOf('@'), local = email.slice(0, at), domain = email.slice(at + 1);
  return at > 0 && email.length <= 254 && local.length <= 64 && LOCAL.test(local) && DOMAIN.test(domain) ? email : undefined;
};

/** Reads no further than allowed, whatever the headers promised. */
const read = async (request: Request) => {
  if (Number(request.headers.get('content-length')) > MOST) return;
  const reader = request.body?.getReader(), parts: Uint8Array[] = [];
  let size = 0;
  for (let next = await reader?.read(); next && !next.done; next = await reader!.read()) {
    if ((size += next.value.length) > MOST) { await reader!.cancel(); return; }
    parts.push(next.value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const part of parts) { all.set(part, at); at += part.length; }
  return all;
};
const parse = (body: Uint8Array): { email: string; token: string; source: Source } | undefined => {
  try {
    const it = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
    if (!it || typeof it !== 'object' || Object.keys(it).sort().join() !== 'email,source,token') return;
    if (typeof it.email === 'string' && SOURCES.includes(it.source) && typeof it.token === 'string' && it.token && it.token.length <= 2048) return it;
  } catch {}
};

/**
 * One mailbox often has many spellings: capitals, something after a plus, and dots at Gmail. Only used to count, and
 * only as a hash, so the counter never sees an address either.
 */
export const mailboxOf = async (email: string) => {
  const [, name, host] = /^([^@+]+)[^@]*@(.+)$/.exec(email.toLowerCase())!, gmail = host === 'gmail.com' || host === 'googlemail.com';
  const one = new TextEncoder().encode(`${gmail ? name.replaceAll('.', '') : name}@${gmail ? 'gmail.com' : host}`);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', one)), (byte) => byte.toString(16).padStart(2, '0')).join('');
};
/** One person usually has a whole /64 of IPv6 addresses, so they count as one. */
export const callerOf = (ip: string) => {
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.split('::'), start = head ? head.split(':') : [], end = tail ? tail.split(':') : [];
  const all = tail === undefined ? start : [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end];
  return all.slice(0, 4).map((part) => part.toLowerCase().replace(/^0+(?=.)/, '')).join(':');
};

const loopback = (host: string) => host === 'localhost' || host === '127.0.0.1';
/** Only the site's own pages, on its own hosts. Browsers send Origin with every POST, and a page cannot change it. */
const ours = ({ headers }: Request, url: URL, hosts: string[]) => hosts.includes(url.hostname) && (url.protocol === 'https:' || loopback(url.hostname))
  && headers.get('origin') === url.origin && (headers.get('sec-fetch-site') ?? 'same-origin') === 'same-origin';

/** `parts` is missing when something is not configured. Then every sign-up is turned away, rather than some check left out. */
export const answer = async (request: Request, parts: Parts | undefined): Promise<Response> => {
  const url = new URL(request.url);
  if (url.pathname !== ADDRESS) return no(404, 'not_found');
  if (request.method !== 'POST') return no(405, 'method', { allow: 'POST' });
  if (!parts) { report('not_configured', 503); return no(503, 'unavailable'); }
  const refuse = (status: number, error: string, more = {}) => { report(`refused_${error}`, status); return no(status, error, more); };
  try {
    if (!ours(request, url, parts.hosts)) return refuse(403, 'origin');
    // Before anything is read or asked, so that a flood costs next to nothing. Used to count, never kept
    if (!(await parts.limiter.limit({ key: callerOf(request.headers.get('cf-connecting-ip') ?? 'unknown') })).success) return refuse(429, 'busy', { 'retry-after': '60' });
    if (!/^application\/json\s*(;\s*charset="?utf-8"?\s*)?$/i.test(request.headers.get('content-type') ?? '')) return refuse(415, 'type');
    const body = await read(request);
    if (!body) return refuse(413, 'size');
    const asked = parse(body);
    if (!asked) return refuse(400, 'request');
    const email = addressIn(asked.email);
    if (!email) return refuse(400, 'email');
    const verdict = await parts.verify(asked.token, url.hostname);
    if (verdict === 'refused') return refuse(403, 'challenge');
    // After the challenge, so that nobody can block an address without solving one
    if (verdict === 'passed' && !(await parts.mailbox.limit({ key: await mailboxOf(email) })).success) return refuse(429, 'busy', { 'retry-after': '60' });
    if (verdict !== 'passed' || await parts.newsletter.subscribe({ email, source: asked.source }) !== 'accepted') return no(503, 'unavailable');
    report('accepted', 202);
    return say(202, { ok: true });
  } catch {
    // Not even its message: it could quote what was sent
    report('failed', 503);
    return no(503, 'unavailable');
  }
};
