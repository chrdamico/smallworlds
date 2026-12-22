import * as E from './engine.js';
import { WORLDS, byId } from './worlds/index.js';
import { perksOf, perkEffects, branchesOf, canTake, spent } from './perks.js';
import { paintMap, hit, held, graph } from './map.js';
import { num, signed, time } from './fmt.js';
import { paint, bowls, bowlRect, pops } from './strips.js';
import { VERSION } from './version.js';
import * as S from './store.js';
import * as P from './pwa.js';

const REPO = 'chrdamico/smallworlds';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function el(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
const setT = (n, v) => { if (n && n.textContent !== v) n.textContent = v; };
const setH = (n, v) => { if (n && n._h !== v) { n._h = v; n.innerHTML = v; } };

// lists rebuild while you play, and a scroll must never press what it started on: swallow the click after a drag
let downAt = null, dragged = false, finger = -1e9; // finger: when it came down, long ago if it is up
addEventListener('touchstart', () => { finger = performance.now(); }, { capture: true, passive: true });
for (const t of ['touchend', 'touchcancel']) addEventListener(t, () => { finger = -1e9; }, { capture: true, passive: true });
addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; dragged = false; }, true);
addEventListener('pointermove', (e) => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 9) dragged = true; }, true);
addEventListener('pointercancel', () => { dragged = true; }, true);
addEventListener('click', (e) => { if (dragged && e.detail) { e.preventDefault(); e.stopPropagation(); } dragged = false; downAt = null; }, true);

// ---- what is kept ----------------------------------------------------------
const meta = S.load();
let mapSel = null, g = null, tab = 'crew', refs = {}, sig = '', newSeen = {};
function save() { const on = g && !g.ended ? g.world.id : null; if (on) { g.s.at = Date.now(); meta.runs[on] = g.s; } S.write(meta, on); }

const app = $('#app'), sheet = $('#sheet');
function theme(w) { const c = w?.colors || { bg: '#171a2b', card: '#232842', ink: '#f3efe6', dim: '#a3a8c4', accent: '#ffb35c', good: '#8fe0a8', bad: '#ff8f7d' }; for (const [k, v] of Object.entries(c)) document.documentElement.style.setProperty('--' + k, v); $('meta[name=theme-color]').content = c.bg; }
let toastT; function toast(t) { const n = $('#toast'); n.textContent = t; n.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => n.classList.remove('on'), 1700); }
function openSheet(node) { sheet.replaceChildren(el('<div></div>')); sheet.firstChild.append(node); sheet.hidden = false; sheet._live = null; sheet._pause = false; }
function closeSheet() { sheet.hidden = true; sheet.replaceChildren(); sheet._live = null; }
sheet.addEventListener('click', (e) => { if (e.target === sheet && !sheet._stay) closeSheet(); });

// ---- the shelf of worlds -----------------------------------------------------
const starsOf = (id) => { const w = meta.worlds[id]; return w?.best ? 1 + (w.best <= byId[id].pars[0] * 60) + (w.best <= byId[id].pars[1] * 60) : 0; };
function hub() {
  save(); g = null; refs = {}; theme(null); closeSheet();
  const n = el(`<div class="hub"><h1>Small Worlds</h1><p>Each one is a small game with its own rules. You cannot lose. Time stops when you leave.</p><div id="ws"></div>
    ${meta.moved ? '<p class="note">Keepsakes now belong to one world each, and grow as a tree. All your ✦ are back in the worlds where you earned them, so you can choose again. A game in progress keeps its bonuses.</p>' : ''}
    <div id="app-row"></div><button class="wide" id="fb">Send feedback</button><button class="wide" id="set">App, updates and backup</button><p class="dim" style="text-align:center;margin-top:14px;font-size:12.5px">${esc(VERSION)}</p></div>`);
  $('#set', n).onclick = appSheet;
  for (const w of WORLDS) {
    const run = meta.runs[w.id], st = starsOf(w.id), rec = meta.worlds[w.id];
    const status = run && !run.done ? `Continue · ${time(run.t)} in` : st ? `${'★'.repeat(st)}${'☆'.repeat(3 - st)} best ${time(rec.best)}` : `About ${w.minutes} minutes`;
    const b = el(`<button class="world" style="background:${w.colors.card};color:${w.colors.ink};box-shadow:inset 0 0 0 1.5px ${w.colors.accent}66"><div class="e">${w.emoji}</div><b>${esc(w.name)}</b><span>${esc(w.tagline)}</span><span class="st" style="color:${w.colors.accent}">${status}</span></button>`);
    b.onclick = () => (run && !run.done ? start(w.id, true) : rec?.earned ? again(w) : start(w.id));
    const row = el('<div class="wrow"></div>'); row.append(b); if (rec?.earned) { const k = el(`<button class="spk" style="color:${w.colors.accent}" aria-label="Keepsakes">✦ ${S.sparks(meta, w.id)}</button>`); k.onclick = () => again(w); row.append(k); } $('#ws', n).append(row);
  }
  $('#fb', n).onclick = feedback; app.replaceChildren(n); appRow();
}
let picked = {}; // which keepsake is open, per world
function again(w) { // one world: play, hills or twists, the keepsake tree
  const rec = (meta.worlds[w.id] ||= S.blank()), run = meta.runs[w.id], have = S.sparks(meta, w.id), all = perksOf(w.id), rolls = w.rolls && rec.best;
  const n = el(`<div><h3>${w.emoji} ${esc(w.name)}</h3><p class="dim">${rec.best ? `Your best is ${time(rec.best)}. ` : ''}★★ under ${w.pars[0]} minutes, ★★★ under ${w.pars[1]}.</p><button class="wide main" id="go">${run ? `Continue · ${time(run.t)} in` : rec.best ? 'Play again' : 'Play'}</button><div id="hl"></div>
    <h3 style="margin-top:20px">Keepsakes <span style="color:var(--accent)">✦ ${have}</span></h3><p class="dim">Only for ${esc(w.name)}${run ? ', from the next start' : ''}. Every step costs the same. The bottom row is the strongest.</p><div class="tree"></div><div class="node"></div><div id="tw"></div></div>`);
  if (rolls && !run) $('#go', n).remove(); else $('#go', n).onclick = () => start(w.id, !!run);
  if (rolls) { // choose one of three random hills; the offer changes only when one is finished
    const box = $('#hl', n); if (run) box.append(el('<p class="dim" style="margin-top:12px">Or drop this game and start another hill:</p>')); else box.append(el(`<p class="dim">${esc(w.rolls.intro)}</p>`));
    for (const mods of E.roll(w, rec.n + 1)) { const h = E.hardness(w, mods), b = el(`<button class="wide hill">${mods.map((m) => { const M = w.rolls.pool[m]; return `<span>${M.icon} <b class="${M.hard ? 'bad' : ''}">${esc(M.name)}</b> <small class="dim">${esc(M.desc)}</small></span>`; }).join('')}${h ? `<em>✦ +${h * 2}</em>` : ''}</button>`); let sure = !run; b.onclick = () => { if (!sure) { sure = true; toast('Tap again to drop the game in progress'); return; } start(w.id, false, null, mods); }; box.append(b); }
  }
  // the tree: one column per branch, each step needs the one above
  const tree = $('.tree', n), cur = all[picked[w.id]] ? picked[w.id] : (picked[w.id] = Object.keys(all)[0]);
  for (const B of Object.values(branchesOf(w.id))) {
    const col = el(`<div><small>${esc(B.name)}</small></div>`);
    for (const k of Object.keys(B.nodes)) { const p = all[k], l = rec.perks[k] || 0, can = canTake(w.id, rec.perks, k), b = el(`<button class="${l ? 'own' : ''} ${can && have >= p.cost(l) ? 'can' : ''} ${!l && !can ? 'far' : ''} ${k === cur ? 'cur' : ''}" aria-label="${esc(p.name)}"><i>${p.icon}</i><span>${l >= p.max ? '✓' : p.max > 1 && l ? `${l}/${p.max}` : '✦' + p.cost(l)}</span></button>`); b.onclick = () => { picked[w.id] = k; redo(); }; col.append(b); }
    tree.append(col);
  }
  const p = all[cur], l = rec.perks[cur] || 0, full = l >= p.max, can = canTake(w.id, rec.perks, cur), c = p.cost(l), pay = can && have >= c, box = $('.node', n);
  box.append(el(`<div class="card perk"><div class="info"><span class="nm">${p.icon} ${esc(p.name)}<b>${p.max > 1 ? l + '/' + p.max : ''}</b></span><span class="fx">${esc(p.desc)}</span>${!full && !can ? `<span class="fx bad">Needs ${esc(all[p.needs].name)} first.</span>` : ''}</div><button class="buy ${pay ? '' : 'no'}">${full ? 'Yours' : '✦ ' + c}</button></div>`));
  const redo = () => { const y = sheet.firstChild.scrollTop; again(w); sheet.firstChild.scrollTop = y; };
  $('.buy', box).onclick = () => { if (!pay) return; rec.perks[cur] = l + 1; rec.pv = (rec.pv || 0) + 1; save(); hub(); again(w); sheet.firstChild.scrollTop = 1e4; const t = $('.tree', sheet); if (t) t.scrollIntoView({ block: 'center' }); };
  if (spent(w.id, rec.perks)) { const b = el('<button class="wide quiet">Take all of them back and choose again (free)</button>'); b.onclick = () => { rec.perks = {}; rec.pv = (rec.pv || 0) + 1; save(); hub(); again(w); }; box.append(b); }
  if (rec.best && w.paths) { const h = Object.entries(w.paths.ways).map(([k, p]) => `<p style="margin:4px 0">${p.icon} ${esc(p.name)} ${rec.paths?.[k] ? '<span class="good">✓</span>' : '<span class="dim">not yet, ✦ 4</span>'}</p>`).join(''); $('#tw', n).append(el(`<div><h3 style="margin-top:20px">Paths</h3><p class="dim">${Object.keys(rec.paths || {}).length < 3 ? 'The next game takes one you have not finished.' : 'The next game takes a different one from last time.'} You do not get to choose.</p>${h}</div>`)); }
  if (rec.best && !w.rolls) { $('#tw', n).append(el('<h3 style="margin-top:20px">With a twist</h3>'), el('<p class="dim">✦ 5 the first time.</p>')); for (const [k, t] of Object.entries(w.twists || {})) { const b = el(`<button class="wide">${esc(t.name)}${rec.twists?.[k] ? ' ✓' : ''}<br><span class="dim" style="font-weight:400">${esc(t.desc)}</span></button>`); let sure = !run; b.onclick = () => { if (!sure) { sure = true; b.textContent = 'Tap again to drop the game in progress'; return; } start(w.id, false, k); }; $('#tw', n).append(b); } }
  openSheet(n);
}

