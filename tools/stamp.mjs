// Before a deploy: write the version and the full file list. node tools/stamp.mjs <id> [label] [folder]
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
const [id = 'dev', label = id, dir = new URL('../public', import.meta.url).pathname] = process.argv.slice(2);
const walk = (d) => readdirSync(d).flatMap((n) => { const p = join(d, n); return n.startsWith('.') ? [] : statSync(p).isDirectory() ? walk(p) : [p]; });
writeFileSync(join(dir, 'js/version.js'), `export const VERSION = ${JSON.stringify(label)};\n`);
const files = walk(dir).map((p) => './' + relative(dir, p)).filter((p) => p !== './sw.js' && !p.includes('screenshots/')).sort();
const p = join(dir, 'sw.js'); writeFileSync(p, readFileSync(p, 'utf8').replace(/^const VERSION = .*$/m, `const VERSION = ${JSON.stringify(id)};`).replace(/^const ASSETS = .*$/m, `const ASSETS = ${JSON.stringify(files)};`));
console.log(`version ${label}, ${files.length} files`);
