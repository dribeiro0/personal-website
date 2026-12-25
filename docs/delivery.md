# Delivery

**Status: built and tried on a computer. Nothing is deployed.** There is a Cloudflare account, and nothing is
connected to it yet: no secrets, no Worker. The domain, `d-ribeiro.com`, is registered. How to set it up and use it is in the
[runbook](runbook.md). Why it is like this: [0004](decisions/0004-one-artifact-and-a-gate-by-hand.md). Checked against
the official documentation on 25 December 2026.

```mermaid
flowchart LR
  change[Pull request] --> ci[CI: verify]
  ci -->|merge| main[CI on main: test, then keep]
  main --> files[(Files + manifest)]
  files --> gate1{{Release, by hand}}
  gate1 --> staging[Staging, behind Access]
  staging -->|checked, receipt| gate2{{Release, by hand, commit typed}}
  files --> gate2
  gate2 --> production[Production]
  production -.->|Rollback, by hand| earlier[An earlier version]
```

## Environments

| | Local | Preview of a pull request | Staging | Production |
|---|---|---|---|---|
| What serves it | `wrangler dev`, or `npm run dev` | Not built | Worker `site-staging` | Worker `site-production` |
| Address | This computer | None | `staging.d-ribeiro.com` | `d-ribeiro.com`. `www` leads there with a redirect rule |
| Files | A build of your own | | Kept by CI on `main` | The same files, checked on staging |
| Newsletter | `workers/newsletter`, which only pretends | | `newsletter-staging` | `newsletter-production` |
| Who can open it | You | | Named people, through Cloudflare Access | Named people until launch, then everyone |
| Credentials | None | | Staging token, Access service token | Production token |

**Previews** for pull requests are left out. Cloudflare can make them, but a token would have to stand beside code
that nobody has reviewed, and their addresses are public unless Access covers them. A change is looked at locally.

## The configuration

`wrangler.jsonc` says there is no script, only files. What was compared with the real thing, `wrangler dev`:

| Request | Answer |
|---|---|
| `/work` | 200, the page itself |
| `/work/`, `/work/index.html` | 307 to `/work`, and what follows a `?` stays |
| Anything unknown, `/_headers`, `/preview` | 404 with our own page |
| Anything but reading | 405 |
| Part of a file (`Range`) | 200 with the whole file. PDF.js copes with that |

The tests' own server differs in one thing: it answers `/work/` with the page instead of leading to `/work`.
Nothing on the site links to the long form.

- **No other addresses.** `preview_urls` and `workers_dev` are off everywhere. Without `--env` a deploy gets no address at all.
- **The newsletter** has a route, `<hostname>/api/newsletter/*`, on the same hostname as the site. A route goes before a
  custom domain, so it answers there and the site everywhere else.
- **No logs for the site.** Files that are served without a script produce none. The newsletter has its own.
- **Placeholders** end in `.invalid`, which leads nowhere. `tools/release/config.mjs` refuses to deploy to them,
  and refuses configurations that open more than they should.

## Keeping it private until launch

`noindex` only asks search engines. Cloudflare Access is what keeps people out, and it has to stand **before the first
Worker exists**, so that there is never an open moment. The setting is **Workers & Pages > Protect all Workers > All
traffic**. It covers every Worker of the account, those made later too, on every address: custom domains, routes,
workers.dev and single versions.

Release checks this from outside, as a stranger, before it uploads anything, and again afterwards. If one address
answers without a sign-in, it stops. Production is held to the same until the variable `LAUNCHED` is `true`.

## Headers and caching

`public/_headers` is read by the host, by the tests, and by the check after a release, which compares it with
what arrives.

| What | Kept by browsers |
|---|---|
| `/_astro/*`, whose names change with their content | A day, then asked again |
| Everything else: pages, the résumé, the share image | Asked for again each time, and a short 304 when unchanged. A new résumé is there at once |

**Why not a year.** The host gives a 404 below `/_astro/` the same time. While a release spreads, which takes seconds, a
visitor could get one, and would keep it. With a day that heals by itself, and asking again costs almost nothing.

**Strict-Transport-Security** is written down in `_headers` as a note, not sent. It tells browsers never to use http here
again, and cannot be taken back before its time is up. So it comes with the launch, on our own domain, first for a day,
and for a year (`31536000`) once that has worked for a week. `includeSubDomains` would also bind the private side,
and `preload` is close to permanent: neither without David's word.

**The Content-Security-Policy** and the hashes in it have their own test. Everything comes from the site itself. Styles may
be written inline, because images in Work carry their crop as a `style`.

**Two settings of the domain would break the site** and are checked after each release. *Email Address Obfuscation* is on
by default and rewrites every page with an address on it, with a script the policy blocks. *Always Use HTTPS* is
off by default.

**Visits are counted** by Cloudflare's *Web Analytics*, without cookies. Cloudflare adds its script to pages on the way to a browser, on every host of
the domain, so it is not in the built files, and the check after a release, which is no browser, gets the pages as they were built. The
security policy allows that one script. It reports to the site's own address, below `/cdn-cgi/`.

## Configuration of a build

