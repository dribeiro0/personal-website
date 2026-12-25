# Personal website

Personal website and digital platform of David Ribeiro.

The public site introduces who I am and what I build. It opens on a line of light in the dark
that becomes the horizon of an ocean. One button, `ls`, leads to everything else.

## Status

On staging, behind a sign-in, and not public yet: see the [roadmap](ROADMAP.md).

- **Built:** the entrance, the ocean by day and by night, Work with ten entries in four viewing modes, About, the
  résumé on a card of its own, and the Journal below the water. In public the Journal is only announced.
  Its catalog and reading view exist in a private preview with sample entries.
- **Direction:** ocean, cool blue and white, a short entrance. The professional part above the
  water, the personal part below it.
- **Tested** in Chrome, and with a second look in Firefox and WebKit. **Not yet** on a real phone, in Safari or with a
  screen reader.

## Stack

- [Astro](https://astro.build) 7. It builds the page and adds no
  framework code to it
- TypeScript, for the scripts and type checks
- Plain CSS
- WebGL2, used directly, for the scene. No graphics or animation libraries
- PDF.js, loaded only for the résumé
- IBM Plex Sans, Mono and Serif, and Newsreader, free typefaces, served with the site

## Running it

Use Node 24, as set in `.nvmrc`. Astro's minimum is 22.23.4.

```sh
npm ci
npm run dev
```

Then open `http://localhost:4321/?replay`. The entrance plays once per browser session;
`?replay` plays it again. The whole Journal is at `http://localhost:4321/preview/journal`. `npm ci` installs exactly what the lockfile lists.

| Command | What it does |
|---|---|
| `npm run dev` | Local development server |
| `npm run check` | Type checks |
| `npm test` | Browser tests in the installed Chrome. Run `npm run build` first |
| `npm run test:unit` | Quick tests without a browser |
| `npm run build` | Builds the site into `dist/` |
| `npm run preview` | Serves the built site |

If PowerShell refuses to run `npm`, use `npm.cmd` instead, for example `npm.cmd run dev`.

## Structure

```
src/
  pages/        every address is one page, opened at a different place
  components/   what is on it
  content/      what the site says, a checked file for each item
  data/         turns that into what the pages show, addresses, and what is public
  scripts/      navigation, motion, and the drawing of both waters
  styles/       base styles, colours and the entrance
tests/          browser tests, and unit tests of content and tools
tools/          covers, the résumé, and bringing approved content in
docs/           architecture, design, content, delivery, security and decisions
```

What each file does is in the [architecture](docs/architecture.md#files).

## Documentation

- [Architecture](docs/architecture.md): how it works, and known limitations
- [Content](docs/content.md): fields, and how something new is published
- [Journal design](docs/design/journal.md)
- [Below the water](docs/design/below-the-water.md): the two levels, the way between them, and the résumé
- [Decisions](docs/decisions/README.md)
- [Security](docs/security.md) and the [threat model](docs/threat-model.md)
- [Delivery](docs/delivery.md) and the [runbook](docs/runbook.md)
- [Covers and rights](docs/assets.md), and [notices](public/licenses.txt) for fonts and software of others
- [Contributing](CONTRIBUTING.md): the development workflow
- [Roadmap](ROADMAP.md)
- [About this history](docs/history.md): this repository was made from a private one

## Using this

The code is here to be read. There is no license yet, so all rights are reserved: please ask before reusing it. Fonts and
software of others keep [their own licenses](public/licenses.txt).