// ---- playing -------------------------------------------------------------------
function start(id, resume, twist, mods) {
  closeSheet(); const w = byId[id];
  const P0 = w.paths && Object.keys(w.paths.ways), done = meta.worlds[id]?.paths || {}, todo = P0 && P0.filter((k) => !done[k]), pool = todo?.length ? todo : P0?.filter((k) => k !== meta.worlds[id]?.lastPath);
  const old = resume ? meta.runs[id] : null, lv = old ? old.perks || {} : { ...(meta.worlds[id]?.perks || {}) };
  g = E.createGame(w, { perks: perkEffects(lv, w), save: old, twist, mods, fate: pool && pool[Math.floor(Math.random() * pool.length)], seed: 1 + Math.floor(Math.random() * 1e9) }); g.s.perks = lv; mapSel = null;
  theme(w); tab = 'crew'; sig = ''; newSeen = {}; if (resume) for (const k in g.s.shown) newSeen[k] = 1;
  app.replaceChildren(el(`<div class="top ${P.updateReady() ? 'fresh' : ''}"><canvas></canvas><button class="corner l" aria-label="Back to all worlds">‹</button><button class="corner r" aria-label="Menu">⋯</button></div>`),
    el('<button class="ticker" aria-label="Open the story so far"><span></span></button>'), ...(w.road || w.feed ? [el('<div class="road"></div>')] : []), ...(w.market ? [el('<div class="road mk"></div>')] : []), ...(w.paths ? [el('<div class="meter" hidden></div>')] : []), el('<div class="stock"></div>'), el('<div class="list"></div>'),
    el('<div class="foot"><div class="powers"></div><div class="amt"></div><div class="tabs"></div></div>'));
  $('.corner.l').onclick = hub; $('.corner.r').onclick = menu; $('.ticker').onclick = story;
  const cv = $('.top canvas'); let drag = null;
  const move = (e) => { if (!drag) return; const r = cv.getBoundingClientRect(), b = bowlRect(g, drag, cv.clientWidth, cv.clientHeight, safeTop()); g.s.hold[drag] = Math.round(Math.max(0, Math.min(0.95, 1 - (e.clientY - r.top - b.y) / b.h)) * 20) / 20; };
  cv.onpointerdown = (e) => { if (w.strip === 'planet') { tab = 'ring'; build(); refresh(); return; } if (w.strip !== 'bowl') return; const x = e.clientX - cv.getBoundingClientRect().left; drag = bowls(g).find((k) => { const b = bowlRect(g, k, cv.clientWidth, cv.clientHeight, safeTop()); return x >= b.x - 10 && x <= b.x + b.w + 12; }); if (drag) { cv.setPointerCapture(e.pointerId); move(e); } };
  cv.onpointermove = move; cv.onpointerup = cv.onpointercancel = () => { drag = null; };
  for (const a of [1, 10, 'max']) { const b = el(`<button data-a="${a}">${a === 'max' ? 'Max' : '×' + a}</button>`); b.onclick = () => { meta.amt = a; amt(); refresh(); }; $('.amt').append(b); }
  for (const id2 of g.m.powers) { const p = E.powerOf(g, id2), b = el(`<button><i class="bar"></i><span>${p.icon} ${esc(p.name)}</span></button>`); b.onclick = () => { if (E.usePower(g, id2)) { g.r = E.rates(g); if (p.say) toast(p.say); refresh(); } else if (p.free && !E.ideasOpen(g)) toast('No ideas yet.'); }; b._p = id2; $('.powers').append(b); }
  amt(); build(); refresh();
}
const amt = () => document.querySelectorAll('.amt button').forEach((b) => b.classList.toggle('on', b.dataset.a === String(meta.amt)));
let _st = null; const safeTop = () => { if (_st == null) { const d = el('<div style="position:fixed;padding-top:env(safe-area-inset-top)"></div>'); document.body.append(d); _st = d.offsetHeight; d.remove(); } return _st; };
addEventListener('resize', () => { _st = null; });

const W0 = () => g.world, icon = (r) => g.world.things[r].icon, T = (k) => g.world.things[k];
const vis = (k) => E.shown(g, 'thing.' + k);
const costHtml = (cost) => Object.entries(cost).map(([r, v]) => `<span class="c num ${E.have(g, r) + 1e-9 < v ? 'lack' : ''}">${num(v)} ${icon(r)}</span>`).join('');
const progress = (cost) => Math.min(...Object.entries(cost).map(([r, v]) => (v ? Math.min(1, E.have(g, r) / v) : 1)));
const waitText = (cost) => { if (W0().market) for (const [r, v] of Object.entries(cost)) if (E.have(g, r) < v && g.r.sold[r]?.x && !((v - E.have(g, r)) / g.r.net[r] < 240 && g.r.net[r] > 0)) return `${icon(r)} is being sold`;  const t = E.eta(g, cost); if (t === Infinity) { for (const [r, v] of Object.entries(cost)) if (v > E.capOf(g, r)) return 'needs room'; for (const [r, v] of Object.entries(cost)) if (E.have(g, r) < v && !(g.r.net[r] > 1e-9)) return 'need ' + T(r).name; return ''; } return t < 5400 ? time(t) : '1h+'; };

