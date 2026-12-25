# Development workflow

How changes are made in this repository. It is written for one maintainer and kept as light as
that allows.

## Lifecycle

1. **Issue.** Find or open the issue for the unit of work.
2. **Scope.** Write what is included, what is not, and acceptance criteria that can be checked.
3. **Branch.** Start from an up-to-date `main`, one branch per unit of work.
4. **Commits.** Small and meaningful, each one leaving the site working.
5. **Pull request.** Fill in the template, including what was not tested.
6. **CI.** The `verify` job must pass.
7. **Review and QA.** Someone other than the author of the change reviews it, and tries it when
   behavior or appearance changes.
8. **Merge.** Squash, once CI passes and no blockers remain.
9. **Update.** Close the issue, and correct any documentation or roadmap entry the change made
   out of date. Documentation belongs in the same pull request where possible.

Work moves through these steps without waiting for approval on minor choices. Raise two things
as soon as they appear: important architecture decisions, and risks that cannot be resolved
within the scope.

**Skipping the issue.** A small, self-contained change, such as a typo, a broken link or a
routine dependency update, can go straight to a pull request. Anything that changes behavior,
appearance or architecture needs an issue.

## Branches and commits

| Prefix | For |
|---|---|
| `feat/` | New functionality or content |
| `fix/` | Something that is broken |
| `design/` | Visual or interaction changes |
| `refactor/` | Code changes that keep behavior the same |
| `docs/` | Documentation only |
| `chore/` | Tooling, dependencies, configuration |

Name branches after the work, for example `fix/panel-focus`.

Commit messages and pull request titles use `type: summary`, with the same types, in lowercase
and the imperative: `chore: initialize personal website prototype`. Use the body for the reason
when it is not obvious.

**Merging.** Only squash merging is enabled. The pull request title becomes the commit subject
and its description becomes the body, so `main` has one commit per unit of work. The branch is
deleted on merge.

## Review

The reviewer reads the change against the issue's acceptance criteria and does not rely on the
author's summary. Each finding names the file or behavior, explains the problem, and says what
would resolve it.

| Severity | Meaning | Effect on merging |
|---|---|---|
| Blocker | Broken behavior, a security problem, data loss, or an unmet acceptance criterion | Must be fixed first |
| Major | A real problem with limited reach | Fix it, or track it in an issue and say why it can wait |
| Minor | A small improvement | Author's choice |
| Note | An observation or question | None |

GitHub does not let authors approve their own pull requests, so the review is recorded as a
comment:

```markdown
**Reviewed** <commit>, against #<issue>
**Tried:** what was run or opened, with its result
**Not tried:** what was left out

| Severity | Where | Problem | Resolved by |
|---|---|---|---|
| Major | `file:line` | What goes wrong, and when | commit, or issue |

**May merge:** yes, or what is missing
```

A change to `.github/`, `tools/release/` or a `wrangler.jsonc` decides what runs beside a deploy token. It is
reviewed line by line, never as part of something else.

## What to preserve

- Version tags mark what was approved, `v0.1.0-prototype` being the first. Never move or delete one.
- Everything here is public, also what was removed later. Drafts, notes and private documents never enter this repository.
- Reference images stay on the local machine.
- Visual changes need before and after screenshots in the pull request.

## Local commands

Use the Node version in `.nvmrc`. Astro sets the minimum, 22.23.4.

| Command | What it does |
|---|---|
| `npm ci` | Installs exactly what the lockfile says |
| `npm run dev` | Local development server |
| `npm run check` | Type checks |
| `npm run build` | Builds the site into `dist/`. With `SITE_URL=https://...` it knows its own address |
| `npm test` | Browser tests against the built site. Uses the Chrome that is installed |
| `npm run test:unit` | Quick tests of content and tools, without a browser |
| `npm run preview` | Serves the built site |
| `npx wrangler dev` | Serves `dist/` as Cloudflare does, with its redirects, 404 and headers. Needs no account |
| `node tools/release/artifact.mjs check` | Looks for files in `dist/` that must not be published |
| `node tools/release/config.mjs` | Checks both Wrangler configurations |
| `node tools/release/smoke.mjs http://127.0.0.1:8787` | The check after a release, against `wrangler dev` |
| `npm audit --audit-level=high` | The dependency check CI runs |

CI runs all of this in one job, `verify`, on every pull request and on `main`, and also scans every commit
for secrets and checks the workflows. It takes three to four minutes. The tests keep no screenshots, recordings or reports. On `main` it also keeps the
tested files for a release: see [delivery.md](docs/delivery.md).

**A new kind of file on the site** stops CI until it is added to the list in `tools/release/artifact.mjs`.

## Protection of main

GitHub offers rulesets for public repositories and for paid plans. Where they are not on, nothing technically
prevents a direct push, a force push, or a merge while CI is failing.

The convention: never push to `main` directly, never force-push it, and merge only when `verify`
passes.

These settings belong on, from the day the repository is public:

- **Ruleset for `main`:** require a pull request, with 0 approvals because a sole maintainer cannot approve
  their own, require the status check `verify` from GitHub Actions and a branch that is up to date, block force
  pushes and deletion, and leave the bypass list empty
- **Ruleset for tags `v*`:** block updates, force pushes and deletion
- **Actions:** require approval before the workflows of anyone from outside run. Keep the token
  read-only and only GitHub's own actions allowed, and turn on that actions must be pinned to a full commit
- **Environments `staging` and `production`:** only the branch `main` may use them. The deploy secrets belong
  in them, not in the repository's own list. David is the required reviewer for `production`: [what that is worth](docs/delivery.md#what-the-gate-is-worth)
