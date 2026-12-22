// node tools/playtest.mjs [world] [--trace=60 [--style=sensible]]   How does a world play? All runs go in parallel.
import { WORLDS } from '../public/js/worlds/index.js';
import { play, short } from './bot.mjs';
import { runAll } from './pool.mjs';
const arg = process.argv.slice(2), only = arg.find((a) => !a.startsWith('-')), opt = (n) => (arg.find((a) => a.startsWith(`--${n}=`)) || '').split('=')[1];
const m = (s) => (s === Infinity ? 'never' : (s / 60).toFixed(1) + 'm');
const worlds = WORLDS.filter((w) => !only || w.id === only);
if (opt('trace')) { for (const w of worlds) play(w, opt('style') || 'sensible', { trace: +opt('trace'), maxMin: +(opt('max') || 60) }); process.exit(); }
const styles = ['careless', 'sensible', 'expert'], seeds = [1, 2, 3], jobs = [];
for (const w of worlds) for (const style of styles) for (const seed of seeds) jobs.push({ world: w.id, style, opts: { seed } });
const res = await runAll(jobs); let i = 0;
for (const w of worlds) {
  console.log(`\n== ${w.name}  (aim ${w.minutes}m, pars ${w.pars})`);
  for (const st of styles) {
    const runs = seeds.map(() => res[i++]), r = runs[1];
    const b = r.buys, gaps = b.slice(1).map((x, i) => [x - b[i], b[i]]).sort((a, c) => c[0] - a[0]);
    const news = [...r.reveals.map((x) => x[0]), ...r.ideas.map((x) => x[0])].sort((a, b) => a - b), ng = news.slice(1).map((x, i) => [x - news[i], news[i]]).sort((a, c) => c[0] - a[0]);
    const o = r.options.map((x) => x[1]);
    console.log(`${st.padEnd(9)} ${runs.map((x) => m(x.time)).join(' ')} | longest no-buy ${gaps.slice(0, 3).map((x) => x[0].toFixed(0) + 's@' + m(x[1])).join(' ')} | nothing new ${ng.slice(0, 3).map((x) => x[0].toFixed(0) + 's@' + m(x[1])).join(' ')} | options avg ${(o.reduce((a, b) => a + b, 0) / o.length).toFixed(1)}, none ${((100 * o.filter((x) => !x).length) / o.length).toFixed(0)}%`);
    if (st === 'sensible') {
      console.log('  ideas: ' + r.ideas.map((x) => `${x[1]}@${(x[0] / 60).toFixed(1)}`).join(' '));
      console.log('  owned: ' + Object.keys(w.things).filter((k) => r.a[k]).map((k) => k + ' ' + short(r.a[k])).join(', '));
      console.log('  never bought: ' + Object.keys(w.things).filter((k) => w.things[k].buy && !r.bought[k]).join(', ') + ' | ideas unused: ' + Object.keys(w.ideas).filter((k) => !r.up[k]).join(', '));
    }
  }
}
process.exit();
