# 0005: A public repository for the site, a private one for everything else

**Accepted, 25 December 2026.**

## Decision

| Repository | Holds | Who reads it |
|---|---|---|
| **personal-website-public**, this one | The site and its drawing, published content, approved pictures and résumé, the newsletter's Worker, schemas, tests, workflows, these documents, version tags | Everyone |
| **personal-website-admin** | Where development began, with its full history, issues and session notes. Drafts and private documents. Later the private side of [0001](0001-public-and-private-apart.md) | David |

- This repository is the source of the site. It is built, tested and released from here and needs nothing from the other.
- Its history is a migration of the real one, one commit for each, without what is private: [history.md](../history.md).
- What is written there and meant for everyone comes here as a pull request, and in no other way:
  [content.md](../content.md#from-the-private-side).

## Why

- A repository is public as a whole, with every commit, issue and earlier version of a text. A folder or a branch
  cannot be kept back.
- Making the first repository public would have shown working notes for good. Rewriting it would have left the old commits
  readable in its pull requests.
- Keys for deploying the site and keys for the private side never lie in the same place.
- GitHub protects branches and deployments of public repositories without charge.

## What it costs

- Two places to look after. The private side has to take the schemas from here.
- Issues and pull requests from before the migration cannot be read here.
- A mistake to watch for: committing something private here. A test fails if a `private/` folder appears, and a person reads
  each pull request.
