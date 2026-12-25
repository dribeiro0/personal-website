# Content

What the site says, where it is written, and how something new gets in. The reasons are in
[decision 0002](decisions/0002-content-in-checked-files.md).

| Kind | Where | Shown |
|---|---|---|
| Work | `src/content/work/<slug>.json` | `/work` and `/work/<slug>` |
| Journal | `src/content/journal/<slug>.md` | `/journal/<slug>`, once the Journal is open |
| Profile | `src/content/profile/profile.json` | About, the links, the résumé's card |
| Calendar | `src/content/calendar/<id>.json` | About |
| Samples | `src/content/samples/<slug>.md` | Only the private preview. Made up, and never in a public build |

**Everything in this repository counts as public, also its history.** No drafts, no notes, nothing private.

The schemas are in `src/content/schemas.ts`. They are strict: an unknown field, a missing one or a wrong value stops the
build and names the file and the field. While `journal` and `calendar` are empty, Astro warns that the collection "does
not exist or is empty". That is expected.

## Fields

Every item has `schema`, which is `1`, and an `id` that never changes. A **slug** is the address and the file's name. It
stays too, because others link to it. Both have small letters, digits and single hyphens, up to 64. Texts are one line,
without HTML. Web addresses begin with `https://`.

### Work

| Field | | |
|---|---|---|
| `title`, `summary` | required | The name, and what it is in a sentence |
| `description` | required | An object with any of `problem`, `approach`, `outcome`, `status` |
| `contributions` | | A list: what David did |
| `categories` | required | `projects`, `hackathons`, `research`, `accomplishments`, `certifications`. A category shows once something is in it |
| `date` | required | `"2026-11"`, or `{ "from": "2025-04", "to": "2026-05" }`. Newest first, by the last month |
| `years` | | Shown instead of the year, where the year alone would claim too much |
| `order` | | A number. Among entries of one month the lower comes first |
| `awards` | | A list of `name` and `event`. Shown at the start of the outcome, so it is not repeated there |
| `cover` | | `file` and `alt`. Square, see [assets.md](assets.md) |
| `links` | | A list of `name` and `href` |
| `tags`, `technologies`, `images` | | Kept, but **not shown yet**: the page has no place for them |

- Every claim needs a source. What has none is left out.
- `alt` says what a cover shows. On the page the cover stands beside its title and is decoration, so `alt` is kept as
  data and the picture is silent.
- Where `years` is given, as for Chromebook Enrollment, `date` only sets the place.

### Journal

Fields between two `---` lines, then the text.

| Field | | |
|---|---|---|
| `title`, `summary` | required | The summary stands in the catalog and is what search engines get |
| `published` | required | `"2026-12-24"`, in quotes |
| `updated` | | The same, not before `published`. Not shown yet |
| `topics` | required | One or more of the list in the schema |
| `format` | required | One of the list in the schema |
| `featured` | | `true` puts it at the head of the catalog. Without one, the newest stands there |
| `cover` | | `file` and `alt`. Not shown yet |
| `related` | | Ids of entries in Work, which must exist. Not shown yet |

The text is plain Markdown, and only this much of it:

