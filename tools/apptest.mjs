// Installs an old version, plays, publishes a new one, updates, goes offline, moves the save. All against a throwaway server.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
const pub = new URL('../public', import.meta.url).pathname, tmp = mkdtempSync(join(tmpdir(), 'sw-')), stamp = new URL('./stamp.mjs', import.meta.url).pathname;
const mk = (v) => { const d = join(tmp, v); cpSync(pub, d, { recursive: true }); execFileSync('node', [stamp, v, v, d]); return d; }; mk('v1'); mk('v2');
execFileSync('sh', ['-c', `mkdir ${tmp}/v0 && git archive bb3f596 public | tar -x -C ${tmp}/v0 --strip-components 1 && sed -i.b "s/location.protocol === 'https:'/true/" ${tmp}/v0/js/app.js`], { cwd: join(pub, '..') });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const b = await chromium.launch({ channel: 'chrome' }), ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
async function flow(from) {
  let cur = from; const srv = createServer((q, r) => { try { const p = q.url.split('?')[0], f = join(tmp, cur, p === '/' ? 'index.html' : p), d = readFileSync(f); r.writeHead(200, { 'content-type': mime[extname(f)] || 'text/plain', 'cache-control': 'max-age=600' }); r.end(d); } catch { r.writeHead(404); r.end(); } });
  await new Promise((r) => srv.listen(0, r)); const url = `http://127.0.0.1:${srv.address().port}/?sw`, ctx = await b.newContext({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true }), p = await ctx.newPage(), n = (m) => `[${from}] ${m}`; p.on('pageerror', (e) => ok(false, n(e.message)));
  await p.goto(url); await p.waitForFunction(() => navigator.serviceWorker.controller); await p.locator('.world').first().tap(); for (let i = 0; i < 30; i++) await p.locator('.taps button').first().tap(); await p.waitForTimeout(300); const crumbs = +(await p.locator('.stock b').first().textContent()); ok(crumbs >= 25, n(`played, ${crumbs} crumbs`));
  if (from === 'v0') { await p.locator('.corner.l').tap(); cur = 'v2'; await p.reload(); await p.waitForFunction(() => document.body.innerText.includes('v2'), null, { timeout: 15000 }); await p.locator('#app-row .main', { hasText: 'Update' }).tap({ timeout: 15000 }); await p.waitForFunction(() => document.querySelector('#toast')?.textContent === 'Updated', null, { timeout: 15000 }); ok(true, n('moves from the first published version to this one')); }
  else { cur = 'v2'; await p.locator('.corner.l').tap(); await p.locator('#set').tap(); await p.locator('#chk').tap(); await p.locator('#chk', { hasText: 'Update to' }).waitFor({ timeout: 15000 }); ok(true, n('found the new version')); await p.locator('#sheet').tap({ position: { x: 100, y: 20 } });
    await p.locator('.world').first().tap(); ok(await p.locator('.fresh').count(), n('dot on the menu during play')); ok((await p.evaluate(async () => (await import('./js/version.js')).VERSION)) === 'v1', n('nothing changed mid-game')); await p.locator('.corner.r').tap(); await p.locator('#u').tap(); await p.waitForFunction(() => document.querySelector('#toast')?.textContent === 'Updated', null, { timeout: 15000 }); ok(await p.locator('.taps').count(), n('back in the same world after the update')); ok(+(await p.locator('.stock b').first().textContent()) >= crumbs, n('crumbs kept')); await p.locator('.corner.l').tap(); }
  ok((await p.locator('.hub').innerText()).includes('v2'), n('runs the new version')); ok((await p.locator('.world .st').first().textContent()).startsWith('Continue'), n('world still in progress'));
  await p.locator('#set').tap(); await p.waitForTimeout(300); if (from === 'v1') await p.screenshot({ path: join(pub, '../shots/x-app.png') }); await p.locator('#chk').tap(); await p.locator('#chk', { hasText: 'latest' }).waitFor({ timeout: 8000 }); ok((await p.locator('#off').textContent()).startsWith('Ready'), n('says it is ready offline')); await p.locator('#exp').tap(); const code = await p.locator('#area textarea').inputValue();
  srv.closeAllConnections(); srv.close(); const q = await ctx.newPage(); await q.goto(url); await q.waitForSelector('.world'); await q.locator('.world').nth(1).tap(); ok(await q.locator('.taps').count(), n('starts and plays with the server gone'));
  return code;
}
const [, code] = await Promise.all([flow('v0'), flow('v1')]);
const s2 = createServer((q, r) => { try { const p = q.url.split('?')[0], f = join(tmp, 'v2', p === '/' ? 'index.html' : p); const d = readFileSync(f); r.writeHead(200, { 'content-type': mime[extname(f)] || 'text/plain' }); r.end(d); } catch { r.writeHead(404); r.end(); } }); await new Promise((r) => s2.listen(0, r));
const f = await (await b.newContext({ viewport: { width: 390, height: 760 } })).newPage(); await f.goto(`http://127.0.0.1:${s2.address().port}/`); await f.click('#set'); await f.click('#imp'); await f.fill('#area textarea', code); await f.click('#ok'); ok((await f.locator('.world .st').first().textContent()).startsWith('Continue'), 'backup code restores on another device'); await f.screenshot({ path: join(pub, '../shots/x-shelf.png') });
await b.close(); s2.closeAllConnections(); s2.close(); rmSync(tmp, { recursive: true });
