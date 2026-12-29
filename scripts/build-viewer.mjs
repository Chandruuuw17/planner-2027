// Builds assets/viewer.html: the offline PDF and photo viewer used on Android.
// Run `npm run build:viewer` after updating pdfjs-dist.
import { build } from 'esbuild';
import { writeFileSync } from 'node:fs';

const entry = `
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs';
import * as worker from 'pdfjs-dist/legacy/build/pdf.worker.mjs';
globalThis.pdfjsWorker = worker;
const tell = (m) => window.ReactNativeWebView?.postMessage(m);
const box = document.getElementById('pages');
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));

async function showPdf(data) {
  const pdf = await pdfjs.getDocument({ data: bytes(data), isEvalSupported: false, useWorkerFetch: false, useWasm: false }).promise;
  const first = (await pdf.getPage(1)).getViewport({ scale: 1 });
  // Only pages near the screen are drawn, so long documents stay light.
  const seen = new IntersectionObserver((list) => {
    for (const e of list) e.isIntersecting ? draw(e.target) : clear(e.target);
  }, { rootMargin: '100% 0px' });
  const clear = (el) => { el.task?.cancel(); el.task = undefined; el.replaceChildren(); };
  async function draw(el) {
    if (el.firstChild) return;
    const canvas = document.createElement('canvas');
    el.replaceChildren(canvas);
    const page = await pdf.getPage(Number(el.dataset.page));
    if (canvas.parentNode !== el) return;
    const base = page.getViewport({ scale: 1 });
    el.style.aspectRatio = base.width + '/' + base.height;
    const viewport = page.getViewport({ scale: (el.clientWidth / base.width) * Math.min(3, devicePixelRatio * 1.5) });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    el.task = page.render({ canvas, viewport });
    await el.task.promise.catch(() => {});
  }
  for (let i = 1; i <= pdf.numPages; i++) {
    const el = document.createElement('div');
    el.className = 'page';
    el.dataset.page = i;
    el.style.aspectRatio = first.width + '/' + first.height;
    box.append(el);
    seen.observe(el);
  }
}

window.show = async ({ kind, mime, data }) => {
  try {
    if (kind === 'PDF') await showPdf(data);
    else {
      const img = new Image();
      img.src = 'data:' + mime + ';base64,' + data;
      await img.decode();
      box.append(img);
    }
    tell('shown');
  } catch (e) {
    tell('failed');
  }
};
tell('ready');
`;

const out = await build({
  stdin: { contents: entry, resolveDir: process.cwd() },
  bundle: true, minify: true, write: false, format: 'iife', target: 'chrome87',
  define: { 'import.meta.url': '"about:blank"' }, logLevel: 'error',
});
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
writeFileSync('assets/viewer.html', `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=6">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data: blob:">
<style>body{margin:0;background:#E6EBE8}.page{margin:8px;background:#fff}canvas,img{display:block;width:100%}</style>
</head><body><div id="pages"></div><script>${js}</script></body></html>`);
