/**
 * The surface under everything on the card: below the water, light and the soft glow that follows
 * the pointer. Everywhere, the images, which bend as they move and take colour from where they are
 * touched. The page's own elements stay the truth. Each image is drawn wherever its element
 * is at that moment, so layout, focus and screen readers never depend on any of this, and
 * without WebGL2 the plain images show instead.
 */
import { leavingSight, onDepth } from './depth';
import { canDraw } from './graphics';
import { onFlow, paused } from './flow';
import { still } from './motion';
import { covered } from './panel';
import { bend, image, light, screen, surface, wake } from './water-shaders';

const hovers = matchMedia('(hover: hover)');

/** Width of the grid the ripples run on. They are soft, so it can be coarse. */
const GRID = 176;
/** Seconds between redraws of the light when nothing else is moving. */
const CALM = 1 / 30;
/** How much of the light shows in each view. Only what is below the water has any: above it paper is only paper. */
const LIGHT: Record<string, number> = { journal: 1, reading: 0.6 };

interface Touch { x: number; y: number; reach: number; on: boolean; vx: number; vy: number; left: number; top: number; seen: number }
interface Picture { texture: WebGLTexture; ratio: number }

const panel = document.querySelector<HTMLDialogElement>('#panel')!;
const canvas = panel.querySelector<HTMLCanvasElement>('#water')!;
const pointer = { x: 0, y: 0, vx: 0, vy: 0, inside: false };

