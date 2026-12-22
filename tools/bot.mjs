// Playtest bots. They see only what a player sees (revealed things) and act at human speed.
import * as E from '../public/js/engine.js';

export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const STYLES = {
  // presses things that light up, no plan
  careless: { act: 2.5, plan: false, hold: 0.1, tapFor: 60, theta: 0 },
  // reads the cards, saves up for ideas, notices bottlenecks
  sensible: { act: 1.3, plan: true, hold: 0.35, tapFor: 240, theta: 1, horizon: 60 },
  // knows the game
  expert: { act: 0.6, plan: true, hold: 0.5, tapFor: 600, theta: 1, horizon: 60 },
};

const visible = (g) => Object.keys(g.world.things).filter((k) => E.shown(g, 'thing.' + k));

function targets(g) {
  const out = [];
  for (const id in g.world.ideas) { const st = E.ideaState(g, id); if (st === 'open' || st === 'ready') out.push({ type: 'idea', id, cost: E.ideaCost(g, id), w: 1 }); }
  for (const k of visible(g)) { const th = g.world.things[k]; if (th.buy && !g.s.bought[k] && !th.crewPool) out.push({ type: 'first', id: k, cost: E.costOf(g, k, 1), w: 1.5 }); }
  if (E.shown(g, 'goal')) for (const r in g.world.goal.needs) if (!g.s.goal[r]) out.push({ type: 'goal', id: r, cost: { [r]: E.goalNeed(g, r) }, w: 0.6 });
  // curiosity: what does more of this do?
  for (const k of visible(g)) { const th = g.world.things[k]; if (th.pool) for (const r in th.make || {}) out.push({ type: 'curious', id: r, cost: { [r]: E.have(g, r) * 1.25 + 10 }, w: 0.3 }); }
  // no clear goal yet: more of everything I can already see
  for (const k of visible(g)) { const th = g.world.things[k]; if (th.buy && g.s.bought[k]) out.push({ type: 'more', id: k, cost: E.costOf(g, k, Math.max(1, Math.ceil(E.count(g, k) * 0.25))), w: 0.25 }); }
  return out;
}
// how much each extra unit per second of a resource is worth, in seconds saved
function values(g, tg) {
  const V = {};
  const list = tg.map((t) => ({ t, e: E.eta(g, t.cost) })).sort((a, b) => a.e - b.e).slice(0, 7);
  for (const { t } of list) for (const [r, c] of Object.entries(t.cost)) {
    const miss = c - E.have(g, r); if (miss <= 0) continue;
    const rate = Math.max(g.r.net[r], 0) + 0.02 * c ** 0.5 / 10;
    V[r] = (V[r] || 0) + t.w * Math.min(3600, miss / rate) / rate;
  }
  for (const r of visible(g)) if (g.world.things[r].kind === 'stuff') V[r] = (V[r] || 0) + 6 / (Math.max(0, g.r.prod[r] || 0) + 0.5);
  // goods are money, if the shop can sell them
  if (g.world.market && E.marketOpen(g)) { const M = g.world.market; let flow = 0; for (const k of E.goodsOpen(g)) flow += Math.max(0, g.r.net[k] + (g.r.sold[k]?.x || 0)) + E.have(g, k) / 60; const tight = E.sellCap(g, g.r.ph) > flow * 0.8; g._sell = tight ? 0.15 : 1; for (const k of E.goodsOpen(g)) V[k] = (V[k] || 0) + (tight ? 0.7 : 0.15) * (E.priceOf(g, k) / (g.s.mk.p[k] || 1)) * ((V[M.coin] || 0) + (V[M.mail] || 0) * 0.05); }
  // things that make something by being there, and the menu some paths live by
  for (const [k, o] of Object.entries(g.m.makes)) for (const r in o) V[k] = (V[k] || 0) + o[r] * E.tempo(g) * 60 * (V[r] || 0);
  const mt = E.meter(g); if (mt?.M.menu && mt.v < 0.95) V[mt.low] = (V[mt.low] || 0) * 2 + (g.r.prod.coin || 1) * (V.coin || 0) / Math.max(1, g.r.prod[mt.low] || 1);
  // inputs of wanted producers are wanted too
  for (let i = 0; i < 2; i++) for (const k of visible(g)) {
    const th = g.world.things[k]; if (!th.eat || !th.make) continue;
    let v = 0; for (const r in th.make) v += (V[r] || 0) * E.outOf(g, k, r, g.r.mul[k] ?? 1);
    for (const r in th.eat) if ((g.r.thr[k] ?? 1) < 0.98 || !E.have(g, k)) V[r] = Math.max(V[r] || 0, (v / th.eat[r]) * 0.5);
  }
  for (const k of visible(g)) { const gr = g.world.things[k].grow; if (gr) for (const r in gr.eats) if ((g.r.thr[k] ?? 1) < 0.98 || g.r.net[r] < 0) V[r] = Math.max(V[r] || 0, (V[k] || 0) / gr.eats[r]); }
  return V;
}
function avgMul(g, k) { // over the whole day, not just now
  const ph = g.r.ph; if (!ph) return g.r.mul[k] ?? 1;
  if (g.world.road) { const R = g.world.road.places, ks = Object.keys(R).filter((p) => E.meets(g, R[p].show)); return ks.reduce((s, p) => s + E.unitMul(g, k, { ...R[p], id: p }), 0) / ks.length; }
  const c = g.world.clock.phases; let s = 0, L = 0;
  for (const p of c) { const len = p.len * (g.m.phaseLen[p.id] ?? 1); s += E.unitMul(g, k, p) * len; L += len; }
  return s / L;
}
function unitValue(g, k, V, H, depth = 0) {
  const th = g.world.things[k]; let v = 0; const m = avgMul(g, k);
  for (const r in th.make || {}) {
    const o = E.outOf(g, k, r, m);
    v += o * (V[r] || 0);
    if (g.world.things[r].make && depth < 1) v += o * H * unitValue(g, r, V, H, depth + 1);
  }
  for (const r in th.eat || {}) if (!(E.have(g, r) > 0.55 * E.capOf(g, r)) && !(E.have(g, r) > 200 * th.eat[r] * (E.have(g, k) + 5) && g.r.net[r] >= 0)) v -= th.eat[r] * (g.m.eat[k] ?? 1) * (V[r] || 0) * 0.6;
  // an ingredient is worth what it can become
  if (depth < 1 && th.buy) for (const x of visible(g)) { const f = g.world.things[x].buy?.[k]?.flat; if (!f || E.have(g, k) >= f * 3 + 2) continue; let ok = true; const c = E.costOf(g, x, 1); for (const r in c) if (r !== k && E.have(g, r) < c[r]) ok = false; if (ok) v += (0.7 * Math.max(0, unitValue(g, x, V, H, 1))) / f; }
  if (th.sell) { const c = E.goodsOpen(g).reduce((s, k) => Math.max(s, E.have(g, k) > 5 ? E.priceOf(g, k) : 0), 0.5); v += th.sell * E.tempo(g) * m * c * (V[g.world.market.coin] || 0) * (g._sell ?? 1); }
  if (th.boost && depth < 1) for (const t in g.world.things) { const T = g.world.things[t]; if (t !== k && (th.boost.to.includes(t) || th.boost.to.includes(T.kind))) v += th.boost.amt * E.have(g, t) * unitValue(g, t, V, H, 1) / (1 + th.boost.amt * E.have(g, k)); }
  const S = g.world.space;
  if (S?.per[k] && depth < 1) { const sp = E.space(g); if (sp.free < sp.room * 0.15) { let bv = 0; for (const b in g.world.things) if (E.spaceUse(g, b) && E.shown(g, 'thing.' + b)) bv = Math.max(bv, unitValue(g, b, V, H, 1)); v += S.per[k] * (g.m.cap.space ?? 1) * bv; } }
  for (const r in g.world.things) { const c = g.world.things[r].cap; if (c?.per?.[k]) { const gr = g.world.things[r].grow; v += (c.per[k] * (g.m.cap[r] ?? 1) * gr.rate * (g.m.grow[r] ?? 1) / 4) * ((V[r] || 0) + 1e-9); } }
  return v;
}

