# Journal

A quiet publication below the water. First prototype 24 December 2026. How one gets there, and the water around
it, are in [below-the-water.md](below-the-water.md).

## Now: not open yet

`/journal` types a command, and a second later comes the answer:

```
dribeiro@ocean:~$ cd journal
Coming soon.
```

It first answered like a shell that cannot find a file. That read as something broken, so it says what it means.

Everything behind it is built. In development it is at
[localhost:4321/preview/journal](http://localhost:4321/preview/journal), with samples.

| State | How | What is built |
|---|---|---|
| **Coming soon** | The normal build. `journalOpen = false` in `src/data/release.ts` | Those two lines. No entry, title or address of one is in the output, and a test searches for them |
| **Private preview** | `npm run dev`, or a build with `PREVIEW=journal` | The whole site a second time under `/preview`, with samples |
| **Open** | `journalOpen = true` | Finished, real entries only. The build stops if there are none |

This is decided while building, never in the browser, so there is nothing to uncover in the page.

### Opening the Journal

1. Add real pieces to `src/content/journal`, as [content.md](../content.md) says. Only finished ones: there is no
   draft in this repository, because Git keeps everything.
2. Read them at `/preview/journal`.
3. Set `journalOpen` to `true`, build, and adjust the tests that expect the announcement. The one about
   images fails as soon as a piece brings a picture, because it knows only those of Work.

## The catalog

One sheet. On the left the newest piece, or the one marked `featured`, with its first lines. On the right
everything by month: day, title, format. Topics are the same numbered control as the categories in Work,
and hide what does not belong. "Latest" is said of the newest piece and never of today.

## Reading

Choosing a piece parts the sheet in two, with the water between: contents on the left, the page on the
right. *All writing* closes it again.

It is always the same sheet. `src/scripts/form.ts` keeps its outline as two halves that usually touch.
Points further down the outline move a little later, so a change runs through the edges like a tide and
ends in straight lines. 0.78s, after the old words have left in 0.17s. With reduced motion the new shape is
simply there.

| | David's mockup | Here, 1440 by 900 |
|---|---|---|
| Contents, left to right | 9.1 to 34.2% | 9.1 to 34.3% |
| Page, left to right | 44.2 to 90.9% | 44.1 to 90.9% |
| Contents begin at | 23.2% down | 23.3% |
| Page begins at | 14.3% down | 14.4% |

- From one piece to the next only the page changes, in about 0.4s. Focus stays in the contents, and the
  new title is read out. Each piece has an address and remembers how far it was read.
- Dots lead to the day. For the piece being read they join into a line and the title turns bold, so the
  choice does not depend on colour.
- Below 900 pixels wide, or 560 high, catalog and piece are two steps with one sheet each.
- Escape goes from a piece to the catalog, then up to the surface.

## Topics and formats

Kept apart in `src/content/schemas.ts`. A **topic** is what a piece is about, and it can have several:
Entrepreneurship, Technology, Reflections, Ideas, Experiences. A **format** is what kind of writing
it is, and it has one: Essay, Note, Build log, Reflection, Opinion, Photo essay, Photograph.

A body is Markdown with paragraphs, headings, quotations, images and code, and nothing else yet. The samples say so on
the page. Their text describes the page only. None of it is David's writing.

## Type

**IBM Plex Serif** for titles and text, Plex Mono for days, Plex Sans for controls and labels.

## Birds

The Journal used to lie above the water, and birds of the flock came down to rest on its edge. There
are none below, so the code was taken out. The flock in the sky is unchanged. The experiment is in the history,
`src/scripts/birds.ts`, should something above want it.

## Planned

- Real writing. It will come from the private side: see [content.md](../content.md#from-the-private-side).
- A timeline of dots, once there is enough to show.
