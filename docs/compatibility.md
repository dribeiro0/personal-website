# Browsers and accessibility: what is known, and what is not

As of 25 December 2026. For maintenance after the launch. Real problems get an issue of their own.
The open tries are in [#3](https://github.com/dribeiro0/personal-website/issues/3).

## How each browser was tried

| Browser | How | Result |
|---|---|---|
| Chrome on Windows | Every browser test, on a real graphics card | All 148 pass |
| Chrome on Linux | CI, for every change | All pass, but for the 9 that need a graphics card |
| Firefox on Windows | Every browser test, by hand before the launch. Not in CI | Two fail as expected: they look into the drawing on the page, and in Firefox a worker draws. The worker has its own tests |
| WebKit on Windows | The same | The rest of the tests fail for the reasons below |
| Phones | By the owner, by hand | Reported as fine. Battery and heat were not measured |
| **Safari on a Mac** | **Not tried** | WebKit on Windows is close to it, but not the same |
| **Screen readers** | **Not tried** | axe finds nothing, which does not replace listening |

## Known differences

- **WebKit, focus.** A click does not put the focus on a button, and Tab passes over links. That is how the browser works, also on
  an empty page. On a Mac, Tab reaches links with Option, or with the setting *Press Tab to highlight each item on a webpage*.
  So after closing the résumé or changing the piece by mouse, the focus is not on the control that was pressed.
- **WebKit on Windows, first visit.** The page stops for about a second when it first asks for the graphics. It happens before anything of
  ours is compiled. Whether Safari does the same is open.
- **Firefox, first visit.** The longest stop is about 0.16 seconds, on one laptop. The ocean is there after 3 to 4 seconds, and a gradient until then.
- **Without `OffscreenCanvas`** the page draws the ocean itself. That works everywhere, but may stop the page while it compiles.

## Known limits of accessibility

- Names in the Timeline that are not chosen have a contrast of 3.9 by day and 4.9 by night. They are large and bold, where 3 is enough.
- The résumé is a drawn document with real text over it. How a screen reader takes that is the first thing to listen to.
- On very low windows there is no room for the pause control. Nothing moves by itself there.

## To do after the launch

1. Safari on a Mac: the first visit, the focus, the résumé, the way down to the Journal.
2. VoiceOver or NVDA from the entrance to the résumé and back.
3. Five minutes with Work open on a phone: warmth and battery.
4. After every change to `scene.ts`, `far.ts` or `flow.ts`: all browser tests in Firefox too, because CI only runs Chrome.