| Write | For |
|---|---|
| Lines with an empty line between | Paragraphs |
| `## Heading` | A heading. There is one size |
| `> Words` | A quotation, of one paragraph |
| ` ``` ` before and after | Code |
| `![What it shows](slug-name.webp "A caption")` | A picture, on its own. The caption may be left out |
| `*emphasis*`, `**strength**`, `` `code` ``, `[words](https://…)` | Within a line. Links may also lead to `/work` or `mailto:` |
| `\*`, `\<`, `\_` | The sign itself, where it would mean something |

All else is refused with its line: HTML, MDX, `import`, coded characters like `&lt;`, links to `javascript:`, `data:` or
`http:`, lists, tables, other headings. Nothing is turned into HTML on the way, so nothing has to be cleaned.

### Profile

`heading`, `introduction` (a list of paragraphs), `closing`, `email`, `links`, and `resume` with the file and the name of
a downloaded copy. The résumé itself is `public/resume.pdf`, and a test holds it to the file David approved.

### Calendar

`title`, `start`, `end`, `zone`, and if wanted `url` and `location`. No other field exists, so no guest or note can get in.
An event is put here on purpose. This is never a copy of a personal calendar.

- `"2027-01-05"` for whole days, `end` being the last one, or `"2027-01-05T18:30"` as clocks show it there. Both the same way.
- `zone` is a name such as `America/New_York`.
- `location` only where the place is announced to everyone.
- About marks the days and lists what is not over. An event goes the day after its last one.

## Adding something by hand

1. Write the file, named after its slug. Copy one that is there.
2. Put pictures in `src/assets/work` or `src/assets/journal`, named after the slug: `artemis.webp`, `artemis-map.webp`.
   Remove metadata and colour profiles first. Add a line to [assets.md](assets.md): where it is from, and whether it may be shown.
3. `npm run test:unit`, then `npm run build`. The first also fails if the file is not laid out as the tool would do it,
   or if a picture of Work is used by nothing.

## Publishing

`tools/publish` takes one approved item from a folder and writes it into this repository. It is made for the private side,
works without a network, and never deletes anything.

```
node tools/publish/publish.ts check <folder>
node tools/publish/publish.ts export <folder> --to <repository> [--dry-run]
node tools/publish/publish.ts digest <folder>
```

| Ends with | |
|---|---|
| 0 | All is well |
| 1 | Refused, with every reason it found at that step |
| 2 | Called wrongly |
| 3 | A fault of the tool or the disk |

### The folder

```
item.json        or item.md for the Journal
approval.json
assets/          only the pictures the item names, named after its slug
```

```json
{ "schema": 1, "collection": "work", "id": "artemis", "sha256": "…" }
```

### What it checks

- **Fields.** The schemas above are the list of what may be public. Anything else is refused, not dropped.
- **Text.** The rules for texts, links and Markdown above. Characters that cannot be seen are refused.
- **Pictures.** WebP, PNG or JPEG by their bytes and not only by name, up to 5 MB and 6000 pixels a side, a cover square.
  Metadata such as EXIF with a place, comments, animation, and anything after the end are refused. They are not removed,
  because then the published file would not be the approved one. No SVG.
- **Files.** Every file must be known, named by the item, and present. No links on the disk, no folders within `assets/`,
  no names that lead elsewhere or that Windows keeps for itself.
- **What is there already.** An id keeps its slug and a slug its id. `related` must exist. A picture that belongs to
  something else is not written over. One no longer used is named, and stays until someone removes it.

The result does not depend on the order of fields, line ends or the computer. A second run changes nothing. The item is
written last, so it never names a picture that is missing.

### What the approval proves

The digest covers the kind, the item and every picture, byte for byte. `digest` prints it. For that the approval may hold
64 zeros.

- **It proves** that nothing changed between the approval and the export, and that it is not the approval of another item.
- **It does not prove** who approved. Whoever can write the folder can write an approval that fits. That David approved
  must come from the private side, where he signs in, and from the pull request, which he merges.

## From the private side

The private side is not built. What it may do to this repository is settled here, so that it can be built toward it.
`tools/publish` exists and is tested. It is the same whether a person runs it or the private side does.

```mermaid
flowchart LR
  subgraph private[Private repository and dashboard]
    draft[Draft] --> approve[Explicit approval] --> folder[Folder with a digest]
  end
  subgraph public[Public repository]
    pr[Pull request] --> ci[CI] --> merge[Merge] --> deploy[Release]
  end
  folder --> check[Schemas and refusal] --> export[Export into a fresh copy] --> pr
```

| Step | Who | What crosses to the next |
|---|---|---|
| Draft | The private dashboard | Nothing |
| Approval | David, signed in there. Never a default, a timer or a rule | The [folder](#the-folder) with the digest of exactly what he saw |
| Validation and sanitization | `check`, taken from `main` of this repository | The same content, or a list of reasons. What does not belong is refused, never cleaned: a repaired item is not the approved one |
| Export | `export`, into a fresh copy of `main`, on a branch of its own | Files in `src/content` and `src/assets` |
| Pull request | The private side's GitHub App | A change that anyone can read before it is live |
| CI | This repository | The same schemas again, the tests, the build |
| Merge and release | David | The site, as for any change |

### Where trust ends

- **At the folder.** Whoever made it, `tools/publish` treats it like input from a stranger.
- **At the pull request.** It proves nothing by itself. CI reads the files anew, and the approval file never gets here.
- **At the merge.** Only David can make something public. If the private side is taken over, the worst it can do is open a
  pull request that somebody has to refuse.

### One way only

- The public site, its build and its CI never ask the private side for anything: no request while running, no address, no
  key, no package from there. If it is down or gone, the site stays as it is and can still be built and released.
- Nothing flows back by itself. A correction made here has to be brought into the draft by hand, or the next export
  shows it as a change in the pull request.
- Taking something down is an ordinary pull request here. The tool never deletes, and history keeps what was public.

### How it will sign in

With a GitHub App. **It does not exist, and nothing here creates it.** It should have:

- this repository and no other
- write access to contents and pull requests, and nothing else: not workflows, secrets, actions or administration
- tokens that last an hour, made when needed. Its key stays with the private side
- no way to merge: `main` is protected, and only David merges

When it is made, CI gets one more check: a pull request of that App fails if it touches more than `src/content` and
`src/assets`.
