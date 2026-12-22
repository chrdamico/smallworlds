// The simulator. No DOM in here: the phone UI, the tests and the playtest bots all drive this file.
// A world is plain data (see docs/ENGINE.md).

const num = (x) => (Number.isFinite(x) ? x : 0);

export function createGame(world, opts = {}) {
  const g = {
    world,
    perks: opts.perks || [], // list of effect objects
    s: opts.save || {
      w: world.id, t: 0, a: {}, seen: {}, up: {}, off: {}, goal: {}, shown: {}, log: [], gauge: {}, done: false,
      twist: opts.twist || null, mods: opts.mods || [], clicks: 0, bought: {}, fate: opts.fate || null, seed: opts.seed || 1,
    },
    m: null, r: null, events: [],
  };
  const s = g.s;
  for (const k of ['a', 'seen', 'up', 'off', 'goal', 'shown', 'gauge', 'bought', 'hold']) s[k] ||= {};
  s.log ||= [];
  rebuild(g);
  if (world.road && !s.road) { s.road = { seed: opts.seed || 1, i: 0, at: world.road.start, t: 0, next: [], pick: null }; s.road.next = forks(g); }
  if (world.market && !s.mk) s.mk = { seed: opts.seed || 1, on: [], p: {} };
  if (world.ring && !s.ring) s.ring = world.ring.start.map((l) => ({ l, a: l ? 1 : 0 }));
  if (!opts.save) {
    if (g.m.know.length) { for (const id of g.m.know) if (world.ideas[id]) s.up[id] = 0.01; rebuild(g); }
    for (const [k, th] of Object.entries(world.things)) if (th.start) add(g, k, th.start);
    for (const [k, v] of Object.entries(g.m.start)) if (world.things[k]) add(g, k, v);
    if (world.intro) log(g, world.intro, 'story');
  }
  if (s.ring) fields(g);
  reveal(g);
  g.r = rates(g);
  return g;
}

export function log(g, text, kind = '') {
  g.s.log.push({ t: Math.round(g.s.t), text, kind });
  if (g.s.log.length > 80) g.s.log.shift();
  g.events.push({ type: 'log', text, kind });
}

const EMPTY = () => ({ mul: {}, eat: {}, cost: {}, res: {}, cap: {}, grow: {}, syn: [], all: 1, ideas: 1, goal: 1, tap: 1,
  start: {}, night: {}, phaseLen: {}, bothWays: false, gaugeWide: 0, show: {}, forks: 0,
  flag: {}, gives: {}, know: [], powers: [], burst: 0, makes: {},
  worth: {}, fade: 1, crave: 1, rush: {}, windows: 0, slots: 0, love: 0, seats: 0, tips: 1, sprout: 1 });

export function applyEffect(m, e) {
  if (!e) return;
  for (const k of ['mul', 'eat', 'cost', 'res', 'cap', 'grow', 'phaseLen', 'gives', 'worth']) for (const [t, v] of Object.entries(e[k] || {})) m[k][t] = (m[k][t] ?? 1) * v;
  for (const k of ['all', 'ideas', 'goal', 'tap', 'fade', 'crave', 'sprout', 'tips']) if (e[k]) m[k] *= e[k];
  if (e.syn) m.syn.push(...[].concat(e.syn));
  for (const [t, v] of Object.entries(e.start || {})) m.start[t] = (m.start[t] || 0) + v;
  // phase: {night:{pigeon:1}} overrides how much a thing works in a phase of the clock
  for (const [p, o] of Object.entries(e.phase || {})) { const q = (m.night[p] ||= {}); for (const [k, v] of Object.entries(o)) q[k] = Math.max(q[k] ?? 0, v); }
  for (const f of [].concat(e.flag || [])) m.flag[f] = true;
  m.know.push(...[].concat(e.know || [])); m.powers.push(...[].concat(e.power || []));
  if (e.burst) m.burst += e.burst; // seconds of work, paid out whenever the phase or place changes
  for (const [k, o] of Object.entries(e.makes || {})) m.makes[k] = { ...(m.makes[k] || {}), ...o }; // a thing that makes something by just being there
  for (const [k, v] of Object.entries(e.rush || {})) m.rush[k] = v; // {turn|idea: [seconds, ×]}: everybody hurries for a moment, by itself
  for (const k of ['windows', 'slots', 'love', 'seats']) if (e[k]) m[k] += e[k];
  if (e.bothWays) m.bothWays = true;
  if (e.forks) m.forks += e.forks;
  if (e.gaugeWide) m.gaugeWide += e.gaugeWide;
  for (const k of [].concat(e.show || [])) m.show[k] = true;
}

export function rebuild(g) {
  const m = EMPTY();
  for (const p of g.perks) applyEffect(m, p);
  const tw = g.world.twists?.[g.s.twist];
  if (tw) applyEffect(m, tw.do);
  for (const id of g.s.mods || []) applyEffect(m, g.world.rolls?.pool[id]?.do);
  if (g.s.path) applyEffect(m, g.world.paths?.ways[g.s.path]?.do);
  if (g.s.buff) applyEffect(m, powerOf(g, g.s.buff.id)?.buff);
  for (const [id, u] of Object.entries(g.world.ideas)) if (g.s.up[id]) applyEffect(m, u.do);
  g.m = m;
}

// tempo: how fast this world runs. Scales everything made, used and grown alike, so nothing else shifts.
export const tempo = (g) => g.world.tempo ?? 1;
export const have = (g, k) => g.s.a[k] || 0;
// how many exist, counting a pool crew's members who are out on a job
export const count = (g, k) => (g.world.things[k].crewPool ? headcount(g, k) : have(g, k));
export function add(g, k, n) {
  g.s.a[k] = Math.max(0, num((g.s.a[k] || 0) + n));
  if (n > 0) g.s.seen[k] = (g.s.seen[k] || 0) + n;
}

