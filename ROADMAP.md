# Roadmap

## Done

- **Interactive prototype**, `v0.2.0-prototype`: the entrance, the ocean by day and by night, Work, About, the résumé, and
  the Journal below the water. Every part has an address, and tests cover them.
- **Brand and content**, `v0.3.0-brand`: type, the introduction, ten projects with checked facts, their covers, a public résumé.
- **Content in checked files**, with one set of schemas and [one way to publish](docs/content.md).
- **Hosting and releases as configuration:** [delivery](docs/delivery.md) and the [runbook](docs/runbook.md).
- **Security:** a [threat model](docs/threat-model.md), and a disclosure audit before anything became public.
- **A release candidate on staging**, behind a sign-in: headers checked on the real host, a rehearsed way back, three
  independent audits.

## Now: the launch

- [x] Phones, tried by hand
- [x] Firefox no longer stops while the ocean is prepared
- [x] A quiet control that pauses whatever moves by itself
- [x] Protected branch and environments
- [ ] The launch switch

A date does not replace a check.

## Later

- [Safari on a Mac and a screen reader](docs/compatibility.md)
- The first newsletter. Addresses are collected, and no email goes out before the owner says so
- The first pieces in the [Journal](docs/design/journal.md)
- A private side where content is written and approved. It lives in [a repository of its own](docs/decisions/0005-two-repositories.md)
