# 0004: One tested artifact goes to staging and production, started by hand

**Accepted, 25 December 2026.**

## Decision

- CI on `main` tests a build and keeps exactly those files, with a manifest: commit, run, and the sha256 of each.
- One workflow, Release, publishes them. The same steps run for staging and for production.
- A person starts it. Production also needs the staging run that checked the same manifest, and the whole commit typed out.
- A release uploads a version first and switches to it second. Rollback switches back to an earlier one.
- Addresses, routes and secrets are set up once by hand. The tokens in GitHub can change what a Worker
  serves, and nothing about where.

## Why

- What was tested is what is served. Cloudflare's own Workers Builds would build a second time.
- Production does nothing for the first time: every step has run for staging.
- A gate by hand works on every GitHub plan. Required reviewers do not exist for private repositories below Enterprise.
- A token without rights to routes cannot open a new address, even when it is stolen.

## What it costs

- Releasing takes two starts and two numbers. For a personal site that is a few minutes a month.
- The build must not know where it will be served. The one thing that differs, the site's address, is
  always that of production, also on staging.
- The gate keeps mistakes out, not someone who can already push here. See
  [delivery.md](../delivery.md#what-the-gate-is-worth).
- CI stays one job. Splitting the browser tests would have saved nothing: the parts would first have to wait for the
  build, and each is billed as whole minutes.
