// Keepsakes: a small tree per world, bought with the sparks of that world, working only there.
// Four branches of four. Each step needs the one above it. Top: more of the same. Bottom: something new, then something that changes the rules.
// `do(level, world)` returns an effect in the same language as ideas.
import { OLD } from './perks-old.js';
const PRICE = [1, 3, 6, 10];
const pct = (k, x) => (l) => ({ mul: Object.fromEntries([].concat(k).map((y) => [y, 1 + x * l])) });
const MEMORY = { name: 'Memory', icon: '🧳', nodes: {
  lunch: { name: 'Lunch box', icon: '🧺', max: 3, desc: 'Start with more helpers and supplies.', do: (l, w) => ({ start: Object.fromEntries(Object.entries(w.packed || {}).map(([k, v]) => [k, v * [0, 1, 4, 15][l]])) }) },
  knew: { name: 'I knew that', icon: '💭', desc: 'Ideas cost 40% less.', do: () => ({ ideas: 0.6 }) },
  nodoors: { name: 'Why not both', icon: '☯️', desc: 'When two ideas exclude each other, take both.', do: () => ({ bothWays: true }) },
  dejavu: { name: 'Déjà vu', icon: '🌀', desc: 'New button: get 30 seconds of everybody’s work at once. Again after a minute.', do: () => ({ power: 'deja' }) },
} };
const OWN = {
  rooftops: {
    night: { name: 'Night', icon: '🌙', nodes: {
      lamps: { name: 'Street lamps', icon: '💡', max: 3, desc: 'Birds sleep less at night. Each level: +20% work.', do: (l) => ({ phase: { night: { bird: 0.3 + 0.2 * l } } }) },
      oldpals: { name: 'Old pals', icon: '🐀', desc: 'You already made peace with the rats, and rats work ×2.', do: () => ({ know: 'truce', mul: { rat: 2 } }) },
      bats: { name: 'Bats', icon: '🦇', desc: 'A new helper: works at night, brings a bit of everything, hangs upside down and needs no perch.', do: () => ({ flag: 'bats' }) },
      sky: { name: 'Turn the sky', icon: '🌗', desc: 'New button: switch between day and night when you want. Every change also brings 12 seconds of everybody’s work.', do: () => ({ power: 'turn', burst: 12 }) },
    } },
    flock: { name: 'Flock', icon: '🐦', nodes: {
      wings: { name: 'Strong wings', icon: '🪶', max: 3, desc: 'All birds work 30% more.', do: pct('bird', 0.3) },
      attics: { name: 'Attic windows', icon: '🏠', desc: 'Every roof holds twice as many birds.', do: () => ({ cap: { space: 2 } }) },
      pairs: { name: 'Birds of a feather', icon: '🥚', desc: 'Every bird you get brings a friend. Two for the price of one.', do: () => ({ gives: { bird: 2 } }) },
      murmur: { name: 'Murmuration', icon: '🌪️', desc: 'The bigger the flock, the better every bird. ×1.7 with 10 pigeons, ×2.4 with 100, ×3.1 with 1000.', do: () => ({ syn: { to: 'bird', per: 'pigeon', amt: 0.7, log: true } }) },
    } },
    metal: { name: 'Metal', icon: '⚙️', nodes: {
      screws: { name: 'Loose screws', icon: '🔩', max: 3, desc: 'Contraptions cost 20% less.', do: (l) => ({ cost: { machine: 0.8 ** l } }) },
      pennies: { name: 'Penny collection', icon: '🪙', desc: 'Magpies work ×2.5, smelter rats ×2.', do: () => ({ mul: { magpie: 2.5, smelter: 2 } }) },
      windup: { name: 'Wind-up pigeons', icon: '🤖', desc: 'A new contraption, very early in the game: crumbs and twigs, day and night, no perch.', do: () => ({ flag: 'windup' }) },
      hum: { name: 'They hum together', icon: '🎛️', desc: 'Every contraption makes all contraptions 2% better.', do: (l, w) => ({ syn: Object.keys(w.things).filter((k) => w.things[k].kind === 'machine').map((per) => ({ to: 'machine', per, amt: 0.02, max: 200 })) }) },
    } },
  },
  tortoise: {
    road: { name: 'Road', icon: '🧭', nodes: {
      souvenirs: { name: 'Souvenirs', icon: '🎁', max: 3, desc: 'Arriving anywhere brings 5 seconds of everybody’s work.', do: (l) => ({ burst: 5 * l }) },
      compass: { name: 'Bent compass', icon: '🧭', desc: 'One more road to choose from, from the start.', do: () => ({ forks: 1 }) },
      comet: { name: 'Under the comet', icon: '☄️', desc: 'Some roads now lie under a comet: everyone there works ×3.', do: () => ({ flag: 'comet' }) },
      whistle: { name: 'The whistle', icon: '📯', desc: 'New button: leave right now for the road you picked.', do: () => ({ power: 'whistle' }) },
    } },
    town: { name: 'Town', icon: '🏘️', nodes: {
      neighbours: { name: 'Good neighbours', icon: '👋', max: 3, desc: 'All townsfolk work 30% more.', do: pct('crew', 0.3) },
      lettuces: { name: 'Favourite lettuce', icon: '🥬', desc: 'Every shell plate gives twice the plots.', do: () => ({ cap: { space: 2 } }) },
      families: { name: 'Families', icon: '👨‍👩‍👧', desc: 'Everyone who moves in brings someone. Two for the price of one.', do: () => ({ gives: { crew: 2 } }) },
      gossipy: { name: 'Everyone knows everyone', icon: '🫂', desc: 'The bigger the shell, the better all townsfolk. ×1.7 with 10 plates, ×2.4 with 100.', do: () => ({ syn: { to: 'crew', per: 'plate', amt: 0.7, log: true } }) },
    } },
    gears: { name: 'Gears', icon: '🔧', nodes: {
      toolbox: { name: 'Toolbox', icon: '🧰', max: 3, desc: 'Workshops cost 20% less.', do: (l) => ({ cost: { machine: 0.8 ** l } }) },
      seedbag: { name: 'Seed bag', icon: '🌱', desc: 'You already know how to take trees along. Orchards and sawmills work ×2.', do: () => ({ know: 'roots', mul: { orchard: 2, mill: 2 } }) },
      harp: { name: 'Wind harps', icon: '🪁', desc: 'A new workshop, very early in the game: berries, wood and stories, wherever you are.', do: () => ({ flag: 'harp' }) },
      gallop: { name: 'Gallop', icon: '💨', desc: 'New button: the shell shakes, and for 20 seconds all workshops run ×6.', do: () => ({ power: 'gallop' }) },
    } },
  },
  dough: {
    alive: { name: 'Alive', icon: '🫧', nodes: {
      oldjar: { name: 'A jar of the old dough', icon: '🫙', max: 3, desc: 'Everything alive grows 30% faster.', do: (l) => ({ grow: { dough: 1 + 0.3 * l, sour: 1 + 0.3 * l } }) },
      honey: { name: 'Honey', icon: '🐝', desc: 'A new way to feed it, from the start: ×3 growth for only twice the flour.', do: () => ({ flag: 'honey' }) },
      rise: { name: 'Good morning!', icon: '⏰', desc: 'New button: shout into the bowls and everything in them rises to the top at once. Bowls also hold twice as much.', do: () => ({ power: 'rise', cap: { dough: 2, sour: 2 } }) },
      selfish: { name: 'It bakes itself', icon: '🏃', desc: 'Rolls climb out of the bowl and sell themselves. Every 100 dough brings 6 loaves and 6 coins a second. A full bowl is now a good bowl.', do: () => ({ makes: { dough: { loaf: 0.06, coin: 0.06 } } }) },
    } },
    guests: { name: 'Guests', icon: '👵', nodes: {
      smile: { name: 'A real smile', icon: '🙂', max: 3, desc: 'All guests bring 30% more.', do: pct('guest', 0.3) },
      famous: { name: 'Already famous', icon: '📰', desc: 'Shop window and weekly column from the first minute.', do: () => ({ know: ['window', 'column'] }) },
      friends: { name: 'And her friend', icon: '👭', desc: 'Every guest brings another one. Two for the price of one.', do: () => ({ gives: { guest: 2 } }) },
      fair: { name: 'Bread fair', icon: '🎪', desc: 'New button: for 20 seconds all guests bring ×6 for the same bread.', do: () => ({ power: 'fair' }) },
    } },
    hands: { name: 'Bakers', icon: '🧑‍🍳', nodes: {
      wrists: { name: 'Strong wrists', icon: '💪', max: 3, desc: 'All staff work 30% more.', do: pct('crew', 0.3) },
      millstone: { name: 'The old millstone', icon: '🪨', desc: 'Sharper stones from the start, and all flour ×2.', do: () => ({ know: 'stones', res: { flour: 2 } }) },
      clay: { name: 'Clay ovens', icon: '🧱', desc: 'A new machine, very early in the game: many loaves from little dough.', do: () => ({ flag: 'clay' }) },
      crumbs: { name: 'Nothing is wasted', icon: '♻️', desc: 'Everything that uses flour, dough, sour or bread needs only 40% of it.', do: () => ({ eat: { flour: 0.4, dough: 0.4, sour: 0.4, loaf: 0.4, black: 0.4 } }) },
    } },
  },
  underhill: {
    deep: { name: 'Deep', icon: '⛏️', nodes: {
      claws: { name: 'Sharp claws', icon: '🐾', max: 3, desc: 'Digging and mining +30%.', do: pct(['digger', 'coaler', 'orer', 'singer'], 0.3) },
      oldshaft: { name: 'The old shaft', icon: '🪜', desc: 'Start nine metres down, right at the coal.', do: () => ({ start: { depth: 9 } }) },
      worm: { name: 'A friendly worm', icon: '🪱', desc: 'A new helper, early in the game: digs day and night, eats roots, has no opinions.', do: () => ({ flag: 'worm' }) },
      pull: { name: 'It pulls you down', icon: '🌋', desc: 'Every metre of depth makes every mole 1% better.', do: () => ({ syn: { to: 'job', per: 'depth', amt: 0.01 } }) },
    } },
    mind: { name: 'Mind', icon: '💡', nodes: {
      notes: { name: 'Notes on the wall', icon: '✏️', max: 3, desc: 'Thinking and studying +30%.', do: pct(['thinker', 'scholar'], 0.3) },
      shelf: { name: 'A shelf of books', icon: '📚', desc: 'Baskets, pointy sticks and soup are known from the start.', do: () => ({ know: ['baskets', 'picks', 'soup'] }) },
      eureka: { name: 'Eureka', icon: '⚡', desc: 'New button: the next notion is free. Any notion. Again after three minutes.', do: () => ({ power: 'eureka' }) },
      wise: { name: 'Wise moles', icon: '🎓', desc: 'Every notion you know makes every mole 8% better.', do: () => ({ syn: { to: 'job', per: '@ideas', amt: 0.08 } }) },
    } },
    hearth: { name: 'Hearth', icon: '🔥', nodes: {
      scarves: { name: 'Long scarves', icon: '🧣', max: 3, desc: 'The right warmth is easier to hit, and moles eat 10% less.', do: (l) => ({ gaugeWide: 0.1 * l, eat: { mole: 1 - 0.1 * l } }) },
      stew: { name: 'Bottomless stew', icon: '🍲', desc: 'Root gathering ×2, new moles cost 30% less.', do: () => ({ mul: { forager: 2 }, cost: { mole: 0.7 } }) },
      cousins: { name: 'Cousins', icon: '🦔', desc: 'Every new mole brings a cousin. Two for the price of one.', do: () => ({ gives: { mole: 2 } }) },
      dragon: { name: 'A very small dragon', icon: '🐉', desc: 'It lives in the stove. Warmth is always just right, and helps twice as much.', do: () => ({ flag: 'dragon' }) },
    } },
  },
};
export const branchesOf = (id) => ({ ...(OWN[id] || {}), memory: MEMORY });
export const perksOf = (id) => { const out = {}; for (const [b, B] of Object.entries(branchesOf(id))) { let prev = null, i = 0; for (const [k, p] of Object.entries(B.nodes)) { const c = PRICE[i]; out[k] = { max: 1, cost: () => c, ...p, id: k, branch: b, row: i++, needs: prev }; prev = k; } } return out; };
export const canTake = (id, levels, k) => { const p = perksOf(id)[k], l = levels[k] || 0; return l < p.max && (!p.needs || (levels[p.needs] || 0) > 0); };
// games that were started with the older, flat keepsakes keep them until they end
export const perkEffects = (levels, world) => { const P = perksOf(world.id), O = OLD(world.id); return Object.entries(levels || {}).filter(([k, l]) => l > 0 && (P[k] || O[k])).map(([k, l]) => (P[k] || O[k]).do(l, world)); };
export const spent = (id, levels) => { const P = perksOf(id); return Object.entries(levels || {}).reduce((s, [k, l]) => { for (let i = 0; i < l && P[k]; i++) s += P[k].cost(i); return s; }, 0); };
