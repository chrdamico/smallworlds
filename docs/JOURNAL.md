# Journal (newest first)

Christian, 22 Dec 2026: no more hourly sessions. Change things only when he gives feedback or asks.

## 22 Dec 2026: second polish, looking at late games
`node tools/late.mjs <world> "24,45" 360 640 [tab]`: bots play to that minute on every path, the real page opens the save; fails if text is cut off or the list is under 170 px. Always run it: the train had 22 px left on a small phone at minute 45, early pictures never showed it.
Seven or more goods: 4 columns without names. Passengers ride in the picture, fares float up there. More than 3 stations: the row slides.
Sour starved for good when dough sank under the line (74 and 155 minute games): one living thing eating another always gets a trickle. Cafe menu was impossible (34% for the planner), now 69%, and the weak one changes. Goods chosen but gone say 'none left'.

## 22 Dec 2026: polish on the bakery and the train
Christian: the game should pick the path (forced adaptation, sometimes a choice is ok), discoveries at a reasonable pace, small choices that matter, no flurry and no boredom.
Paths are drawn (`fate`): one not finished yet, else not the last one. Hint, 45 s, then a sheet with the clock stopped; everything taken away is paid back in full.
`pace: { thing, idea }`: seconds between two discoveries, so none is lost in a crowd. `node tools/pace.mjs <world>` prints new things per 3 minutes: aim for 1-10, no long zeros. Before: 22 in one block, then nothing.
Train passengers (`road.riders`): each wants a station and pays with one good. Random stations are now ~15-25% slower on average (were equal).
Either/or ideas: 6 pairs in the bakery, 7 on the train, one of them per path.
Fixed: helpers a path had removed were still announced.

## 22 Dec 2026: paths, and a long world
Christian: likes a long world (about an hour, not more) and paths like Shark Game's modifiers, in a few worlds only, never forced. His real times match the bots.
Engine `paths`: a world offers three ways to become another game, optional, one per run, two taps, cannot be undone. `gone` takes things and ideas away (they stop counting as conditions), `give`/`do` add, `meter` is a number to live by (menu balance, or the worst-fed machine). First finish of a path pays 4.
Mother Dough: Wild Bakery, Grand Cafe, Factory (bots 24-30 min, no path ~35).
The Night Train (`train`, ~56 min): road + market + space, stations `wants` different goods; paths Sleeper, Express, Ghost Train.
First version had 21 minutes with nothing new (violins short); seven more ideas paid with other goods fixed it, longest wait now ~3-7 min. Look at `nothing new` in `npm run play` before shipping a long world.
Weak spot: a bot on random stations is as fast as the planning one, so the route is flavour so far; choosing what to sell matters (~20%). Raising wants or lowering `dull` did not change that.

## 22 Dec 2026: softer prestige, slower worlds, two new worlds
Keepsakes: 4 sparks each, all one level, much weaker numbers, no buttons any more (sky and whistle became `rush`: everyone ×2 for a moment, by itself); all purchases refunded (`TREE` in store.js). Finishing pays 5 every time.
`tempo` per world slows every flow evenly; worlds are ~35 min, stars at 40 and 30.
Pocket Planet: fields in a circle, neighbours love or bother each other (`ring`). The Weather Shop: a window whose goods get cheaper while they sell, moods and longings (`market`).

## 22 Dec 2026: the keepsake tree, random hills, drags
Feedback: drags pressed buttons; prestige felt flat and front-loaded; random modifiers yes, but only in some worlds.
Keepsakes are a tree (4 branches x 4, 1/3/6/10 sparks): new helpers, places and foods, 'two for one', and powers (buttons with a pause: turn the sky, whistle, gallop, good morning, bread fair, eureka, deja vu). Free to take back. Finishing pays 5, then 6, 7 ... 12. Old flat ones are refunded (`perks-old.js` only for games in progress).
Under the Hill: from the second game on, pick one of three hills with 3 of 18 random properties each (`rolls`), hard ones pay +2.
Buttons fire on release and never after a drag; `node tools/touch.mjs` checks it with a real finger. Bots buy ingredients now, which removed the 35-50 minute outliers.

## 22 Dec 2026: feeding the dough
Mother Dough: flour was never scarce. Now you choose how richly the dough eats (plain, rich, feast), growth against flour (engine: `feed`). Two new recipes. Base growth halved, recipes x1.4, goal x2: planner ~23 min (was 17), random ~54.
The bowl keeps 30% by default (was 10%): never touching the line starved the dough, random play took 87 min with it.

## 22 Dec 2026: the Other Town
The Walking Town had no new ideas after minute 13 of 24. New last chapter: a second walking town (a 7th place where everyone works well), rope bridges, 7 ideas with one either/or, two story lines. Final needs x3.
Longest stretch with nothing new for the planner: 290 s before, see `npm run play` for now (~2 min).

## 22 Dec 2026: The Walking Town, keepsakes per world, the map
First feedback: feels great, wants prestige per world, more rules like day/night, a picture for worlds that get big.
New world `tortoise` (engine: `road`, places + moods, the player picks the next stop). Keepsakes and sparks are per world, two special ones each; v1 saves are converted (`store.js`), bought keepsakes refunded, runs in progress keep theirs.
Map tab (`map.js`) in every world: who makes and uses what, live, tap to follow, names what is slowed down.

## 22 Dec 2026: perches
Rooftops: every bird needs a perch, roofs cost twigs, birds can be sent off, brooders can rest. Two new ideas (ledges, church tower). Rats and machines need no perch.
Tests caught two dead ends (a mixed flock never saw a roof; the top packed lunch overfilled it), both now have their own test.
Engine: `space` (shared room) is available to every world. Next: flour in Mother Dough is never scarce.

## 22 Dec 2026: installable
Install, offline play, updates the player starts (`pwa.js`, `sw.js`, `tools/stamp.mjs` at deploy), progress in two merged copies plus backup codes (`store.js`).
Run `node tools/apptest.mjs` after touching any of these: it installs, updates, goes offline and moves a save.

## 22 Dec 2026: start
Engine, 3 worlds (Rooftops, Mother Dough, Under the Hill), keepsakes, twists, phone UI, playtest bots, deploy workflow.
Bot times (minutes, careless / sensible): see `npm run play`.

## Next
1. Read feedback from the phone (`node tools/inbox.mjs`). It outranks everything below.
2. The weak spots in DESIGN.md.
3. World generator: makes worlds of a wished length, bots filter them, best ones get a theme pass and a hand check.
4. New signature rules: market prices, tides, a map, trading between two colonies.

Never read `~/GIT/meta-shark-play` or `~/GIT/meta-shark-ideas` (Christian wants a fresh start).
