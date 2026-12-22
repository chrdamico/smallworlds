# Writing a world

A world is one data file in `public/js/worlds/`, listed in `index.js`. No code inside.

- `things`: everything countable. `kind` groups them on screen; `stuff` goes in the store at the top.
  - `make` / `eat`: per second, each. `buy`: cost. Number n = n, 2n, 3n…; `{b,s}` = b + s·owned; `{b,x}` = b·x^owned; `{flat}` = constant
  - `boost: {to, amt}`: each one lifts others. `grow: {rate, min, eats}` + `cap`: living stock, fastest at half full, with a line the player drags
  - `crewPool: true` + jobs with `pool`: people moved freely between jobs. `drag`: gets harder the more you have
  - `show`: when it appears (`seen` ever had, `have` has now, `up` ideas known). `found` / `first`: story lines
  - `crowded: 0.5` in a `show`: appears once shared room is half used
- `clock`: phases that change who works. `gauge`: supply over demand that wants to sit in a sweet spot
- `ideas`: one-time upgrades. `do` = effect, `fx` = what the player reads, `or` = excludes another idea
- Effects (`do`, perks, twists share one language): `mul eat cost res cap grow phaseLen` (by thing or kind), `all ideas goal tap`, `syn`, `phase`, `start`, `gaugeWide`, `bothWays`, `give`
- `goal`: `needs`, all delivered = finished. `pars`: minutes for ★★ and ★★★. `twists`: changed rules for replays. `packed`: what "Packed lunch" brings
- `space`: `{base, per, use}`: shared room. Things with a `use` need free room to be bought or bred. `cap: {space: 2}` in an effect enlarges it
- `road`: `{start, often, moods, places: {id: {name, icon, good, len, work, show, first}}}`: like `clock`, but the player picks the next place (`steer`). `often` is offered at least every third stop. Effects: `forks: 1` (one more option), `phaseLen: {all}`
- Keepsakes: `perks.js`, `COMMON` for all worlds plus `OWN[world]`. A run stores the levels it started with in `s.perks`
- `feed`: `{thing, food, name, show, found, ways: {id: {name, icon, grow, eats, show}}}`: a dial for a growing thing, growth against food. The first way is the default
- Keepsake effects on top of the idea language: `flag` (unlocks anything with `show: {flag: [..]}`), `know` (ideas known from the start), `gives: {bird: 2}` (two for one), `burst: n` (n seconds of work at every change of phase or place), `makes: {dough: {coin: 0.06}}`, `power: id`, `syn.per: '@ideas'`
- `powers`: `{id: {name, icon, cool, burst|flip|go|fill|free|buff+secs}}`
- `rolls`: `{pick, each, name, intro, pool: {id: {name, icon, desc, do, hard, not}}}`: random properties per game
- `tempo`: speed of everything made, used and grown. The one number to turn when a world is too fast or slow
- `ring`: `{tab, base, start, grow, floor, love, hate, lands: {id: {name, icon, color, loves, hates, show}}}`; things with `land: id` work times the strength of that land. Effects: `slots`, `love`, `sprout`
- `market`: `{coin, mail, name, show, period, back, fade, goods: {id: {price, mail}}}`; things with `sell: n` sell what is in the window, after workers took what they need. Effects: `worth: {all}`, `fade`, `crave`, `windows`
- Effect `rush: {turn: [secs, x], idea: [secs, x]}`: everybody works x times as fast for a moment after a change of phase or place, or after a new idea

## Paths (optional)
The game picks (`fate` in createGame), `wait` seconds after `found`. `road.riders: { seats, secs, show, pays: [goods], who: [{ icon, name, hello, bye }] }` adds passengers; effects `seats`, `tips`. `pace: { thing, idea }` spaces discoveries.
`paths: { name, show, found, ways: { id: { name, icon, desc, lose, gone: [things and ideas], give, do: effects, meter, after } } }`. Things and ideas that belong to one path use `show: { path: [id] }`. An idea of `gone` counts as known in `up` conditions, so it never blocks the way; the test buys every remaining idea to prove it.
`meter`: `{ to: kind, low, best, menu: { thing: share } }` (balance of what is made) or without `menu` (the worst-fed machine). A road world with a market can give each place `wants: { good: multiplier }`; `market.dull` is the price elsewhere.