function crewPlan(g, st, tg) {
  const T = g.world.things, pool = Object.keys(T).find((k) => T[k].crewPool); if (!pool) return;
  const jobs = visible(g).filter((k) => T[k].pool), N = Math.floor(E.headcount(g, pool)); if (!N) return;
  const per = (k, r) => E.outOf(g, k, r, g.r.mul[k] ?? 1);
  const plan = Object.fromEntries(jobs.map((j) => [j, 0])); let left = N;
  const put = (j, n) => { n = Math.max(0, Math.min(left, Math.ceil(n))); plan[j] += n; left -= n; };
  const best = (r) => jobs.filter((j) => T[j].make?.[r]).sort((a, b) => per(b, r) - per(a, r))[0];
  const eats = N * T[pool].eat.root * (g.m.eat[pool] ?? 1);
  put('forager', Math.min(N * 0.8, (eats * (E.have(g, 'root') < eats * 20 ? 1.4 : 1.05)) / Math.max(1e-6, per('forager', 'root'))));
  if (g.world.gauge && E.gaugeOn(g) && jobs.includes('stoker')) {
    const G = g.world.gauge; let dem = G.base; for (const [k, v] of Object.entries(G.demand)) dem += v * E.count(g, k);
    const other = (G.supply.boiler || 0) * E.have(g, 'boiler') * (g.m.mul.boiler ?? 1);
    put('stoker', Math.max(0, (dem * 1.08 - other)) / (g.m.mul.stoker ?? 1));
  }
  const coalUse = plan.stoker * 0.25 + 0 + (T.boiler ? E.have(g, 'boiler') * 1.5 : 0) + (T.drill ? E.have(g, 'drill') * 3 : 0);
  if (coalUse && jobs.includes('coaler') && E.have(g, 'coal') < 60 * coalUse + 20) put('coaler', (coalUse * 1.2) / per('coaler', 'coal'));
  // pick the target that takes the fewest mole-seconds, then split people so everything arrives together
  const W = tg.map((t) => {
    let need = {}, sum = 0;
    for (const [r, c] of Object.entries(t.cost)) { const miss = c - E.have(g, r); if (miss <= 0) continue; const j = best(r); if (!j) { return { t, sum: Infinity }; } const w = miss / per(j, r); need[j] = Math.max(need[j] || 0, w); sum += w;
      if (j === 'smith') { need.orer = (need.orer || 0) + (Math.max(0, miss / 0.4 - E.have(g, 'ore'))) / per('orer', 'ore'); need.coaler = (need.coaler || 0) + miss * 1.25 / per('coaler', 'coal'); } }
    return { t, need, sum: sum / t.w };
  }).filter((x) => x.sum > 0 && x.sum < Infinity).sort((a, b) => a.sum - b.sum).slice(0, st.plan ? 2 : 3);
  // growing the crew is a target too
  const mc = E.costOf(g, pool, Math.max(1, Math.round(N * 0.05)));
  W.push({ need: { forager: Math.max(0, mc.root) / Math.max(1e-6, per('forager', 'root')) }, sum: 1 });
  // curiosity: one mole on everything that has not shown its worth yet
  for (const j of jobs) if (!plan[j] && T[j].make && Object.keys(T[j].make).some((r) => (g.s.seen[r] || 0) < 60)) put(j, 1);
  const free = left, shares = {}; let tot = 0;
  W.forEach((x, i) => { const s = Object.values(x.need).reduce((a, b) => a + b, 0) || 1; const wt = [0.55, 0.25, 0.2][i] ?? 0.2; for (const [j, v] of Object.entries(x.need)) { shares[j] = (shares[j] || 0) + (wt * v) / s; tot += (wt * v) / s; } });
  for (const [j, v] of Object.entries(shares).sort((a, b) => a[1] - b[1])) if (v / tot > 0.02) put(j, Math.max(1, Math.round((free * v) / tot)));
  if (left) put('digger', left);
  for (const j of jobs) { const d = plan[j] - E.have(g, j); if (d < 0) E.assign(g, j, d); }
  for (const j of jobs) { const d = plan[j] - E.have(g, j); if (d > 0) E.assign(g, j, d); }
}