// hold a button to repeat
function hold(b, fn, rate = 7) { // a tap counts when the finger comes up without having moved; a finger that rests repeats; a finger that drags scrolls
  let iv, wait, from = null; const stop = () => { clearTimeout(wait); clearInterval(iv); iv = wait = null; from = null; };
  b.onpointerdown = (e) => { if (e.button) return; stop(); from = [e.clientX, e.clientY]; wait = setTimeout(() => { wait = null; if (!b.isConnected) return stop(); fn(e); iv = setInterval(() => (b.isConnected ? fn(e) : stop()), 1000 / rate); }, 320); };
  b.onpointermove = (e) => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 9) stop(); };
  b.onpointerup = (e) => { const tap = from && wait; stop(); if (tap) fn(e); };
  b.onpointerleave = b.onpointercancel = stop; b.oncontextmenu = (e) => e.preventDefault(); b.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(e); } };
}

function structure() { // rebuild the list only when something appears, disappears or changes state
  const W = g.world;
  return tab + (g.s.path || '') + '|' + Object.keys(g.s.shown).length + '|' + Object.keys(g.s.up).length + '|' + Object.keys(g.s.goal).length + '|' + Object.keys(W.taps).filter((t) => E.tapShown(g, t)).join() + (tab === 'ring' ? '|' + g.s.ring.map((f) => f.l).join() + E.landsOpen(g).length : '') + (tab === 'ideas' ? '|' + Object.keys(W.ideas).map((i) => E.ideaState(g, i)[0]).join('') : '');
}
function build() {
  sig = structure(); const W = g.world, list = $('.list'), y = list.scrollTop, same = list._tab === tab; refs = { cards: {}, stock: {}, ideas: {}, goal: {} };
  // stores
  const stock = $('.stock'); stock.replaceChildren();
  for (const k in W.things) if (T(k).kind === 'stuff' && vis(k)) { const b = el(`<button><i>${T(k).icon}</i><b class="num"></b><small></small></button>`); b.onclick = () => about(k); stock.append(b); refs.stock[k] = { b, n: $('b', b), s: $('small', b) }; }
  if (W.space && vis(Object.keys(W.space.per)[0])) { const b = el(`<button class="sp"><i>${W.space.icon}</i><b class="num"></b><small></small></button>`); b.onclick = () => about(Object.keys(W.space.per)[0]); stock.append(b); refs.space = { b, n: $('b', b), s: $('small', b) }; }
  // tabs
  const crewName = W.crewTab, tabs = $('.tabs'); tabs.replaceChildren();
  const mk = (id, name) => { const b = el(`<button class="${tab === id ? 'on' : ''}">${esc(name)}<span class="badge" hidden></span></button>`); b.onclick = () => { tab = id; build(); refresh(); }; tabs.append(b); refs['tab_' + id] = $('.badge', b); };
  mk('crew', crewName); if (E.ideasOpen(g)) mk('ideas', W.ideasName); if (E.shown(g, 'goal')) mk('goal', W.goal.name.replace(/^The /, ''));
  if (W.ring) mk('ring', W.ring.tab);
  if (graph(g).nodes.length > 3 && graph(g).links.length > 3) { mk('map', 'Map'); tabs.lastChild.classList.add('slim'); }
  stock.style.display = tab === 'map' ? 'none' : ''; // the map shows the same numbers
  $('.amt').style.display = tab === 'crew' && Object.keys(g.s.shown).length > 2 ? '' : 'none';
  const f = document.createDocumentFragment(); ({ crew: listCrew, ideas: listIdeas, goal: listGoal, map: listMap, ring: listRing })[tab](f);
  list.replaceChildren(f); list._tab = tab; list.scrollTop = same ? y : 0;
}
function listCrew(f) {
  const W = g.world, taps = Object.keys(W.taps).filter((t) => E.tapShown(g, t));
  if (taps.length) { const d = el('<div class="taps"></div>'); for (const id of taps) { const tp = W.taps[id], b = el(`<button>${tp.icon} ${esc(tp.name)}<small>${tp.cost ? Object.entries(tp.cost).map(([r, v]) => `−${v}${icon(r)}`).join(' ') + ' → ' : ''}${Object.entries(E.tapGain(g, id)).map(([r, v]) => `+${num(v, true)}${icon(r)}`).join(' ')}</small></button>`);
    hold(b, () => { const o = E.tap(g, id); if (!o) { if (tp.cost && E.tapShown(g, id)) toast('Not enough ' + T(Object.keys(tp.cost)[0]).name + ' above the line'); return; } const [r, v] = Object.entries(o)[0], p = el(`<span class="pop">+${num(v, true)}${icon(r)}</span>`); p.style.marginLeft = Math.random() * 50 - 25 + 'px'; b.append(p); setTimeout(() => p.remove(), 700); refresh(); }); d.append(b); } f.append(d); }
  for (const [kind, title] of Object.entries(W.kinds)) {
    if (kind === 'stuff') continue; const ks = Object.keys(W.things).filter((k) => T(k).kind === kind && vis(k)); if (!ks.length) continue;
    f.append(el(`<h2>${esc(title)}</h2>`));
    for (const k of ks) {
      const c = el(`<div class="card"><button class="info"><span class="nm">${T(k).icon} <span>${esc(cap(T(k).name))}</span><b class="num"></b></span><span class="fx"></span></button></div>`), R = { c, n: $('b', c), fx: $('.fx', c) };
      if (!newSeen['thing.' + k]) { if (g.s.t > 3) c.classList.add('new'); newSeen['thing.' + k] = 1; }
      $('.info', c).onclick = () => about(k);
      if (T(k).pool) {
        const s = el('<div class="step"><button aria-label="Fewer">−</button><b class="num"></b><button aria-label="More">+</button></div>'); R.n.remove(); R.n = $('b', s); [R.minus, , R.plus] = s.children;
        const by = (sgn) => () => { const a = meta.amt === 'max' ? 1e12 : meta.amt; if (!E.assign(g, k, sgn * a) && sgn > 0) toast('Nobody is idle. Take someone off another job.'); refresh(); };
        hold(R.minus, by(-1)); hold(R.plus, by(1)); c.append(s);
      } else { const b = el('<button class="buy"><strong></strong><span class="cs"></span><i class="bar"></i></button>'); R.b = b; R.st = $('strong', b); R.cs = $('.cs', b); R.bar = $('.bar', b); hold(b, () => { const m = E.maxBuy(g, k), want = meta.amt === 'max' ? m : meta.amt; if (E.buy(g, k, Math.min(want, m))) refresh(); }, 6); c.append(b); }
      refs.cards[k] = R; f.append(c);
    }
  }
}
const cap = (s) => s[0].toUpperCase() + s.slice(1);
function listIdeas(f) {
  const W = g.world, ids = Object.keys(W.ideas).filter((i) => ['open', 'ready'].includes(E.ideaState(g, i))), done = Object.keys(W.ideas).filter((i) => g.s.up[i]);
  const drawn = new Set();
  for (const id of ids) {
    if (drawn.has(id)) continue; drawn.add(id); f.append(idea(id));
    const o = !g.m.bothWays && [].concat(W.ideas[id].or || []).find((x) => ids.includes(x) && !drawn.has(x)); if (o) { f.append(el('<div class="or">or, you can only pick one</div>')); drawn.add(o); f.append(idea(o)); f.append(el('<div style="height:8px"></div>')); }
  }
  if (!ids.length) { const all = Object.keys(W.ideas).every((i) => g.s.up[i] || E.gone(g, i) || E.ideaState(g, i) === 'closed' || (W.ideas[i].show?.path && !W.ideas[i].show.path.includes(g.s.path)) || (W.ideas[i].show?.flag && !g.m.flag[W.ideas[i].show.flag[0]])); f.append(el(`<div class="empty">${all ? `That was all of it. You know everything there is to know here.${E.shown(g, 'goal') ? ` What is left is: ${esc(W.goal.name)}.` : ''}` : 'Nothing new right now. Something you have not tried yet may help.'}</div>`)); }
  if (done.length) { f.append(el(`<h2>Known (${done.length})</h2>`)); for (const id of done.reverse()) f.append(el(`<div class="dim" style="padding:4px 6px;font-size:14px">${esc(W.ideas[id].name)}: ${esc(W.ideas[id].fx || '')}</div>`)); }
}
function pathSheet() { // the world has become another game: say what changed, once, with the clock stopped
  g.s.pathSeen = 1; const w = g.world.paths.ways[g.s.path], back = Object.entries(g.s.pathGot || {}).filter(([, n]) => n >= 1), had = !!(w.gone || []).length;
  const n = el(`<div class="fate"><div class="big">${w.icon}</div><h3>${esc(w.name)}</h3><p class="after">${esc(w.after)}</p><p><b class="good">New</b> ${esc(w.desc)}</p><p><b class="bad">But</b> ${esc(w.lose)}</p>${back.length ? `<p class="dim num">Paid back: ${back.map(([k, n]) => `${num(n)}${icon(k)}`).join(' ')}</p>` : ''}<button class="wide main">${had ? 'All right then' : 'All aboard'}</button></div>`);
  $('button', n).onclick = closeSheet; tab = 'crew'; build(); refresh(); save(); openSheet(n); sheet._pause = true;
}
function idea(id) {
  const u = g.world.ideas[id], c = el(`<div class="card idea"><div><span class="nm">${esc(u.name)}</span><p>${esc(u.desc)}</p><div class="gain">${esc(u.fx || '')}</div></div><button class="buy"><strong></strong><span class="cs" style="display:contents"></span><i class="bar"></i></button></div>`), b = $('.buy', c);
  b.onclick = () => { if (E.buyIdea(g, id)) { build(); refresh(); save(); } }; refs.ideas[id] = { b, st: $('strong', b), cs: $('.cs', b), bar: $('.bar', b) }; return c;
}
function listMap(f) {
  const cv = el('<canvas class="map"></canvas>'), cap2 = el('<div class="mapcap"></div>'); f.append(cv, cap2); refs.map = { cv, cap: cap2 };
  cv.onclick = (e) => { const b = cv.getBoundingClientRect(), k = hit(g, cv.clientWidth, cv.clientHeight, e.clientX - b.left, e.clientY - b.top); if (k && k === mapSel) return about(k); mapSel = k; refresh(); };
}
function mapText() {
  const nm = (k) => `${icon(k)} ${esc(T(k).name)}`, k = mapSel;
  if (!k) { const h = held(g).slice(0, 2); return (h.length ? h.map((x) => `<p><b class="bad">Slowed down:</b> ${nm(x.k)}, only ${Math.round(x.f * 100)}% of the ${esc(T(x.r).name)} needed.</p>`).join('') : '<p><b class="good">Everyone has what they need.</b></p>') + '<p class="dim">Green brings, red uses. Tap a circle to follow it.</p>'; }
  const by = Object.entries(g.r.by[k] || {}).filter((x) => T(x[0]) && Math.abs(x[1]) > 1e-3).sort((a, b) => b[1] - a[1]), net = g.r.net[k] || 0, out = by.map(([x, v]) => `<span class="num">${icon(x)} <em class="${v < 0 ? 'bad' : 'good'}">${signed(v)}</em></span>`).join(' ');
  const own = [...Object.keys(T(k).make || {}).map((r) => [r, g.r.by[r]?.[k] || 0]), ...Object.keys(T(k).eat || {}).map((r) => [r, g.r.by[r]?.[k] || 0])].filter((x) => vis(x[0])).map(([r, v]) => `<span class="num">${icon(r)} <em class="${v < 0 ? 'bad' : 'good'}">${signed(v)}</em></span>`).join(' ');
  const buys = Object.keys(g.world.things).filter((x) => vis(x) && T(x).buy?.[k]).map(icon).join(' ');
  return `<p><b>${nm(k)}</b>${net < -0.005 ? ` · empty in ${time(E.have(g, k) / -net)}` : ''}</p>${out ? `<p>From and to: ${out}</p>` : ''}${own ? `<p>Their work: ${own} /s</p>` : ''}${buys ? `<p class="dim">Also pays for ${buys}</p>` : ''}<p class="dim">Tap it again for more.</p>`;
}
function roadRow() { // the choice of what comes next
  const r = g.s.road, off = (k) => (r.on || []).filter((x) => x.to === k), key = [r.i, r.pick, r.next, Object.keys(g.s.shown).length, Object.keys(g.s.up).length].join(); if (refs.roadKey === key) return; refs.roadKey = key;
  const box = $('.road'); box.replaceChildren(el('<span>Next</span>')); box.classList.toggle('wide', r.next.length > 3); box.scrollLeft = 0;
  for (const id of r.next) {
    const p = E.place(g, id), o = g.m.night[id], best = {}; for (const k in g.world.things) if (vis(k) && T(k).make) { const x = o?.[k] ?? p.work[k]; if (x > 1.2) for (const q in T(k).make) best[q] = Math.max(best[q] || 0, x); }
    const b = el(`<button class="${(r.pick || r.next[0]) === id ? 'on' : ''}"><b>${p.icon} ${esc(p.name)}</b><small class="num">${Object.entries(best).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([q, x]) => `${icon(q)}×${Math.round(x * 10) / 10}`).join(' ') || (p.work.crew ? `all ×${Math.round(p.work.crew * 10) / 10}` : esc(p.good))}</small>${p.wants ? ((b) => (b ? `<small class="num">buys ${b}</small>` : ''))(Object.entries(p.wants).filter(([q, x]) => vis(q) && x >= 1.5).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([q]) => icon(q)).join('')) : ''}<small class="md">${off(id).map((x) => `<em class="good">${g.world.road.riders.who[x.w].icon} +${num(E.fare(g, x))}${icon(x.k)}</em>`).join(' ')} ${p.mood ? p.mood.icon + (off(id).length ? '' : ' ' + p.mood.name) : ''}</small></button>`); b.onclick = () => { E.steer(g, id); refresh(); }; box.append(b);
  }
}
const soldOut = (k) => E.inWindow(g).includes(k) && (g.r.sold?.[k]?.f ?? 1) < 0.1; // chosen, but there is nothing to sell
function marketRow() { // the shop window: tap what should be sold
  const box = $('.mk'), open = E.marketOpen(g); box.hidden = !open; if (!open) return; const ks = E.goodsOpen(g), key = ks.join();
  if (refs.mkKey !== key) { refs.mkKey = key; refs.mk = {}; box.replaceChildren(el(`<span>${esc(g.world.market.name)}</span>`)); for (const k of ks) { const b = el(`<button aria-label="Sell ${esc(T(k).name)}"><b>${T(k).icon}</b><small class="num"></small><small class="md"></small></button>`); b.onclick = () => { if (E.inWindow(g).includes(k)) { E.takeOut(g, k); toast(`${cap(T(k).name)} stays on the shelf now`); } else E.putInWindow(g, k); refresh(); }; box.append(b); refs.mk[k] = b; } }
  const on = E.inWindow(g); box.classList.toggle('full', ks.length > 4);
  if (W0().road) { for (const k of ks) { const b = refs.mk[k], x = g.s.mk.p[k] ?? 1, w = E.wantAt(g, k); b.classList.toggle('on', on.includes(k)); setH($('.num', b), `${num(E.priceOf(g, k), true)}`); setH($('.md', b), soldOut(k) ? '<em class="bad">none left</em>' : `<em class="${w >= 2.4 ? 'good' : w < 1 || x < 0.55 ? 'bad' : ''}">${w >= 2.4 ? 'loved' : w < 1 ? 'dull' : x < 0.55 ? 'cheap' : 'wanted'}</em>`); } return; }
  for (const k of ks) { const b = refs.mk[k], x = g.s.mk.p[k] ?? 1, w = E.wish(g, k); b.classList.toggle('on', on.includes(k)); setH($('.num', b), `${num(E.priceOf(g, k), true)}${icon(g.world.market.coin)}`); setH($('.md', b), soldOut(k) ? '<em class="bad">none left</em>' : w.mood === 'longing' ? '<em class="good">longing!</em>' : `<em class="${x < 0.6 ? 'bad' : ''}">${x < 0.6 ? 'cheap' : x > 1.25 ? 'high' : w.mood === 'bored' ? 'nobody cares' : 'fair'}</em>`.replace('nobody cares', 'bored')); }
}
// the planet: fields in a circle. Tap a field, then what should grow there
let ringSel = 0;
function listRing(f) {
  const R = g.world.ring, ring = E.fields(g), n = ring.length, open = E.landsOpen(g); if (ringSel >= n) ringSel = 0; const hole = ring.findIndex((x) => !x.l); if (hole >= 0 && ring[ringSel].l && !refs.ringPicked) ringSel = hole;
  const box = el('<div class="ring"><div class="core"></div></div>'), pos = (i, r) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return `left:${50 + Math.cos(a) * r}%;top:${50 + Math.sin(a) * r}%`; }; refs.ring = [];
  for (let i = 0; i < n; i++) { const a = ring[i].l, b = ring[(i + 1) % n].l, A = R.lands[a], B = R.lands[b], good = (A?.loves.includes(b) ? 1 : 0) + (B?.loves.includes(a) ? 1 : 0), bad = A?.hates.includes(b) || B?.hates.includes(a); if (a && b && (good || bad)) box.append(el(`<i class="tie ${bad ? 'bad' : 'good'}" style="${pos(i + 0.5, 38)}">${bad ? '✕' : good > 1 ? '♥♥' : '♥'}</i>`)); }
  for (let i = 0; i < n; i++) { const l = ring[i].l, D = R.lands[l], b = el(`<button class="${i === ringSel ? 'cur' : ''} ${l ? '' : 'hole'}" style="${pos(i, 38)};${l ? 'background:' + D.color + '55;border-color:' + D.color : ''}" aria-label="${l ? D.name : 'Empty field'}"><span>${l ? D.icon : '+'}</span><small class="num"></small></button>`); b.onclick = () => { ringSel = i; refs.ringPicked = 1; build(); refs.ringPicked = 1; refresh(); }; box.append(b); refs.ring.push($('small', b)); }
  refs.core = $('.core', box); f.append(box);
  const cur = ring[ringSel].l; f.append(el(`<h2>${cur ? 'Plant something else here? It needs a moment to grow.' : 'This field is empty. What should grow here?'}</h2>`)); refs.lands = {};
  const made = (l) => [...new Set(Object.keys(g.world.things).filter((k) => T(k).land === l && vis(k)).flatMap((k) => Object.keys(T(k).make)))].map(icon).join('');
  for (const l of open) { const D = R.lands[l], c = el(`<button class="card land ${l === cur ? 'on' : ''}"><span class="info"><span class="nm">${D.icon} ${esc(D.name)} <small class="dim">${made(l)}</small></span><span class="fx">loves ${D.loves.filter((x) => open.includes(x)).map((x) => R.lands[x].icon).join(' ') || '…'}${D.hates.some((x) => open.includes(x)) ? ' <u class="bad">· bothered by ' + D.hates.filter((x) => open.includes(x)).map((x) => R.lands[x].icon).join(' ') + '</u>' : ''}</span></span><span class="df num"></span></button>`); c.onclick = () => { if (E.setLand(g, ringSel, l)) { build(); refresh(); save(); } }; f.append(c); refs.lands[l] = $('.df', c); }
}
function ringLive() {
  const R = g.world.ring, ring = g.s.ring, open = E.landsOpen(g); ring.forEach((x, i) => refs.ring[i] && setT(refs.ring[i], x.l ? (x.a < 1 ? 'growing' : '×' + num(E.fieldPower(g, i), true)) : ''));
  setH(refs.core, open.map((l) => `<span>${R.lands[l].icon} <b>×${num(E.landMul(g, l), true)}</b></span>`).join(''));
  for (const l of open) { if (ring[ringSel].l === l) { setT(refs.lands[l], 'here now'); continue; } const r = ring.slice(); r[ringSel] = { l, a: 1 }; setH(refs.lands[l], open.map((x) => { const d = E.landMul(g, x, r, true) - E.landMul(g, x, ring, true); return Math.abs(d) > 0.01 ? `<em class="${d > 0 ? 'good' : 'bad'}">${R.lands[x].icon}${d > 0 ? '+' : '−'}${num(Math.abs(d), true)}</em>` : ''; }).join(' ')); }
}
function feedRow() {
  const F = g.world.feed, box = $('.road'), open = E.feedOpen(g); box.hidden = !open; if (!open) return;
  const ways = E.feedWays(g), key = ways.join(); if (refs.feedKey !== key) { refs.feedKey = key; refs.feed = {}; box.replaceChildren(el(`<span>${esc(F.name)}</span>`)); for (const w of ways) { const W = F.ways[w], b = el(`<button><b>${W.icon} ${esc(W.name)}</b><small>grows ×${W.grow}</small><small class="md num"></small></button>`); b.onclick = () => { E.setFeed(g, w); refresh(); }; box.append(b); refs.feed[w] = b; } }
  const have = E.have(g, F.food), prod = g.r.prod[F.food] || 0, other = Object.entries(g.r.by[F.food] || {}).reduce((s, [k, v]) => s + (v < 0 && k !== F.thing ? -v : 0), 0);
  for (const w of ways) { const b = refs.feed[w], need = E.feedNeed(g, w), left = prod - other - need; b.classList.toggle('on', (g.s.feed || ways[0]) === w); const t = left < 0 ? have / -left : Infinity; setH($('.md', b), `<em class="${t < 20 ? 'bad' : ''}">−${num(need)}${icon(F.food)}${t < 600 ? ' · ' + (t >= 60 ? Math.round(t / 60) + 'm' : Math.ceil(t) + 's') : ''}</em>`); }
}
function listGoal(f) {
  const G = g.world.goal, d = el(`<div class="goal"><p style="margin:4px 4px 12px"><b style="font-size:19px">${esc(G.name)}</b><br><span class="dim">${esc(G.desc)}</span></p></div>`);
  for (const r in G.needs) { const need = E.goalNeed(g, r), keep = G.keep?.includes(r), c = el(`<div class="card"><div class="info"><span class="nm">${icon(r)} ${esc(cap(T(r).name))}</span><span class="fx num"></span><div class="track"><i></i></div></div></div>`), R = { fx: $('.fx', c), i: $('.track i', c), need };
    if (g.s.goal[r]) { c.append(el('<div class="paid">✓</div>')); setT(R.fx, num(need)); R.i.style.width = '100%'; } else { const b = el(`<button class="buy">${keep ? 'Arrive' : 'Deliver'}</button>`); b.onclick = () => { if (E.payGoal(g, r)) { build(); refresh(); save(); } }; c.append(b); R.b = b; refs.goal[r] = R; } d.append(c); }
  f.append(d);
}

