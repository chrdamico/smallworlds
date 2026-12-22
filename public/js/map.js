// The map: who makes and uses what, right now. Stores are the big circles, helpers sit on the lines between them.
import * as E from './engine.js';
import { num, signed } from './fmt.js';
const hash = (i) => { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); };
export function graph(g) {
  const T = g.world.things, seen = Object.keys(T).filter((k) => E.shown(g, 'thing.' + k)), nodes = seen.filter((k) => T[k].kind === 'stuff' || seen.some((x) => T[x].make?.[k])), links = [];
  for (const k of seen) {
    const out = Object.keys(T[k].make || {}).filter((r) => nodes.includes(r)), inn = [...Object.keys(T[k].eat || {}), ...Object.keys(T[k].grow?.eats || {})].filter((r) => nodes.includes(r));
    if ((out.length || inn.length) && (E.count(g, k) > 0 || nodes.includes(k))) links.push({ k, out, inn });
  }
  if (g.world.market && g.r.sold) { const s = seen.find((k) => T[k].sell), inn = E.inWindow(g), out = [g.world.market.coin, g.world.market.mail].filter((r) => nodes.includes(r)); if (s && E.have(g, s) >= 1 && inn.length && out.length) links.push({ k: s, inn, out }); }
  return { nodes, links };
}
const flow = (g, r, k) => (g.world.things[k].sell ? g.r.by[r]?.sold ?? Object.entries(g.r.by[r] || {}).reduce((s, [x, v]) => s + (g.world.market.goods[x] ? v : 0), 0) : g.r.by[r]?.[k] || 0);
function layout(g, w, h) {
  const { nodes, links } = graph(g), pos = {}, cx = w / 2, cy = h / 2 - 8, rx = Math.min(w / 2 - 66, 170), ry = h / 2 - 82, hubs = [];
  // evenly spaced along the oval, not by angle, so the sides do not get crowded
  const at = [], N = 720; let len = 0; for (let i = 0; i <= N; i++) { const a = -Math.PI / 2 + (i / N) * Math.PI * 2; if (i) len += Math.hypot(rx * (Math.cos(a) - Math.cos(at[i - 1][0])), ry * (Math.sin(a) - Math.sin(at[i - 1][0]))); at.push([a, len]); }
  nodes.forEach((k, i) => { const a = at.find((x) => x[1] >= (len * i) / nodes.length)[0]; pos[k] = { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry, r: 25, a }; });
  for (const [i, l] of links.entries()) {
    if (nodes.includes(l.k)) continue;
    const all = [...l.inn, ...l.out].map((r) => pos[r]), x = all.reduce((s, p) => s + p.x, 0) / all.length, y = all.reduce((s, p) => s + p.y, 0) / all.length, p = { x: x + hash(i) * 8 - 4, y: y + hash(i + 40) * 8 - 4, r: 15 };
    if (all.length === 1) { p.x += Math.cos(all[0].a) * 52; p.y += Math.sin(all[0].a) * 52 + 6; } pos[l.k] = p; hubs.push(p);
  }
  const fixed = nodes.flatMap((k) => [pos[k], { x: pos[k].x, y: pos[k].y + 32, r: 17 }]); // the numbers below a circle need room too
  for (let n = 0; n < 160; n++) for (const p of hubs) {
    for (const q of [...fixed, ...hubs]) { if (p === q) continue; const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy) || 1, m = p.r + q.r + (q.r === 15 ? 14 : 7); if (d < m) { const s = ((m - d) / d) * 0.4; p.x += dx * s; p.y += dy * s; } }
    p.x = Math.max(20, Math.min(w - 20, p.x)); p.y = Math.max(20, Math.min(h - 26, p.y));
  }
  return { nodes, links, pos };
}
let L = null, key = '';
const lay = (g, w, h) => { const G = graph(g), k = [g.world.id, w, h, G.nodes, G.links.map((l) => l.k + (g.world.things[l.k].sell ? l.inn : ''))].join(); if (k !== key) { key = k; L = layout(g, w, h); } return L; };
export function hit(g, w, h, x, y) { const { pos } = lay(g, w, h); let b = null, bd = 34; for (const k in pos) { const d = Math.hypot(pos[k].x - x, pos[k].y - y) - pos[k].r * 0.4; if (d < bd) { bd = d; b = k; } } return b; }
// what is held back, worst first
export function held(g) {
  const T = g.world.things, out = [];
  for (const k in T) { const f = g.r.thr[k] ?? 1; if (f > 0.93 || E.count(g, k) < 1 || g.s.off[k] || !(T[k].eat || T[k].grow?.eats) || T[k].crewPool) continue; const r = Object.keys(T[k].eat || T[k].grow.eats).sort((a, b) => E.have(g, a) - E.have(g, b))[0]; out.push({ k, r, f }); }
  return out.sort((a, b) => a.f - b.f);
}
export function paintMap(cv, g, now, sel) {
  const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(3, devicePixelRatio || 1); if (!w || !h) return;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
  const { nodes, links, pos } = lay(g, w, h), T = g.world.things, C = g.world.colors;
  const near = (l) => !sel || l.k === sel || l.inn.includes(sel) || l.out.includes(sel), lit = new Set(sel ? [sel] : Object.keys(pos)); if (sel) for (const l of links) if (near(l)) [l.k, ...l.inn, ...l.out].forEach((x) => lit.add(x));
  const line = (a, b, rate, col, on, i) => {
    const mx = (a.x + b.x) / 2 + (b.y - a.y) * 0.12, my = (a.y + b.y) / 2 - (b.x - a.x) * 0.12, v = Math.abs(rate), lw = v > 1e-3 ? Math.min(7, 1.4 + Math.log10(1 + v) * 1.3) : 1;
    c.globalAlpha = on ? (v > 1e-3 ? 0.5 : 0.2) : 0.07; c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.moveTo(a.x, a.y); c.quadraticCurveTo(mx, my, b.x, b.y); c.stroke();
    if (!on || v < 1e-3) return; c.globalAlpha = 1; c.fillStyle = col; const n = Math.min(5, 1 + Math.floor(Math.log10(1 + v)));
    for (let j = 0; j < n; j++) { const t = (now / 1700 + j / n + hash(i)) % 1, u = 1 - t; c.beginPath(); c.arc(u * u * a.x + 2 * u * t * mx + t * t * b.x, u * u * a.y + 2 * u * t * my + t * t * b.y, 1.6 + lw * 0.35, 0, 7); c.fill(); }
  };
  links.forEach((l, i) => { const p = pos[l.k], on = near(l); for (const r of l.inn) if (r !== l.k) line(pos[r], p, flow(g, r, l.k), C.bad, on && (!sel || l.k === sel || r === sel || l.out.includes(sel)), i); for (const r of l.out) if (r !== l.k) line(p, pos[r], flow(g, r, l.k), C.good, on && (!sel || l.k === sel || r === sel || l.inn.includes(sel)), i + 9); });
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const k in pos) {
    const p = pos[k], big = nodes.includes(k), net = g.r.net[k] || 0, slow = !big && (g.r.thr[k] ?? 1) < 0.93; c.globalAlpha = lit.has(k) ? 1 : 0.22;
    c.beginPath(); c.arc(p.x, p.y, p.r, 0, 7); c.fillStyle = big ? C.card : C.bg; c.fill(); c.lineWidth = k === sel ? 3 : big ? 2.2 : 1.4; c.strokeStyle = k === sel ? '#fff' : big ? (net < -0.005 ? C.bad : net > 0.005 ? C.good : C.dim) : slow ? C.bad : C.dim; c.stroke();
    c.font = `${big ? 20 : 15}px system-ui`; c.fillStyle = '#fff'; c.fillText(T[k].icon, p.x, p.y + 1);
    const tag = (t, y, col, f) => { c.font = f; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = C.bg; c.strokeText(t, p.x, y); c.fillStyle = col; c.fillText(t, p.x, y); };
    if (big) { tag(num(E.have(g, k)), p.y + p.r + 8, C.ink, '700 13px ui-rounded, system-ui'); if (Math.abs(net) > 0.005) tag(signed(net), p.y + p.r + 21, net < 0 ? C.bad : C.good, '600 11px ui-rounded, system-ui'); }
    else tag(num(E.count(g, k)), p.y + p.r + 6, slow ? C.bad : C.dim, '600 11px ui-rounded, system-ui');
  }
  c.globalAlpha = 1; c.textBaseline = 'alphabetic';
}
