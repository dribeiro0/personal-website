import { film, scene, vertex } from './shaders';
import type { Resting } from './birds';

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
}

/** Draws the ocean, the dark and the birds. Returns null where WebGL is missing. */
export function createScene(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
  if (!gl) return null;

  const program = (fragment: string) => {
    const linked = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(linked, shader);
      if (import.meta.env.DEV && !gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    }
    gl.linkProgram(linked);
    if (!gl.getProgramParameter(linked, gl.LINK_STATUS)) return null;
    const found = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!found.has(name)) found.set(name, gl.getUniformLocation(linked, name));
      return found.get(name)!;
    };
    return { use: () => gl.useProgram(linked), at };
  };
  const world = program(scene);
  const print = program(film);
  if (!world || !print) return null;

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ]) gl.texParameteri(gl.TEXTURE_2D, name, value);
  const picture = gl.getParameter(gl.TEXTURE_BINDING_2D) as WebGLTexture;
  const target = gl.createFramebuffer();

  let scale = 1;
  let columns = 0;
  let rows = 0;

  const resize = () => {
    scale = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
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
  const draw = (now: Moment, renew = true, resting?: Resting) => {
    if (renew) drawWorld(now);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    print.use();
    gl.uniform2f(print.at('uSize'), canvas.width, canvas.height);
    gl.uniform1f(print.at('uScale'), scale);
    gl.uniform1f(print.at('uTime'), now.time);
    gl.uniform1f(print.at('uClock'), now.clock);
    gl.uniform1f(print.at('uNotice'), now.notice);
    gl.uniform1f(print.at('uNight'), now.night);
    gl.uniform1f(print.at('uSeed'), Math.floor((now.clock + now.wait) * 12) % 97);
    if (resting) {
      gl.uniform4fv(print.at('uPerch'), resting.perch);
      gl.uniform4fv(print.at('uPose'), resting.pose);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  resize();
  return { draw, resize };
}
