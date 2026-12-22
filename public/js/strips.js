// The strip at the top shows each world's special rule, live. One painter per kind of rule.
import * as E from './engine.js';
const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t)), rgb = (c) => `rgb(${c})`;
const hash = (i) => { const x = Math.sin(i * 127.1) * 43758.5; return x - Math.floor(x); };
const crowd = (n, max) => Math.min(max, Math.round(n < 12 ? n : 12 + 14 * Math.log10(n / 12)));

function sky(c, w, h, g, now, top) {
  const ph = E.phase(g), day = ph.id === 'day', edge = Math.min(1, ph.frac * 8, (1 - ph.frac) * 8);
  const light = day ? 0.5 + edge / 2 : 0.5 - edge / 2;
  const gr = c.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, rgb(mix([17, 20, 44], [96, 150, 205], light))); gr.addColorStop(1, rgb(mix([52, 44, 92], [255, 196, 140], light)));
  c.fillStyle = gr; c.fillRect(0, 0, w, h);
  if (light < 0.5) { c.fillStyle = '#fff'; for (let i = 0; i < 30; i++) { c.globalAlpha = (0.5 - light) * (0.6 + 0.6 * Math.sin(now / 700 + i)); c.fillRect(hash(i) * w, hash(i + 50) * h * 0.6, 1.6, 1.6); } c.globalAlpha = 1; }
  const x = 56 + ph.frac * (w - 112), y = top + 76 - Math.sin(ph.frac * Math.PI) * 36;
  c.fillStyle = day ? '#fff0bd' : '#e8ebff'; c.beginPath(); c.arc(x, y, day ? 12 : 9, 0, 7); c.fill();
  if (!day) { c.fillStyle = rgb(mix([17, 20, 44], [96, 150, 205], light)); c.beginPath(); c.arc(x + 4, y - 2, 8, 0, 7); c.fill(); }
  const roof = (i) => h - 13 - hash(i + 7) * 19, n = 9, bw = w / n;
  c.fillStyle = rgb(mix([14, 14, 28], [62, 48, 66], light));
  for (let i = 0; i < n; i++) { c.fillRect(i * bw, roof(i), bw + 1, h); if (hash(i + 3) > 0.5) c.fillRect(i * bw + bw * 0.6, roof(i) - 7, 6, 8); }
  if (light < 0.5) { c.fillStyle = '#ffd98a'; for (let i = 0; i < 26; i++) if (hash(i + 90) > 0.35) c.fillRect(hash(i + 20) * w, h - 9 + hash(i) * 5, 2.4, 3); }
  const birds = crowd(E.have(g, 'pigeon') + E.have(g, 'sparrow') * 0.5, 60);
  c.strokeStyle = c.fillStyle = rgb(mix([150, 150, 190], [40, 36, 58], light)); c.lineWidth = 1.7;
  for (let i = 0; i < birds; i++) {
    const fly = day && hash(i + 11) > 0.45;
    if (fly) { const sp = 0.012 + hash(i) * 0.02, bx = ((hash(i + 5) * w + now * sp) % (w + 20)) - 10, by = top + 14 + hash(i + 9) * 40 + Math.sin(now / 500 + i) * 3, f = Math.sin(now / 90 + i * 2) * 3; c.beginPath(); c.moveTo(bx - 4, by - f); c.lineTo(bx, by); c.lineTo(bx + 4, by - f); c.stroke(); }
    else { const bx = hash(i + 31) * w, ri = Math.min(n - 1, Math.floor(bx / bw)); c.beginPath(); c.ellipse(bx, roof(ri) - 2.5, 3.2, 2.3, 0, 0, 7); c.fill(); c.fillRect(bx + 1.6, roof(ri) - 6, 2, 3); }
  }
  if (!day) { c.fillStyle = '#ff9f8f'; for (let i = 0; i < crowd(E.have(g, 'rat') * 0.7, 18); i++) { const bx = (hash(i + 60) * w + now * 0.03) % w; c.fillRect(bx, h - 3, 5, 2.4); } }
  label(c, w, top, `${ph.name} · ${Math.ceil(ph.left)}s`);
}
function label(c, w, top, t, y = 19) { c.font = '600 13px ui-rounded, system-ui, sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = '#0008'; c.strokeText(t, w / 2, top + y); c.fillStyle = '#fff'; c.fillText(t, w / 2, top + y); }

export const bowls = (g) => Object.keys(g.world.things).filter((k) => g.world.things[k].grow && E.shown(g, 'thing.' + k));
export function bowlRect(g, k, w, h, top) { const b = bowls(g), i = b.indexOf(k), pad = 54, ww = (w - pad * 2 - (b.length - 1) * 14) / b.length; return { x: pad + i * (ww + 14), y: top + 26, w: ww, h: h - top - 32 }; }
function bowl(c, w, h, g, now, top) {
  c.fillStyle = '#3a261d'; c.fillRect(0, 0, w, h);
  for (const k of bowls(g)) {
    const r = bowlRect(g, k, w, h, top), f = Math.min(1, E.have(g, k) / E.capOf(g, k)), hold = E.holdOf(g, k), th = g.world.things[k];
    c.save(); c.beginPath(); c.roundRect(r.x, r.y, r.w, r.h, [4, 4, 24, 24]); c.fillStyle = '#1f130e'; c.fill(); c.clip();
    const top2 = r.y + r.h * (1 - f), puff = 1 + f * 2;
    c.fillStyle = th.color; c.beginPath(); c.moveTo(r.x, r.y + r.h);
    for (let x = 0; x <= r.w; x += 6) c.lineTo(r.x + x, top2 + Math.sin(x / 17 + now / 900) * puff + Math.sin(x / 7 - now / 600));
    c.lineTo(r.x + r.w, r.y + r.h); c.fill();
    c.fillStyle = '#0002'; for (let i = 0; i < 9; i++) { const p = (now / (2600 + hash(i) * 2500) + hash(i + 4)) % 1; if (f > 0.05) { c.beginPath(); c.arc(r.x + hash(i + 8) * r.w, r.y + r.h - p * r.h * f, 1.5 + hash(i) * 3, 0, 7); c.fill(); } }
    if (g.s.up.marks) { c.fillStyle = '#8fe08a33'; c.fillRect(r.x, r.y + r.h * 0.38, r.w, r.h * 0.24); }
    c.restore();
    const ly = r.y + r.h * (1 - hold); c.strokeStyle = '#fff'; c.lineWidth = 1.6; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(r.x, ly); c.lineTo(r.x + r.w, ly); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(r.x + r.w, ly, 7, 0, 7); c.fill(); c.fillStyle = '#3a261d'; c.font = '700 10px system-ui'; c.textAlign = 'center'; c.fillText('↕', r.x + r.w, ly + 3.5);
    c.font = '600 12.5px ui-rounded, system-ui, sans-serif'; c.fillStyle = '#fff'; c.fillText(`${Math.round(f * 100)}% full · keep ${Math.round(hold * 100)}%`, r.x + r.w / 2, r.y - 7);
  }
}
const LAYERS = [[0, '#5a4632'], [8, '#2c2b33'], [20, '#6e3b30'], [45, '#27506a'], [80, '#4a3a63'], [110, '#7a3b1f'], [400, '#c2622a']];
function shaft(c, w, h, g, now, top) {
  const d = E.have(g, 'depth'), span = 40, y0 = top + 46;
  c.fillStyle = '#33493a'; c.fillRect(0, 0, w, h);
  for (const [m, col] of LAYERS) { const y = y0 + ((m - d) / span) * h; if (y < h) { c.fillStyle = col; c.fillRect(0, Math.max(0, y), w, h); } }
  c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { const m = Math.floor(d / 40) * 40 - 40 + hash(i) * 120, y = y0 + ((m - d) / span) * h; if (m > 45 && m < 80) { c.globalAlpha = 0.4 + 0.5 * Math.sin(now / 500 + i); c.fillRect(hash(i + 9) * w, y, 3, 3); } } c.globalAlpha = 1;
  c.fillStyle = '#0a0d0e'; c.fillRect(w * 0.18, 0, w * 0.36, y0 + 12);
  const n = crowd(E.headcount(g, 'mole'), 20);
  for (let i = 0; i < n; i++) { const x = w * 0.2 + ((i * 37) % Math.max(1, w * 0.32)), y = y0 + 9 - (i % 3) * 1.5 + Math.abs(Math.sin(now / 180 + i)) * -2; c.fillStyle = '#7d6a5c'; c.beginPath(); c.ellipse(x, y, 5, 4, 0, 0, 7); c.fill(); c.fillStyle = '#ffd98a'; c.fillRect(x + 2, y - 5, 2.6, 2.6); }
  c.font = '700 17px ui-rounded, system-ui, sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText(`${d < 10 ? d.toFixed(1) : Math.floor(d)} m`, w * 0.36, top + 24);
  if (!E.gaugeOn(g)) return;
  const G = g.world.gauge, v = g.s.gauge.v ?? 1, x0 = w * 0.6, ww = w - x0 - 56, max = 2, lo = G.sweet[0] - g.m.gaugeWide, hi = G.sweet[1] + g.m.gaugeWide, y = top + 40;
  c.fillStyle = '#0006'; c.beginPath(); c.roundRect(x0 - 8, top + 8, ww + 16, 62, 10); c.fill();
  const gr = c.createLinearGradient(x0, 0, x0 + ww, 0); gr.addColorStop(0, '#6fb7ff'); gr.addColorStop(0.4, '#ffe08a'); gr.addColorStop(1, '#ff6a4d'); c.fillStyle = gr; c.fillRect(x0, y, ww, 7);
  c.strokeStyle = '#8ee3b5'; c.lineWidth = 2.5; c.strokeRect(x0 + (lo / max) * ww, y - 3, ((hi - lo) / max) * ww, 13);
  const nx = x0 + Math.min(1, v / max) * ww; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(nx, y + 9); c.lineTo(nx - 5, y + 18); c.lineTo(nx + 5, y + 18); c.fill();
  c.font = '600 12px ui-rounded, system-ui, sans-serif'; c.fillText(v < lo ? 'Too cold' : v > hi ? 'Too hot' : 'Just right', x0 + ww / 2, top + 25); c.fillStyle = '#ddd'; c.fillText(`work ×${E.gaugeMul(g).toFixed(2)}`, x0 + ww / 2, top + 67 - 2);
}
const LAND = { meadow: [[126, 190, 240], [98, 158, 84]], forest: [[96, 146, 150], [40, 92, 66]], market: [[226, 150, 120], [150, 104, 84]], hills: [[150, 160, 196], [112, 112, 124]], coast: [[140, 212, 228], [226, 206, 152]], bones: [[70, 56, 104], [148, 132, 126]], town: [[232, 168, 128], [128, 140, 92]] };
let seenAt = null, was = null, since = 0;
function road(c, w, h, g, now, top) {
  const ph = E.phase(g); if (seenAt !== ph.id) { was = seenAt || ph.id; seenAt = ph.id; since = now; }
  const t = Math.min(1, (now - since) / 1600), A = LAND[was], B = LAND[ph.id], skyC = mix(A[0], B[0], t), land = mix(A[1], B[1], t), go = now * 0.012;
  const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, rgb(mix(skyC, [20, 16, 40], 0.45))); gr.addColorStop(1, rgb(skyC)); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  const ridge = (sp, y, amp, col) => { c.fillStyle = rgb(col); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) { const u = (x + go * sp) / 60; c.lineTo(x, y + Math.sin(u) * amp + Math.sin(u * 2.3) * amp * 0.4); } c.lineTo(w, h); c.fill(); };
  ridge(0.5, h - 30, ph.id === 'hills' ? 17 : 6, mix(land, skyC, 0.55));
  const prop = { meadow: '🌼', forest: '🌲', market: '⛺', hills: '🪨', coast: '🌴', bones: '🐚', town: '🏡' }[ph.id]; c.textAlign = 'center'; c.globalAlpha = t;
  for (let i = 0; i < 9; i++) { const span = w + 80, x = ((((hash(i + 3) * span - go * 1.6) % span) + span) % span) - 40; c.font = `${(ph.id === 'meadow' ? 10 : 18) + hash(i) * 10}px system-ui`; c.fillText(prop, x, h - 13 + hash(i + 7) * 3); }
  c.globalAlpha = 1; ridge(2, h - 11, 1.5, land);
  // the tortoise and its town
  const x = w * 0.46, bob = Math.sin(now / 420) * 1.6, y = h - 14 + bob, n = E.have(g, 'plate'), R = 27 + Math.min(13, 4 * Math.log10(1 + n)), H = R * 0.62;
  c.fillStyle = '#8fae6d'; for (let i = 0; i < 4; i++) { const s = Math.sin(now / 420 + i * 1.6); c.beginPath(); c.roundRect(x - R * 0.8 + i * R * 0.48 + s * 3, y - 6, 8, 14 - bob - Math.max(0, s) * 2, 3); c.fill(); }
  c.beginPath(); c.ellipse(x + R + 8, y - 9 + Math.sin(now / 840) * 1.5, 9, 6.5, -0.2, 0, 7); c.fill(); c.fillRect(x + R - 8, y - 11, 14, 8); c.fillStyle = '#1b1426'; c.beginPath(); c.arc(x + R + 12, y - 11, 1.4, 0, 7); c.fill();
  const homes = crowd(E.space(g).used * 0.35, 26); for (let i = 0; i < homes; i++) { const u = homes < 2 ? 0 : ((i * 0.618) % 1) * 1.6 - 0.8, hx = x + u * R, base = y - 4 - H * Math.sqrt(1 - u * u) + 3, s = 5 + hash(i) * 4, hh = 5 + hash(i + 5) * 8; c.fillStyle = ['#f3d9b1', '#e8b4a0', '#cfe0e8', '#f6efc8'][i % 4]; c.fillRect(hx - s / 2, base - hh, s, hh + 3); c.fillStyle = ['#b5473c', '#7a4a86', '#3f6d8c'][i % 3]; c.beginPath(); c.moveTo(hx - s / 2 - 1.5, base - hh); c.lineTo(hx, base - hh - 5); c.lineTo(hx + s / 2 + 1.5, base - hh); c.fill(); }
  c.fillStyle = '#6b5134'; c.beginPath(); c.ellipse(x, y - 4, R, H, 0, Math.PI, 0); c.fill(); c.strokeStyle = '#8d6f49'; c.lineWidth = 1.5; for (let i = -1; i <= 1; i++) { c.beginPath(); c.arc(x + i * R * 0.5, y - 5, R * 0.24, Math.PI, 0); c.stroke(); }
  c.fillStyle = '#0005'; c.fillRect(0, h - 3, w, 3); c.fillStyle = '#ffc46b'; c.fillRect(0, h - 3, w * ph.frac, 3);
  label(c, w, top, `${ph.name}${ph.mood ? ` ${ph.mood.icon} ${ph.mood.name}` : ''} · ${Math.ceil(ph.left)}s`);
}
function cloud(c, x, y, s) { c.beginPath(); c.ellipse(x, y, s * 1.5, s * 0.55, 0, 0, 7); c.ellipse(x - s * 0.5, y - s * 0.4, s * 0.6, s * 0.55, 0, 0, 7); c.ellipse(x + s * 0.45, y - s * 0.5, s * 0.75, s * 0.7, 0, 0, 7); c.fill(); }
function shop(c, w, h, g, now, top) {
  const open = E.marketOpen(g), on = open ? E.inWindow(g) : [], k = on[on.length - 1], tone = { rain: [70, 100, 135], wind: [90, 160, 160], snow: [150, 175, 205], thunder: [62, 58, 100], rainbow: [120, 150, 215] }[k] || [88, 140, 190];
  const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, rgb(mix(tone, [16, 26, 46], 0.45))); gr.addColorStop(1, rgb(mix(tone, [255, 225, 190], 0.3))); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  c.fillStyle = '#ffffff44'; for (let i = 0; i < 6; i++) cloud(c, ((hash(i) * (w + 120) + now * (0.004 + hash(i + 2) * 0.008)) % (w + 120)) - 60, top + 26 + hash(i + 5) * 50, 10 + hash(i + 8) * 9);
  const x = w * 0.5, y = h - 20 + Math.sin(now / 900) * 1.5; c.font = '14px system-ui'; c.textAlign = 'center';
  const nb = crowd(E.have(g, 'balloon'), 7); for (let i = 0; i < nb; i++) { c.fillText('🎈', ((i * 61 + now * 0.012) % (w + 30)) - 15, top + 38 + hash(i + 3) * 26 + Math.sin(now / 700 + i) * 3); }
  const nk = crowd(E.have(g, 'kite'), 5); for (let i = 0; i < nk; i++) { const a = x - 70 - i * 21, b = top + 34 + Math.sin(now / 800 + i * 2) * 5 + (i % 2) * 12; c.strokeStyle = '#fff6'; c.lineWidth = 1; c.beginPath(); c.moveTo(a, b); c.lineTo(x - 40, y - 6); c.stroke(); c.fillText('🪁', a, b); }
  if (k) { const P2 = { rain: '💧', wind: '🍃', snow: '❄️', thunder: '⚡', rainbow: '✨' }[k]; c.font = '9px system-ui'; for (let i = 0; i < 9; i++) { const t = (now / 1500 + hash(i)) % 1; c.globalAlpha = 1 - t; c.fillText(P2, x + (hash(i + 4) - 0.5) * 92 + (k === 'wind' ? t * 40 : 0), y + 6 + t * 22); } c.globalAlpha = 1; }
  c.fillStyle = '#f3f8ff'; cloud(c, x, y + 6, 44);
  c.fillStyle = '#8a5a3c'; c.fillRect(x - 32, y - 36, 64, 36); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#fff3dd' : '#e2574c'; c.fillRect(x - 36 + i * 12, y - 44, 12, 11); } c.fillStyle = '#fff2b8'; c.fillRect(x - 27, y - 29, 54, 24); c.fillStyle = '#5c3a26'; c.fillRect(x - 27, y - 6, 54, 3);
  c.font = on.length > 1 ? '16px system-ui' : '19px system-ui'; on.forEach((r, i) => c.fillText(g.world.things[r].icon, x + (i - (on.length - 1) / 2) * 25, y - 11));
  if (k) label(c, w, top, `${g.world.things[k].name}: ${Math.round((g.s.mk.p[k] ?? 1) * 100)}% of the usual price`); else if (open) label(c, w, top, 'The window is empty');
}
function planet(c, w, h, g, now, top) {
  c.fillStyle = '#0d0d22'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(now / 1500 + i)); c.fillStyle = '#fff'; c.fillRect(hash(i) * w, hash(i + 70) * h, 1.5, 1.5); } c.globalAlpha = 1;
  const R = g.world.ring, ring = g.s.ring, n = ring.length, r = 16 + n * 1.15, x = w / 2, y = top + (h - top) / 2 + 3, turn = now / 26000 * Math.PI * 2, step = (Math.PI * 2) / n;
  const moons = crowd(E.have(g, 'moon'), 5), orb = (i) => { const a = now / 2600 + i * 1.9; return [x + Math.cos(a) * (r + 44 + i * 9), y + Math.sin(a) * 9, Math.sin(a)]; }; const draw = (front) => { for (let i = 0; i < moons; i++) { const [a, b, z] = orb(i); if (z > 0 === front) { c.fillStyle = '#e9e6ff'; c.beginPath(); c.arc(a, b, 4, 0, 7); c.fill(); } } };
  draw(false); const glow = c.createRadialGradient(x, y, r, x, y, r + 22); glow.addColorStop(0, '#8ef0c855'); glow.addColorStop(1, '#8ef0c800'); c.fillStyle = glow; c.beginPath(); c.arc(x, y, r + 22, 0, 7); c.fill();
  ring.forEach((f, i) => { const a = turn - Math.PI / 2 + i * step; c.fillStyle = f.l ? R.lands[f.l].color : '#4a4668'; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a - step / 2, a + step / 2 + 0.02); c.fill(); });
  c.fillStyle = '#6b4a3a'; c.beginPath(); c.arc(x, y, r * 0.62, 0, 7); c.fill(); c.fillStyle = g.s.up.fire ? '#ff9a5c' : '#4d3329'; c.beginPath(); c.arc(x, y, r * (0.27 + 0.03 * Math.sin(now / 500)), 0, 7); c.fill();
  c.textAlign = 'center'; const stick = (ch, a, d, s) => { c.save(); c.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); c.rotate(a + Math.PI / 2); c.font = `${s}px system-ui`; c.fillText(ch, 0, 0); c.restore(); };
  ring.forEach((f, i) => { if (f.l) stick(R.lands[f.l].icon, turn - Math.PI / 2 + i * step, r - 1, 6 + 8 * f.a); });
  const folk = Object.keys(g.world.things).filter((k) => g.world.things[k].kind === 'folk' && E.have(g, k) >= 1); folk.forEach((k, j) => stick(g.world.things[k].icon, -now / 9000 + (j * Math.PI * 2) / folk.length, r + 11 + Math.abs(Math.sin(now / 260 + j)) * 2, 11));
  draw(true); const hole = ring.filter((f) => !f.l).length; if (hole) label(c, w, top, hole > 1 ? `${hole} empty fields. Tap the planet` : 'An empty field. Tap the planet');
}
const NIGHT = { yard: [34, 34, 48], garden: [30, 62, 52], town: [66, 48, 84], forest: [16, 42, 40], snow: [92, 108, 146], theatre: [92, 34, 50], light: [26, 60, 96], moon: [54, 50, 104] };
export const pops = []; // [{ t, text }] what a passenger just left
function rail(c, w, h, g, now, top) {
  const ph = E.phase(g); if (seenAt !== ph.id) { was = NIGHT[seenAt] ? seenAt : ph.id; seenAt = ph.id; since = now; } if (!NIGHT[was]) was = ph.id;
  const t = Math.min(1, (now - since) / 1600), land = mix(NIGHT[was], NIGHT[ph.id], t), dawn = g.s.shown.goal ? 1 : 0, go = now * 0.045;
  const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b0e22'); gr.addColorStop(1, rgb(mix(land, dawn ? [255, 170, 110] : [80, 80, 130], dawn ? 0.65 : 0.3))); c.fillStyle = gr; c.fillRect(0, 0, w, h);
  c.fillStyle = '#fff'; for (let i = 0; i < 34; i++) { c.globalAlpha = 0.3 + 0.4 * Math.abs(Math.sin(now / 1300 + i)); c.fillRect(hash(i) * w, hash(i + 60) * h * 0.55, 1.5, 1.5); } c.globalAlpha = 1;
  const mr = ph.id === 'moon' ? 21 : 9; c.fillStyle = '#f4efd6'; c.beginPath(); c.arc(w * 0.8, top + 34, mr, 0, 7); c.fill();
  c.fillStyle = rgb(mix(land, [0, 0, 0], 0.35)); c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, h - 28 - Math.sin((x + go * 0.12) / 55) * (ph.id === 'snow' ? 17 : 6) - Math.sin((x + go * 0.12) / 23) * 3); c.lineTo(w, h); c.fill();
  const prop = { yard: '🏭', garden: '🌿', town: '🏢', forest: '🌲', snow: '🏔️', theatre: '🎭', light: '🗼', moon: '⭐' }[ph.id]; c.textAlign = 'center'; c.globalAlpha = 0.75 * t; for (let i = 0; i < 7; i++) { const span = w + 80, x = ((((hash(i + 3) * span - go * 0.5) % span) + span) % span) - 40; c.font = `${15 + hash(i) * 9}px system-ui`; c.fillText(prop, x, h - 19); } c.globalAlpha = 1;
  c.fillStyle = '#0a0c1a'; c.fillRect(0, h - 13, w, 13); c.fillStyle = '#4a4d6d'; c.fillRect(0, h - 13, w, 2); for (let i = -1; i < w / 18 + 1; i++) c.fillRect(i * 18 - (go % 18), h - 10, 9, 2);
  const n = Math.min(9, 1 + crowd(E.have(g, 'wagon'), 8)), col = { sleeper: '#5a5f9e', express: '#c2473f', ghost: '#7fb8b0' }[g.s.path] || '#3f6a5e', x0 = w * 0.76, bump = (i) => Math.abs(Math.sin(now / 150 + i)) * 0.9; if (g.s.path === 'ghost') c.globalAlpha = 0.78 + 0.15 * Math.sin(now / 600);
  for (let i = 0; i < n; i++) { const x = x0 - 34 - i * 33, y = h - 33 + bump(i); if (x < -34) break; c.fillStyle = col; c.beginPath(); c.roundRect(x, y, 30, 17, 3); c.fill(); c.fillStyle = '#ffdf93'; for (let j = 0; j < 3; j++) { c.globalAlpha *= hash(i * 3 + j + Math.floor(now / 9000)) > 0.25 ? 1 : 0.35; c.fillRect(x + 4 + j * 8.5, y + 4, 5.5, 6); c.globalAlpha = 1; } c.fillStyle = '#15182b'; for (const q of [7, 23]) { c.beginPath(); c.arc(x + q, y + 18, 3, 0, 7); c.fill(); } }
  const y = h - 36 + bump(4); c.fillStyle = '#2c2f4e'; c.beginPath(); c.roundRect(x0, y + 4, 34, 16, [3, 8, 3, 3]); c.fill(); c.fillRect(x0, y - 4, 12, 12); c.fillRect(x0 + 24, y - 3, 5, 9); c.fillStyle = '#ffdf93'; c.fillRect(x0 + 3, y - 1, 6, 6); c.globalAlpha = 0.22; c.beginPath(); c.moveTo(x0 + 34, y + 11); c.lineTo(w, y - 2); c.lineTo(w, y + 26); c.fill(); c.globalAlpha = 1; c.fillStyle = '#15182b'; for (const q of [7, 18, 28]) { c.beginPath(); c.arc(x0 + q, y + 21, 3.6, 0, 7); c.fill(); }
  c.fillStyle = '#fff'; for (let i = 0; i < 7; i++) { const u = (now / 1700 + i / 7) % 1; c.globalAlpha = 0.28 * (1 - u); c.beginPath(); c.arc(x0 + 26 - u * 90, y - 6 - u * 15, 3 + u * 7, 0, 7); c.fill(); } c.globalAlpha = 1;
  const R = g.world.road, on = g.s.road.on || []; c.textAlign = 'center'; c.font = '14px system-ui'; const gap = Math.min(58, (w - 130) / Math.max(1, on.length)); // who is riding, and where to
  on.forEach((x, i) => { const px = w * 0.43 + (i - (on.length - 1) / 2) * gap, there = g.s.road.next.includes(x.to); c.globalAlpha = there ? 1 : 0.6; c.fillStyle = there ? '#96e2b133' : '#0005'; c.beginPath(); c.roundRect(px - gap / 2 + 2, top + 27, gap - 4, 21, 10); c.fill(); c.fillStyle = '#fff'; c.fillText(`${R.riders.who[x.w].icon}›${R.places[x.to].icon}`, px, top + 42); }); c.globalAlpha = 1;
  for (let i = pops.length - 1; i >= 0; i--) { const u = (now - pops[i].t) / 2600; if (u >= 1) { pops.splice(i, 1); continue; } c.globalAlpha = Math.min(1, u * 8, (1 - u) * 3); c.font = '700 16px ui-rounded, system-ui'; c.lineWidth = 4; c.strokeStyle = '#000a'; const y = h - 38 - u * 16; c.strokeText(pops[i].text, w * 0.4, y); c.fillStyle = '#96e2b1'; c.fillText(pops[i].text, w * 0.4, y); c.globalAlpha = 1; }
  c.fillStyle = '#ffc76b'; c.fillRect(0, h - 3, w * ph.frac, 3); label(c, w, top, `${ph.name}${ph.mood ? ` ${ph.mood.icon} ${ph.mood.name}` : ''} · ${Math.ceil(ph.left)}s`);
}
const P = { rail, sky, bowl, shaft, road, shop, planet };
export function paint(cv, g, now, top) {
  const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(3, devicePixelRatio || 1);
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); P[g.world.strip](c, w, h, g, now, top);
}
