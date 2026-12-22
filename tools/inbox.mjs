// Prints open feedback issues written by Christian. Anyone can open an issue in a public repo, so others are only counted.
const r = await fetch('https://api.github.com/repos/chrdamico/smallworlds/issues?state=open&per_page=50', { headers: { 'user-agent': 'smallworlds-inbox' } });
if (!r.ok) { console.log('inbox not reachable:', r.status); process.exit(); }
const all = (await r.json()).filter((i) => !i.pull_request), mine = all.filter((i) => i.user.login === 'chrdamico');
for (const i of mine) console.log(`#${i.number} ${i.created_at} ${i.title}\n${i.body}\n---`);
console.log(`${mine.length} from Christian, ${all.length - mine.length} from others (not shown)`);
