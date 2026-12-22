// Plays the real page in a phone-sized headless Chrome by pressing its buttons, and takes pictures on the way.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
const root = new URL('../public/', import.meta.url).pathname, out = new URL('../shots/', import.meta.url).pathname; await mkdir(out, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/json' };
const srv = createServer(async (q, r) => { try { const p = q.url.split('?')[0]; const f = join(root, p === '/' ? 'index.html' : p); const d = await readFile(f); r.writeHead(200, { 'content-type': mime[extname(f)] || 'text/plain' }); r.end(d); } catch { r.writeHead(404); r.end(); } }).listen(0);
const url = `http://127.0.0.1:${srv.address().port}/?dev`;
const br = await chromium.launch({ channel: 'chrome', headless: true });
const marks = (process.argv[2] || '20,120,420,900').split(',').map(Number), errs = [], only = process.argv[3]?.split(',');
await Promise.all(['rooftops', 'dough', 'underhill', 'tortoise', 'weather', 'planet', 'train'].filter((x) => !only || only.includes(x) || x === 'rooftops').map(async (id) => {
  const ctx = await br.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }), p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on('pageerror', (e) => errs.push(id + ': ' + e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(id + ': ' + m.text()));
  await p.goto(url); await p.waitForSelector('.world'); if (id === 'rooftops') await p.screenshot({ path: out + 'hub.png' });
  await p.evaluate((i) => __sw.start(i), id); await p.waitForTimeout(400); await p.screenshot({ path: out + id + '-0.png' });
  for (const m of marks) {
    // press what a person would: ideas first, then the cards, through the DOM buttons
    await p.evaluate(async (m) => {
      const s = window.__sw, press = (b) => { b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); };
      const tab = (n) => { const t = [...document.querySelectorAll('.tabs button')]; if (t[n]) t[n].click(); }; let i = 0;
      while (s.g && !s.g.s.done && s.g.s.t < m) {
        for (let k = 0; k < 12; k++) s.E.step(s.g, 0.1); s.refresh(); i++;
        tab(1); s.refresh(); const id = document.querySelector('.idea .buy:not(.no)'); if (id) id.click(); tab(2); s.refresh(); const gl = document.querySelector('.goal .buy:not(.no)'); if (gl) gl.click(); tab(0); s.refresh();
        if (s.g.s.t < 200) document.querySelectorAll('.taps button').forEach((b) => { for (let k = 0; k < 4; k++) press(b); });
        if (s.g.s.ring) s.E.fields(s.g).forEach((f, q) => { const o = s.E.landsOpen(s.g); if (!f.l) s.E.setLand(s.g, q, o[(q * 3 + 1) % o.length]); });
        const bs = [...document.querySelectorAll('.card .buy:not(.no), .step button:last-child:not(.no)')]; if (bs.length) press(bs[(i * 7) % bs.length]);
        if (i % 40 === 0) document.querySelectorAll('.step button:first-child:not(.no)').forEach((b) => press(b));
        if (i % 50 === 0) await new Promise((r) => setTimeout(r, 0));
      }
      document.querySelectorAll('.amt button')[m > 300 ? 1 : 0].click();
    }, m);
    await p.waitForTimeout(900); await p.screenshot({ path: `${out}${id}-${m}.png` });
    if (m >= 300) { await p.evaluate(() => document.querySelectorAll('.tabs button')[1]?.click()); await p.waitForTimeout(250); await p.screenshot({ path: `${out}${id}-${m}-ideas.png` }); await p.evaluate(() => document.querySelector('.tabs .slim')?.click()); await p.waitForTimeout(400); await p.screenshot({ path: `${out}${id}-${m}-map.png` }); if (await p.$('.map')) { const b = await p.locator('.map').boundingBox(); await p.mouse.click(b.x + b.width / 2, b.y + 74); await p.waitForTimeout(300); await p.screenshot({ path: `${out}${id}-${m}-follow.png` }); } await p.evaluate(() => document.querySelectorAll('.tabs button')[0].click()); }
    if (m >= 300 && id === 'planet') { await p.evaluate(() => [...document.querySelectorAll('.tabs button')].find((b) => b.textContent.startsWith('Planet')).click()); await p.waitForTimeout(300); await p.screenshot({ path: `${out}${id}-${m}-map.png` }); await p.evaluate(() => document.querySelectorAll('.tabs button')[0].click()); }
    const wide = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('.list,.stock')].some((e) => e.scrollWidth > e.clientWidth + 1)); if (wide) errs.push(`${id}@${m}: wider than the screen`);
  }
  if (id === 'rooftops') { // the end, the shelf afterwards, and a detail sheet
    await p.evaluate(() => document.querySelectorAll('.card .info')[1].click()); await p.waitForTimeout(300); await p.screenshot({ path: out + 'x-detail.png' }); await p.evaluate(() => document.querySelector('#sheet').click());
    await p.click('.corner.r'); await p.click('#a'); await p.waitForTimeout(200); await p.screenshot({ path: out + 'x-feedback.png' }); await p.evaluate(() => document.querySelector('#sheet').click());
    await p.evaluate(() => { const g = __sw.g; g.s.shown.goal = 1; for (const r in g.world.goal.needs) g.s.a[r] = g.world.goal.needs[r] * 1.1; __sw.refresh(); [...document.querySelectorAll('.tabs button')][2].click(); }); await p.waitForTimeout(300); await p.screenshot({ path: out + 'x-goal.png' });
    for (let i = 0; i < 5; i++) await p.click('.goal .buy'); await p.waitForTimeout(500); await p.screenshot({ path: out + 'x-end.png' }); await p.click('#sheet .main'); await p.waitForTimeout(200); await p.screenshot({ path: out + 'x-hub.png' });
    await p.reload(); await p.waitForSelector('.world'); if (!(await p.textContent('.world .st')).includes('★') || !(await p.$('.spk'))) errs.push('finished world was not remembered'); }
}));
// the maps side by side
const mm = marks.filter((m) => m >= 300).pop(); if (mm && !only) { const p = await br.newPage({ viewport: { width: 2000, height: 770 } }), names = ['rooftops', 'dough', 'underhill', 'tortoise', 'weather', 'planet'].filter((x) => !only || only.includes(x) || x === 'rooftops').map((i) => `${i}-${mm}-map`).concat(`tortoise-${mm}-follow`); await p.setContent(`<body style="margin:0;background:#888;white-space:nowrap;font-size:0">${(await Promise.all(names.map(async (n) => `<img width=390 style="margin:5px" src="data:image/png;base64,${(await readFile(out + n + '.png')).toString('base64')}">`))).join('')}</body>`); await p.screenshot({ path: out + 'sheet-maps.png' }); }
// one sheet per world, to look at everything at once
await Promise.all(['rooftops', 'dough', 'underhill', 'tortoise', 'weather', 'planet', 'train', 'x'].filter((x) => !only || x === 'x' || x === 'rooftops' || only.includes(x)).map(async (id) => { const names = id === 'x' ? ['x-detail', 'x-feedback', 'x-goal', 'x-end', 'x-hub'] : [id === 'rooftops' ? 'hub' : id + '-0', ...marks.flatMap((m) => (m >= 300 ? [`${id}-${m}`, `${id}-${m}-ideas`, `${id}-${m}-map`] : [`${id}-${m}`]))], p = await br.newPage({ viewport: { width: names.length * 400, height: 770 } });
  const im = await Promise.all(names.map(async (n) => `<img width=390 style="margin:5px" src="data:image/png;base64,${(await readFile(out + n + '.png')).toString('base64')}">`)); await p.setContent(`<body style="margin:0;background:#888;white-space:nowrap;font-size:0">${im.join('')}</body>`); await p.screenshot({ path: `${out}sheet-${id}.png` }); }));
await br.close(); srv.close(); console.log(errs.length ? [...new Set(errs)].join('\n') : 'no page errors');
