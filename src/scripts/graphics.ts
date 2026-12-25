/** Whether there is a graphics card to draw with. A processor doing its work needs seconds for one picture, and every press would wait. */
const SLOW = /swiftshader|llvmpipe|softpipe|software|basic render/i;

let answer: boolean | undefined;
/** Whether asking about a program would stop the page until it is compiled, as in Firefox. Known once canDraw() has looked. */
export let waits = false;
export const canDraw = () => (answer ??= (() => {
  const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
  if (!gl) return false;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  waits = !gl.getExtension('KHR_parallel_shader_compile');
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return !SLOW.test(name);
})());
