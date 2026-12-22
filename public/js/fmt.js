const U = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi'];
export function num(x, dec = false) {
  const a = Math.abs(x);
  if (a < 1000) return a >= 100 ? String(Math.floor(x)) : a >= 10 ? (dec ? String(+x.toFixed(1)) : String(Math.floor(x + 1e-9))) : dec ? String(+x.toFixed(2)) : String(Math.floor(x + 1e-9));
  const i = Math.min(U.length - 1, Math.floor(Math.log10(a) / 3)), v = x / 1000 ** i;
  return (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2)) + U[i];
}
export const signed = (x) => (x >= 0 ? '+' : '−') + num(Math.abs(x), true);
export function time(s) {
  if (!Number.isFinite(s)) return '';
  if (s < 60) return Math.ceil(s) + 's';
  if (s < 3600) return Math.floor(s / 60) + 'm ' + String(Math.floor(s % 60)).padStart(2, '0') + 's';
  return Math.floor(s / 3600) + 'h ' + Math.floor((s % 3600) / 60) + 'm';
}
