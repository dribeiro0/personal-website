# Decisions

One file for each decision that would be expensive to reverse: what was chosen, why, and what it costs. Numbers
are never reused. A decision that no longer holds is kept and points to the one that replaced it.

| | Decision | Status |
|---|---|---|
| [0001](0001-public-and-private-apart.md) | Public site, newsletter and private side are separate deployments | Accepted |
| [0002](0002-content-in-checked-files.md) | Content is files in this repository, checked by one set of schemas | Accepted |
| [0003](0003-newsletter-behind-an-interface.md) | The newsletter's service stays behind an interface, and there is no database | Accepted |
| [0004](0004-one-artifact-and-a-gate-by-hand.md) | One tested artifact goes to staging and production, started by hand | Accepted |
| [0005](0005-two-repositories.md) | A public repository for the site, a private one for everything else | Accepted |
