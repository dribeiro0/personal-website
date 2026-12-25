# Threat model

Written 25 December 2026, before the first deployment. It says what could go wrong, what stands against it, and what is
still missing. How problems are handled is in
[security.md](security.md), why the parts are separate in [decision 0001](decisions/0001-public-and-private-apart.md).

## What is worth protecting

| | Why |
|---|---|
| David's name and domain | People and employers trust what stands there, and mail that comes from it |
| Subscribers' addresses | They belong to other people. Only the newsletter provider keeps them |
| Accounts: GitHub, Cloudflare, beehiiv, the domain, and the mailbox behind them | Whoever has one can change the site or write to subscribers |
| Keys: provider, Turnstile, deployment | The same, without signing in |
| What is not published | Drafts, the full résumé, private events |

The site has no accounts, no database and no visitor data of its own.

## Where trust changes

```mermaid
flowchart LR
  visitor([Visitor])
  stranger([Pull request from a stranger])
  subgraph github[GitHub]
    repo[Repository] --> ci[CI, no secrets]
    ci --> release[Release, started by David]
  end
  subgraph cloudflare[Cloudflare account]
    site[Site: files only]
    api[Newsletter Worker]
    turnstile[Turnstile]
  end
  subgraph later[Private side, later: own repository, behind Access]
    admin[Admin]
  end
  beehiiv[beehiiv]
  visitor --> site
  visitor -->|address and token| api
  api --> turnstile
  api -->|provider key| beehiiv
  beehiiv -->|confirmation email| visitor
  stranger -.->|read and tested, never deployed| repo
  release -->|deployment token| site
  release -->|deployment token| api
  admin -.->|pull request with a checked export| repo
```

Every arrow into a box is input that the box must not trust. Two matter most: what a visitor sends to the newsletter
Worker, and what a pull request brings into a build.

## Who, and why

- **Bots** looking for open forms, known holes and keys. Certain to come, not interested in David.
- **People who misuse the form** to flood somebody else's mailbox.
- **Impostors** who want to use the name, the domain or the mail for phishing.
- **Suppliers gone bad**: a taken-over npm package or action.
- **Somebody curious or hostile** who knows about the security research. Unlikely, but would try harder.
- **A mistake of our own**: the wrong file published, a preview left open. More likely than most attacks.

## Threats

Likelihood and impact are judgements: low, medium, high.

| Threat | Likelihood | Impact | In place | Left to do | Owner |
|---|---|---|---|---|---|
| **Script injection (XSS)** | Low | Medium | No input reaches the page as HTML. The security policy allows the site's own scripts, three small ones by their hash, and Turnstile from Cloudflare. See [the review](#review-of-the-browser-code) | Nothing | Newsletter |
| **Unsafe content in entries** | Low | Medium | Content is written by David and escaped by Astro. The schemas refuse scripts and unknown link types, and the PDF viewer takes only web, mail and phone links | Nothing | Content |
| **Misuse of the newsletter address** | High | Low | Ten tries a minute for each visitor, small requests only, own origin only, Turnstile checked by the server, plain answers: [newsletter](newsletter.md#abuse). Not deployed | One rate limiting rule in Cloudflare as a second fence. The free plan stops at its limit and cannot cost anything | Newsletter, David |
| **Subscription bombing**: signing up others | High | Medium | Turnstile and the limit slow it, confirmation by email keeps the list clean, and the answer is the same whether an address is known or not. One confirmation can still reach a stranger | Try it on staging with own addresses | Newsletter |
| **A leaked key** | Low | High | No key exists in the repository or in GitHub. `.gitignore` covers local ones | Keys only in Cloudflare and GitHub, each able to do one thing: [runbook](runbook.md#first-setup). GitHub protects them properly only once the repository is public or on a paid plan. [What to do if one leaks](security.md#if-a-key-leaks) | Hosting, David |
| **A bad package or action** | Medium | High | Lockfile, exact action versions by hash, only GitHub's own actions, read-only token, audit on every change, Dependabot with a week's wait. A release installs without running the packages' own scripts, in a step that has no key | Look at what changes in the lockfile | Hosting |
| **A hostile pull request**, once public | Medium | Medium | CI has no secrets and only reads | Approval before a stranger's workflow runs. Protect `main`. Never `pull_request_target`. Deploy only from `main` | David |
| **Too many rights** | Medium | Medium | One collaborator, no deploy keys or webhooks. The release checks who started it | A deployment token for these Workers only. Access before the first Worker: [runbook](runbook.md#first-setup) | Hosting, David |
| **Private data in the built files** | Medium | High | The tested files are the published files, by their hashes. A list says which files may be there, and one approved résumé by its hash | Nothing | Hosting |
| **Open previews and second addresses** | Medium | Medium | Nothing is deployed. Preview addresses are off, and a release stops if a stranger gets in. `noindex` is not protection | Turn on Access, then open every address signed out | Hosting |
| **Publishing something private** | Medium | High | Publishing is a separate step, and takes only named fields that pass the schemas | A person who reads the pull request | Content, David |
| **An account taken over** | Low | High | The provider's own protection | A passkey or authenticator app for each account, recovery codes kept apart, alerts for new sign-ins and keys, and a look through sessions and keys twice a year | David |
| **Domain or DNS taken over** | Low | High | The domain is registered | Registrar lock, automatic renewal, DNSSEC, no DNS records that point to services no longer used, HTTPS only (HSTS) once the domain is settled | David |
| **Clickjacking** | Low | Low | Other sites may not frame the pages. Only Turnstile's frame is allowed inside them | Nothing | Newsletter |
| **Phishing in David's name** | Medium | High | Nothing is sent yet | SPF, DKIM and DMARC before the first message, a sender address used for nothing else, and a line on the site that says what the newsletter never asks for | David |
| **A provider is down** | Medium | Low | The site needs no provider. Signing up says that it did not work, and the rest goes on | Nothing | Newsletter |

## The private side, later

It gets its own repository, Worker, hostname, keys and sign-in. It reaches this site in one way only: a pull request with
an export. So the export is treated like input from a stranger, even when David wrote it.

- Only known fields, file types and folders. No HTML, scripts or addresses that run something
- The key that opens the pull request cannot merge, deploy or change workflows
- The site's checks run again here, and a person merges
- If the private side is taken over, the worst result is a pull request that somebody has to refuse

## Review of the browser code

25 December 2026. All of `src/` was searched for the places where text can become HTML, a link or a script, and the files
behind them were read. No way was found for a stranger to run a script or change a page. It was not tried in a browser.

| Looked at | Result |
|---|---|
| Writing HTML from text, `eval`, built-in `set:html` | Not used |
| Addresses in `route.ts` | The path is used only to look up an existing part of the page. Browsers encode quotes in it, so it cannot leave the lookup. Another site cannot be opened this way: the browser refuses |
| Links in the PDF viewer | Only `http`, `https`, `mailto` and `tel`. The document is our own file, and text is placed as text |
| Messages between windows | None are listened for. The one `postMessage` is a private channel inside `water.ts` |
| What is kept between visits | Day or night, the open section, scroll positions and filters. Only the site itself can write it, it is never used as HTML, and values of another shape are ignored. Tests hold it to that |

## When to look again

Before the first deployment, when the newsletter opens, before the first module of the
private side, and after any incident.