// which road? the one where what I have makes most of what I need
function pickRoad(g, st, R) {
  const r = g.s.road; if (r.pick || !r.next.length) return;
  if (st.road === 'random' || (!st.plan && !st.road)) { r.pick = r.next[Math.floor(R() * r.next.length)]; return; }
  // how much of what I still miss does a stop there bring?
  const tg = targets(g).map((t) => [t, E.eta(g, t.cost)]).sort((a, b) => a[1] - b[1]).slice(0, 10).map((x) => x[0]); let best = null, bv = -1;
  for (const p of r.next) {
    const ph = E.place(g, p), len = E.placeLen(g, p), gain = {}; let v = 0;
    for (const k of visible(g)) { const th = g.world.things[k], n = E.have(g, k); if (!n) continue; for (const res in th.make || {}) gain[res] = (gain[res] || 0) + n * E.outOf(g, k, res, E.unitMul(g, k, ph)) * len * (th.eat ? g.r.thr[k] ?? 1 : 1); }
    if (g.world.market && E.marketOpen(g)) { const M = g.world.market, c = E.sellCap(g, ph) * len, l = E.goodsOpen(g).map((k) => { const n = Math.min(c, E.have(g, k) + (gain[k] || 0)); return [n * E.wantAt(g, k, p) * M.goods[k].price * 0.6, n * M.goods[k].mail]; }).sort((a, b) => b[0] - a[0]).slice(0, E.windows(g)); for (const [a, b] of l) { gain[M.coin] = (gain[M.coin] || 0) + a; gain[M.mail] = (gain[M.mail] || 0) + b; } }
    for (const t of tg) for (const [res, c] of Object.entries(t.cost)) { const miss = c - E.have(g, res); if (miss > 0) v += (t.w * Math.min(1, (gain[res] || 0) / miss)) / Object.keys(t.cost).length; }
    for (const x of r.on || []) if (x.to === p) { let u = 0; for (const t of tg) if (t.cost[x.k]) { const miss = t.cost[x.k] - E.have(g, x.k); if (miss > 0) u += (t.w * Math.min(1, E.fare(g, x) / miss)) / Object.keys(t.cost).length; } v += u + 0.15; }
    v /= len ** 0.5; if (!r.seen?.[p]) v *= 1.3; if (v > bv) { bv = v; best = p; }
  }
  E.steer(g, best);
}
// what goes in the window? what earns most right now, keeping back what the next ideas need
function pickGoods(g, st, R, tg) {
  const open = E.goodsOpen(g); if (!E.marketOpen(g) || !open.length) return;
  if (!st.plan || st.window === 'random') return void (R() < 0.12 && E.putInWindow(g, open[Math.floor(R() * open.length)]));
  if (st.window === 'fixed') return void E.putInWindow(g, open[open.length - 1]);
  const need = {}; for (const t of tg) if (t.type === 'idea' || t.type === 'goal' || t.type === 'first') for (const r in t.cost) if (g.world.market.goods[r] && (t.cost[r] - E.have(g, r)) / Math.max(1e-6, (g.r.net[r] || 0) + (g.r.sold[r]?.x || 0)) < (t.type === 'goal' ? 200 : 400)) need[r] = Math.max(need[r] || 0, t.cost[r]);
  const c = E.sellCap(g, g.r.ph), now = E.inWindow(g), worth = (k) => Math.min(c, Math.max(0, E.have(g, k) - (need[k] || 0)) / 25) * E.priceOf(g, k) * (now.includes(k) ? 1.15 : 1);
  const best = open.slice().sort((a, b) => worth(b) - worth(a)).slice(0, E.windows(g)); const sell = best.filter((k) => worth(k) > 0); for (const k of now) if (!sell.includes(k)) E.takeOut(g, k); for (const k of sell.reverse()) if (!now.includes(k)) E.putInWindow(g, k);
}
// which field where? try every single change, keep the best one if it clearly helps
function pickLand(g, st, R, tg) {
  const ring = g.s.ring, open = E.landsOpen(g), hole = ring.findIndex((f) => !f.l);
  if (!st.plan || st.land === 'random') { if (hole >= 0) E.setLand(g, hole, open[Math.floor(R() * open.length)]); else if (R() < 0.15) E.setLand(g, Math.floor(R() * ring.length), open[Math.floor(R() * open.length)]); return; }
  const V = values(g, tg), w = {};
  for (const l of open) { w[l] = 0; for (const k of visible(g)) { const th = g.world.things[k]; if (th.land !== l) continue; const one = (g.r.mul[k] ?? 1) / E.landMul(g, l); for (const r in th.make) w[l] += (E.have(g, k) + 1) * E.outOf(g, k, r, one) * (V[r] || 0); } }
  const score = (r) => open.reduce((s, l) => s + w[l] * Math.log(E.landMul(g, l, r, true)), 0), base = score(ring); let best = null, bs = base + Math.abs(base) * 0 + Object.values(w).reduce((a, b) => a + b, 0) * (hole >= 0 ? 0 : 0.1);
  for (let i = 0; i < ring.length; i++) for (const l of open) { if (ring[i].l === l || (hole >= 0 && ring[i].l)) continue; const r = ring.slice(); r[i] = { l, a: 1 }; const s = score(r); if (s > bs) { bs = s; best = [i, l]; } }
  if (best) E.setLand(g, ...best); else if (hole >= 0) E.setLand(g, hole, open[0]);
}
// feed as richly as the flour allows
function pickFeed(g, st, R) {
  const F = g.world.feed, W = E.feedWays(g); if (!E.feedOpen(g)) return;
  if (!st.plan) return void (R() < 0.1 && E.setFeed(g, W[Math.floor(R() * W.length)]));
  const save = Math.max(0, ...targets(g).filter((t) => t.type === 'idea' && t.cost[F.food]).map((t) => t.cost[F.food])), have = Math.max(0, E.have(g, F.food) - save);
  const other = Object.entries(g.r.by[F.food] || {}).reduce((s, [k, v]) => s + (v < 0 && k !== F.thing ? -v : 0), 0);
  E.setFeed(g, W.filter((w) => { const l = (g.r.prod[F.food] || 0) - other - E.feedNeed(g, w); return l >= 0 || have / -l > 25; }).pop() || W[0]);
}
function crewRandom(g, R) {
  const T = g.world.things, pool = Object.keys(T).find((k) => T[k].crewPool), jobs = visible(g).filter((k) => T[k].pool), pick = () => jobs[Math.floor(R() * jobs.length)];
  if (R() < 0.5) { const j = pick(); E.assign(g, j, -Math.ceil(E.have(g, j) / 2)); }
  for (let i = 0; i < 3; i++) E.assign(g, pick(), Math.ceil(E.have(g, pool) / 2));
}

