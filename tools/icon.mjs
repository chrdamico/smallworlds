import { chromium } from 'playwright';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100%" height="100%"><rect width="100" height="100" fill="#171a2b"/><circle cx="50" cy="52" r="27" fill="#ffb35c"/><path d="M23.500 47a27 27 0 0 1 53 0q-9 7-18 2t-18 1-17-3z" fill="#fff0bd"/><ellipse cx="50" cy="55" rx="41" ry="10" fill="none" stroke="#8fe0a8" stroke-width="4" transform="rotate(-16 50 55)" stroke-dasharray="78 400" stroke-dashoffset="-2"/><circle cx="82" cy="24" r="5" fill="#8ee3b5"/><circle cx="17" cy="22" r="3" fill="#ff9d5c"/></svg>`;
const b = await chromium.launch({ channel: 'chrome' });
await Promise.all([192, 512].map(async (n) => { const p = await b.newPage({ viewport: { width: n, height: n } }); await p.setContent(`<body style="margin:0">${svg}</body>`); await p.screenshot({ path: new URL(`../public/icon-${n}.png`, import.meta.url).pathname }); }));
await b.close();
