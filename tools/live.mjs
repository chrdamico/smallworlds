// Opens the published page like a phone would, starts each world and presses a few buttons.
import { chromium } from 'playwright';
const url = process.argv[2] || 'https://chrdamico.github.io/smallworlds/', b = await chromium.launch({ channel: 'chrome' }), errs = [];
for (let i = 0; i < 20; i++) { if ((await fetch(url)).ok) break; await new Promise((r) => setTimeout(r, 3000)); }
await Promise.all([0, 1, 2].map(async (i) => { const p = await (await b.newContext({ viewport: { width: 390, height: 760 }, isMobile: true, hasTouch: true })).newPage(); p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url); await p.waitForSelector('.world', { timeout: 15000 }); await p.locator('.world').nth(i).tap(); await p.waitForSelector('.taps button'); for (let k = 0; k < 12; k++) await p.locator('.taps button').first().tap(); await p.waitForTimeout(500);
  const before = await p.locator('.stock b').first().textContent(); await p.reload(); await p.waitForSelector('.world'); const st = await p.locator('.world .st').nth(i).textContent(); console.log(i, 'first stock', before, '| after reload:', st); if (!st.startsWith('Continue')) errs.push('save lost ' + i); }));
await b.close(); console.log(errs.length ? errs.join('\n') : 'live page ok'); process.exit(errs.length ? 1 : 0);