const per = (k) => { // what one more of these does, right now
  const th = T(k), m = g.r.mul[k] ?? 1, out = [];
  for (const r in th.make || {}) out.push(`<u class="good">${signed(E.outOf(g, k, r, m))}${icon(r)}</u>`);
  for (const r in th.eat || {}) out.push(`<u class="bad">−${num(th.eat[r] * E.tempo(g) * (g.m.eat[k] ?? 1) * (g.m.eat[r] ?? 1) * (g.r.ph && !th.eatAlways ? (E.unitMul(g, k) ? phaseWork(k) : 0) : 1), true)}${icon(r)}</u>`);
  if (th.sell) out.push(`<u>sells ${num(th.sell * E.tempo(g) * m, true)}</u>`);
  return out.length ? out.join(' ') + '<u>/s</u>' : '';
};
const phaseWork = (k) => { const ph = g.r.ph, o = g.m.night[ph.id], th = T(k); return o?.[k] ?? o?.[th.kind] ?? ph.work?.[k] ?? ph.work?.[th.kind] ?? 1; };

function refresh() {
  if (!g) return; if (structure() !== sig && performance.now() - finger > 4000) build(); // never move things under a finger
  const W = g.world;
  const many = Object.keys(refs.stock).length + (refs.space ? 1 : 0) > 6; $('.stock').classList.toggle('many', many); // seven or more: by now the pictures say enough
  for (const [k, R] of Object.entries(refs.stock)) { const n = g.r.net[k] || 0, c = E.capOf(g, k), full = c < Infinity && E.have(g, k) >= c * 0.995; setT(R.n, num(E.have(g, k)) + (T(k).unit || '')); setH(R.s, `${many ? '' : esc(T(k).name)} <em class="${n < -0.005 ? 'bad' : n > 0.005 ? 'good' : ''}">${full ? 'full' : Math.abs(n) > 0.005 ? signed(n) : ''}</em>`); R.b.classList.toggle('full', full); }
  if (refs.space) { const s = E.space(g), full = s.free < 1; setT(refs.space.n, `${num(s.used)}/${num(s.room)}`); setH(refs.space.s, full ? `${W.space.name} <em class="bad">full</em>` : W.space.name); refs.space.b.classList.toggle('full', full); }
  for (const b of document.querySelectorAll('.powers button')) { const p = E.powerOf(g, b._p), w8 = E.powerWait(g, b._p), on = (g.s.buff?.id === b._p && g.s.t < g.s.buff.until) || (p.free && g.s.free); b.classList.toggle('no', w8 > 0 && !on); b.classList.toggle('live', !!on); setT(b.lastChild, `${p.icon} ${on ? (p.free ? 'Next one is free' : Math.ceil(g.s.buff.until - g.s.t) + 's') : w8 > 0 ? time(w8) : p.name}`); b.firstChild.style.width = 100 * (1 - w8 / p.cool) + '%'; }
  $('.top').classList.toggle('rush', E.rushMul(g) > 1);
  if (W.road) roadRow(); if (W.feed) feedRow(); if (W.market) marketRow(); if (W.ring) { badge('ring', g.s.ring.filter((f) => !f.l).length); if (tab === 'ring') ringLive(); }
  if (W.paths) { const M = E.meter(g), box = $('.meter'); box.hidden = !M; if (M) { box.classList.toggle('low', M.v < 0.6); setH(box, `<b>${esc(M.M.name)}</b> ${M.M.now && M.M.menu ? M.M.now.map(([k, v]) => `<span class="num ${v < 0.6 ? 'bad' : ''}">${icon(k)} ${Math.round(v * 100)}%</span>`).join('') : `<span class="num">${Math.round(M.v * 100)}% fed</span>${M.low ? `<span class="bad">${icon(M.low)} needs more</span>` : ''}`}<em class="num">${esc(W.kinds[M.M.to])} ×${num(M.x, true)}</em>`); } }
  if (tab === 'map') setH(refs.map.cap, mapText());
  const last = g.s.log[g.s.log.length - 1]; if (last) setT($('.ticker span'), last.text);
  const ready = Object.keys(W.ideas).filter((i) => E.ideaState(g, i) === 'ready').length ; badge('ideas', ready);
  if (E.shown(g, 'goal')) badge('goal', Object.keys(W.goal.needs).filter((r) => !g.s.goal[r] && E.have(g, r) >= E.goalNeed(g, r)).length);
  if (tab === 'crew') for (const [k, R] of Object.entries(refs.cards)) {
    const th = T(k), have = E.have(g, k); let fx = per(k);
    if (th.crewPool) fx = `${num(E.headcount(g, k))} in all, ${num(have)} idle · ` + fx; else if (!th.make && !th.eat && !th.sell) fx = esc(th.desc);
    if (th.eat && have >= 1 && !g.s.off[k] && g.r.thr[k] < 0.97) { const lack = Object.keys(th.eat).sort((a, b) => E.spare(g, a) - E.spare(g, b))[0]; fx += ` <u class="bad">short of ${esc(T(lack).name)}, at ${Math.round(g.r.thr[k] * 100)}%</u>`; }
    if (th.land && th.make && have >= 1) { const x = E.landMul(g, th.land); fx += ` <u class="${x < 1 ? 'bad' : ''}">· ${W.ring.lands[th.land].icon}×${num(x, true)}</u>`; }
    if (g.s.off[k]) fx = 'Resting. Tap to wake them.';
    if (g.r.ph && th.make && have >= 1) { const x = phaseWork(k); if (W.road ? x < 0.7 || x > 1.4 : x < 0.95) fx += W.road ? (x > 1 ? ' <u class="good">· busy here</u>' : ' <u>· slow here</u>') : ` <u>· ${x < 0.2 ? 'asleep' : 'sleepy'}</u>`; }
    setH(R.fx, fx); setT(R.n, num(th.crewPool ? E.headcount(g, k) : have)); R.c.classList.toggle('off', !!g.s.off[k]);
    if (th.pool) { R.plus.classList.toggle('no', E.have(g, th.pool) < 1); R.minus.classList.toggle('no', have < 1); continue; }
    const m = E.maxBuy(g, k), n = Math.max(1, meta.amt === 'max' ? m : Math.min(meta.amt, Math.max(1, m))), cost = E.costOf(g, k, n), ok = m > 0;
    R.b.classList.toggle('no', !ok); setT(R.st, ok ? (n > 1 ? `Get ${num(n)}` : 'Get 1') : (E.noRoom(g, k) ? `No ${W.space.one} free` : waitText(cost) || 'Get 1')); setH(R.cs, costHtml(cost)); R.bar.style.width = ok ? '0' : progress(cost) * 100 + '%';
  }
  if (tab === 'ideas') for (const [id, R] of Object.entries(refs.ideas)) { const cost = E.ideaCost(g, id), ok = E.canPay(g, cost); R.b.classList.toggle('no', !ok); setT(R.st, ok ? W.ideasVerb : waitText(cost)); setH(R.cs, costHtml(cost)); R.bar.style.width = ok ? '0' : progress(cost) * 100 + '%'; }
  if (tab === 'goal') for (const [r, R] of Object.entries(refs.goal)) { const h = E.have(g, r), ok = h >= R.need, w = ok ? '' : waitText({ [r]: R.need }); setT(R.fx, `${num(h)} of ${num(R.need)}${w ? ' · ' + w : ''}`); R.i.style.width = Math.min(100, (100 * h) / R.need) + '%'; R.b.classList.toggle('no', !ok); }
  if (!sheet.hidden && sheet._live) sheet._live();
}
function badge(id, n) { const b = refs['tab_' + id]; if (!b) return; b.hidden = !n; setT(b, String(n)); }

