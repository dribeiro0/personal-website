# 0001: Public site, newsletter and private side are separate deployments

**Accepted, 25 December 2026.**

## Decision

| Deployment | What it is | Secrets | Repository |
|---|---|---|---|
| **Site** | Static files on Cloudflare Workers, no script | None | This one |
| **Newsletter** | A Worker with one address, `POST /api/newsletter/subscribe`, on the site's own hostname | The provider's key, Turnstile's secret | This one |
| **Private side**, later | Its own Worker on its own subdomain, behind Cloudflare Access | Its own | Another, private one |

Content moves one way: the private side opens a pull request here with finished files, and a build publishes them. The
public site never asks the private side for anything.

## Why

- Whoever finds a hole in one gets nothing of the others: the site holds no key, and the newsletter can only add an address.
- The site stays up when the newsletter, its provider or the private side is down.
- Same hostname for site and newsletter, so the browser needs no permission for another origin.

## What it costs

- Two things to deploy, in order: first the newsletter, then a site that uses it.
- `/api/` reaches the newsletter only through a route on a domain. Until there is one, both can only be tried together
  on a computer.
- D1 and R2 are kept for the private side. The public side has no database, because nothing in it needs one.
