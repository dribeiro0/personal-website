# Below the water

The site has two levels. Work, About and the résumé are above the water, on off-white paper. The
Journal is below it, on solid blue-gray. This file covers the way between them, the water below, and the
résumé's card. The Journal's own pages are in [journal.md](journal.md).

## Why the Journal

The first version put the résumé down here.
A résumé is a practical document that a recruiter wants at once, so on 24 December 2026 David moved it
up and gave the depth to the Journal, which is about how he thinks.

**One rule decides every surface.** Above the water a card is paper, and nothing plays on it. Below, it is
blue-gray, light falls over it, and the pointer stirs that light. The water around the card does not answer
the pointer.

## The way there and back

The counterpart of the entrance. There, darkness opens into light from a line on the horizon. Here,
light closes to that line, and opens again under water. 1.25 seconds, and nothing on the screen moves.

| Time | What happens |
|---|---|
| 0 to 35% | The card above dissolves where it stands, and the dark closes toward the horizon |
| 35 to 55% | Only the line of light is left. Then it goes out |
| 55% | One view takes the other's place, and one water the other's. Nobody can see it |
| 55 to 70% | A breath of blue light, bent as it comes through the surface |
| 65 to 100% | Light comes down from above, and the card shows as the light reaches it |

- **It is the entrance.** On the way down the surface runs the entrance's own shader backward in time.
  The water opens by the same rule, lit from above instead of from the horizon.
- Only one water is ever drawn. The way back is the same in reverse, without the entrance itself.
- It can be turned round at any moment, and the light goes back the way it came.
- `course.ts` holds the timing and `depth.ts` the progress. `panel.ts` decides when to cross.
- With reduced motion there is only a short fade.

**Tried and set aside:** three ways of diving through the surface with a moving viewpoint. A waterline
over the lens read as a wipe. A turning gaze felt mechanical, and even as one continuous movement the
dive never felt natural.

## Down there

- **One way out.** The menu makes room for *Return to surface*, which leads to the last place above, or to
  About after a direct visit. Beside it is only the switch for day and night. Escape and a press on the
  water do the same as Return to surface.
- **Three depths**, without a border between them: light under the surface, open blue water, and black
  in the lowest third, by day and by night.
- **Day.** Pale light at the top, as in the sky above, then the sea's teal and blue, with a few broad shafts.
- **Night.** The colour grade and the blue of the bay are the same code as above. The glow is strongest
  just under the surface, thins out with depth and is absent in the black.
- **Coral.** Two small groups at the outer edges, mostly in shadow. Drawn once from a fixed seed.
- **Fish.** Two, often one or none in sight. They mostly turn back before the card.

The scene above is the reference: soft fields of colour, little contrast, slow movement, and grain. No
modelled waves, on purpose.

## The résumé's card

Above the water, at `/resume`, on the same paper as Work and About.

- It grows out of whichever card is open, by the same change of shape as between sections (0.78s), and
  goes back into it (0.56s). With nothing open it fades in.
- The document, and under it Close and Download PDF. A small icon beside the download opens a note: this version is
  adapted for public viewing, and the full one can be asked for by email. A press elsewhere or Escape closes only the note.
- **Closing leads back to where one was:** section, entry, mode, category, place in the gallery, scroll and
  focus. After a reload the history still knows. The résumé remembers how far it was read.
- As wide as About. At 1440 by 900 a line set in 10 points is about 15 pixels tall, and one scrolls. On a
  phone the page fits the width, and pinching or tapping twice brings it closer.

It shows the PDF itself, drawn by [PDF.js](https://mozilla.github.io/pdf.js/) with its text laid over it, so
it can be selected and read out. Links work. Any number of pages.

- **To replace it:** put another file at `public/resume.pdf`. The name of a downloaded copy is in
  `src/data/resume.ts`.
- **It is the one David approved**, held to its exact hash by a test. Another version is published only with his word.
- PDF.js is large (about 0.5 MB, with a worker of 1.3 MB, before compression). It is loaded once the
  panel has been open for a moment, and on phones and slow lines only when the résumé is asked for.
- PDFs in Chinese, Japanese or Korean without embedded fonts would need extra files that are left out.

| When | What shows |
|---|---|
| No file | A short note. No download |
| PDF.js cannot run | The browser's own viewer, or a note, and the download |
| No WebGL2, or it was taken away | Plain gradients in the same colours, until it comes back |
| No JavaScript | Every page still opens, and the résumé is a link to the file |

In development `/?depth=0.5` holds the way at one point.
