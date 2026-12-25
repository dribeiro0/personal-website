/**
 * The way below the water and back: light into darkness, and darkness into light. Nothing on the
 * screen moves. The surface closes the way the entrance opened it, down to the line of light on
 * the horizon. The line goes out, and light comes back from above, under water.
 */
const smooth = (from: number, to: number, n: number) => { const t = Math.min(Math.max((n - from) / (to - from), 0), 1); return t * t * (3 - 2 * t); };

/** Where the dark is complete, and one water takes the place of the other. */
export const DARK = 0.55;
/** The moments of the entrance that are played backward, in its own seconds: from all light to only the line. */
const LIGHT = 1.95;
const LINE = 0.34;

/** `s` is how much of the way is done, from 0 to 1. */
export const course = (s: number) => {
  const open = Math.max((s - DARK) / (1 - DARK), 0);
  return {
    below: s >= DARK,
    entrance: LIGHT - (LIGHT - LINE) * smooth(-0.04, 0.42, s) ** 0.9,
    line: 1 - smooth(0.36, DARK - 0.01, s),
    /** The card above dissolves where it stands. */
    panel: 1 - smooth(0, 0.34, s),
    open,
    /** The one below shows as the light reaches it. */
    card: smooth(0.30, 0.94, open),
  };
};
