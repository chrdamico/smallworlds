# What we are aiming for

Christian: loves Shark Game. Hates idle games, wants incremental ones. Chill, cannot lose, being bad only costs time. Discover new dynamics, optimise, replay faster with prestige. Phone. Clear screen: what matters for the next decision is visible, the rest one tap away.

## Rules
1. Time stops when the app is closed. No reason to wait, no reason to come back "for the income".
2. Something new (thing, idea, story, goal) about every minute, never more than ~3 minutes apart.
3. Almost always something worth buying within ~15 s.
4. Each world has one signature rule that changes how you think, and the strip at the top shows it live.
5. Nothing can lock you out. Bots pressing at random must finish.
6. A planner should beat a random player clearly. If not, decisions do not matter.
7. Every button says what it gives, what it costs, and how long until you can afford it.

## Taken from Shark Game
Linear prices (buying in bulk stays fun), promotions that use up a helper, breeders for exponential growth, several resources needed at once at the end, jokes in the log, prestige that changes the next run.

## Known weak spots
- Under the Hill: random play sometimes needs over 90 minutes.
- Mother Dough: the bowl keeps 30% by default, because a player who never drags the line used to starve the dough.
- Under the Hill: one of each building is often enough for the bots.
- Bots measure pacing, not fun. Fun needs Christian's feedback.

## Learned
- A shared limit (perches) makes choices matter: random play in Rooftops went from ~20% to ~60% slower than planning, same length for planners. `node tools/sweep.mjs` compares variants of a world in seconds.
- A choice of place only matters if places differ sharply and the options carry a visible, uneven bonus. With mild differences, picking roads at random was as good as planning; now it costs a planner ~20%.
- Christian (22 Dec): 'feels great', loves day/night ('makes it feel fresh'): every world needs a rule of that kind. Prestige belongs to one world.
- Christian (22 Dec, evening): liked Mother Dough a lot. Prestige must get stronger the deeper you go, not weaker; a tree; specialising must feel strong; most steps may be '+X%', but some must bring something new. Random properties only in SOME worlds, and heavy there (now: Under the Hill).
- Keepsake branches are measured with `node tools/branches.mjs`: one full branch should take a 35-minute world to ~20-28, the whole tree to ~10-14. Bonuses multiply, so always measure the whole tree too.
- When the bot looks stuck, trace it first (`tools/peek.mjs`): the 'slow runs' in three worlds were the bot never buying cheap ingredients, not the worlds.
- Christian (22 Dec, after finishing The Walking Town): likes the concept and that every world has its own gimmick. Prestige was WAY too strong; steps must all cost the same, only specialising should give strong things (bottom steps). Owning the whole tree in the end is fine. Prestige is ONLY passive, though it may trigger by itself at certain moments (he likes that). At most 1-2 active buttons in a whole world, none now. Everything slightly slower (now: `tempo`, ~35 min per world).
- Gimmicks should ask for a choice now and then, not for clicks. Placement (Pocket Planet) is the strongest so far: planting at random takes a bot almost twice as long.
- If the player can sell an ingredient, workers must get theirs first, and it must be possible to sell nothing; otherwise selling starves everything behind it.