// ---- sheets ---------------------------------------------------------------------
function about(k) {
  const th = T(k), n = el(`<div><h3>${th.icon} ${esc(cap(th.name))}</h3><p class="dim">${esc(th.desc || '')}</p><div class="num" id="d"></div></div>`), nameOf = (x) => (x === 'sold' ? 'Sold in the window' : x === 'itself' ? 'Grows by itself' : x === 'rot' ? 'Spoils' : `${T(x).icon} ${esc(cap(T(x).name))}`);
  if (E.spaceUse(g, k) && !th.pool) { const row = el('<div style="display:flex;gap:8px"></div>'); for (const [t, f] of [['1', () => 1], ['10%', (h) => Math.ceil(h * 0.1)], ['Half', (h) => Math.floor(h / 2)]]) { const b = el(`<button class="wide">${th.kind === 'machine' ? `Take ${t === 'Half' ? 'half' : t} down` : `Send ${t === 'Half' ? 'half' : t} off`}</button>`); b.onclick = () => { const x = E.dismiss(g, k, f(E.have(g, k))); toast(x ? `${num(x)} left. ${cap(g.world.space.name)} free.` : 'The last one stays.'); refresh(); }; row.append(b); } n.append(row); }
  const breeds = g.world.space && Object.keys(th.make || {}).some((r) => E.spaceUse(g, r));
  if ((th.eat || breeds) && !th.crewPool && !th.pool) { const b = el(`<button class="wide"></button>`), lab = () => (b.textContent = g.s.off[k] ? 'Back to work' : breeds ? 'Let them rest (no new ones for now)' : 'Let them rest (stops using supplies)'); lab(); b.onclick = () => { E.toggle(g, k); lab(); refresh(); }; n.append(b); }
  openSheet(n);
  sheet._live = () => {
    let h = ''; const rows = Object.entries(g.r.by[k] || {}).filter((x) => Math.abs(x[1]) > 1e-3).sort((a, b) => b[1] - a[1]);
    if (rows.length) h += '<table>' + rows.map(([x, v]) => `<tr><td>${nameOf(x)}</td><td class="${v < 0 ? 'bad' : 'good'}">${signed(v)}/s</td></tr>`).join('') + `<tr><td>Together</td><td>${signed(g.r.net[k])}/s</td></tr></table>`;
    if (th.make || th.eat) { h += '<table>'; for (const r in th.make || {}) h += `<tr><td>All of them make</td><td class="good">${signed(g.r.by[r]?.[k] > 0 ? g.r.by[r][k] : 0)} ${icon(r)}/s</td></tr>`; for (const r in th.eat || {}) h += `<tr><td>All of them use</td><td class="bad">${signed(Math.min(0, g.r.by[r]?.[k] || 0))} ${icon(r)}/s</td></tr>`; h += `<tr><td>Bonus right now</td><td>×${num(g.r.mul[k] ?? 1, true)}</td></tr></table>`; }
    const c = E.capOf(g, k); if (c < Infinity) h += `<p>Room for ${num(c)}.</p>`;
    const uses = Object.keys(g.world.things).filter((x) => vis(x) && (T(x).buy?.[k] || T(x).eat?.[k])); if (uses.length) h += `<p class="dim">Used for: ${uses.map((x) => T(x).name).join(', ')}.</p>`;
    setH($('#d', n), h);
  }; sheet._live();
}
function story() { openSheet(el(`<div><h3>So far</h3>${g.s.log.slice().reverse().map((l) => `<p><span class="dim num" style="font-size:12px">${time(l.t) || '0s'}</span> ${esc(l.text)}</p>`).join('')}</div>`)); }
function menu() {
  const w = g.world, tw = w.twists?.[g.s.twist], md = (g.s.mods || []).map((m) => w.rolls.pool[m]), n = el(`<div><h3>${w.emoji} ${esc(w.name)}</h3><p class="dim num">${time(g.s.t)} so far${tw ? ` · ${esc(tw.name)}: ${esc(tw.desc)}` : ''}<br>★★ under ${w.pars[0]} minutes, ★★★ under ${w.pars[1]}</p>${g.s.path ? `<p>${w.paths.ways[g.s.path].icon} <b>${esc(w.paths.ways[g.s.path].name)}</b> <span class="dim">${esc(w.paths.ways[g.s.path].desc)} ${esc(w.paths.ways[g.s.path].lose)}</span></p>` : ''}${md.map((m) => `<p>${m.icon} <b>${esc(m.name)}</b> <span class="dim">${esc(m.desc)}</span></p>`).join('')}${P.updateReady() ? '<button class="wide main" id="u">Update to the new version</button><p class="dim" style="font-size:13px">Takes a second. You come back right here.</p>' : ''}<button class="wide ${P.updateReady() ? '' : 'main'}" id="a">Send feedback</button><button class="wide" id="b">All worlds</button><button class="wide" id="c">Start this world over</button></div>`);
  if ($('#u', n)) $('#u', n).onclick = update; $('#a', n).onclick = feedback; $('#b', n).onclick = hub; let sure = false; $('#c', n).onclick = (e) => { if (!sure) { sure = true; e.target.textContent = 'Tap again to start over'; return; } start(w.id, false, g.s.twist, g.s.mods); }; openSheet(n);
}
function facts() {
  if (!g) return `Shelf · ${VERSION} · keepsakes ${JSON.stringify(Object.fromEntries(Object.entries(meta.worlds).map(([k, v]) => [k, v.perks])))} · best ${JSON.stringify(Object.fromEntries(Object.entries(meta.worlds).map(([k, v]) => [k, Math.round(v.best || 0)])))}`;
  const s = g.s, W = g.world; return [`${W.id} · ${time(s.t)} · ${VERSION}${s.twist ? ' · twist ' + s.twist : ''}${s.path ? ' · path ' + s.path : ''}${s.mods?.length ? ' · ' + s.mods.join('+') : ''} · keepsakes ${JSON.stringify(s.perks)} · taps ${s.clicks}`,
    Object.keys(W.things).filter((k) => s.a[k] >= 0.5).map((k) => k + ' ' + num(s.a[k])).join(', '), 'ideas: ' + Object.entries(s.up).map(([k, t]) => k + '@' + (t / 60).toFixed(1)).join(' ')].join('\n');
}
function feedback() {
  const f = facts(), n = el(`<div><h3>Feedback</h3><div class="chips"></div><textarea placeholder="What felt good? What was dull or unclear?"></textarea><p class="dim" style="font-size:13px">Opens a GitHub issue with your words and where you are in the game. Issues in this repo are public.</p><a class="wide main" target="_blank" rel="noopener">Send on GitHub</a><button class="wide" id="cp">Copy, to paste to Claude</button></div>`), ta = $('textarea', n), on = new Set();
  const text = () => [[...on].join(', '), ta.value.trim()].filter(Boolean).join('\n\n'), a = $('a', n);
  const upd = () => { const t = text(); a.href = `https://github.com/${REPO}/issues/new?title=${encodeURIComponent(((g ? g.world.name + ': ' : '') + (t.split('\n')[0] || 'Feedback')).slice(0, 80))}&body=${encodeURIComponent(t + '\n\n```\n' + f + '\n```')}`; };
  for (const c of ['Fun', 'Boring part', 'Too slow', 'Too fast', 'Confusing', 'Hard to read', 'Bug']) { const b = el(`<button>${c}</button>`); b.onclick = () => { on.has(c) ? on.delete(c) : on.add(c); b.classList.toggle('on'); upd(); }; $('.chips', n).append(b); }
  ta.oninput = upd; upd(); $('#cp', n).onclick = async () => { try { await navigator.clipboard.writeText(text() + '\n\n' + f); toast('Copied'); } catch { toast('Could not copy'); } }; openSheet(n);
}
function finish() {
  const w = g.world, t = g.s.t, rec = (meta.worlds[w.id] ||= S.blank()), tw = g.s.twist; let gain = 0; const why = [];
  const give = (n, s) => { gain += n; why.push(`<tr><td>${s}</td><td>✦ ${n}</td></tr>`); };
  const base = w.minutes >= 50 ? 8 : 5; give(base, rec.n ? 'Finished again' : 'First time');
  if (g.s.path) rec.lastPath = g.s.path; if (g.s.path && !(rec.paths ||= {})[g.s.path]) { rec.paths[g.s.path] = 1; give(4, w.paths.ways[g.s.path].name); }
  const hard = E.hardness(w, g.s.mods); if (hard) give(hard * 2, 'A hard ' + w.rolls.name);
  rec.n++; const st = 1 + (t <= w.pars[0] * 60) + (t <= w.pars[1] * 60);
  if (tw && !rec.twists[tw]) { rec.twists[tw] = 1; give(5, w.twists[tw].name); }
  if (!tw) { for (let i = Math.max(2, rec.stars + 1); i <= st; i++) give(2, `Under ${w.pars[i - 2]} minutes`); rec.stars = Math.max(rec.stars, st); } const old = rec.best; if (!tw) rec.best = Math.min(rec.best || Infinity, t); else rec.best ||= t;
  rec.earned += gain; delete meta.runs[w.id]; meta.ended[w.id] = Date.now(); g.ended = true; const f = g; save();
  const n = el(`<div style="text-align:center"><div style="font-size:64px">${w.emoji}</div><h3>${esc(w.goal.name)}</h3><p>${esc(w.goal.end)}</p><p class="num" style="font-size:22px;color:var(--accent)">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</p><p class="num">${time(t)}${old ? ` · best before: ${time(old)}` : ''}</p><table class="num" style="text-align:left">${why.join('')}</table><button class="wide main">Choose keepsakes</button><button class="wide" id="f">Send feedback</button></div>`);
  $('.main', n).onclick = () => { sheet._stay = false; g = null; hub(); again(w); }; $('#f', n).onclick = () => { g = f; sheet._stay = false; feedback(); const b = el('<button class="wide">Back to the worlds</button>'); b.onclick = () => { g = null; hub(); }; sheet.firstChild.firstChild.append(b); };
  openSheet(n); sheet._stay = true;
}