export function play(world, styleName, { seed = 1, maxMin = 90, perks = [], twist = null, mods = [], over = {}, trace = null, watch = null } = {}) {
  const st = { ...STYLES[styleName], ...over }, R = rng(seed), g = E.createGame(world, { perks, twist, mods, seed, fate: over.path || (world.paths && Object.keys(world.paths.ways)[seed % Object.keys(world.paths.ways).length]) });
  const log = { buys: [], reveals: [], ideas: [], options: [], bought: {}, starved: 0 };
  const dt = 0.25; let nextAct = 0, nextPlan = 0, tapAcc = 0, idle = 0, nextOpt = 5;
  while (!g.s.done && g.s.t < maxMin * 60) {
    E.step(g, dt);
    const t = g.s.t;
    if (Math.floor(t) !== Math.floor(t - dt)) idle = visible(g).some((k) => world.things[k].buy && E.maxBuy(g, k) > 0) ? 0 : idle + 1;
    if (t < st.tapFor || idle > 5 || (world.space && E.space(g).free < 1 && t < 600)) { // people tap when there is nothing else to do
      const ids = Object.keys(world.taps).filter((id) => E.tapShown(g, id));
      tapAcc += dt * (st.plan ? 5 : 3);
      while (tapAcc >= 1 && ids.length) { tapAcc--; E.tap(g, ids[Math.floor(R() * ids.length)]) || E.tap(g, ids[0]); }
    }
    if (st.plan) for (const k in world.things) if (world.things[k].grow) { const full = E.have(g, k) / E.capOf(g, k); g.s.hold[k] = full > st.hold * 1.3 + 0.1 ? 0.1 : g.s.up.marks ? Math.max(st.hold, 0.25) : st.hold; }
    if (t >= nextPlan) { nextPlan = t + (st.plan ? 4 : 15); if (Object.values(world.things).some((x) => x.crewPool)) st.plan ? crewPlan(g, st, targets(g)) : crewRandom(g, R); }
    if (st.plan) for (const id of g.m.powers) if (!E.powerWait(g, id)) { const p = E.powerOf(g, id); if (p.flip ? t > 20 && E.phase(g).left > 6 : p.go ? E.phase(g).frac > 0.4 : p.burst || p.buff ? t > 60 : p.free ? Object.keys(world.ideas).some((i) => E.ideaState(g, i) === 'open') : true) { if (p.go) pickRoad(g, st, R); E.usePower(g, id); } }
    if (world.feed && Math.floor(t / 5) !== Math.floor((t - dt) / 5)) pickFeed(g, st, R);
    if (world.market && Math.floor(t / 6) !== Math.floor((t - dt) / 6)) pickGoods(g, st, R, targets(g));
    if (world.ring && Math.floor(t / 12) !== Math.floor((t - dt) / 12)) pickLand(g, st, R, targets(g));
    if (world.road && E.phase(g).left < 4) pickRoad(g, st, R);
    if (t >= nextOpt) { nextOpt = t + 5; const c = visible(g).filter((k) => world.things[k].buy && E.maxBuy(g, k) > 0).length + Object.keys(world.ideas).filter((i) => E.ideaState(g, i) === 'ready').length; log.options.push([t, c]); }
    if (t >= nextAct) { nextAct = t + st.act * (0.7 + 0.6 * R()); act(g, st, R, log); }
    if (watch && Math.floor(t / 30) !== Math.floor((t - dt) / 30)) watch(g);
    if (trace && Math.floor(t / trace) !== Math.floor((t - dt) / trace)) console.log(`${(t / 60).toFixed(1)}m`, Object.keys(world.things).filter((k) => E.have(g, k) > 0).map((k) => `${k}:${E.fmt ? '' : ''}${short(E.have(g, k))}${Math.abs(g.r.net[k] || 0) > 0.01 ? '(' + short(g.r.net[k]) + ')' : ''}`).join(' '), world.gauge ? 'W' + (g.s.gauge.v ?? 1).toFixed(2) : '');
    for (const e of g.events) {
      if (e.type === 'reveal') log.reveals.push([t, e.key]);
      if (e.type === 'idea') { log.ideas.push([t, e.id]); log.buys.push(t); }
      if (e.type === 'buy') { log.bought[e.k] = (log.bought[e.k] || 0) + e.n; log.buys.push(t); }
      if (e.type === 'goal') log.ideas.push([t, 'GOAL ' + e.r]);
    }
    g.events.length = 0;
  }
  log.g = g; log.time = g.s.done ? g.s.t : Infinity;
  return log;
}
export const short = (x) => { const a = Math.abs(x); return a >= 1e9 ? (x / 1e9).toFixed(1) + 'B' : a >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : a >= 1e3 ? (x / 1e3).toFixed(1) + 'K' : a >= 10 ? x.toFixed(0) : x.toFixed(2); };

