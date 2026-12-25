/**
 * Shows a PDF as it is, page under page: drawn by PDF.js, with its text laid over it so that
 * it can be selected and read out, and its links working. Loaded only when it is needed.
 * Knows nothing about the water or the card.
 */
import * as pdf from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';

pdf.GlobalWorkerOptions.workerSrc = worker;

/** Fonts every PDF may take for granted, and image decoders. Each is fetched only if a document needs it. */
const files: Record<string, string> = {
  ...import.meta.glob<string>('/node_modules/pdfjs-dist/standard_fonts/*.{ttf,pfb}', { query: '?url', import: 'default', eager: true }),
  ...import.meta.glob<string>('/node_modules/pdfjs-dist/wasm/{jbig2,openjpeg,qcms_bg}.wasm', { query: '?url', import: 'default', eager: true }),
};
class Files {
  async fetch({ filename }: { filename: string }) {
    const url = Object.entries(files).find(([path]) => path.endsWith(`/${filename}`))?.[1];
    const answer = url && await fetch(url);
    if (!answer || !answer.ok) throw new Error(`No such file: ${filename}`);
    return new Uint8Array(await answer.arrayBuffer());
  }
}

/** Never larger than this many pixels for one page. Phones refuse more. */
const MOST = 12e6;

export const show = async (bytes: ArrayBuffer, view: HTMLElement, into: HTMLElement, onShape: (ratio: number) => void): Promise<void> => {
  const file = await pdf.getDocument({ data: bytes, useSystemFonts: false, standardFontDataUrl: '/', wasmUrl: '/', useWorkerFetch: false, BinaryDataFactory: Files }).promise;
  const sheets = await Promise.all(Array.from({ length: file.numPages }, async (_, n) => {
    const page = await file.getPage(n + 1);
    const size = page.getViewport({ scale: 1 });
    const sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.style.aspectRatio = `${size.width} / ${size.height}`;
    sheet.setAttribute('role', 'group');
    if (file.numPages > 1) sheet.setAttribute('aria-label', `Page ${n + 1} of ${file.numPages}`);
    const text = document.createElement('div');
    text.className = 'words';
    sheet.append(text);
    return { page, size, sheet, text, drawn: 0, busy: false, written: false };
  }));
  type Sheet = (typeof sheets)[number];
  onShape(sheets[0].size.width / sheets[0].size.height);
  into.replaceChildren(...sheets.map(({ sheet }) => sheet));

  /** The words, in place and invisible, and the links over them. */
  const write = async (one: Sheet) => {
    one.written = true;
    await new pdf.TextLayer({ textContentSource: await one.page.getTextContent(), container: one.text, viewport: one.size }).render();
    for (const note of await one.page.getAnnotations()) {
      // Only what leads out of the document, and only to places a page may lead to
      if (note.subtype !== 'Link' || !/^(https?|mailto|tel):/.test(note.url ?? '')) continue;
      const [x1, y1] = one.size.convertToViewportPoint(note.rect[0], note.rect[1]), [x2, y2] = one.size.convertToViewportPoint(note.rect[2], note.rect[3]), link = document.createElement('a');
      link.href = note.url;
      link.setAttribute('aria-label', note.url.replace(/^(mailto|tel):/, ''));
      if (note.url.startsWith('http')) { link.target = '_blank'; link.rel = 'noopener'; }
      const [w, h] = [one.size.width, one.size.height];
      link.style.cssText = `left:${Math.min(x1, x2) / w * 100}%;top:${Math.min(y1, y2) / h * 100}%;width:${Math.abs(x2 - x1) / w * 100}%;height:${Math.abs(y2 - y1) / h * 100}%`;
      one.sheet.append(link);
    }
  };
  const draw = async (one: Sheet) => {
    // Not on the screen yet: drawn at a likely size, so that it is there when it appears
    const wide = one.sheet.clientWidth || Math.round(Math.min(innerWidth * 0.9, Math.max(innerWidth * 0.666, 544), 1152));
    if (one.busy) return;
    one.sheet.style.setProperty('--total-scale-factor', String(wide / one.size.width));
    // Small screens are looked at closely, so there is detail in reserve
    const sharp = matchMedia('(pointer: coarse)').matches ? Math.max(devicePixelRatio, 2) * 1.5 : devicePixelRatio;
    const scale = Math.min(wide * sharp / one.size.width, Math.sqrt(MOST / (one.size.width * one.size.height)));
    if (Math.abs(scale - one.drawn) < 0.01) return;
    one.busy = true;
    const viewport = one.page.getViewport({ scale }), canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [Math.round(viewport.width), Math.round(viewport.height)];
    canvas.setAttribute('aria-hidden', 'true');
    try {
      await one.page.render({ canvas, viewport }).promise;
      one.drawn = scale;
      one.sheet.querySelector('canvas')?.remove();
      one.sheet.prepend(canvas);
      if (!one.written) await write(one);
    } finally { one.busy = false; }
    // The size may have changed meanwhile
    if (one.sheet.clientWidth && Math.abs(one.sheet.clientWidth - wide) > 1) await draw(one);
  };

  // The first page now, the others when they come near
  const near = new Set<Element>([sheets[0].sheet]);
  const of = (element: Element) => sheets.find(({ sheet }) => sheet === element)!;
  await draw(sheets[0]);
  const watch = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) {
      const one = of(target);
      if (isIntersecting) { near.add(target); draw(one).catch(() => {}); continue; }
      near.delete(target);
      // A long document would fill a phone's memory. Pages out of reach are drawn again when they return
      if (sheets.length > 3 && !one.busy && view.clientWidth) { one.sheet.querySelector('canvas')?.remove(); one.drawn = 0; }
    }
  }, { root: view, rootMargin: '60%' });
  let waiting = 0;
  const resized = new ResizeObserver(() => {
    for (const one of sheets) one.sheet.style.setProperty('--total-scale-factor', String(one.sheet.clientWidth / one.size.width));
    clearTimeout(waiting);
    waiting = window.setTimeout(() => { for (const one of near) draw(of(one)).catch(() => {}); }, 160);
  });
  for (const { sheet } of sheets) { watch.observe(sheet); resized.observe(sheet); }
};