// ---- the app itself: install, update, backup ------------------------------------
function appRow() { // on the shelf: only what needs doing
  const r = $('#app-row'); if (!r) return; r.replaceChildren();
  if (P.updateReady()) { const b = el('<button class="wide main">Update to the new version</button>'); b.onclick = update; r.append(b); }
  else if (!P.standalone()) { const b = el('<button class="wide main">Install on this device</button>'); b.onclick = install; r.append(b); }
}
function update() { save(); if (!P.applyUpdate()) toast('Nothing to update'); }
async function install() {
  if (P.canPrompt()) { if (await P.promptInstall()) toast('Installed'); return; }
  const have = Object.keys(meta.worlds).length || Object.keys(meta.runs).length;
  openSheet(el(`<div><h3>Install</h3>${P.isIOS() ? '<p>1. Tap the share button of the browser.</p><p>2. Choose <b>Add to Home Screen</b>.</p>' : '<p>Open the browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.</p>'}<p class="dim">It then opens full screen and works without a connection.</p>${have ? '<p class="dim">If the installed app starts empty, copy a backup code here first (App, updates and backup) and restore it there.</p>' : ''}</div>`));
}
function appSheet() {
  const n = el(`<div><h3>App</h3><p class="dim">Version ${esc(VERSION)}<br><span id="off"></span></p><button class="wide" id="chk">Check for updates</button>${P.standalone() ? '' : '<button class="wide" id="ins">Install on this device</button>'}
    <h3 style="margin-top:22px">Backup</h3><p class="dim">Progress is saved on this device by itself. A backup code moves it to another phone, browser or the installed app.</p><button class="wide" id="exp">Make a backup code</button><button class="wide" id="imp">Restore from a code</button><div id="area"></div></div>`), c = $('#chk', n), area = $('#area', n);
  const ready = () => { c.textContent = 'Update to the new version'; c.classList.add('main'); c.onclick = update; };
  P.offlineReady().then((ok) => { $('#off', n).textContent = ok ? 'Ready to play offline.' : 'Not ready for offline play yet.'; });
  c.onclick = async () => { c.textContent = 'Checking…'; const r = await P.check(); if (r === 'ready') return ready(); c.textContent = { latest: 'You have the latest version', offline: 'Could not check. Are you online?', unavailable: 'Updates are not available in this browser' }[r]; };
  if (P.updateReady()) ready(); if ($('#ins', n)) $('#ins', n).onclick = install;
  $('#exp', n).onclick = () => { save(); const code = S.toCode(meta), a = el(`<div><textarea readonly style="margin-top:10px">${code}</textarea><button class="wide main" id="cp">Copy the code</button></div>`), ta = $('textarea', a); area.replaceChildren(a); ta.onclick = () => ta.select();
    $('#cp', a).onclick = async () => { try { await navigator.clipboard.writeText(code); toast('Backup code copied'); } catch { ta.select(); toast('Select the code and copy it'); } }; if (navigator.share) { const b = el('<button class="wide">Share the code</button>'); b.onclick = () => navigator.share({ text: code }).catch(() => {}); a.append(b); } a.scrollIntoView(); };
  $('#imp', n).onclick = () => { const a = el('<div><textarea style="margin-top:10px" placeholder="SW1:…"></textarea><p class="dim" style="font-size:13px">Only adds. For a world in progress, the one you played last is kept.</p><button class="wide main" id="ok">Restore</button></div>'); area.replaceChildren(a); $('#ok', a).onclick = () => { try { S.merge(meta, S.fromCode($('textarea', a).value)); save(); hub(); toast('Progress restored'); } catch { toast('That code does not look right'); } }; a.scrollIntoView(); };
  openSheet(n);
}

