// Progress. Two copies in this browser, merged on every write, so an old window can add to it but never undo it.
import { PERKS } from './perks.js';
const KEY = 'smallworlds.v1', BAK = KEY + '.bak', PREFIX = 'SW1:';
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {}), n = (x) => (Number.isFinite(x) ? x : 0);
export function normal(d) {
  d = obj(d); const out = { sparks: 0, earned: n(d.earned), perks: {}, worlds: {}, runs: {}, ended: {}, amt: [1, 10, 'max'].includes(d.amt) ? d.amt : 1 };
  for (const [k, v] of Object.entries(obj(d.perks))) if (PERKS[k]) out.perks[k] = Math.max(0, Math.min(PERKS[k].max, Math.floor(n(v))));
  for (const [k, v] of Object.entries(obj(d.worlds))) { const w = obj(v); out.worlds[k] = { n: n(w.n), stars: n(w.stars), twists: obj(w.twists), ...(n(w.best) > 0 ? { best: w.best } : {}) }; }
  for (const [k, v] of Object.entries(obj(d.ended))) out.ended[k] = n(v);
  for (const [k, v] of Object.entries(obj(d.runs))) if (v && typeof v === 'object' && v.a && !v.done) out.runs[k] = { ...v, at: n(v.at) || 1 };
  return purse(out);
}
export const spent = (perks) => Object.entries(perks).reduce((s, [k, l]) => { for (let i = 0; i < l; i++) s += PERKS[k].cost(i); return s; }, 0);
function purse(d) { d.sparks = Math.max(0, d.earned - spent(d.perks)); return d; }
export function merge(a, b, keepRun) { // b is added into a
  a.earned = Math.max(a.earned, b.earned);
  for (const [k, l] of Object.entries(b.perks)) a.perks[k] = Math.max(a.perks[k] || 0, l);
  for (const [k, w] of Object.entries(b.worlds)) { const o = (a.worlds[k] ||= { n: 0, stars: 0, twists: {} }); o.n = Math.max(o.n, w.n); o.stars = Math.max(o.stars, w.stars); Object.assign(o.twists, { ...w.twists, ...o.twists }); if (w.best) o.best = Math.min(o.best || Infinity, w.best); }
  for (const [k, t] of Object.entries(b.ended)) a.ended[k] = Math.max(a.ended[k] || 0, t);
  for (const [k, r] of Object.entries(b.runs)) if (k !== keepRun && (!a.runs[k] || r.at > (a.runs[k].at || 0))) a.runs[k] = r; // the run played last wins
  for (const k of Object.keys(a.runs)) if (k !== keepRun && (a.runs[k].at || 0) <= (a.ended[k] || 0)) delete a.runs[k];
  return purse(a);
}
const read = (k) => { try { const s = localStorage.getItem(k); return s ? normal(JSON.parse(s)) : null; } catch { return null; } };
export function load() { const d = normal({}), a = read(KEY), b = read(BAK); if (a) { merge(d, a); d.amt = a.amt; } if (b) merge(d, b); return d; }
export function write(d, playing) {
  for (const k of [KEY, BAK]) { const o = read(k); if (o) merge(d, o, playing); }
  try { const s = JSON.stringify(d); localStorage.setItem(KEY, s); localStorage.setItem(BAK, s); return true; } catch { return false; }
}
export const toCode = (d) => { let s = ''; for (const c of new TextEncoder().encode(JSON.stringify(d))) s += String.fromCharCode(c); return PREFIX + btoa(s); };
export function fromCode(c) { const raw = String(c).replace(/\s+/g, ''); if (!raw.startsWith(PREFIX)) throw new Error('not a code'); return normal(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(raw.slice(PREFIX.length)), (x) => x.charCodeAt(0))))); }
