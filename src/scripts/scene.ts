import { createDeep } from './deep';
import { course } from './course';
import { film, scene, vertex } from './shaders';

/** The scene is soft, so it is worked out at a reduced size; the grain is always full size. */
const SCENE_WIDTH = 1280;

export interface Moment {
  /** Seconds since the press. 0 while waiting. */
  time: number;
  /** Seconds, for sea, sky and flock. */
  clock: number;
  /** Seconds spent waiting. Keeps the grain alive meanwhile. */
  wait: number;
  /** 0 to 1 as the pointer or keyboard focus reaches the box. */
  notice: number;
  /** 0 by day, 1 by night. */
  night: number;
  /** 0 to 1 as the glowing algae wake. */
  algae: number;
  /** 0 above the water, 1 below it. */
  depth: number;
}

export type Side = 'above' | 'below';
/** Width and height in the page's pixels, and how many of the screen's make one of them. */
export type Size = [width: number, height: number, sharp: number];

/**
 * Draws the ocean, the dark and the birds. Returns null where WebGL is missing. Knows nothing of the page, because it
 * may run in a worker: `measure` says how large the canvas is shown, and how sharp. See far.ts.
 * `first` says which water is in sight, so that nobody waits for the other one.
 */
export function createScene(canvas: HTMLCanvasElement | OffscreenCanvas, first: Side, measure: () => Size) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false }) as WebGL2RenderingContext | null;
  if (!gl) return null;

  // Lets the page show and answer while the graphics card gets ready. The first visit can take seconds
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const program = (fragment: string) => {
    const linked = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(linked, shader);
    }
    gl.linkProgram(linked);
    const found = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!found.has(name)) found.set(name, gl.getUniformLocation(linked, name));
      return found.get(name)!;
    };
    return {
      use: () => gl.useProgram(linked), at,
      done: () => !parallel || Boolean(gl.getProgramParameter(linked, parallel.COMPLETION_STATUS_KHR)),
      good: () => { const good = gl.getProgramParameter(linked, gl.LINK_STATUS) as boolean; if (!good && import.meta.env.DEV) for (const one of gl.getAttachedShaders(linked) ?? []) console.error(gl.getShaderInfoLog(one)); return good; },
    };
  };
  let world: ReturnType<typeof program>, print: ReturnType<typeof program>;
  let state: 'waiting' | 'good' | 'bad' | undefined;
  const begin = () => { if (!state) { state = 'waiting'; world = program(scene); print = program(film); } };
  /** Asks without waiting for the answer. */
  const above = () => {
    begin();
    if (state === 'waiting' && world.done() && print.done()) state = world.good() && print.good() ? 'good' : 'bad';
    return state;
  };
  /** Whether the water in sight can be drawn. Below, the one above gets ready afterwards. */
  const ready = (down = false) => {
    if (!down) return above();
    const is = below.state();
    if (is === 'waiting') return is;
    const other = above();
    return is === 'good' ? is : other;
  };

  const picture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, picture);
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  const target = gl.createFramebuffer();
  const below = createDeep(gl, canvas);
  // Only begun. Safari answers no question before it is done with this
  if (first === 'below') below.prepare(); else begin();

  let scale = 1;
  let columns = 0;
  let rows = 0;

  const resize = () => {
    const [width, height, sharp] = measure();
    scale = Math.min(sharp || 1, 2);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const reduce = Math.min(1, SCENE_WIDTH / Math.max(canvas.width, canvas.height));
    columns = Math.ceil(canvas.width * reduce);
    rows = Math.ceil(canvas.height * reduce);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, columns, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, picture, 0);
  };

  const drawWorld = ({ clock, algae }: Moment) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.viewport(0, 0, columns, rows);
    world.use();
    gl.uniform2f(world.at('uGrid'), columns, rows);
    gl.uniform1f(world.at('uClock'), clock);
    gl.uniform1f(world.at('uAlgae'), algae);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /**
   * The birds and the dark are drawn every time. Sky and sea change slowly, so they can
   * skip turns: pass renew only when they should be redrawn.
   */
  const draw = (now: Moment, renew = true, step = 0) => {
    const seed = Math.floor((now.clock + now.wait) * 12) % 97;
    const way = course(now.depth), deep = now.depth > 0 ? below.state() : 'waiting', down = now.depth > 0 && deep !== 'bad';
    // Only one water is ever drawn. They change places in the dark
    if (down && way.below) { if (deep === 'good') below.draw({ ...now, seed, open: way.open }, renew, step, scale); return; }
    if (above() !== 'good') return;
    if (renew) drawWorld(now);
    const time = down ? Math.min(way.entrance, now.time) : now.time, dim = down ? way.line : 1;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    print.use();
    gl.uniform1f(print.at('uDim'), dim);
    gl.uniform2f(print.at('uSize'), canvas.width, canvas.height);
    gl.uniform1f(print.at('uScale'), scale);
    gl.uniform1f(print.at('uTime'), time);
    gl.uniform1f(print.at('uClock'), now.clock);
    gl.uniform1f(print.at('uNotice'), now.notice);
    gl.uniform1f(print.at('uNight'), now.night);
    gl.uniform1f(print.at('uSeed'), seed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  resize();
  /** One water alone. */
  const is = (side: Side) => (side === 'below' ? below.state() : above());
  return { draw, resize, ready, is, prepare: below.prepare, warm: (now: Moment) => below.warm({ ...now, seed: 0, open: 1 }), failed: below.failed };
}