// ---- time -----------------------------------------------------------------------
let prev = performance.now(), acc = 0, ui = 0, sv = 0;
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(0.5, (now - prev) / 1000); prev = now;
  if (!g || document.hidden || g.ended || (sheet._pause && !sheet.hidden)) return;
  acc += dt * (window.__speed || 1); while (acc >= 0.1) { E.step(g, 0.1); acc -= 0.1; }
  for (const e of g.events) if (e.type === 'fare') pops.push({ t: now, text: `${W0().road.riders.who[e.w].icon} +${num(e.n)}${icon(e.k)}` }); g.events.length = 0;
  if (g.s.pathGot && !g.s.pathSeen && sheet.hidden) pathSheet();
  if (now - ui > 160) { ui = now; refresh(); } paint($('.top canvas'), g, now, safeTop()); if (tab === 'map' && refs.map) paintMap(refs.map.cv, g, now, mapSel);
  if (now - sv > 5000) { sv = now; save(); }
  if (g.s.done) finish();
}
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); prev = performance.now(); });
addEventListener('pagehide', save);
if (new URLSearchParams(location.search).has('dev')) window.__sw = { get g() { return g; }, E, start, refresh, hub, meta };
hub();
const back = sessionStorage.getItem('sw.back'); sessionStorage.removeItem('sw.back');
if (back && byId[back] && meta.runs[back]) { start(back, true); toast('Updated'); } else if (back) toast('Updated');
requestAnimationFrame(frame);
P.init((why) => { if (why === 'launch' && !g) return update(); appRow(); $('.top')?.classList.toggle('fresh', P.updateReady()); }, () => { save(); sessionStorage.setItem('sw.back', g && !g.ended ? g.world.id : '-'); });
navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear the save