const start = () => {
  const gl = canDraw() && canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
  if (!gl || !gl.getExtension('EXT_color_buffer_float')) return;
  gl.getExtension('OES_texture_float_linear');

  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const program = (vertex: string, fragment: string) => {
    const it = gl.createProgram()!;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(it, shader);
    }
    gl.linkProgram(it);
    const places = new Map<string, WebGLUniformLocation | null>();
    return {
      done: () => !parallel || Boolean(gl.getProgramParameter(it, parallel.COMPLETION_STATUS_KHR)),
      ok: () => gl.getProgramParameter(it, gl.LINK_STATUS) as boolean,
      use: () => gl.useProgram(it),
      at: (name: string) => { if (!places.has(name)) places.set(name, gl.getUniformLocation(it, name)); return places.get(name)!; },
    };
  };
  const waves = program(screen, wake), rays = program(screen, light), base = program(screen, surface), sheet = program(bend, image);
  const all = [waves, rays, base, sheet];
  const wait = () => { if (all.every((it) => it.done())) { if (all.every((it) => it.ok())) run(); } else setTimeout(wait, 40); };
  const run = () => {

  // One grid of points serves both the flat passes and the sheets that bend
  const CELLS = 20;
  const points: number[] = [];
  for (let y = 0; y < CELLS; y++) for (let x = 0; x < CELLS; x++) {
    const [a, b, c, d] = [x / CELLS, y / CELLS, (x + 1) / CELLS, (y + 1) / CELLS];
    points.push(a, b, c, b, a, d, a, d, c, b, c, d);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 2, 0, 0, 2, ...points]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const target = (w: number, h: number, exact: boolean) => {
    const texture = gl.createTexture()!, buffer = gl.createFramebuffer()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, exact ? gl.RGBA16F : gl.RGBA8, w, h);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
    for (const way of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, way, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture, buffer, w, h, drop: () => { gl.deleteTexture(texture); gl.deleteFramebuffer(buffer); } };
  };
  type Target = ReturnType<typeof target>;
  let width = 0, height = 0, scale = 1;
  let ripples: [Target, Target] | undefined, glare: Target | undefined;
  const resize = () => {
    const w = panel.clientWidth, h = panel.clientHeight, s = Math.min(devicePixelRatio, 2);
    if (!w || !h || (w === width && h === height && s === scale)) return false;
    [width, height, scale] = [w, h, s];
    [canvas.width, canvas.height] = [Math.round(w * s), Math.round(h * s)];
    for (const old of [...(ripples ?? []), glare]) old?.drop();
    const rows = Math.max(2, Math.round(GRID * h / w));
    ripples = [target(GRID, rows, true), target(GRID, rows, true)];
    glare = target(Math.ceil(w / 2), Math.ceil(h / 2), false);
    return true;
  };

  // One picture and one state for each entry, however many elements show it
  const pictures = new Map<string, Picture>();
  const touches = new Map<string, Touch>();
  const touch = (id: string) => {
    let it = touches.get(id);
    if (!it) touches.set(id, it = { x: 0.5, y: 0.5, reach: 0, on: false, vx: 0, vy: 0, left: NaN, top: NaN, seen: 0 });
    return it;
  };
  const frames = [...panel.querySelectorAll<HTMLElement>('.frame')];
  let asked = false;
  const load = () => {
    // Opened under the résumé it has no size yet, and the size decides which files are fetched
    if (asked || !panel.clientWidth || gl.isContextLost()) return;
    asked = true;
    for (const id of new Set(frames.map((frame) => frame.dataset.id!))) {
      const own = frames.filter((frame) => frame.dataset.id === id);
      const img = own[0].querySelector('img');
      if (!img) { for (const frame of own) frame.classList.add('drawn'); continue; }
      // The smallest file that is still sharp at the largest size an image is shown
      const needed = Math.min(panel.clientWidth, 760) * Math.min(devicePixelRatio, 2);
      const files = img.srcset.split(',').map((one) => one.trim().split(' ')).sort((a, b) => parseInt(a[1]) - parseInt(b[1]));
      const [choice] = files.find(([, size]) => parseInt(size) >= needed) ?? files.at(-1)!;
      const file = new Image();
      file.src = choice;
      file.decode().then(() => {
        if (gl.isContextLost()) return;
        const texture = gl.createTexture()!;
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, file);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, gl.CLAMP_TO_EDGE);
        pictures.set(id, { texture, ratio: file.naturalWidth / file.naturalHeight });
        if (!still.matches) for (const frame of own) frame.classList.add('drawn');
        wakeUp();
      }).catch(() => {});
    }
  };

  // The pointer: where it is, how fast, and a slower self that the glow sits on
  const slow = { x: 0, y: 0 };
  let glow = 0, calm = 0;
  panel.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    const box = panel.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
    // The scenery around the open panel counts as part of it, but it is not on the card
    if (x < 0 || y < 0 || x > box.width || y > box.height) { if (pointer.inside) { pointer.inside = false; wakeUp(); } return; }
    if (!pointer.inside) { Object.assign(pointer, { x, y, inside: true }); if (glow < 0.02) Object.assign(slow, { x, y }); }
    pointer.vx += x - pointer.x; pointer.vy += y - pointer.y;
    [pointer.x, pointer.y] = [x, y];
    wakeUp();
  });
  panel.addEventListener('pointerleave', () => { pointer.inside = false; wakeUp(); });

  /** Colour starts at the point that was touched, and drains to the point that was left. */
  for (const button of panel.querySelectorAll<HTMLElement>('.work [data-to]')) {
    const frame = button.querySelector<HTMLElement>('.frame')!, it = touch(frame.dataset.id!);
    const from = (event?: PointerEvent) => {
      const box = frame.getBoundingClientRect();
      if (!event || !box.width) return;
      it.x = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1);
      it.y = Math.min(Math.max((event.clientY - box.top) / box.height, 0), 1);
    };
    button.addEventListener('pointerenter', (event) => { if (event.pointerType !== 'touch') { from(event); it.on = true; wakeUp(); } });
    button.addEventListener('pointerleave', (event) => { from(event); it.on = false; wakeUp(); });
    button.addEventListener('focus', () => { if (button.matches(':focus-visible')) { [it.x, it.y, it.on] = [0.5, 0.5, true]; wakeUp(); } });
    button.addEventListener('blur', () => { it.on = false; wakeUp(); });
  }

  const numbers = (text: string) => (text.match(/-?[\d.]+/g) ?? []).map(Number);
  let last = 0, frame = 0, clock = 0, shown = 0, drawn = 0, before = '', wasWet = false;

  const draw = (now: number) => {
    frame = 0;
    // Out of sight behind the résumé, or dissolving, it keeps the picture it has
    if (!panel.open || covered() || leavingSight() || document.hidden || gl.isContextLost() || still.matches || !canvas.clientWidth) return;
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
    last = now;
    // A new size starts with an empty canvas, so it must be painted
    if (resize()) before = '';
    if (!width || panel.classList.contains('moving') || !ripples || !glare) { wakeUp(); return; }
    // Paused, the light stands still, and the water still answers the pointer
    if (!paused()) clock += dt;

    const view = panel.querySelector<HTMLElement>('.view:not([hidden])')!;
    const name = view.dataset.view!;
    const amount = LIGHT[name] ?? 0, wet = amount > 0;
    if (wasWet && !wet) {
      // Up in the air again, and nothing drips
      [shown, glow, calm] = [0, 0, 9];
      for (const pool of ripples) { gl.bindFramebuffer(gl.FRAMEBUFFER, pool.buffer); gl.clear(gl.COLOR_BUFFER_BIT); }
    }
    wasWet = wet;
    shown += (amount - shown) * Math.min(dt * 2.6, 1);
    if (Math.abs(amount - shown) < 0.004) shown = amount;
    glow += ((pointer.inside && wet ? 1 : 0) - glow) * Math.min(dt * 2.2, 1);
    if (glow < 0.004) glow = 0;
    slow.x += (pointer.x - slow.x) * Math.min(dt * 4.5, 1);
    slow.y += (pointer.y - slow.y) * Math.min(dt * 4.5, 1);
    const [vx, vy] = [pointer.vx, pointer.vy], speed = Math.hypot(vx, vy);
    [pointer.vx, pointer.vy] = [0, 0];
    // Ripples go on for a while after the pointer has stopped
    calm = wet && speed > 0.5 ? 0 : calm + dt;

    // Where every image is, read from the page
    const base0 = panel.getBoundingClientRect(), ox = base0.left + panel.clientLeft, oy = base0.top + panel.clientTop;
    const entry = name.startsWith('work-');
    const sheets = [...view.querySelectorAll<HTMLElement>('.frame.drawn'), ...panel.querySelectorAll<HTMLElement>('#travel > .drawn')].flatMap((element) => {
      const style = getComputedStyle(element);
      const opacity = Number(style.opacity) * (view.contains(element) ? Number(getComputedStyle(view).opacity) : 1);
      const box = element.getBoundingClientRect();
      if (style.visibility === 'hidden' || opacity < 0.01 || box.width < 1 || box.height < 1) return [];
      const id = element.dataset.id!, it = touch(id), left = box.left - ox, top = box.top - oy;
      if (it.seen !== now) {
        const jump = Math.max(width, height) * 0.3;
        const mx = left + box.width / 2 - it.left, my = top + box.height / 2 - it.top;
        // An image that has gone round to the other side did not really move that far
        const real = now - it.seen < 120 && Math.abs(mx) < jump && Math.abs(my) < jump && dt > 0;
        const goal = real ? [mx / dt, my / dt] : [it.vx * 0.9, it.vy * 0.9], ease = Math.min(dt * 11, 1);
        it.vx += (goal[0] - it.vx) * ease; it.vy += (goal[1] - it.vy) * ease;
        if (Math.abs(it.vx) < 2) it.vx = 0;
        if (Math.abs(it.vy) < 2) it.vy = 0;
        [it.left, it.top, it.seen] = [left + box.width / 2, top + box.height / 2, now];
        const full = it.on || entry || !hovers.matches || (view.contains(element) && Boolean(element.closest('[data-mode="timeline"]')));
        it.reach += ((full ? 1 : 0) - it.reach) * Math.min(dt * (full ? 3.4 : 4.6), 1);
        if (Math.abs((full ? 1 : 0) - it.reach) < 0.003) it.reach = full ? 1 : 0;
      }
      // Clipped by whatever scrolls it, and by a wipe from one entry to the next
      const stage = element.closest('.stage, article')?.getBoundingClientRect();
      const cut = numbers(style.clipPath.startsWith('inset') ? style.clipPath : '');
      const wipe = cut.length ? [cut[0], cut[1] ?? cut[0], cut[2] ?? cut[0], cut[3] ?? cut[1] ?? cut[0]].map((one) => one / 100) : [0, 0, 0, 0];
      const plate = !pictures.has(id);
      return [{ id, it, left, top, w: box.width, h: box.height, opacity, wipe, plate, clip: stage ? [stage.left - ox, stage.top - oy, stage.width, stage.height] : [0, 0, width, height], focus: numbers(element.querySelector<HTMLElement>('img')?.style.objectPosition ?? '') }];
    });

    const colours = getComputedStyle(panel);
    const paper = colours.getPropertyValue('--paper'), ink = colours.getPropertyValue('--ink');
    // Nothing has changed: leave the picture as it is
    const now1 = `${name}${paper}${width}${sheets.map((s) => [s.id, s.left, s.top, s.w, s.h, s.opacity, s.it.reach, s.it.vx, s.it.vy, s.wipe])}`;
    const moving = now1 !== before || calm < 2.5;
    before = now1;
    if (!moving && (paused() || (shown === 0 && glow === 0))) return;
    if (!moving && now / 1000 - drawn < CALM) { wakeUp(); return; }
    drawn = now / 1000;

    const rgb = (text: string) => { const probe = numbers(text); return text.startsWith('#') ? hex(text) : text.startsWith('color(') ? probe.slice(-3) : probe.slice(0, 3).map((one) => one / 255); };
    const [p, i] = [rgb(paper), rgb(ink)];
    const night = 1 - (p[0] + p[1] + p[2]) / 3;

    // 1. The ripples
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    waves.use();
    gl.uniform2f(waves.at('grid'), ripples[0].w, ripples[0].h);
    gl.uniform2f(waves.at('size'), width, height);
    gl.uniform2f(waves.at('at'), pointer.x, pointer.y);
    gl.uniform2f(waves.at('glowAt'), slow.x, slow.y);
    gl.uniform1f(waves.at('glow'), glow);
    const steps = Math.min(Math.max(Math.round(dt * 60), 1), 3);
    for (let n = 0; n < steps; n++) {
      gl.uniform1f(waves.at('push'), pointer.inside && wet && n === 0 ? Math.min(speed / 60, 1) : 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, ripples[1].buffer);
      gl.viewport(0, 0, ripples[1].w, ripples[1].h);
      gl.bindTexture(gl.TEXTURE_2D, ripples[0].texture);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ripples.reverse();
    }

    // 2. The light, at half size because it is soft
    if (shown > 0 || glow > 0 || calm < 2.5) {
      rays.use();
      gl.uniform2f(rays.at('size'), width, height);
      gl.uniform1f(rays.at('time'), clock);
      gl.bindFramebuffer(gl.FRAMEBUFFER, glare.buffer);
      gl.viewport(0, 0, glare.w, glare.h);
      gl.bindTexture(gl.TEXTURE_2D, ripples[0].texture);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    // 3. The card
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, canvas.width, canvas.height);
    base.use();
    gl.uniform1f(base.at('flip'), 1);
    gl.uniform1i(base.at('wakeMap'), 0);
    gl.uniform1i(base.at('lightMap'), 1);
    gl.uniform3fv(base.at('paper'), p);
    gl.uniform1f(base.at('night'), night);
    gl.uniform1f(base.at('amount'), shown);
    gl.uniform1f(base.at('time'), clock);
    gl.bindTexture(gl.TEXTURE_2D, ripples[0].texture);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, glare.texture);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // 4. The images, in the order the page has them
    gl.enable(gl.BLEND);
    gl.enable(gl.SCISSOR_TEST);
    sheet.use();
    gl.uniform1i(sheet.at('wakeMap'), 0);
    gl.uniform1i(sheet.at('picture'), 1);
    gl.uniform2f(sheet.at('size'), width, height);
    gl.uniform1f(sheet.at('time'), clock);
    gl.uniform3fv(sheet.at('plate'), p.map((one, n) => one + (i[n] - one) * 0.09));
    for (const one of sheets) {
      const picture = pictures.get(one.id);
      // Bent corners reach a little past the box, so the clip is a little wider sideways than down
      const [cx, cy, cw, ch] = one.clip;
      gl.scissor(Math.round((cx - 0) * scale), Math.round((height - cy - ch) * scale), Math.max(0, Math.round(cw * scale)), Math.max(0, Math.round(ch * scale)));
      gl.uniform4f(sheet.at('box'), one.left, one.top, one.w, one.h);
      const limit = (v: number) => Math.tanh(v / 1900);
      gl.uniform2f(sheet.at('speed'), limit(one.it.vx), limit(one.it.vy));
      gl.uniform4fv(sheet.at('wipe'), one.wipe);
      gl.uniform1f(sheet.at('opacity'), one.opacity);
      gl.uniform1f(sheet.at('blank'), one.plate ? 1 : 0);
      gl.uniform3f(sheet.at('reach'), one.it.x, one.it.y, one.it.reach);
      const ratio = picture?.ratio ?? 1, shape = one.w / one.h;
      gl.uniform2f(sheet.at('cover'), Math.min(shape / ratio, 1), Math.min(ratio / shape, 1));
      gl.uniform2f(sheet.at('focus'), (one.focus[0] ?? 50) / 100, (one.focus[1] ?? 50) / 100);
      if (picture) gl.bindTexture(gl.TEXTURE_2D, picture.texture);
      gl.drawArrays(gl.TRIANGLES, 3, CELLS * CELLS * 6);
    }
    gl.disable(gl.SCISSOR_TEST);
    wakeUp();
  };
  const hex = (text: string) => { const full = text.length < 7 ? [...text.slice(1)].map((c) => c + c).join('') : text.slice(1); return [0, 2, 4].map((n) => parseInt(full.slice(n, n + 2), 16) / 255); };
  // Asked for in a message, which runs after everything else in this frame has asked for the
  // next one. So the drawing comes last, once the row and the words are in their new places
  const line = new MessageChannel();
  line.port1.onmessage = () => requestAnimationFrame(draw);
  const wakeUp = () => { if (frame || !panel.open) return; frame = 1; line.port2.postMessage(0); };

  canvas.addEventListener('webglcontextlost', () => { for (const one of panel.querySelectorAll('.drawn')) one.classList.remove('drawn'); });
  // Less motion can be asked for at any time: the plain images come back, or go again
  const watch = () => {
    const drawn = asked && !still.matches && !gl.isContextLost();
    canvas.hidden = still.matches;
    for (const one of frames) one.classList.toggle('drawn', drawn && (pictures.has(one.dataset.id!) || !one.querySelector('img')));
    before = '';
    wakeUp();
  };
  still.addEventListener('change', watch);
  // A window moved to another screen. That is no resize, so the sharpness itself is watched
  const sharpness = () => matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => { calm = 0; wakeUp(); sharpness(); }, { once: true });
  sharpness();
  panel.addEventListener('moved', wakeUp);
  // Anything that can move an image or change a colour starts the drawing again
  new MutationObserver(() => { if (!still.matches) load(); last = performance.now(); calm = 0; wakeUp(); }).observe(panel, { attributes: true, attributeFilter: ['open', 'hidden', 'data-mode', 'class'], subtree: true });
  new ResizeObserver(() => { calm = 0; wakeUp(); }).observe(panel);
  document.addEventListener('uncovered', () => { last = performance.now(); wakeUp(); });
  onDepth(() => { last = performance.now(); wakeUp(); });
  document.addEventListener('appearance', () => { calm = 1; wakeUp(); });
  onFlow(() => { last = performance.now(); wakeUp(); });
  document.addEventListener('visibilitychange', () => { last = performance.now(); wakeUp(); });
  panel.addEventListener('scroll', wakeUp, { capture: true, passive: true });
  panel.addEventListener('wheel', () => { calm = Math.min(calm, 1); wakeUp(); }, { passive: true });
  addEventListener('keydown', () => { calm = Math.min(calm, 1); wakeUp(); });
  if (panel.open && !still.matches) load();
  wakeUp();
  };
  wait();
};
// The scenery goes first, or the two would keep each other waiting
document.addEventListener('drawn', () => setTimeout(start, 60), { once: true });
