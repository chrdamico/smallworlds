import test from 'node:test';
import assert from 'node:assert/strict';
import { WORLDS, byId } from '../public/js/worlds/index.js';
import * as E from '../public/js/engine.js';
import { perksOf } from '../public/js/perks.js';
import { runAll } from '../tools/pool.mjs';

for (const w of WORLDS) test(`${w.id}: data refers only to things that exist`, () => {
  const T = w.things, I = w.ideas, ok = (k, where) => assert.ok(T[k], `${where}: no thing "${k}"`), kinds = new Set(Object.keys(w.kinds));
  const target = (k, where) => assert.ok(T[k] || kinds.has(k), `${where}: no target "${k}"`);
  const cond = (c, where) => { if (!c) return; for (const k of [...Object.keys(c.seen || {}), ...Object.keys(c.have || {})]) ok(k, where); for (const u of c.up || []) assert.ok(I[u], `${where}: no idea "${u}"`); };
  for (const [k, t] of Object.entries(T)) { assert.ok(kinds.has(t.kind), k + ' kind'); assert.ok(t.icon && t.name, k); for (const o of ['make', 'eat', 'buy']) for (const r in t[o] || {}) ok(r, k); cond(t.show, k); if (t.pool) ok(t.pool, k); for (const b of t.boost?.to || []) target(b, k); for (const b in t.cap?.per || {}) ok(b, k); }
  for (const [k, u] of Object.entries(I)) { for (const r in u.cost) ok(r, k); cond(u.show, k); assert.ok(u.fx, k + ' says what it does'); for (const o of [].concat(u.or || [])) assert.ok([].concat(I[o].or).includes(k), k + ' exclusive both ways');
    if (w.road) for (const pl of Object.values(w.road.places)) { cond(pl.show, 'place'); for (const x in pl.work) target(x, 'place'); }
    for (const f of ['mul', 'eat', 'cost', 'res', 'cap', 'grow', 'give']) for (const r in u.do?.[f] || {}) r === 'space' || target(r, `${k}.${f}`); for (const s of [].concat(u.do?.syn || [])) { target(s.to, k); ok(s.per, k); } }
  for (const t of Object.values(T)) for (const u of t.show?.up || []) assert.ok(I[u]);
  if (w.feed) { ok(w.feed.thing, 'feed'); ok(w.feed.food, 'feed'); cond(w.feed.show, 'feed'); for (const x of Object.values(w.feed.ways)) cond(x.show, 'feed'); }
  if (w.space) { for (const k in w.space.per) ok(k, 'space'); for (const k in w.space.use) target(k, 'space'); }
  for (const r in w.goal.needs) { ok(r, 'goal'); assert.ok(w.goal.parts[r]); }
  for (const t of Object.values(w.taps)) { for (const r in { ...t.gives, ...t.cost }) ok(r, 'tap'); cond(t.show, 'tap'); cond(t.until, 'tap'); }
});

const jobs = [], maxMin = 180;
for (const w of WORLDS) { for (const seed of [1, 2, 3, 4]) jobs.push({ world: w.id, style: 'careless', opts: { seed, maxMin } }, { world: w.id, style: 'sensible', opts: { seed, maxMin } });
  for (const twist of Object.keys(w.twists)) jobs.push({ world: w.id, style: 'sensible', opts: { twist, maxMin } });
  jobs.push({ world: w.id, style: 'sensible', opts: { maxMin }, perks: Object.fromEntries(Object.entries(perksOf(w.id)).map(([k, p]) => [k, p.max])) }); }
