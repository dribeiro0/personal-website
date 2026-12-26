# Security

Reviewed 25 December 2026. The site is static files, with no accounts and no secrets. A newsletter Worker
stands beside it, the only part that takes input and the only one with keys. Nothing is deployed. What could go wrong,
and what stands against it, is in the [threat model](threat-model.md).

## What is public

- Everything the site serves, and everything in browser code. Turnstile's site key and the provider's publication number
  are not secrets
- Everything in this repository, its history, issues, pull requests and CI logs

## Privacy

- The site itself sets no cookies. Cloudflare, its host, counts visits with a script of its own that uses none either. Apart from that and the form
  below nothing is loaded from other companies. The browser keeps a few
  settings, such as day or night, and does not send them anywhere
- The newsletter is the exception. The address someone types goes to the Worker, which passes it to beehiiv and keeps
  nothing, neither in storage nor in logs. Cloudflare's Turnstile checks that a person is there. It is asked for only when
  someone uses the form. The page `/privacy` says all of this
- Signing up sends no email for now. Before the first newsletter everyone is asked to confirm

## If a key leaks

1. **Revoke it** where it was made: beehiiv, Cloudflare or GitHub. First, before finding out how it happened
2. **Make a new one** with the fewest rights, and store it with the host. Never in a file, a chat or an issue
3. **Look** at what was done with it: subscribers and messages in beehiiv, the audit log in Cloudflare, runs in GitHub
4. **Undo** what does not belong there. If the site was changed, publish the last good version again
5. **If addresses of subscribers were reached**, tell them, and find out which notice the law asks for
6. **Write down** what happened, and close the way it got out

Removing a key from Git does not help: it has been read by then. Only revoking does.

## Reporting a problem

By email to the address on the site. Please leave out details that would help someone else until it is fixed.

## What must not become public

| | How it is kept out | What checks it |
|---|---|---|
| The full résumé | Never in Git, in a build that is published, or anywhere with a public address. It is sent by email when asked for | A test allows one résumé in Git and in the build, by its exact hash |
| The public résumé | `tools/resume.html`, reviewed before it is published | Approved 25 December 2026. Made by hand with `tools/resume.mjs`. Another version changes the hash in the test, so it cannot slip in |
| Journal samples and drafts | Left out while building, unless `PREVIEW=journal` is set | Tests search the built files for text, addresses and pictures |
| Anything private | Does not belong in this repository, but in the [private one](decisions/0005-two-repositories.md) | A test fails if a `private/` folder appears here |

Whatever lies in `public/` on a computer ends up in its `dist/`. Nothing is published from a computer.

## Dependency advisories

`npm audit` reported five packages: two high, three moderate. Only two contain vulnerable code.
The other three (`css-select`, `svgo`, `astro`) were listed because they depend on them.

Path: `astro` 7.5.3 > `svgo` 4.1.0 > `css-select` 6.0.0 > `domutils`, and `css-what` from both
`svgo` and `css-select`.

