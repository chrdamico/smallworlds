import { Worker } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
// run many bot games at once, leaving two cores for the rest of the Mac
export function runAll(jobs) {
  return new Promise((res, rej) => {
    const out = [], n = Math.min(jobs.length, Math.max(1, availableParallelism() - 2)); let next = 0, done = 0; const ws = [];
    const give = (w) => { if (next < jobs.length) { const id = next++; w.postMessage({ id, job: jobs[id] }); } };
    for (let i = 0; i < n; i++) { const w = new Worker(new URL('./worker.mjs', import.meta.url)); ws.push(w); w.on('error', rej);
      w.on('message', ({ id, r }) => { out[id] = r; if (++done === jobs.length) { ws.forEach((x) => x.terminate()); res(out); } else give(w); }); give(w); }
  });
}
