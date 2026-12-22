// Where does a run stand at given minutes? node tools/peek.mjs rooftops sensible:1 careless:2 -- 3,8,30
import { byId } from '../public/js/worlds/index.js'; import * as E from '../public/js/engine.js'; import { play, short } from './bot.mjs';
const a = process.argv.slice(2), cut = a.indexOf('--'), id = a[0], runs = a.slice(1, cut < 0 ? undefined : cut), mins = (cut < 0 ? '5,15,30' : a[cut + 1]).split(',').map(Number);
for (const x of runs) { const [style, seed] = x.split(':'); for (const m of mins) { const g = play(byId[id], style, { seed: +seed, maxMin: m }).g;
  console.log(`${x} ${m}m ${g.s.done ? 'DONE ' : ''}` + Object.entries(g.s.a).filter((y) => y[1] > 0.5).map(([k, v]) => k + ':' + short(v) + (Math.abs(g.r.net[k] || 0) > 0.01 ? '(' + short(g.r.net[k]) + ')' : '')).join(' ') + ` | known ${Object.keys(g.s.up).length} open ${Object.keys(g.world.ideas).filter((i) => ['open', 'ready'].includes(E.ideaState(g, i))).join()}`); } }
