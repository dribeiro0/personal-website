# Architecture

How the site works today. The entrance and ocean are the ones tagged `v0.1.0-prototype`, with new
wording on the two buttons.

- **Existing implementation:** everything from [Entrance](#entrance) to
  [Known limitations](#known-limitations)
- **Approved direction:** the [principles](#principles) below, and the [decisions](decisions/README.md)
- **Planned work:** the [roadmap](../ROADMAP.md)

The way changes are made is in [CONTRIBUTING.md](../CONTRIBUTING.md).

## Principles

- One short entrance, then a calm place with one thing to press. The scenery carries the
  beauty; the interface stays simple, structured and useful.
- Two levels. The professional part is above the water, quick and plain. The personal part is below it. The
  ambitious scenery serves the Journal and is never in the way of the résumé.
- Cool blue, teal, white and near-black. No warm colours.
- No sound and no scroll effects.
- Use the simplest thing that works, and add a dependency only when it earns its place.

## Entrance

1.95 seconds from the press. The view never moves.

| Time | What happens |
|---|---|
| Before | Near darkness. A hairline of light with a small box, `cd /home/dribeiro`, standing on it |
| 0.0-0.3s | The box folds down into the line |
| 0.05-0.85s | The line runs outward to both sides, fading as the light arrives |
| 0.0-1.7s | First light spreads from the line, which turns out to be the horizon |
| 1.45s | The `ls` button begins to appear and takes focus |
| 1.95s | The last of the darkness is gone |

- The box is a real button. Pressing anywhere, or the Enter key, also works. Escape skips it.
- It plays once per browser session. `/?replay` plays it again. It belongs to the front
  door: any other address opens its page at once.
- Until 1.45 seconds, the page behind it cannot be reached by keyboard or screen reader. Focus
  then moves to the `ls` button.

## Scene

Sky, thin cloud, teal water, one breaking wave and seven small black birds, all drawn live.
The scene uses no image files.

- **The blending effect.** Each speck of grain takes its colour from up to 2.5 CSS pixels away in
  each direction, so neighbouring colours dissolve into each other. The top of the sky is plain
  white with no grain. This effect is a favourite and should be preserved.
- **Ripple light** in the sky and on the water is kept only as a trace.
- **Night** is a colour grade over the day scene, plus a few stars and glowing algae. The
  algae wake 2.4 seconds after night falls and take about 4 to spread. They glow where water
  is disturbed: the breaking wave first, then foam, small crests and drifts of sparks.

### How it is drawn

WebGL2, used directly, in two passes:

1. `scene`: sky and sea, at a reduced size (up to 1280 pixels on the long side). Its alpha
   channel carries how brightly the water glows.
2. `film`: everything that needs full sharpness. Birds, grain, night, stars, algae and the
   entrance darkness.

The page is painted before anything is compiled, and compiling does not block it. Until the first picture is
ready a gradient stands in. Before the press only the second pass runs. During the entrance both run on every frame. At rest
the first runs about 20 times a second and the second on every frame. Drawing pauses while the
tab is hidden.

Below the water another pair takes their place: `deep` for the water and its light, and `water` for coral,
fish and grain. Only one pair ever runs. If the browser takes the graphics away, gradients stand in until
it gives them back.

## Interface

One link, **`ls`**, in the white of the sky. You enter the home directory, then list what is in it. These two
commands and the Journal's announcement are the only command-line references, and their labels explain
them in plain words. The earlier pair, `cd c:\dribeiro` and Index, is kept in `src/data/words.ts`; in
development `/?replay&words=before` shows it.

It stretches into a panel 88% of the screen wide and 80% high (92 by 84 on narrow screens) and folds
back into it.

- **Journal**, **Work**, **About**. The panel opens on About. An entry in Work opens over the whole panel,
  with a way back.
- The **résumé** is a card of its own over whatever is open.
- The **Journal** is [below the water](design/below-the-water.md), and for now only [announced](design/journal.md).
- The look is small tracked capitals, hairlines, no boxes, images in black and white until pointed at. Layout,
  motion and code are our own.
- Type: **IBM Plex**, chosen by David on 25 December 2026. Sans for everything, Mono for commands, dates and
  numbers, Serif for the Journal. In About the heading and the last line are Mono, and the text is **Newsreader**. Free under the Open Font License, served with the site
  (`public/licenses.txt`), and set by three variables in `global.css`: `--sans`, `--mono` and `--read`.
- Escape takes one step out: entry, section, ocean. Pressing the scenery closes the panel. Both cards are
  native `<dialog>`s, so focus stays inside them.

### Addresses

Every address is the same page, opened at a different place. They are listed in `src/data/addresses.ts`.

| Address | What is open |
|---|---|
| `/` | The ocean. The entrance, once per session |
| `/about`, `/work`, `/journal` | A section |
| `/work/artemis` | An entry. `/journal/<piece>` once the Journal is open |
| `/resume` | The résumé, over what was open before |
| `/preview/...` | All of it again with the whole Journal. Only in development |
| Anything else | `404.html` |

- **The address is the source of truth.** `route.ts` catches presses on links inside the site, changes the
  address, and tells `panel.ts` and `resume.ts`, which follow. Back and Forward take the same way.
- Going to the place one came from is a step back in the history, not a new one. Stepping through
  entries replaces the address, so Back leads out and not through each of them.
- An address may change faster than the cards can follow. They always end at the last one.

### Motion

Every change follows the same order: words leave, images travel to their new place, words arrive.
An image is never faded from one layout to another.

### Water

A second WebGL2 canvas lies under the panel's content. It draws the light on the Journal's cards and every
image in Work. The page decides where an image is; the canvas only paints it there, so layout, focus and
screen readers do not depend on it. Without WebGL2, or with reduced motion, it is not used and the plain
images show.

### Work

Two controls that know nothing about each other:

- **Viewing mode**, top center: Gallery, Grid, Stack, Timeline. Decides how entries are laid out.
- **Category**, bottom left, folded up behind a filter icon: at rest the icon and the chosen one, unfolded all of them.
  Escape folds it again. A category exists as long as a published entry belongs to it (`src/data/categories.ts`), so
  Accomplishments is not there today and will come by itself. Numbers follow. Awards are told with their project.

The active option shows its number and name. The others show only a number, and their name when pointed at or
focused. Without a hovering pointer, or below 1240 pixels, every name is shown.

Entries live once, a file each in `src/content/work`, and may belong to several categories. The list is also written once in the page: each mode is a set of styles for the same elements, and the
category only hides entries. Every cover is square. An entry answers what it is, which problem it meets, what David did,
what came of it and where to see more. What has no source is left out. Where each cover is from is in [assets.md](assets.md).

### Content

What the site says is kept apart from how it looks: Work, the Journal, the profile and the calendar are Astro content
collections in `src/content`, checked against `src/content/schemas.ts` while building. An unknown field stops the
build. `src/data` turns them into what the components show. Journal pieces are plain Markdown that becomes data and
never HTML, see `src/content/markdown.ts`. Fields, rules and publishing are in [content.md](content.md), the reasons in
[decision 0002](decisions/0002-content-in-checked-files.md).

The public build does not read the samples, nor the Journal while it is closed.

## Files

| File | Job |
|---|---|
| `src/pages/[...path].astro`, `404.astro` | Every address, and the page for wrong ones |
| `src/pages/[file].ts` | `robots.txt` and `sitemap.xml`, once the site has an address |
| `src/data/addresses.ts` | The list of addresses, their titles and descriptions |
| `src/data/release.ts` | Whether the Journal is open, and whether the preview is built |
| `src/layouts/Site.astro` | The whole site. Decides before first paint on the entrance, day or night, and which water |
| `src/components/Entrance.astro` | Canvas and entrance button |
| `src/components/Index.astro` | The `ls` link, the panel's frame and shared styles |
| `src/components/Work.astro`, `Entry.astro` | The list of entries with its four layouts, and one entry |
| `src/components/Catalog.astro`, `Journal.astro` | The Journal's front, and a piece being read |
| `src/components/About.astro` | The introduction with a calendar |
| `src/components/Words.astro` | A line of a piece: emphasis, code and links |
| `src/components/Resume.astro` | The résumé's card |
| `src/components/Selector.astro`, `Picture.astro` | A numbered control, and an entry's image |
| `src/content/`, `src/content.config.ts` | Everything the site says, a file for each item, with its schemas |
| `src/data/work.ts`, `journal.ts`, `profile.ts`, `resume.ts`, `calendar.ts` | The same, in order and as the pages show it |
| `src/data/pictures.ts` | Finds the picture that content names |
| `src/data/categories.ts` | Which categories there are, from what is published |
| `tools/` | Makes the covers and the résumé, and brings approved content in (`tools/publish/`). Run by hand |
| `src/data/words.ts` | The two commands and their labels, now and before, and the names in the corner |
| `public/_headers` | Security headers and caching, for the planned host |
| `tests/` | Browser tests of the public build and of the preview, and in `tests/unit/` tests that need no browser |

In `src/scripts/`:

| File | Job |
|---|---|
| `start.ts` | Loads the rest, then opens what the address names |
| `route.ts` | Addresses, links and history |
| `panel.ts` | Opening, closing, moving between views, day and night |
| `resume.ts`, `document.ts` | The résumé's card, and showing a PDF |
| `form.ts` | The outline of a card, whole or cut in two |
| `depth.ts`, `course.ts` | Crossing between the two waters, and what the light does meanwhile |
| `main.ts` | Entrance timing, animation loop, night and algae timing |
| `graphics.ts` | Whether there is a graphics card to draw with, and whether asking about its work would stop the page |
| `far.ts`, `scene-worker.ts` | Where the ocean is drawn: on the page, or in a worker where the page would stop |
| `flow.ts` | Whether what moves by itself moves, and the control for it |
| `scene.ts`, `shaders.ts` | The ocean above |
| `deep.ts`, `deep-shaders.ts`, `coral.ts`, `fish.ts` | The water below, and what lives there |
| `water.ts`, `water-shaders.ts` | Light on the Journal's cards, and the drawn images |
| `work.ts`, `gallery.ts`, `selector.ts` | Layouts, the moving row, the numbered controls, and this month in About |
| `calendar.ts` | Which days an event reaches, and whether it is over |
| `journal.ts` | The typed command, topics, choosing a piece, and how far each was read |
| `keep.ts` | What a reload must not lose |
| `motion.ts`, `float.ts`, `name.ts` | Travelling images, rising words, words that the pointer pushes, the names |

During development, `/?replay&at=0.4` holds the entrance at 0.4 seconds, and `/?depth=0.5` the way down.

## State

- Entrance seen: `sessionStorage`, key `entered`
- Day or night: `localStorage`, key `appearance`
- What is open: the address
- Viewing mode and category in Work: `sessionStorage`
- Scroll positions, the gallery and the way up from the Journal: `sessionStorage`, so a reload finds them
- How far each piece of writing was read: only in the page

## Accessibility and fallbacks

- Low screens, such as a phone on its side or a page zoomed to 200%: the whole card scrolls.
- System colours: nothing painted covers them.
- **A control in the corner of the scenery** pauses whatever moves by itself: both waters, birds, fish, light, algae, grain, the drifting row
  and the names. The choice is kept in `localStorage`. What somebody asks for still moves: diving, opening, the change to night, ripples under the
  pointer. It meets WCAG 2.2.2. It lies in the browser's top layer, because what is behind an open dialog cannot be pressed. Where the
  card leaves no room for it, nothing moves by itself either.
- Reduced motion: that control is gone, as nothing moves by itself. The entrance becomes a half-second fade, the panel simply appears, and the scene
  stays still. Images and words in the panel are in place at once, without transitions.
- No graphics card, or one so slow that the page would crawl: treated like no WebGL2.
- No WebGL2: the entrance is skipped, a plain gradient stands in for the scene and the interface
  still works.
- No JavaScript: the entrance is not shown. Every address still shows its section, links lead from one to
  the next, Work is a plain list, and the résumé is a link to the file.

## Delivery

CI verifies pull requests and `main`. The way from there to the host is in [delivery.md](delivery.md), and security
notes are in [security.md](security.md).

## Known limitations

- The scene keeps drawing behind the open panel and the résumé. On one laptop with Intel Arc graphics at double
  density that keeps the graphics card about 24% busy. The birds are worked out for every pixel, which is the
  largest saving left. Phones and battery use have not been measured.
- On the very first visit the scenery takes about 2 to 4 seconds to compile. A gradient stands in meanwhile, and the page can be used. In
  Firefox a worker draws the ocean, because there the page would stop until it is compiled (1.6 to 2 seconds before, about 0.16 now).
- If the browser takes away the canvas under the images in Work, plain images stay until the next visit.
- Printing `/resume` prints the card around it. Download the PDF to print it.
- Tested by the owner on phones, by hand. Chrome, Firefox and WebKit by machine, on Windows. Not tested in Safari on a Mac or with a
  screen reader. Secondary text in
  the panel measures 5.5 to 1 by day and 6.4 by night, and the resting Timeline names, which are
  large and bold, 3.9 and 4.9.
- The page is marked `noindex` on purpose and has no public address yet. Canonical links, the share image,
  `robots.txt` and the sitemap appear once `site` is set in `astro.config.mjs`.

### Accidental complexity

Things that must be kept in step by hand. None is a problem today.

- The horizon is worked out twice, in the shaders and in `horizonOnPage()`, so that the box stands
  on the line.
- Entrance timing is spread over `main.ts`, the `film` shader and `global.css`. The end, 1.95
  seconds, is written in both `main.ts` and the shader.
- State is shared through classes on the root element (`closed`, `flying`, `night`), set or read by
  the page script, both modules and the styles.
- The colours of the water below are written in the shaders and, for browsers without WebGL2, in
  `global.css`.

## Decisions made

| Choice | Why |
|---|---|
| Astro | Plain HTML output and no JavaScript unless added |
| Plain CSS, no framework | One page and one panel do not need more |
| WebGL2 directly, no Three.js | One scene. A library would be far larger than the site |
| PDF.js for the résumé | Browsers' own viewers bring their own controls, and phones often show nothing. Loaded only when needed |
| Content in checked files, no database | [Decision 0002](decisions/0002-content-in-checked-files.md) |
| No GSAP | The browser's own animation is enough |
| No images in the scene | Photographs looked soft, and drawing them leaves nothing to license |

## Not built

**The private side**, where content will be written and approved. Where the line between the two runs is decided
([0001](decisions/0001-public-and-private-apart.md), [0005](decisions/0005-two-repositories.md)), and so is the one way
across it: [content.md](content.md#from-the-private-side).
