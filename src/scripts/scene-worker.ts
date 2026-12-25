/** The ocean in a worker, for browsers where preparing it would stop the page. Does what far.ts says, in that order. */
import type { News, Order } from './far';
import { createScene, type Size } from './scene';

let canvas: OffscreenCanvas, size: Size, view: ReturnType<typeof createScene>;
const say = (news: News) => postMessage(news);

onmessage = ({ data }: MessageEvent<Order>) => {
  if (data.do === 'open') {
    size = data.size;
    if (data.canvas) {
      canvas = data.canvas;
      canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); say({ lost: true }); });
      canvas.addEventListener('webglcontextrestored', () => say({ lost: false }));
    }
    view = createScene(canvas, data.first, () => size);
  } else if (data.do === 'size') { size = data.size; view?.resize(); }
  else if (data.do === 'ask') say({ side: data.side, state: view ? view.is(data.side) : 'bad' });
  else if (data.do === 'draw') { view?.draw(data.now, data.renew, data.step); say({ drawn: true }); }
  else if (data.do === 'prepare') view?.prepare();
  else view?.warm(data.now);
};
