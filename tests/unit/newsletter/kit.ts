/** What the newsletter's tests share. The internet is replaced before anything can reach it. */
import { mock } from 'node:test';
import type { Parts } from '../../../workers/newsletter/src/handler.ts';

export const HOST = 'www.example.org', ADDRESS = `https://${HOST}/api/newsletter/subscribe`, EMAIL = 'Ana.Silva+news@Example.net', TOKEN = 'token-of-a-visitor', IP = '203.0.113.77';
export const good = { email: EMAIL, source: 'journal', token: TOKEN };
/** A request as the site's own page sends it, with whatever a test changes. */
export const ask = (body: unknown = good, { method = 'POST', url = ADDRESS, headers = {} }: { method?: string; url?: string; headers?: Record<string, string | undefined> } = {}) => {
  const all = { origin: new URL(url).origin, 'sec-fetch-site': 'same-origin', 'content-type': 'application/json', 'cf-connecting-ip': IP, ...headers };
  const init: RequestInit & { duplex?: 'half' } = { method, headers: Object.entries(all).filter((one): one is [string, string] => one[1] !== undefined) };
  if (method !== 'GET' && method !== 'HEAD') Object.assign(init, { body: typeof body === 'string' || body instanceof ReadableStream || body instanceof Uint8Array ? body : JSON.stringify(body), duplex: 'half' });
  return new Request(url, init);
};
/** Everything behind the handler, all of it willing. `calls` says what was reached. */
export const parts = (changes: Partial<Parts> = {}) => {
  const calls: unknown[] = [];
  return {
    calls,
    all: {
      hosts: [HOST],
      limiter: { limit: async () => ({ success: true }) },
      mailbox: { limit: async () => ({ success: true }) },
      verify: async (...asked) => { calls.push(asked); return 'passed'; },
      newsletter: { subscribe: async (asked) => { calls.push(asked); return 'accepted'; } },
      ...changes,
    } as Parts,
  };
};
export interface Sent { url: string; headers: Headers; body: any; redirect?: string }
/** The internet: `reply` answers, and what was sent is kept. An unanswered call waits until it is given up. */
export const internet = (reply: (sent: Sent) => Response | Error | undefined) => {
  const sent: Sent[] = [];
  mock.method(globalThis, 'fetch', async (asked: string, init: RequestInit = {}) => {
    // The runtime hands over a whole request, and node only what was asked for
    const one: Sent = { url: String(asked), headers: new Headers(init.headers), body: JSON.parse(await new Response(init.body).text()), redirect: init.redirect };
    sent.push(one);
    const said = reply(one);
    if (said instanceof Error) throw said;
    return said ?? new Promise((_, fail) => init.signal!.addEventListener('abort', () => fail(init.signal!.reason)));
  });
  return sent;
};
/** Everything written to the log, as text. */
export const listen = () => {
  const lines: string[] = [];
  for (const how of ['log', 'info', 'warn', 'error', 'debug'] as const) mock.method(console, how, (...all: unknown[]) => { lines.push(all.map((one) => (one instanceof Error ? one.stack : JSON.stringify(one))).join(' ')); });
  return lines;
};
