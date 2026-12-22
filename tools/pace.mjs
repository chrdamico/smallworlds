// How a world unfolds: what is new per 3 minutes, on every path. node tools/pace.mjs <world> [seeds] ["w.x=…"]
import { byId } from '../public/js/worlds/index.js'; import { play } from './bot.mjs';
const [, , id, seeds = '1,2', code] = process.argv, w = byId[id]; if (code) new Function('w', code)(w);
for (const path of w.paths ? Object.keys(w.paths.ways) : [undefined]) for (const seed of seeds.split(',').map(Number)) {
  const r = play(w, 'sensible', { seed, maxMin: 120, over: path ? { path } : {} }), ev = [...r.reveals.map(([t, k]) => [t, '+' + String(k).replace(/^(thing|idea|tap|place)\./, (m) => (m === 'idea.' ? '?' : ''))]), ...r.ideas.map(([t, k]) => [t, '!' + k])].sort((a, b) => a[0] - b[0]);
  console.log(`\n${path || ''} ${seed}: ${(r.time / 60).toFixed(1)} min`); for (let a = 0; a < Math.min(7200, r.time); a += 180) { const x = ev.filter((e) => e[0] >= a && e[0] < a + 180 && !e[1].startsWith('+?')); console.log(String(a / 60).padStart(3), String(x.length).padStart(2), x.map((e) => e[1]).join(' ').slice(0, 170)); }
}
