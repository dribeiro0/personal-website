# 0003: The newsletter's service stays behind an interface, and there is no database

**Accepted, 25 December 2026.**

## Decision

- beehiiv keeps the addresses and sends the emails. Asking people to confirm is off until the first newsletter. It is the only place where an address is stored.
- The Worker knows it through one function, `subscribe()`, which answers `accepted` or `unavailable`. Everything
  about beehiiv is in `workers/newsletter/src/beehiiv.ts`.
- Nothing is kept on our side: no database, no queue, no copy.
- The stand-in for tests is in a file of its own that only the local Worker uses. It is not part of what is deployed.

## Why

- Another service, such as Resend, can take its place without touching the page, the API or the checks.
- What is not stored cannot leak, need a backup, or be forgotten when someone asks to be deleted.
- An interface with two answers cannot tell a visitor who is subscribed, whatever the service says.
- A switch between real and pretended could be set wrongly. Code that is not there cannot be.

## What it costs

- While beehiiv is down nobody can sign up, and nobody's address waits for it to come back.
- The list lives with another company. Moving it is described in [newsletter.md](../newsletter.md#moving-to-another-service).
- A service without a confirmation email of its own would need somewhere to keep who was asked. That would be a new decision.