function act(g, st, R, log) {
  const W = g.world;
  if (E.shown(g, 'goal')) for (const r in W.goal.needs) if (E.payGoal(g, r)) return;
  const ready = Object.keys(W.ideas).filter((i) => E.ideaState(g, i) === 'ready');
  if (ready.length) return void E.buyIdea(g, ready[Math.floor(R() * ready.length)]);
  const can = visible(g).filter((k) => W.things[k].buy && E.maxBuy(g, k) > 0);
  if (!can.length && !(st.plan && W.space)) return;
  if (!st.plan) { const k = can[Math.floor(R() * can.length)], mx = E.maxBuy(g, k); return void E.buy(g, k, mx < 10 ? 1 : R() < 0.5 ? 10 : Math.ceil(mx / 2)); }
  const fresh = can.find((k) => !g.s.bought[k]); if (fresh) return void E.buy(g, fresh, 1);
  const tg = targets(g), V = values(g, tg), H = st.horizon;
  const wait = {}; for (const t of tg) if (t.type !== 'more' && t.type !== 'curious' && E.eta(g, t.cost) < (t.type === 'goal' ? 90 : 12)) for (const r in t.cost) wait[r] = Math.max(wait[r] || 0, t.cost[r]);
  // full house: swap the least useful birds for the most useful kind
  if (W.space && E.space(g).free < 1 && R() < 0.25) {
    const us = can.concat(visible(g).filter((k) => W.things[k].buy && E.noRoom(g, k) && E.canPay(g, E.costOf(g, k, 1)))).filter((k, i, a) => E.spaceUse(g, k) && a.indexOf(k) === i);
    const val = Object.fromEntries(visible(g).filter((k) => E.spaceUse(g, k)).map((k) => [k, unitValue(g, k, V, H)])), low = Object.keys(val).filter((k) => E.have(g, k) > 5).sort((a, b) => val[a] - val[b])[0], hi = us.sort((a, b) => val[b] - val[a])[0];
    if (low && hi && low !== hi && val[hi] > val[low] * 1.8) { E.dismiss(g, low, Math.ceil(E.have(g, low) * 0.1)); const m = E.maxBuy(g, hi); if (m) return void E.buy(g, hi, m); }
  }
  let best = null, bs = 0, big = null, bv = 0; // big: what helps most among things that are pocket money by now
  for (const k of can) {
    const mx = E.maxBuy(g, k); let n = mx >= 40 ? Math.ceil(mx / 3) : mx >= 10 ? Math.min(10, mx) : 1;
    const cost = E.costOf(g, k, n); let c = 1e-6, blocked = false;
    for (const [r, v] of Object.entries(cost)) {
      if (wait[r] && E.have(g, r) - v < wait[r]) blocked = true;
      const pr = W.things[r].make || W.things[r].crewPool ? n * Math.max(0, unitValue(g, r, V, H)) : v * ((V[r] || 0) / Math.max(20, H)) + v / Math.max(0.1, g.r.prod[r] || 0.1);
      c += pr;
    }
    if (blocked) continue;
    let val = n * unitValue(g, k, V, H);
    if (W.things[k].crewPool) val = 1e6;
    if (val > bv && !W.things[k].crewPool && Object.entries(cost).every(([r, v]) => v <= E.have(g, r) * 0.35)) { bv = val; big = [k, n]; }
    const s = val / c; if (s > bs) { bs = s; best = [k, n]; }
  }
  if (big && R() < 0.4) return void E.buy(g, big[0], big[1]);
  if (best && bs > 0.02 * st.theta) E.buy(g, best[0], best[1]);
}