export function meets(g, c) {
  if (!c) return true;
  for (const [k, v] of Object.entries(c.seen || {})) if ((g.s.seen[k] || 0) < v) return false;
  for (const [k, v] of Object.entries(c.have || {})) if (have(g, k) < v) return false;
  for (const f of c.flag || []) if (!g.m.flag[f]) return false;
  if (c.path && !c.path.includes(g.s.path)) return false;
  for (const u of c.up || []) if (!g.s.up[u] && !gone(g, u)) return false; // what a path takes away never blocks the way
  if (c.any && !c.any.some((u) => g.s.up[u])) return false;
  if (c.crowded) { const x = space(g); if (x.used < c.crowded * x.room) return false; }
  if (c.t && g.s.t < c.t) return false;
  return true;
}

// ---- paths: at some point a world becomes another game. Which one is not up to the player (s.fate) ----
const goneList = (g) => g.world.paths?.ways[g.s.path]?.gone;
export const gone = (g, k) => !!goneList(g)?.includes(k);
export const pathOpen = (g) => !!g.world.paths && !g.s.path && !!g.s.shown.paths;
export function takePath(g, id) {
  const P = g.world.paths?.ways[id]; if (!P || !pathOpen(g)) return false;
  const back = {}; // what goes away is paid back in full
  for (const k of P.gone || []) if (g.world.things[k]) { const n = Math.floor(Math.min(have(g, k), g.s.bought[k] || 0)); g.s.a[k] = 0; if (n > 0) for (const [r, v] of Object.entries(costOf(g, k, n))) if (!P.gone.includes(r)) back[r] = (back[r] || 0) + v; }
  burst(g, 45); for (const [r, v] of Object.entries(back)) add(g, r, Math.min(v, Math.max(0, capOf(g, r) - have(g, r)))); g.s.pathGot = back;
  g.s.path = id; g.s.pathAt = g.s.t; for (const [k, n] of Object.entries(P.give || {})) add(g, k, n);
  rebuild(g); log(g, P.after, 'story'); reveal(g); g.r = rates(g); g.events.push({ type: 'path', id }); return true;
}
// a meter some paths live by. menu: guests want a bit of everything. chain: the machines are as good as the worst-fed one
export function meter(g) {
  const M = g.world.paths?.ways[g.s.path]?.meter; if (!M) return null; let v = 1, low = null;
  if (M.menu) { const x = Object.entries(M.menu).map(([k, w]) => [k, (g.r?.prod[k] || 0) / w]), top = Math.max(1e-9, ...x.map((y) => y[1])); [low, v] = x.sort((a, b) => a[1] - b[1])[0]; v = Math.min(1, (v / top) * 1.25); M.now = x.map(([k, y]) => [k, Math.min(1, (y / top) * 1.25)]); }
  else for (const k in g.world.things) if (g.world.things[k].kind === M.to && have(g, k) >= 1 && !g.s.off[k]) { const t = g.r?.thr[k] ?? 1; if (t < v) { v = t; low = k; } }
  return { v, low, x: M.low + (M.best - M.low) * v, M };
}

