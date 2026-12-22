# Journal (newest first)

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
