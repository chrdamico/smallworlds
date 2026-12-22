// Installing, updating, working offline.
let deferred = null, reg = null, tell = () => {}, going = false;
export const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const canPrompt = () => !!deferred;
export async function promptInstall() { if (!deferred) return false; deferred.prompt(); const { outcome } = await deferred.userChoice; deferred = null; tell(); return outcome === 'accepted'; }
export const updateReady = () => !!(reg?.waiting && navigator.serviceWorker.controller);
export function applyUpdate() { if (!updateReady()) return false; going = true; reg.waiting.postMessage('go'); return true; }
const settled = (w) => new Promise((ok) => { const f = () => { if (['installed', 'activated', 'redundant'].includes(w.state)) ok(w.state); }; w.addEventListener('statechange', f); f(); });
// 'ready' · 'latest' · 'offline' · 'unavailable'
export async function check() {
  if (!reg) return 'unavailable';
  try { await reg.update(); } catch { return updateReady() ? 'ready' : 'offline'; }
  if (reg.installing) { const st = await settled(reg.installing); if (st === 'redundant') return 'offline'; }
  tell(); return updateReady() ? 'ready' : 'latest';
}
export async function offlineReady() { try { if (!navigator.serviceWorker?.controller) return false; for (const k of await caches.keys()) if (k.startsWith('smallworlds-') && (await (await caches.open(k)).match('./js/app.js'))) return true; } catch { /* no storage */ } return false; }
export async function init(onChange, beforeReload) {
  tell = onChange;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; tell(); });
  addEventListener('appinstalled', () => { deferred = null; tell(); });
  if (!('serviceWorker' in navigator) || !(location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) return;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (going) { beforeReload(); location.reload(); } });
  try { reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }); } catch { return; }
  reg.addEventListener('updatefound', () => { const w = reg.installing; if (w) settled(w).then(() => tell()); });
  if (updateReady()) tell('launch'); // downloaded last time: switch now, before anything has started
  let last = Date.now(); check();
  const again = () => { if (document.hidden || Date.now() - last < 10 * 60e3) return; last = Date.now(); check(); };
  document.addEventListener('visibilitychange', again); setInterval(again, 60e3);
}
