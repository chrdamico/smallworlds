// Progress. Two copies in this browser, merged on every write, so an old window can add to it but never undo it.
// Every world has its own sparks and keepsakes. Saves from before that (v1) are converted while reading.
import { perksOf, spent } from './perks.js';
import { OLD as flat } from './perks-old.js';
const KEY = 'smallworlds.v2', BAK = KEY + '.bak', OLD = 'smallworlds.v1', PREFIX = 'SW2:';
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), n = (x) => (Number.isFinite(x) ? x : 0);
// old, flat keepsakes are dropped here (their sparks come back by themselves), but a game in progress keeps them
const levels = (id, l, run) => { const P = run ? { ...flat(id), ...perksOf(id) } : perksOf(id), out = {}; for (const [k, v] of Object.entries(obj(l))) if (P[k]) out[k] = Math.max(0, Math.min(P[k].max, Math.floor(n(v)))); return out; };
// when prices or steps of the tree change, raise TREE: everything bought is paid back
const TREE = 2;
export const blank = () => ({ n: 0, stars: 0, twists: {}, paths: {}, earned: 0, perks: {}, pv: 0, tv: TREE });
export const sparks = (d, id) => { const w = d.worlds[id]; return w ? Math.max(0, w.earned - spent(id, w.perks)) : 0; };
// v1 had one purse for all worlds: give each world the sparks it earned, and take back what was bought, to be spent again
function fromV1(d) {
  const W = {}; let left = n(d.earned), top = null;
  for (const [k, v] of Object.entries(obj(d.worlds))) { const w = obj(v); if (!n(w.n)) { W[k] = w; continue; } const e = Math.min(left, 5 + 3 * Math.max(0, n(w.stars) - 1) + 4 * Object.keys(obj(w.twists)).length); left -= e; W[k] = { ...w, earned: e }; if (!top || w.n > W[top].n) top = k; }
  if (left > 0) { top ||= 'rooftops'; W[top] = { ...W[top], earned: n(W[top]?.earned) + left }; }
  const runs = {}; for (const [k, v] of Object.entries(obj(d.runs))) runs[k] = { ...obj(v), perks: obj(v).perks || obj(d.perks) }; // a game in progress keeps the bonuses it was started with
  return { ...d, v: 2, worlds: W, runs };
}
export function normal(d) {
  d = obj(d); if (d.v !== 2) d = fromV1(d);
  const out = { v: 2, worlds: {}, runs: {}, ended: {}, amt: [1, 10, 'max'].includes(d.amt) ? d.amt : 1 };
  for (const [k, v] of Object.entries(obj(d.worlds))) { const w = obj(v); out.worlds[k] = { n: n(w.n), stars: n(w.stars), twists: obj(w.twists), paths: obj(w.paths), ...(typeof w.lastPath === 'string' ? { lastPath: w.lastPath } : {}), earned: n(w.earned), perks: w.tv === TREE ? levels(k, w.perks) : {}, pv: n(w.pv), tv: TREE, ...(n(w.best) > 0 ? { best: w.best } : {}) }; }
  for (const [k, v] of Object.entries(obj(d.ended))) out.ended[k] = n(v);
  for (const [k, v] of Object.entries(obj(d.runs))) if (v && typeof v === 'object' && v.a && !v.done) out.runs[k] = { ...v, perks: levels(k, v.perks, true), at: n(v.at) || 1 };
  return out;
}
// for keepsakes the last choice wins (pv counts choices), so they can be taken back
export function merge(a, b, keepRun) { // b is added into a
  for (const [k, w] of Object.entries(b.worlds)) { const o = (a.worlds[k] ||= blank()); for (const f of ['n', 'stars', 'earned']) o[f] = Math.max(o[f], w[f]); if ((w.pv || 0) > (o.pv || 0)) { o.perks = { ...w.perks }; o.pv = w.pv; } else if ((w.pv || 0) === (o.pv || 0)) for (const [p, l] of Object.entries(w.perks)) o.perks[p] = Math.max(o.perks[p] || 0, l); Object.assign(o.twists, { ...w.twists, ...o.twists }); o.paths = { ...(w.paths || {}), ...(o.paths || {}) }; if (w.best) o.best = Math.min(o.best || Infinity, w.best); }
  for (const [k, t] of Object.entries(b.ended)) a.ended[k] = Math.max(a.ended[k] || 0, t);
  for (const [k, r] of Object.entries(b.runs)) if (k !== keepRun && (!a.runs[k] || r.at > (a.runs[k].at || 0))) a.runs[k] = r; // the run played last wins
  for (const k of Object.keys(a.runs)) if (k !== keepRun && (a.runs[k].at || 0) <= (a.ended[k] || 0)) delete a.runs[k];
  return a;
}
const read = (k) => { try { const s = localStorage.getItem(k); return s ? normal(JSON.parse(s)) : null; } catch { return null; } };
export function load() {
  const d = normal({}), a = read(KEY), b = read(BAK);
  if (a) { merge(d, a); d.amt = a.amt; } if (b) merge(d, b);
  const rich = () => Object.values(d.worlds).some((w) => w.earned), had = rich();
  for (const k of [OLD, OLD + '.bak']) { const o = read(k); if (o) { merge(d, o); if (!a) d.amt = o.amt; } } // always: an old window may still have added to it
  if (!had && rich()) Object.defineProperty(d, 'moved', { value: true, writable: true, enumerable: false }); // tell the player once
  return d;
}
export function write(d, playing) {
  for (const k of [KEY, BAK]) { const o = read(k); if (o) merge(d, o, playing); }
  try { const s = JSON.stringify(d); localStorage.setItem(KEY, s); localStorage.setItem(BAK, s); return true; } catch { return false; }
}
export const toCode = (d) => { let s = ''; for (const c of new TextEncoder().encode(JSON.stringify(d))) s += String.fromCharCode(c); return PREFIX + btoa(s); };
export function fromCode(c) { const raw = String(c).replace(/\s+/g, ''); if (!/^SW[12]:/.test(raw)) throw new Error('not a code'); return normal(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw.slice(4)), (x) => x.charCodeAt(0))))); }