| Package | Advisories | Problem | Fixed in |
|---|---|---|---|
| `domutils` 3.2.2 | 2 high: [42h4](https://github.com/advisories/GHSA-42h4-gpjh-8xhf), [67qx](https://github.com/advisories/GHSA-67qx-9g9r-35qr). 4 moderate: [qx47](https://github.com/advisories/GHSA-qx47-vpjg-465w), [f3vc](https://github.com/advisories/GHSA-f3vc-4w2g-4762), [5pwf](https://github.com/advisories/GHSA-5pwf-qwq7-cwxj), [pvqx](https://github.com/advisories/GHSA-pvqx-4ghw-x6gp) | Crafted documents exhaust CPU, memory or the call stack | 4.1.0 |
| `css-what` 7.0.0 | 3 moderate: [4x64](https://github.com/advisories/GHSA-4x64-245j-54h4), [2xp8](https://github.com/advisories/GHSA-2xp8-p559-r942), [9j36](https://github.com/advisories/GHSA-9j36-46c5-8qff) | Crafted selectors overflow the call stack or inject CSS | 8.1.0 |

### Exposure in this project

None was found in the current code.

- Astro loads `svgo` in one place, `astro/dist/assets/svg/svgo.js`, and only when the
  experimental `svgOptimizer` option is set and an SVG file is imported. This project does
  neither.
- It would run on the development machine and in CI, not in the visitor's browser. The input
  would be SVG files committed to this repository.
- `svgo` passes its own document functions to `css-select`, so the affected `domutils`
  functions are not called on this path. `css-what` would parse selectors found in SVG files.
- `svgo`'s own version of `removeSubsets` has a slow pattern similar to advisory 42h4, which the
  override does not fix. It matters only if untrusted SVG files are processed.

This would change if the option were enabled and SVG files from other people were processed.

### Fix

npm's own suggestion was to downgrade Astro to version 5, which was rejected. No released
version of `svgo` accepts the fixed packages yet, so `package.json` overrides them for `svgo`
only: `css-select` ^7.0.0 and `css-what` ^8.1.0. `css-select` 7 brings in `domutils` 4.1.2.
`npm audit` now reports 0 vulnerabilities.

These are major versions, so compatibility was tested:

- Their breaking changes are ES modules only, Node 20.19 or newer, and removed functions that
  `svgo` does not use.
- `svgo` was run with the old and new packages on one sample SVG in 3,245 combinations: 59
  selectors, in style elements and as direct queries, across 53 plugin configurations. 3,237
  results were identical. The other 8 match documented changes: `:enabled` matches only form
  elements, `:lang()` and `:nth-child(n of selector)` are now supported, an invalid `@` selector
  is now rejected, and two crashes on `:hover` and `:link` are gone.
- A small Astro site with the optimizer enabled built to the same HTML with both versions.
- A clean install, type-check and build pass. This site's built files are byte-identical to the
  baseline.

`svgo` has the same upgrade in an open pull request,
[svg/svgo#2357](https://github.com/svg/svgo/pull/2357).

**What remains uncertain.** `svgo` 4.1.0 does not officially support these versions, and the
samples cannot cover every SVG. An extremely nested selector (20,000 levels) still stops `svgo`
with an error, although `css-what` itself now parses it. Check the output if the optimizer is
ever enabled.

**When to remove it.** Once Astro installs an `svgo` release that requires `css-select` 7 and
`css-what` 8.1 or newer, delete `overrides`, run `npm install`, and confirm `npm audit` is clean.

## Secrets and ignored files

- On 25 December 2026 the private repository that this one was made from was searched for keys, tokens, passwords and
  personal data, with gitleaks and patterns of our own: every commit, branch and tag, issues, pull requests and CI logs. No
  credential was found. How this history was made from it is in [history.md](history.md).
- `.gitignore` covers environment files, private keys, build output, reference images and local
  design checkpoints. No change was needed.
- CI looks for secrets in every branch and commit on each run, with gitleaks.
- What the release tools print, also what wrangler says to them, goes through one filter that hides keys, sign-ins and cookies:
  `hide()` in `tools/release/say.mjs`. GitHub masks its secrets on top of that.
- CI uses no secrets. The newsletter Worker's keys belong in Cloudflare, never here.

## Repository and CI permissions

| Setting | Value |
|---|---|
| Access | One collaborator (the owner), no deploy keys or webhooks |
| Workflow token | Read-only by default. `ci.yml` also limits itself to reading contents |
| Workflows approving pull requests | Not allowed |
| Allowed actions | Only those published by GitHub |
| Action versions | Pinned to full commit hashes |
| Merging | Squash only, branch deleted on merge |

How `main` is protected is in
[CONTRIBUTING.md](../CONTRIBUTING.md#protection-of-main).

## Monitoring

- **CI** runs `npm audit --audit-level=high` on every change. High and critical advisories fail
  the run. Lower ones are printed but do not fail it. A newly published advisory can therefore
  fail a pull request that did not cause it: fix it separately, then continue.
- **Dependabot alerts** are enabled, and cover the time between changes.
- **Dependabot version updates** run monthly, grouped, for npm packages and actions. Major versions
  arrive one by one.
- **Automatic security-fix pull requests** are off. For indirect packages like these the fix
  depends on the parent package, and alerts are enough for a project this size.

## When to revisit

- **The day this repository becomes public:** protect `main`, turn on secret scanning with push protection and code
  scanning, and ask for approval before a stranger's workflow runs.
- **The newsletter opens, or the private side begins:** go through the [threat model](threat-model.md) again.
