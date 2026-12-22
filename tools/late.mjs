// Pictures of the middle and the end: bots play to a minute, the real page opens that save. node tools/late.mjs <world> "22,40" [width] [height] [tab]
import { chromium } from 'playwright'; import { createServer } from 'node:http'; import { readFile, mkdir } from 'node:fs/promises'; import { extname, join } from 'node:path';
import { byId } from '../public/js/worlds/index.js'; import { play } from './bot.mjs';
const [, , id = 'train', mins = '22,40', W = 390, H = 760, tab = 0] = process.argv, w = byId[id], root = new URL('../public/', import.meta.url).pathname, out = new URL('../shots/', import.meta.url).pathname; await mkdir(out, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/json' };
const srv = createServer(async (q, r) => { try { const p = q.url.split('?')[0], f = join(root, p === '/' ? 'index.html' : p); const d = await readFile(f); r.writeHead(200, { 'content-type': mime[extname(f)] || 'text/plain' }); r.end(d); } catch { r.writeHead(404); r.end(); } }).listen(0);
const br = await chromium.launch({ channel: 'chrome', headless: true }), names = [], errs = [];
for (const path of w.paths ? Object.keys(w.paths.ways) : [undefined]) for (const m of mins.split(',').map(Number)) {
  const s = play(w, 'sensible', { seed: 2, maxMin: m, over: path ? { path } : {} }).g.s; s.done = false; s.pathSeen = 1;
  const ctx = await br.newContext({ viewport: { width: +W, height: +H }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await ctx.newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/?dev`); await p.waitForSelector('.world');
  await p.evaluate(([i, s]) => { __sw.start(i); const g = __sw.g; for (const k in g.s) delete g.s[k]; Object.assign(g.s, s); __sw.E.rebuild(g); __sw.E.step(g, 0.1); __sw.refresh(); }, [id, s]); await p.waitForTimeout(4600);
  if (+tab) await p.evaluate((n) => document.querySelectorAll('.tabs button')[n]?.click(), +tab); await p.waitForTimeout(500);
  const bad = await p.evaluate(() => [...document.querySelectorAll('.road button *, .meter, .meter *, .stock small, .tabs button, .buy *')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => `${e.parentElement.className}/${e.className || e.tagName}: ${e.textContent.slice(0, 40)}`)); const list = await p.evaluate(() => Math.round(document.querySelector('.list').clientHeight)); if (list < 170) errs.push(`${path}@${m}: only ${list}px left to play in`); if (bad.length) errs.push(`${path}@${m}: cut off`); console.log(path, m, 'list', list, 'cut off:', [...new Set(bad)].join(' ; ') || 'none');
  const f = `${out}late-${path}-${m}.png`; names.push(f); await p.screenshot({ path: f }); await ctx.close();
}
const q = await br.newPage({ viewport: { width: names.length * (+W + 10), height: +H + 10 } }); await q.setContent(`<body style="margin:0;background:#888;white-space:nowrap;font-size:0">${(await Promise.all(names.map(async (f) => `<img width=${W} style="margin:5px" src="data:image/png;base64,${(await readFile(f)).toString('base64')}">`))).join('')}</body>`); await q.screenshot({ path: `${out}sheet-late-${id}-${W}-${tab}.png` });
console.log(errs.length ? errs : 'late screens ok'); process.exitCode = errs.length ? 1 : 0; await br.close(); srv.close();
