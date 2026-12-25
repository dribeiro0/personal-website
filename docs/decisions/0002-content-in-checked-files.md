# 0002: Content is files in this repository, checked by one set of schemas

**Accepted, 25 December 2026.**

## Decision

- Work, the Journal, the profile and the calendar are Astro content collections: one JSON or Markdown file for each
  item in `src/content`.
- One plain module, `src/content/schemas.ts`, says what an item may hold. The build and the publishing tool both use it.
  It is strict: an unknown field fails. Each item carries the version of its schema.
- A Journal piece is plain Markdown, never MDX. Our own small reader turns it into data, and the page escapes that data
  like any text. HTML is refused. So is every kind of block that the reader has no look for.
- What comes from the private side arrives through `tools/publish`: a folder with one approved item, checked in full
  and then written. There is no draft here, no flag for one, and no database.

## Why

- A private field that slips into an item stops the build. Dropping it quietly would hide the mistake that let it in.
- Files show in a pull request exactly what will be public, and Git is the way back.
- Astro's Markdown lets raw HTML through and gives headings and pictures another markup than the approved one. A reader
  that knows only what is allowed has nothing to filter afterwards.
- The same schemas on both sides, so the tool cannot accept what the build refuses.

## What it costs

- The Markdown reader is about 150 lines of our own to keep, and it knows less than people expect: no lists or tables
  until there is a look for them. It says so with the line.
- Changing a schema so that older files become wrong means a new version and a pass over all files.
- The private side has to copy the schemas or take them from here.
