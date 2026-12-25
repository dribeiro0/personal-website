/** Draws the water below the surface, on the same canvas as the ocean above. See scene.ts. */
import { growCoral, STRIDE } from './coral';
import { deep, reef, reefVertex, STRIP, vertex, water } from './deep-shaders';
import { createFish } from './fish';

/** Softer than the ocean above, so it can be worked out at a smaller size. */
const WIDTH = 1120;
/** Texture units. 0 belongs to the ocean above. */
const SEA_UNIT = 1, CORAL_UNIT = 2;

export interface Below { clock: number; night: number; algae: number; seed: number; /** 0 in darkness, 1 when all the light has come back. */ open: number; }

type Program = { use: () => void; at: (name: string) => WebGLUniformLocation | null; ready: () => boolean; done: () => boolean };

export const createDeep = (gl: WebGL2RenderingContext, canvas: HTMLCanvasElement | OffscreenCanvas) => {
  // Lets the browser compile on its own time, where it can
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const compile = (vertexSource: string, fragment: string): Program => {
    const linked = gl.createProgram()!;
    const shaders = ([[gl.VERTEX_SHADER, vertexSource], [gl.FRAGMENT_SHADER, fragment]] as const).map(([type, source]) => {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(linked, shader);
      return shader;
    });
    gl.linkProgram(linked);
    const places = new Map<string, WebGLUniformLocation | null>();
    return {
      done: () => !parallel || Boolean(gl.getProgramParameter(linked, parallel.COMPLETION_STATUS_KHR)),
      ready: () => {
        const good = gl.getProgramParameter(linked, gl.LINK_STATUS) as boolean;
        if (!good && import.meta.env.DEV) for (const one of shaders) console.error(gl.getShaderInfoLog(one));
        return good;
      },
      use: () => gl.useProgram(linked),
      at: (name) => { if (!places.has(name)) places.set(name, gl.getUniformLocation(linked, name)); return places.get(name)!; },
    };
  };

  let programs: { sea: Program; life: Program; coral: Program } | undefined;
  let good: boolean | undefined;
  /** Begins the work the graphics card has to do once, so the first way down does not wait for it. */
  const prepare = () => { programs ??= { sea: compile(vertex, deep), life: compile(vertex, water), coral: compile(reefVertex, reef) }; };

  const fish = createFish();
  let sea: WebGLTexture | undefined, seaTarget: WebGLFramebuffer, coral: WebGLTexture;
  let columns = 0, rows = 0, strip = STRIP;
  /** Whether the picture of the water has been drawn at this size. */
  let fresh = false;
  let sized = '', grown = 0;

  const texture = () => {
    const it = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, it);
    for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, way, gl.LINEAR);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    return it;
  };
  /** Coral stands still, so it is drawn once and kept. */
  const grow = (side: number) => {
    const pieces = growCoral();
    const kept = gl.createVertexArray(), buffer = gl.createBuffer(), depth = gl.createRenderbuffer(), target = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_2D, coral);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, side * 2, side, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, coral, 0);
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, side * 2, side);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.viewport(0, 0, side * 2, side);
    gl.clearColor(0, 0, 0, 0);
    gl.enable(gl.DEPTH_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.bindVertexArray(kept);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, pieces, gl.STATIC_DRAW);
    for (let n = 0; n < 3; n++) {
      gl.enableVertexAttribArray(n);
      gl.vertexAttribPointer(n, 4, gl.FLOAT, false, STRIDE * 4, n * 16);
      gl.vertexAttribDivisor(n, 1);
    }
    programs!.coral.use();
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pieces.length / STRIDE);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.deleteVertexArray(kept); gl.deleteBuffer(buffer); gl.deleteRenderbuffer(depth); gl.deleteFramebuffer(target);
  };
  const fit = () => {
    const now = `${canvas.width} ${canvas.height}`;
    if (now === sized) return;
    sized = now;
    fresh = false;
    // Smaller on a narrow screen, so it stays at the edges
    strip = STRIP * Math.min(1, Math.max(0.5, canvas.width / canvas.height / 1.5));
    const first = !sea, reduce = Math.min(1, WIDTH / Math.max(canvas.width, canvas.height));
    columns = Math.ceil(canvas.width * reduce);
    rows = Math.ceil(canvas.height * reduce);
    gl.activeTexture(gl.TEXTURE0 + SEA_UNIT);
    if (first) { sea = texture(); seaTarget = gl.createFramebuffer()!; }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, columns, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, seaTarget);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sea!, 0);
    gl.activeTexture(gl.TEXTURE0 + CORAL_UNIT);
    if (first) coral = texture();
    const side = Math.min(1024, Math.ceil(strip * canvas.height));
    if (side !== grown) { grow(side); grown = side; }
    gl.activeTexture(gl.TEXTURE0);
  };
  /** Asks without waiting for the answer. The first question begins the work. */
  const state = () => {
    prepare();
    if (good === undefined && Object.values(programs!).every((one) => one.done())) good = Object.values(programs!).every((one) => one.ready());
    return good === undefined ? 'waiting' as const : good ? 'good' as const : 'bad' as const;
  };
  /** Known to be impossible in this browser. Asks nothing. */
  const failed = () => good === false;

  const drawSea = (now: Below) => {
    const { sea: it } = programs!;
    fresh = true;
    gl.bindFramebuffer(gl.FRAMEBUFFER, seaTarget);
    gl.viewport(0, 0, columns, rows);
    it.use();
    gl.uniform2f(it.at('uGrid'), columns, rows);
    gl.uniform1f(it.at('uClock'), now.clock);
    gl.uniform1f(it.at('uNight'), now.night);
    gl.uniform1f(it.at('uAlgae'), now.algae);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /** The soft water is redrawn when asked, and what lives in it every time. */
  const draw = (now: Below, renew: boolean, step: number, scale: number) => {
    fit();
    if (renew || !fresh) drawSea(now);
    fish.step(step, canvas.width / canvas.height / 2);
    const { life: it } = programs!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    it.use();
    gl.uniform1i(it.at('uDeep'), SEA_UNIT);
    gl.uniform1i(it.at('uCoral'), CORAL_UNIT);
    gl.uniform2f(it.at('uSize'), canvas.width, canvas.height);
    gl.uniform1f(it.at('uScale'), scale);
    gl.uniform1f(it.at('uOpen'), now.open);
    gl.uniform1f(it.at('uClock'), now.clock);
    gl.uniform1f(it.at('uNight'), now.night);
    gl.uniform1f(it.at('uAlgae'), now.algae);
    gl.uniform1f(it.at('uSeed'), now.seed);
    gl.uniform1f(it.at('uStrip'), strip);
    gl.uniform4fv(it.at('uFish'), fish.spots);
    gl.uniform4fv(it.at('uSwim'), fish.swims);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /** Everything that happens only once, done while nobody is waiting: coral, textures, a first picture. False when it is too soon. */
  const warm = (now: Below) => { const is = state(); if (is === 'good') { fit(); drawSea(now); } return is !== 'waiting'; };
  return { prepare, state, failed, warm, draw };
};