| Variable | Meaning |
|---|---|
| `SITE_URL` | The production address, `https://d-ribeiro.com`. Turns on canonical links, the share image, `robots.txt` and the sitemap. Absent, none of them exist. Anything else than a plain https origin stops the build |
| `PREVIEW=journal` | Adds the private preview of the Journal. Never set where something is published, and the release check would refuse it |

`SITE_URL` is a repository variable in GitHub, because the same files go to staging and production. Release refuses
production when the files were built with another address, or none.

## The launch switch

One small pull request, and nothing else in it:

1. `src/layouts/Site.astro`: remove the `noindex` line.
2. `public/_headers`: remove `X-Robots-Tag: noindex`, add `Strict-Transport-Security: max-age=86400`.
3. `tests/site.spec.ts`: the test "it asks not to be found" now expects the opposite.

It goes through staging and production like any other, still behind Access. Only then is Access opened, by hand:
[runbook](runbook.md#launch).

## What CI does

One job, `verify`: types, unit tests, build, the files that would be published, both configurations with a dry run, browser
tests, a secret scan of every branch and commit, a check of the workflows, and known problems in dependencies. It has
no secrets, so a pull request from a fork finds none. No workflow uses `pull_request_target` or `workflow_run`.

- Actions are GitHub's own and pinned to a commit. `gitleaks`, `actionlint` and `zizmor` (all MIT) are downloaded in a
  fixed version with a fixed sha256. Dependabot does not see those three.
- `tools/release/artifact.mjs` knows every kind of file the site has and refuses the rest: source maps, previews,
  drafts, hidden files, documents, any résumé but the approved one, and anything too large.
- **What it costs.** Nothing for a public repository. A run takes about four minutes, a release about three.

## What the gate is worth

Release starts only by hand, on `main`, for the owner of the repository, with files from a passed CI run on `main`.
Production also wants the receipt of staging for the same files, and the commit typed out. **This keeps
mistakes out. It does not keep out someone who can push to this repository**: they could push a workflow of their own,
without a gate, that reads the secrets. What GitHub offers against that:

| | Private, Free | Private, Pro | Public, any plan |
|---|---|---|---|
| Secrets only for jobs of one environment | No | Yes | Yes |
| Environment only for `main` | No | Yes | Yes |
| Approval before a deployment | No | No | Yes |
| Protection of `main` | No | Yes | Yes |
| Signed statement of where files come from | No | No | Yes, and CI then makes one |

Only David can push, and his GitHub account with two-factor sign-in is the real lock. **The production token
is stored only once this repository is public**, in the environment `production`. The approval is then a second look, not a second person: a sole owner approves their own release.
When the repository becomes public, its Actions history and logs become public too.
A public repository also gives pull requests from forks no secrets and a read-only token.

## Deployment credentials

| Name | Kind | Can do |
|---|---|---|
| `CLOUDFLARE_STAGING_TOKEN` | Secret | Change what the staging Workers serve. Role Editor on just those |
| `CLOUDFLARE_PRODUCTION_TOKEN` | Secret | The same for production |
| `ACCESS_CLIENT_ID`, `ACCESS_CLIENT_SECRET` | Secret | Pass the sign-in, to look at what was released |
| `CLOUDFLARE_ACCOUNT_ID`, `SITE_URL`, `LAUNCHED` | Variable | Nothing. They are not secret |

Neither token can create or delete a Worker, or change routes, DNS or Access. An Editor can still replace a
Worker's code, and the newsletter's code can read its provider's key, so a stolen token is an [incident](runbook.md#a-key-has-leaked).

## Not known until it runs in the account

- That going back to an earlier version brings its files back too. The documentation says a version includes them. The
  first rehearsal on staging will show it.
- Whether Access changes `Cache-Control` on what it lets through. The check after the first release will say.
- That one sign-in covers the page and the newsletter's address beside it, which are two Workers.

## Sources

Cloudflare:
[HTML handling](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/),
[headers](https://developers.cloudflare.com/workers/static-assets/headers/),
[limitations of static files](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/),
[routes](https://developers.cloudflare.com/workers/configuration/routing/routes/),
[custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/),
[workers.dev](https://developers.cloudflare.com/workers/configuration/routing/workers-dev/),
[Access for Workers](https://developers.cloudflare.com/workers/configuration/cloudflare-access/),
[service tokens](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/),
[roles](https://developers.cloudflare.com/workers/authorization/workers/),
[rollbacks](https://developers.cloudflare.com/workers/versions-and-deployments/rollbacks/),
[version skew](https://developers.cloudflare.com/workers/versions-and-deployments/version-skew/),
[previews](https://developers.cloudflare.com/workers/previews/),
[email obfuscation](https://developers.cloudflare.com/waf/tools/scrape-shield/email-address-obfuscation/),
[HSTS](https://developers.cloudflare.com/ssl/edge-certificates/additional-options/http-strict-transport-security/).
GitHub:
[environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments),
[plans](https://docs.github.com/en/get-started/learning-about-github/githubs-plans),
[billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions),
[prices](https://docs.github.com/en/billing/reference/actions-runner-pricing),
[attestations](https://github.com/actions/attest#readme).
