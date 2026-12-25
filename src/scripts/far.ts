/**
 * Where the ocean is drawn. Mostly here, on the page. Some browsers can only say whether a program is compiled by stopping
 * the page until it is, for a second or more. There the same ocean is drawn by a worker, which may wait as long as it likes.
 */
import { canDraw, waits } from './graphics';
import { createScene, type Moment, type Side, type Size } from './scene';

type View = Omit<NonNullable<ReturnType<typeof createScene>>, 'is'>;
type State = ReturnType<View['ready']>;
/** What the page tells the worker, and what it hears back. */
export type Order =
  | { do: 'open'; first: Side; size: Size; canvas?: OffscreenCanvas } | { do: 'size'; size: Size } | { do: 'ask'; side: Side }
  | { do: 'draw'; now: Moment; renew: boolean; step: number } | { do: 'prepare' } | { do: 'warm'; now: Moment };
export type News = { side: Side; state: State } | { drawn: true } | { lost: boolean };

let worker: Worker | undefined;
const far = (canvas: HTMLCanvasElement, first: Side, measure: () => Size): View => {
  const known: Record<Side, State> = { above: 'waiting', below: 'waiting' }, asked = { above: false, below: false };
  const again = Boolean(worker);
  worker ??= new Worker(new URL('./scene-worker.ts', import.meta.url), { type: 'module' });
  const tell = (order: Order, give: Transferable[] = []) => worker!.postMessage(order, give);
  // A canvas can only be handed over once. After the graphics were lost the worker still has it
  const over = again ? undefined : canvas.transferControlToOffscreen();
  tell({ do: 'open', first, size: measure(), canvas: over }, over ? [over] : []);

  const ask = (side: Side) => { if (known[side] === 'waiting' && !asked[side]) { asked[side] = true; tell({ do: 'ask', side }); } return known[side]; };
  /** The first water is there, and the light on the card has had its turn. Until then nothing is prepared ahead: the graphics card does one thing after another, and the page would wait behind it. */
  let settled = false;
  /** Pictures on their way. A slow worker gets the newest one, and never a queue. */
  let sent = 0, missed = { renew: false, step: 0 };
  worker.onmessage = ({ data }: MessageEvent<News>) => {
    if ('state' in data) {
      known[data.side] = data.state;
      asked[data.side] = false;
      if (data.side === first) setTimeout(() => { settled = true; if (first === 'below') ask('above'); }, 1500);
    } else if ('drawn' in data) sent = Math.max(0, sent - 1);
    else canvas.dispatchEvent(new Event(data.lost ? 'webglcontextlost' : 'webglcontextrestored', { cancelable: true }));
  };
  // It could not start, so the plain colours stay
  worker.onerror = () => { known.above = known.below = 'bad'; };

  return {
    ready: (down = false) => { const is = ask(down ? 'below' : 'above'); return down && is === 'bad' ? ask('above') : is; },
    draw: (now, renew = true, step = 0) => {
      if (sent > 1) { missed = { renew: missed.renew || renew, step: missed.step + step }; return; }
      sent++;
      tell({ do: 'draw', now: { ...now }, renew: renew || missed.renew, step: Math.min(step + missed.step, 0.1) });
      missed = { renew: false, step: 0 };
    },
    resize: () => tell({ do: 'size', size: measure() }),
    prepare: () => { if (settled) tell({ do: 'prepare' }); },
    warm: (now) => { if (settled && ask('below') === 'good') tell({ do: 'warm', now: { ...now } }); return known.below !== 'waiting'; },
    failed: () => known.below === 'bad',
  };
};

/** Null where nothing can be drawn, or only so slowly that the page would crawl. */
export const openScene = (canvas: HTMLCanvasElement, first: Side): View | null => {
  if (!canDraw()) return null;
  const measure = (): Size => [canvas.clientWidth, canvas.clientHeight, devicePixelRatio];
  return waits && 'transferControlToOffscreen' in canvas ? far(canvas, first, measure) : createScene(canvas, first, measure);
};