const res = await runAll(jobs), of = (w, f) => jobs.map((j, i) => ({ j, r: res[i] })).filter((x) => x.j.world === w && f(x.j));
for (const w of WORLDS) {
  test(`${w.id}: you cannot get stuck, even pressing buttons at random`, () => { for (const x of of(w.id, () => true)) assert.ok(x.r.time < maxMin * 60, `${x.j.style} ${JSON.stringify(x.j.opts)} never finished`); });
  test(`${w.id}: a planner finishes near the promised length`, () => { const ts = of(w.id, (j) => j.style === 'sensible' && !j.opts.twist && !j.perks).map((x) => x.r.time / 60).sort((a, b) => a - b), med = (ts[1] + ts[2]) / 2; assert.ok(med > w.minutes * 0.6 && med < w.minutes * 1.5, `median ${med.toFixed(1)} vs ${w.minutes}`); });
  test(`${w.id}: keepsakes make it clearly faster`, () => { const a = of(w.id, (j) => j.perks)[0].r.time, b = of(w.id, (j) => j.style === 'sensible' && !j.opts.twist && !j.perks)[0].r.time; assert.ok(a < b * 0.75, `${(a / 60).toFixed(1)}m vs ${(b / 60).toFixed(1)}m`); });
  test(`${w.id}: nothing goes negative or infinite`, () => { for (const x of of(w.id, () => true)) for (const [k, v] of Object.entries(x.r.a)) assert.ok(Number.isFinite(v) && v >= 0, k); });
}
test('a saved game continues exactly where it was', () => { const w = byId.rooftops, a = E.createGame(w); for (let i = 0; i < 40; i++) E.tap(a, 'peck'); E.buy(a, 'pigeon', 3); for (let i = 0; i < 100; i++) E.step(a, 0.1); const b = E.createGame(w, { save: JSON.parse(JSON.stringify(a.s)) }); for (let i = 0; i < 100; i++) { E.step(a, 0.1); E.step(b, 0.1); } assert.ok(Math.abs(a.s.a.crumb - b.s.a.crumb) < 1e-6); });
test('perches: never overfilled, old crowded saves keep their birds, sending off frees room', () => { const w = byId.rooftops, a = E.createGame(w); E.add(a, 'crumb', 1e6); E.reveal(a); E.buy(a, 'pigeon', 500); assert.equal(a.s.a.pigeon, 16); assert.ok(E.noRoom(a, 'pigeon')); assert.equal(E.dismiss(a, 'pigeon', 5), 5); assert.equal(E.space(a).free, 5);
  a.s.a.pigeon = 900; a.s.a.brood = 50; for (let i = 0; i < 100; i++) E.step(a, 0.1); assert.equal(a.s.a.pigeon, 900); });
test('perches: a full roof always leaves a way forward', () => { for (const n of [16, 150]) { const w = byId.rooftops, a = E.createGame(w); E.add(a, 'pigeon', n); E.reveal(a); assert.ok(E.shown(a, 'thing.roof')); for (let i = 0; i < 100; i++) E.tap(a, 'snatch'); assert.equal(E.buy(a, 'roof', 1), 1); } });
test('perches: any mix of early birds that fills the roof has shown the way to the next one', () => { for (let p = 4; p <= 16; p++) { const w = byId.rooftops, a = E.createGame(w); E.add(a, 'crumb', 1e5); E.add(a, 'twig', 100); E.reveal(a); E.buy(a, 'pigeon', p); for (const k of ['sparrow', 'magpie']) E.buy(a, k, 16); assert.ok(E.space(a).free >= 1 || E.shown(a, 'thing.roof'), p + ' pigeons'); } });
test('road: always somewhere to go, the market is never far, the choice is followed', () => { for (let seed = 1; seed < 40; seed++) { const a = E.createGame(byId.tortoise, { seed }); let gap = 0; for (let i = 0; i < 40; i++) { const r = a.s.road; assert.ok(r.next.length >= 2 && new Set(r.next).size === r.next.length && !r.next.includes(r.at)); gap = r.next.includes('market') || r.at === 'market' ? 0 : gap + 1; assert.ok(gap <= 2, 'market gap'); const to = r.next[i % r.next.length], mood = r.moods[to]; E.steer(a, to); const n = r.i; while (a.s.road.i === n) E.step(a, 0.5); assert.equal(a.s.road.at, to); assert.equal(a.s.road.mood, mood); } } });
test('feed: richer food grows faster and uses more, an old save starts on the plain one', () => { const w = byId.dough, a = E.createGame(w); E.add(a, 'flour', 1e4); E.reveal(a); assert.ok(E.feedOpen(a)); const net = () => [a.r.by.dough.itself, -a.r.by.flour.dough]; a.r = E.rates(a); const p = net(); E.setFeed(a, 'rich'); const r = net(); assert.ok(Math.abs(r[0] / p[0] - 2) < 1e-6 && Math.abs(r[1] / p[1] - 10) < 1e-6); E.setFeed(a, 'feast'); assert.equal(a.s.feed, 'rich', 'not unlocked yet'); assert.ok(Math.abs(E.feedNeed(a, 'plain') - p[1]) < 1e-6); });
