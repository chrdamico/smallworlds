import { parentPort } from 'node:worker_threads';
import { byId } from '../public/js/worlds/index.js';
import { perkEffects } from '../public/js/perks.js';
import { play } from './bot.mjs';
parentPort.on('message', ({ id, job }) => {
  const w = byId[job.world], o = { ...job.opts }; if (job.perks) o.perks = perkEffects(job.perks, w);
  const r = play(w, job.style, o), a = r.g.s.a;
  parentPort.postMessage({ id, r: { time: r.time, buys: r.buys, reveals: r.reveals, ideas: r.ideas, options: r.options, bought: r.bought, a, up: r.g.s.up, clicks: r.g.s.clicks } });
});