// ---- clock -------------------------------------------------------------
// ---- road: like a clock, but the player chooses what comes next ----------
const dice = (a, b) => { let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35); x = Math.imul(x ^ (x >>> 15), 0x27d4eb2f); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };
function forks(g) {
  const W = g.world.road, r = g.s.road, open = Object.keys(W.places).filter((k) => k !== r.at && meets(g, W.places[k].show)), n = Math.min(open.length, 2 + g.m.forks);
  const list = open.map((k, j) => [dice(r.seed + r.i * 101, j), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, n);
  const late = (r.on || []).find((x) => r.i - x.i >= 4 && open.includes(x.to)); if (late && !list.includes(late.to)) list[0] = late.to; // nobody stays on board forever
  // the place you always need is never far away
  if (W.often && r.at !== W.often && !list.includes(W.often) && r.i - (r.last ?? 0) >= 2) list[n - 1] = W.often;
  if (list.includes(W.often)) r.last = r.i;
  // every road has a mood: some are plain, some are rich, long or friendly
  r.moods = {}; const M = Object.entries(W.moods || {});
  if (r.i > 0) for (const k of list) { let x = dice(r.seed + r.i * 977 + 13, Object.keys(W.places).indexOf(k)); for (const [id, m] of M) if (meets(g, m.show) && (x -= m.odds) < 0) { r.moods[k] = id; break; } }
  return list;
}
export const moodOf = (g, k) => g.world.road.moods?.[k === g.s.road.at ? g.s.road.mood : g.s.road.moods?.[k]];
export function place(g, k) { const p = g.world.road.places[k], m = moodOf(g, k); return { ...p, id: k, mood: m, work: m ? Object.fromEntries(Object.entries(p.work).map(([t, x]) => [t, x * (x > 1 ? m.good ?? 1 : 1) * (m.all ?? 1)])) : p.work }; }
export const placeLen = (g, k) => g.world.road.places[k].len * (moodOf(g, k)?.len ?? 1) * (g.m.phaseLen[k] ?? 1) * (g.m.phaseLen.all ?? 1);
export function steer(g, k) { if (g.s.road.next.includes(k)) g.s.road.pick = k; }
// people with a ticket: they get off where they want to go, and pay with what is in their pockets. Nobody is ever angry
export const seats = (g) => g.world.road.riders.seats + g.m.seats;
export const fare = (g, x) => Math.max(1, Math.round(x.n * g.m.tips));
function riders(g) {
  const R = g.world.road.riders, r = g.s.road; r.on ||= [];
  for (const x of r.on) x.n = Math.max(x.n, (g.r?.prod[x.k] || 0) * R.secs);
  const off = r.on.filter((x) => x.to === r.at); r.on = r.on.filter((x) => x.to !== r.at);
  for (const x of off) { const n = fare(g, x); add(g, x.k, n); r.fares = (r.fares || 0) + 1; log(g, R.who[x.w].bye, 'story'); g.events.push({ type: 'fare', k: x.k, n, w: x.w }); }
  if (!meets(g, R.show) || r.on.length >= seats(g)) return;
  const d = (j) => dice((r.seed || 1) + r.i * 389, 50 + j), to = Object.keys(g.world.road.places).filter((k) => k !== r.at && meets(g, g.world.road.places[k].show) && !r.on.some((x) => x.to === k)), ks = R.pays.filter((k) => (g.r?.prod[k] || 0) > 0 && !r.on.some((x) => x.k === k)), who = R.who.map((_, i) => i).filter((i) => !r.on.some((x) => x.w === i) && i !== r.lastWho);
  if (!to.length || !ks.length || !who.length) return; const pick = (l, j) => l[Math.floor(d(j) * l.length)], k = pick(ks, 1), w = pick(who, 2); r.lastWho = w;
  r.on.push({ w, to: pick(to, 3), k, n: g.r.prod[k] * R.secs, i: r.i }); if (!off.length) log(g, R.who[w].hello, 'story');
}
function walk(g, dt) {
  const r = g.s.road; r.t += dt; if (r.t < placeLen(g, r.at)) return;
  const to = r.next.includes(r.pick) ? r.pick : r.next[0]; r.mood = r.moods?.[to]; r.at = to; r.t = 0; r.i++; r.pick = null; r.seen = { ...(r.seen || {}), [r.at]: 1 }; if (g.world.road.riders) riders(g); r.next = forks(g);
  const p = g.world.road.places[r.at]; if (p.first && !g.s.shown['place.' + r.at]) { g.s.shown['place.' + r.at] = g.s.t; log(g, p.first, 'story'); }
}
export function phase(g) {
  if (g.world.road) { const r = g.s.road, len = placeLen(g, r.at); return { ...place(g, r.at), frac: Math.min(1, r.t / len), left: Math.max(0, len - r.t), len }; }
  const c = g.world.clock;
  if (!c) return null;
  const lens = c.phases.map((p) => p.len * (g.m.phaseLen[p.id] ?? 1));
  const total = lens.reduce((a, b) => a + b, 0);
  let x = (g.s.t + (g.s.skew || 0)) % total;
  for (let i = 0; i < lens.length; i++) {
    if (x < lens[i]) return { ...c.phases[i], frac: x / lens[i], left: lens[i] - x, len: lens[i] };
    x -= lens[i];
  }
  return { ...c.phases[0], frac: 0, left: lens[0], len: lens[0] };
}
const phaseMul = (g, ph, k, th) => {
  if (!ph) return 1;
  const o = g.m.night[ph.id];
  return o?.[k] ?? o?.[th.kind] ?? ph.work?.[k] ?? ph.work?.[th.kind] ?? 1;
};

// ---- ring: a round planet with a few fields. Neighbours help or bother each other ----
export function fields(g) { const n = Math.max(3, g.world.ring.base + g.m.slots), r = g.s.ring; while (r.length < n) r.push({ l: null, a: 0 }); return r; }
export const landsOpen = (g) => Object.keys(g.world.ring.lands).filter((l) => meets(g, g.world.ring.lands[l].show));
export function fieldPower(g, i, ring = g.s.ring, ripe = false) {
  const R = g.world.ring, f = ring[i]; if (!f?.l) return 0; let x = 1; const n = ring.length, D = R.lands[f.l];
  for (const j of [(i + n - 1) % n, (i + 1) % n]) { const o = ring[j].l; if (!o || j === i) continue; if (D.loves.includes(o)) x += R.love + g.m.love; if (D.hates.includes(o)) x -= R.hate / 2; }
  return Math.max(0.2, x) * (ripe ? 1 : 0.15 + 0.85 * f.a);
}
export const landMul = (g, l, ring = g.s.ring, ripe = false) => ring.reduce((s, f, i) => s + (f.l === l ? fieldPower(g, i, ring, ripe) : 0), g.world.ring.floor);
export function setLand(g, i, l) { const f = g.s.ring[i]; if (!f || f.l === l || !landsOpen(g).includes(l)) return false; g.s.ring[i] = { l, a: 0 }; g.r = rates(g); g.events.push({ type: 'land', i, l }); return true; }

// ---- market: a shop window. What is sold gets cheaper, what rests recovers, and every good has its moments ----
export const marketOpen = (g) => !!g.world.market && !!g.s.shown.market;
export const goodsOpen = (g) => Object.keys(g.world.market.goods).filter((k) => shown(g, 'thing.' + k));
export const windows = (g) => 1 + g.m.windows;
export const inWindow = (g) => g.s.mk.on.filter((k) => shown(g, 'thing.' + k)).slice(-windows(g));
// tapping what is on sale takes it out: that is how you save something up
export function takeOut(g, k) { g.s.mk.on = inWindow(g).filter((x) => x !== k); g.s.mk.touched = 1; g.r = rates(g); }
export function putInWindow(g, k) { const m = g.s.mk; if (!goodsOpen(g).includes(k)) return; m.touched = 1; m.on = inWindow(g).filter((x) => x !== k); m.on.push(k); m.on = m.on.slice(-windows(g)); g.r = rates(g); }
// what people are ready to pay when they have not seen it for a while: a slow mood per good, sometimes a longing
export function wish(g, k) { const M = g.world.market, j = Object.keys(M.goods).indexOf(k), i = Math.floor(g.s.t / M.period + j * 0.37), x = dice(g.s.mk.seed + i * 131, j + 1); return x < (M.long ?? 0.18) ? { v: 2.2 * g.m.crave, mood: 'longing' } : x < (M.long ?? 0.18) + (M.bore ?? 0.18) ? { v: 0.6, mood: 'bored' } : { v: 0.85 + 0.45 * dice(g.s.mk.seed + i * 17, j + 60), mood: '' }; }
// on a road, every place wants different things
export const wantAt = (g, k, p) => (g.world.road && g.world.market ? g.world.road.places[p ?? g.s.road.at].wants?.[k] ?? g.world.market.dull ?? 1 : 1);
export const priceOf = (g, k) => wantAt(g, k) * g.world.market.goods[k].price * (g.m.worth[k] ?? 1) * (g.m.worth.all ?? 1) * (g.s.mk.p[k] ?? 1);
export function sellCap(g, ph) { let c = 0; for (const k in g.world.things) { const s = g.world.things[k].sell; if (s && have(g, k) && !g.s.off[k]) c += s * tempo(g) * have(g, k) * unitMul(g, k, ph); } return c; }
function trade(g, dt) {
  const M = g.world.market, on = inWindow(g), p = g.s.mk.p; if (!marketOpen(g)) return;
  if (!on.length && !g.s.mk.touched) { const k = goodsOpen(g)[0]; if (k) g.s.mk.on = [k]; }
  for (const k of goodsOpen(g)) { let x = p[k] ?? 1; x += ((wish(g, k).v - x) * dt) / M.back; if (on.includes(k)) x -= x * M.fade * g.m.fade * (g.r.sold?.[k]?.f ?? 0) * dt; p[k] = Math.max(0.2, x); }
}

// ---- gauge: a value that wants to sit in a sweet spot -------------------
export function gaugeTarget(g) {
  const G = g.world.gauge;
  let sup = 0, dem = G.base || 0;
  for (const [k, v] of Object.entries(G.supply)) sup += v * have(g, k) * (g.m.mul[k] ?? 1) * (g.r?.thr?.[k] ?? 1);
  for (const [k, v] of Object.entries(G.demand)) dem += v * count(g, k);
  return dem > 0 ? sup / dem : 0;
}
export function gaugeMul(g, v = g.s.gauge.v ?? 1) {
  const G = g.world.gauge;
  if (!G) return 1;
  if (g.m.flag.dragon) return 1 + (G.best - 1) * 1.15;
  const lo = G.sweet[0] - g.m.gaugeWide, hi = G.sweet[1] + g.m.gaugeWide;
  if (v >= lo && v <= hi) return G.best;
  if (v < lo) return G.low + (G.best - G.low) * Math.max(0, v / lo) ** 1.5;
  return Math.max(G.low, G.best - (v - hi) * (G.best - G.low) * 1.2);
}
export const gaugeOn = (g) => !!g.world.gauge && (!!g.m.flag.dragon || meets(g, g.world.gauge.show));

// ---- capacity and living stock -----------------------------------------
export function capOf(g, k) {
  const c = g.world.things[k].cap;
  if (c == null) return Infinity;
  let v = typeof c === 'number' ? c : c.base;
  if (typeof c === 'object') for (const [b, n] of Object.entries(c.per || {})) v += n * have(g, b);
  return v * (g.m.cap[k] ?? 1);
}
// ---- feed: how richly a growing thing is fed. More growth per second, much more food per piece ----
const fed = (g, k) => (g.world.feed?.thing === k ? g.world.feed.ways[g.s.feed] || Object.values(g.world.feed.ways)[0] : null);
export const feedOpen = (g) => !!g.world.feed && !!g.s.shown.feed;
export const feedWays = (g) => Object.keys(g.world.feed.ways).filter((w) => meets(g, g.world.feed.ways[w].show));
export function setFeed(g, w) { if (feedWays(g).includes(w)) { g.s.feed = w; g.r = rates(g); } }
export const foodPer = (g, k, r) => g.world.things[k].grow.eats[r] * (fed(g, k)?.eats ?? 1) * (g.m.eat[r] ?? 1);
export const feedNeed = (g, w) => { const F = g.world.feed, was = g.s.feed; g.s.feed = w; const n = growth(g, F.thing) * foodPer(g, F.thing, F.food); g.s.feed = was; return n; };
export function growth(g, k) {
  const gr = g.world.things[k].grow;
  if (!gr) return 0;
  const a = Math.max(have(g, k), gr.min || 1), cap = capOf(g, k);
  return gr.rate * tempo(g) * (g.m.grow[k] ?? 1) * (fed(g, k)?.grow ?? 1) * a * Math.max(0, 1 - a / cap);
}

const boostCache = new WeakMap();
function boosters(W) {
  if (!boostCache.has(W)) boostCache.set(W, Object.entries(W.things).filter(([, t]) => t.boost).map(([k, t]) => [k, t.boost]));
  return boostCache.get(W);
}
// Living stock can be protected: eaters only take what is above the line the player drew.
export const holdOf = (g, k) => (g.world.things[k].grow ? g.s.hold[k] ?? g.world.things[k].grow.keep ?? 0.1 : 0);
export const spare = (g, k) => (g.world.things[k].grow ? Math.max(0, have(g, k) - holdOf(g, k) * capOf(g, k)) : have(g, k));

// ---- space: some things take up room that is shared ----------------------
export const givesOf = (g, k) => (g.world.things[k].gives || 1) * (g.m.gives[k] ?? 1) * (g.m.gives[g.world.things[k].kind] ?? 1);
export const spaceUse = (g, k) => (g.world.space ? g.world.space.use[k] ?? g.world.space.use[g.world.things[k].kind] ?? 0 : 0);
export function space(g) {
  const S = g.world.space; if (!S) return null;
  let room = S.base, used = 0;
  for (const [k, n] of Object.entries(S.per)) room += n * have(g, k) * (g.m.cap.space ?? 1);
  for (const k in g.world.things) { const u = spaceUse(g, k); if (u) used += u * have(g, k); }
  return { room, used, free: Math.max(0, room - used) };
}
const spaceCost = (g, k) => spaceUse(g, k) * givesOf(g, k) - Object.entries(g.world.things[k].buy || {}).reduce((s, [r, c]) => s + (c.flat ? c.flat * spaceUse(g, r) : 0), 0);
export const noRoom = (g, k) => { const c = g.world.space ? spaceCost(g, k) : 0; return c > 0 && space(g).free + 1e-9 < c; };
export function dismiss(g, k, n) { n = Math.min(n, Math.floor(have(g, k)) - 1); if (n < 1) return 0; add(g, k, -n); g.events.push({ type: 'dismiss', k, n }); g.r = rates(g); return n; }

// ---- production --------------------------------------------------------
const per = (g, p) => (p === '@ideas' ? Object.keys(g.s.up).length : have(g, p));
export function rush(g, why) { const r = g.m.rush[why]; if (r) (g.s.rush ||= {})[why] = g.s.t + r[0]; }
export const rushMul = (g) => { let x = 1; for (const w in g.m.rush) if ((g.s.rush?.[w] ?? 0) > g.s.t) x *= g.m.rush[w][1]; return x; };
export function unitMul(g, k, ph = phase(g)) {
  const th = g.world.things[k], m = g.m;
  let x = (m.mul[k] ?? 1) * (m.mul[th.kind] ?? 1) * m.all * phaseMul(g, ph, k, th);
  for (const y of m.syn) if (y.to === k || y.to === th.kind || y.to === 'all') x *= 1 + y.amt * Math.min(y.max ?? Infinity, y.log ? Math.log10(1 + per(g, y.per)) : per(g, y.per));
  for (const [b, B] of boosters(g.world)) if (B.to.includes(k) || B.to.includes(th.kind)) x *= 1 + B.amt * have(g, b);
  if (g.s.path) { const M = g.world.paths?.ways[g.s.path]?.meter; if (M && M.to === th.kind) x *= meter(g).x; }
  x *= rushMul(g);
  if (th.land && g.s.ring) x *= landMul(g, th.land);
  if (g.m.flag.mix && th.kind === 'folk') x *= 1 + 0.05 * new Set(g.s.ring.map((f) => f.l).filter(Boolean)).size;
  if (g.world.gauge && (th.pool || th.warm) && gaugeOn(g)) x *= gaugeMul(g);
  return x;
}
export const outOf = (g, k, res, mul) => {
  const th = g.world.things[k];
  const d = g.world.things[res]?.drag;
  let v = (th.make?.[res] || 0) * tempo(g) * mul * (g.m.res[res] ?? 1);
  if (d) v /= 1 + have(g, res) / d;
  return v;
};

export function rates(g) {
  const T = g.world.things, ph = phase(g);
  const prod = {}, cons = {}, by = {}, thr = {}, mul = {}, want = {};
  const last = g.r?.prod || {};
  // what would everyone like to eat?
  for (const k in T) {
    const th = T[k], n = count(g, k);
    if (!n || g.s.off[k]) continue;
    if (th.eat) {
      const pm = th.eatAlways ? 1 : phaseMul(g, ph, k, th);
      for (const r in th.eat) want[r] = (want[r] || 0) + th.eat[r] * tempo(g) * n * (g.m.eat[k] ?? 1) * (g.m.eat[r] ?? 1) * pm;
    }
    if (th.grow?.eats) for (const r in th.grow.eats) want[r] = (want[r] || 0) + foodPer(g, k, r) * growth(g, k);
  }
  const on = marketOpen(g) ? inWindow(g) : [], each = on.length ? sellCap(g, ph) / on.length : 0, sold = {};
  const ok = {};
  for (const r in want) ok[r] = want[r] > 0 ? Math.min(1, (spare(g, r) + (have(g, r) >= holdOf(g, r) * capOf(g, r) ? last[r] || 0 : 0)) / want[r]) : 1;
  for (const k in T) {
    const th = T[k]; let f = 1;
    for (const r in th.eat || {}) f = Math.min(f, ok[r] ?? 1);
    // one living thing eating another always gets a little, also below the line: else it starves for good and nobody sees why
    for (const r in th.grow?.eats || {}) { let o = ok[r] ?? 1; if (T[r].grow && o < 1) { const n = foodPer(g, k, r) * growth(g, k); if (n > 0) o = Math.max(o, Math.min(1, (have(g, r) * 0.004 * tempo(g)) / n)); } f = Math.min(f, o); }
    thr[k] = f;
  }
  for (const k in T) {
    const th = T[k], n = count(g, k);
    mul[k] = unitMul(g, k, ph);
    if (th.pool && T[th.pool].eat) mul[k] *= 0.4 + 0.6 * thr[th.pool];
    if (th.grow && n >= 0 && (g.s.seen[k] || th.start)) {
      const x = growth(g, k) * thr[k];
      prod[k] = (prod[k] || 0) + x; (by[k] ||= {}).itself = x;
      for (const r in th.grow.eats || {}) { const e = foodPer(g, k, r); cons[r] = (cons[r] || 0) + x * e; (by[r] ||= {})[k] = -x * e; }
    }
    if (th.rot && n) { const x = n * th.rot * tempo(g); cons[k] = (cons[k] || 0) + x; (by[k] ||= {}).rot = -x; }
    if (!n || g.s.off[k]) continue;
    for (const r in th.make || {}) {
      const x = outOf(g, k, r, mul[k]) * n * thr[k];
      if (!x) continue;
      prod[r] = (prod[r] || 0) + x; (by[r] ||= {})[k] = x;
    }
    const pm = th.eatAlways ? 1 : phaseMul(g, ph, k, th);
    for (const r in th.eat || {}) {
      const x = th.eat[r] * tempo(g) * n * (g.m.eat[k] ?? 1) * (g.m.eat[r] ?? 1) * pm * thr[k];
      cons[r] = (cons[r] || 0) + x; (by[r] ||= {})[k] = ((by[r] || {})[k] || 0) - x;
    }
  }
  for (const [k, o] of Object.entries(g.m.makes)) for (const [r, v] of Object.entries(o)) { const x = v * tempo(g) * have(g, k) * (g.m.res[r] ?? 1); if (x) { prod[r] = (prod[r] || 0) + x; (by[r] ||= {})[k] = ((by[r] || {})[k] || 0) + x; } }
  for (const k of on) {
    // the staff takes what it needs first, the window sells the rest
    const f = each ? Math.max(0, Math.min(1, (have(g, k) + (last[k] || 0) - (want[k] || 0)) / each)) : 0, x = each * f, M = g.world.market; sold[k] = { x, f: each ? f : 0 }; if (!x) continue;
    cons[k] = (cons[k] || 0) + x; (by[k] ||= {}).sold = -x;
    const c = x * priceOf(g, k) * (g.m.res[M.coin] ?? 1), l = x * M.goods[k].mail * (g.m.res[M.mail] ?? 1);
    prod[M.coin] = (prod[M.coin] || 0) + c; (by[M.coin] ||= {})[k] = c; prod[M.mail] = (prod[M.mail] || 0) + l; (by[M.mail] ||= {})[k] = l;
  }
  const net = {};
  for (const k in T) net[k] = (prod[k] || 0) - (cons[k] || 0);
  return { prod, cons, net, by, thr, mul, ph, sold };
}

export function step(g, dt) {
  if (g.s.done) return;
  const before = g.r?.ph?.id;
  if (g.s.buff && g.s.t >= g.s.buff.until) { delete g.s.buff; rebuild(g); }
  g.r = rates(g);
  if (before && g.r.ph && before !== g.r.ph.id) rush(g, 'turn');
  if (g.m.burst && before && g.r.ph && before !== g.r.ph.id) burst(g, g.m.burst);
  let free = g.world.space ? space(g).free : 0;
  for (const k in g.r.net) {
    let d = g.r.net[k] * dt;
    if (g.r.cons[k] && g.r.prod[k]) g.s.seen[k] = (g.s.seen[k] || 0) + Math.min(g.r.cons[k], g.r.prod[k]) * dt; // used up at once still counts as seen
    const u = d > 0 ? spaceUse(g, k) : 0;
    if (u) { d = Math.min(d, free / u); free -= d * u; }
    if (!d) continue;
    const cap = capOf(g, k);
    const a = have(g, k);
    if (d > 0) add(g, k, Math.max(0, Math.min(d, cap - a))); else add(g, k, d);
    if (g.world.things[k].grow?.min && have(g, k) < g.world.things[k].grow.min && g.s.seen[k]) g.s.a[k] = g.world.things[k].grow.min;
  }
  if (g.world.gauge) {
    const v = g.s.gauge.v ?? 1;
    g.s.gauge.v = v + ((g.m.flag.dragon ? 1.1 : gaugeTarget(g)) - v) * Math.min(1, dt / (g.world.gauge.lag || 6));
  }
  g.s.t += dt;
  if (g.world.road) walk(g, dt);
  if (g.s.ring) for (const f of fields(g)) if (f.l && f.a < 1) f.a = Math.min(1, f.a + (dt * g.m.sprout) / g.world.ring.grow);
  if (g.world.market) trade(g, dt);
  if (g.r.ph && before && before !== g.r.ph.id) g.events.push({ type: 'phase', id: g.r.ph.id });
  reveal(g);
}

// ---- things that appear as you go ----------------------------------------
export function reveal(g) {
  const W = g.world, sh = g.s.shown;
  // W.pace: seconds between two new helpers, and between two new ideas, so that every one gets its moment
  const seen = (key, name, cond, msg, pace) => {
    if (sh[key] || !cond) return;
    if (pace && g.s.t > 0) { const q = (g.s.last ||= {}); if (g.s.t - (q[pace] ?? -99) < W.pace[pace]) return; q[pace] = g.s.t; }
    sh[key] = g.s.t || 0.01;
    g.events.push({ type: 'reveal', key, name });
    if (msg) log(g, msg, 'new');
  };
  for (const [k, th] of Object.entries(W.things)) {
    if (gone(g, k)) continue;
    const byShow = th.show ? meets(g, th.show) : !th.buy && !th.pool ? (g.s.seen[k] || 0) > 0 : true;
    seen('thing.' + k, th.name, byShow || g.m.show[k], th.found, W.pace && th.buy ? 'thing' : null);
  }
  for (const [k, u] of Object.entries(W.ideas)) if (!gone(g, k)) seen('idea.' + k, u.name, meets(g, u.show) && ideasOpen(g) && ![].concat(u.or || []).some((o) => sh['idea.' + o]), null, W.pace ? 'idea' : null);
  for (const [k, u] of Object.entries(W.ideas)) if (u.or && !sh['idea.' + k] && [].concat(u.or).some((o) => sh['idea.' + o])) seen('idea.' + k, u.name, true, null); // both sides of a choice arrive together
  if (W.feed) seen('feed', W.feed.name, meets(g, W.feed.show), W.feed.found);
  if (W.market) seen('market', W.market.name, meets(g, W.market.show), W.market.found);
  if (W.paths) seen('paths', W.paths.name, meets(g, W.paths.show), W.paths.found);
  if (pathOpen(g) && g.s.fate !== 'none' && g.r && g.s.t - sh.paths >= (W.paths.wait ?? 40)) { const l = Object.keys(W.paths.ways); takePath(g, W.paths.ways[g.s.fate] ? g.s.fate : l[(g.s.seed || Math.round(sh.paths * 10)) % l.length]); }
  if (W.goal) seen('goal', W.goal.name, meets(g, W.goal.show), W.goal.found);
  if (W.gauge) seen('gauge', W.gauge.name, meets(g, W.gauge.show), W.gauge.found);
  for (const [i, b] of (W.beats || []).entries()) if (!sh['beat.' + i] && meets(g, b.when)) { sh['beat.' + i] = g.s.t || 0.01; log(g, b.text, 'story'); }
}
export const ideasOpen = (g) => meets(g, g.world.ideasShow);
export const shown = (g, key) => !!g.s.shown[key] && !(g.s.path && gone(g, key.slice(key.indexOf('.') + 1)));

// ---- powers: buttons with a pause, unlocked by keepsakes ------------------
// burst: seconds of everybody's work at once · flip: next phase of the clock · go: on to the next place · fill: bowls · free: the next idea · buff + secs
const SHARED = { deja: { name: 'Déjà vu', icon: '🌀', cool: 60, burst: 30, say: 'You have been here before.' } };
export const powerOf = (g, id) => g.world.powers?.[id] || SHARED[id];
export function burst(g, secs) { for (const k in g.world.things) if (g.world.things[k].kind === 'stuff') { const x = (g.r.prod[k] || 0) * secs; if (x > 0) add(g, k, Math.min(x, Math.max(0, capOf(g, k) - have(g, k)))); } }
export const powerWait = (g, id) => Math.max(0, (g.s.cool?.[id] ?? 0) - g.s.t);
export function usePower(g, id) {
  const p = powerOf(g, id); if (!p || !g.m.powers.includes(id) || powerWait(g, id) > 0 || (p.free && !ideasOpen(g))) return false;
  (g.s.cool ||= {})[id] = g.s.t + p.cool;
  if (p.burst) burst(g, p.burst);
  if (p.flip) g.s.skew = (g.s.skew || 0) + phase(g).left + 1e-6;
  if (p.go) g.s.road.t = 1e9;
  if (p.fill) for (const k in g.world.things) if (g.world.things[k].grow && g.s.seen[k]) add(g, k, Math.max(0, capOf(g, k) * p.fill - have(g, k)));
  if (p.free) g.s.free = 1;
  if (p.buff) { g.s.buff = { id, until: g.s.t + p.secs }; rebuild(g); }
  g.events.push({ type: 'power', id }); return true;
}

// ---- rolls: every new game of such a world comes with random properties ----
export function roll(world, seed) {
  const R = world.rolls, ids = Object.keys(R.pool), out = [];
  for (let i = 0; i < R.pick; i++) { const l = ids.map((id, j) => [dice(seed * 31 + i * 7 + 5, j + 1), id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), got = [], not = new Set(); for (const id of l) { if (got.length >= R.each) break; if (not.has(id)) continue; got.push(id); for (const n of R.pool[id].not || []) not.add(n); } out.push(got); }
  return out;
}
export const hardness = (world, mods) => (mods || []).filter((id) => world.rolls?.pool[id]?.hard).length;

// ---- buying ---------------------------------------------------------------
// cost entry: {flat:n} the same each time · number n: n, 2n, 3n… · {b,s}: b + s·owned · {b,x}: b · x^owned
const SCALE = (g, k) => (g.m.cost[k] ?? 1) * (g.m.cost[g.world.things[k].kind] ?? 1);
export function costOf(g, k, n = 1) {
  const th = g.world.things[k], o = Math.floor(count(g, k) + 1e-9), out = {}, sc = SCALE(g, k);
  for (const [r, c] of Object.entries(th.buy || {})) {
    let v;
    if (typeof c === 'number') v = c * (n * o + (n * (n + 1)) / 2);
    else if (c.flat != null) { out[r] = c.flat * n; continue; }
    else if (c.x) v = (c.b * c.x ** o * (c.x ** n - 1)) / (c.x - 1);
    else v = c.b * n + c.s * (n * o + (n * (n - 1)) / 2);
    out[r] = Math.ceil(v * sc);
  }
  return out;
}
export const canPay = (g, cost) => Object.entries(cost).every(([r, v]) => have(g, r) + 1e-9 >= v);
export function maxBuy(g, k) {
  const th = g.world.things[k];
  if (th.pool) return Math.floor(have(g, th.pool) + 1e-9);
  const sc = g.world.space ? spaceCost(g, k) : 0, most = sc > 0 ? Math.floor(space(g).free / sc + 1e-9) : Infinity;
  if (most < 1 || !canPay(g, costOf(g, k, 1))) return 0;
  let lo = 1, hi = 2;
  while (hi < 1e12 && canPay(g, costOf(g, k, hi))) { lo = hi; hi *= 2; }
  while (hi - lo > 1) { const mid = Math.floor((lo + hi) / 2); if (canPay(g, costOf(g, k, mid))) lo = mid; else hi = mid; }
  return Math.min(lo, most);
}
export function buy(g, k, n = 1) {
  const th = g.world.things[k];
  if (!shown(g, 'thing.' + k) || n < 1) return 0;
  if (th.pool) return assign(g, k, n);
  n = Math.min(n, maxBuy(g, k));
  if (n < 1) return 0;
  for (const [r, v] of Object.entries(costOf(g, k, n))) add(g, r, -v);
  const first = !g.s.bought[k];
  g.s.bought[k] = (g.s.bought[k] || 0) + n;
  add(g, k, n * givesOf(g, k));
  if (th.also) for (const [r, v] of Object.entries(th.also)) add(g, r, v * n);
  if (first && th.first) log(g, th.first);
  g.events.push({ type: 'buy', k, n });
  reveal(g); g.r = rates(g);
  return n;
}
// pool jobs: move people between the idle pool and a job, free and instant. n<0 sends them back.
export function assign(g, k, n) {
  const p = g.world.things[k].pool;
  n = n > 0 ? Math.min(n, Math.floor(have(g, p) + 1e-9)) : -Math.min(-n, have(g, k));
  if (!n) return 0;
  g.s.a[p] = have(g, p) - n; g.s.a[k] = have(g, k) + n;
  if (n > 0) g.s.seen[k] = Math.max(g.s.seen[k] || 0, g.s.a[k]);
  if (n > 0 && !g.s.bought[k]) { g.s.bought[k] = 1; if (g.world.things[k].first) log(g, g.world.things[k].first); }
  g.events.push({ type: 'assign', k, n });
  reveal(g); g.r = rates(g);
  return n;
}
export const headcount = (g, p) => Object.entries(g.world.things).reduce((s, [k, th]) => s + (k === p || th.pool === p ? have(g, k) : 0), 0);
export function toggle(g, k) { if (g.s.off[k]) delete g.s.off[k]; else g.s.off[k] = 1; g.r = rates(g); }

export const ideaCost = (g, id) => g.s.free ? {} : Object.fromEntries(Object.entries(g.world.ideas[id].cost).map(([r, v]) => [r, Math.ceil(v * g.m.ideas)]));
export function ideaState(g, id) {
  const u = g.world.ideas[id];
  if (g.s.up[id]) return 'done';
  if (!shown(g, 'idea.' + id)) return 'hidden';
  if (u.or && !g.m.bothWays && [].concat(u.or).some((o) => g.s.up[o])) return 'closed';
  return canPay(g, ideaCost(g, id)) ? 'ready' : 'open';
}
export function buyIdea(g, id) {
  if (ideaState(g, id) !== 'ready') return false;
  for (const [r, v] of Object.entries(ideaCost(g, id))) add(g, r, -v);
  delete g.s.free; g.s.up[id] = g.s.t || 0.01;
  rebuild(g);
  for (const [k, v] of Object.entries(g.world.ideas[id].do?.give || {})) add(g, k, v);
  log(g, g.world.ideas[id].after || g.world.ideas[id].name + '.', 'idea');
  rush(g, 'idea');
  g.events.push({ type: 'idea', id });
  reveal(g); g.r = rates(g);
  return true;
}

export function tapGain(g, id) {
  const tp = g.world.taps[id], out = {};
  for (const [r, v] of Object.entries(tp.gives)) out[r] = v * g.m.tap * (g.m.res[r] ?? 1);
  return out;
}
export const tapShown = (g, id) => meets(g, g.world.taps[id].show) && !(g.world.taps[id].until && meets(g, g.world.taps[id].until));
export const canTap = (g, id) => Object.entries(g.world.taps[id].cost || {}).every(([r, v]) => spare(g, r) >= v);
export function tap(g, id) {
  const tp = g.world.taps[id];
  if (!tapShown(g, id)) return null;
  if (tp.cost) { if (!canTap(g, id)) return null; for (const [r, v] of Object.entries(tp.cost)) add(g, r, -v); }
  const out = tapGain(g, id);
  for (const [r, v] of Object.entries(out)) add(g, r, Math.min(v, Math.max(0, capOf(g, r) - have(g, r))));
  g.s.clicks++;
  reveal(g);
  return out;
}

export const goalNeed = (g, r) => Math.ceil(g.world.goal.needs[r] * (g.world.goal.keep?.includes(r) ? 1 : g.m.goal));
export function payGoal(g, r) {
  if (!shown(g, 'goal') || g.s.goal[r] || have(g, r) < goalNeed(g, r)) return false;
  if (!g.world.goal.keep?.includes(r)) add(g, r, -goalNeed(g, r));
  g.s.goal[r] = g.s.t;
  const parts = Object.keys(g.world.goal.needs), left = parts.filter((p) => !g.s.goal[p]);
  if (g.world.goal.parts?.[r]) log(g, g.world.goal.parts[r], 'goal');
  g.events.push({ type: 'goal', r, left: left.length });
  if (!left.length) { g.s.done = true; log(g, g.world.goal.end, 'story'); g.events.push({ type: 'done' }); }
  return true;
}

// seconds until a cost can be paid at current income, Infinity if never
export function eta(g, cost) {
  let w = 0;
  for (const [r, v] of Object.entries(cost)) {
    const miss = v - have(g, r);
    if (miss <= 0) continue;
    if (v > capOf(g, r) || !(g.r.net[r] > 1e-9)) return Infinity;
    w = Math.max(w, miss / g.r.net[r]);
  }
  return w;
}
