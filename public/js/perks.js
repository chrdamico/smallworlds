// Keepsakes: a small tree per world, bought with the sparks of that world, working only there.
// Four branches of four, every step costs the same and needs the one above it. The bottom step is the strong one,
// and only one bottom step can be owned at a time: that is the specialisation. At most one ability button per world.
// `do(level, world)` returns an effect in the same language as ideas.
import { OLD } from './perks-old.js';
export const PRICE = 4;
const pct = (k, x) => () => ({ mul: Object.fromEntries([].concat(k).map((y) => [y, 1 + x])) });
const log = (to, per, amt) => () => ({ syn: { to, per, amt, log: true } });
const MEMORY = { name: 'Memory', icon: '🧳', nodes: {
  lunch: { name: 'Lunch box', icon: '🧺', desc: 'Start with a few helpers and supplies.', do: (l, w) => ({ start: w.packed || {} }) },
  knew: { name: 'I knew that', icon: '💭', desc: 'Ideas cost 15% less.', do: () => ({ ideas: 0.85 }) },
  nodoors: { name: 'Why not both', icon: '☯️', desc: 'When two ideas exclude each other, take both.', do: () => ({ bothWays: true }) },
  dejavu: { name: 'Déjà vu', icon: '🌀', desc: 'You have been here before. Everything produces 40% more.', do: () => ({ all: 1.4 }) },
} };
const OWN = {
  rooftops: {
    night: { name: 'Night', icon: '🌙', nodes: {
      lamps: { name: 'Street lamps', icon: '💡', desc: 'Birds work at 50% at night instead of 30%.', do: () => ({ phase: { night: { bird: 0.5 } } }) },
      oldpals: { name: 'Old pals', icon: '🐀', desc: 'You already made peace with the rats, and rats work 30% more.', do: () => ({ know: 'truce', mul: { rat: 1.3 } }) },
      bats: { name: 'Bats', icon: '🦇', desc: 'A new helper: works at night, brings a bit of everything, and needs no perch.', do: () => ({ flag: 'bats' }) },
      sky: { name: 'Turn the sky', icon: '🌗', desc: 'A button: switch between day and night when you want. Every change also brings 6 seconds of everybody’s work.', do: () => ({ power: 'turn', burst: 6 }) },
    } },
    flock: { name: 'Flock', icon: '🐦', nodes: {
      wings: { name: 'Strong wings', icon: '🪶', desc: 'All birds work 20% more.', do: pct('bird', 0.2) },
      attics: { name: 'Attic windows', icon: '🏠', desc: 'Every roof holds 30% more birds.', do: () => ({ cap: { space: 1.3 } }) },
      eggs: { name: 'The first egg', icon: '🥚', desc: 'Brooders from the start, and they work 50% more.', do: () => ({ know: 'nests', mul: { brood: 1.5 } }) },
      murmur: { name: 'Murmuration', icon: '🌪️', desc: 'The bigger the flock, the better every bird: +50% with 100 pigeons, +75% with 1000.', do: log('bird', 'pigeon', 0.25) },
    } },
    metal: { name: 'Metal', icon: '⚙️', nodes: {
      screws: { name: 'Loose screws', icon: '🔩', desc: 'Contraptions cost 15% less.', do: () => ({ cost: { machine: 0.85 } }) },
      pennies: { name: 'Penny collection', icon: '🪙', desc: 'Magpies and smelter rats work 40% more.', do: pct(['magpie', 'smelter'], 0.4) },
      windup: { name: 'Wind-up pigeons', icon: '🤖', desc: 'A new contraption, early in the game: crumbs and twigs, day and night, no perch.', do: () => ({ flag: 'windup' }) },
      hum: { name: 'They hum together', icon: '🎛️', desc: 'Every contraption makes all contraptions 1% better, up to double.', do: (l, w) => ({ syn: Object.keys(w.things).filter((k) => w.things[k].kind === 'machine').map((per) => ({ to: 'machine', per, amt: 0.01, max: 20 })) }) },
    } },
  },
  tortoise: {
    road: { name: 'Road', icon: '🧭', nodes: {
      souvenirs: { name: 'Souvenirs', icon: '🎁', desc: 'Arriving anywhere brings 4 seconds of everybody’s work.', do: () => ({ burst: 4 }) },
      compass: { name: 'Bent compass', icon: '🧭', desc: 'One more road to choose from, from the start.', do: () => ({ forks: 1 }) },
      comet: { name: 'Under the comet', icon: '☄️', desc: 'Now and then a road lies under a comet: everyone there works ×2.2.', do: () => ({ flag: 'comet' }) },
      whistle: { name: 'The whistle', icon: '📯', desc: 'A button: leave right now for the road you picked.', do: () => ({ power: 'whistle' }) },
    } },
    town: { name: 'Town', icon: '🏘️', nodes: {
      neighbours: { name: 'Good neighbours', icon: '👋', desc: 'All townsfolk work 20% more.', do: pct('crew', 0.2) },
      lettuces: { name: 'Favourite lettuce', icon: '🥬', desc: 'Every shell plate gives 30% more plots.', do: () => ({ cap: { space: 1.3 } }) },
      families: { name: 'Families', icon: '👨‍👩‍👧', desc: 'Townsfolk cost 20% less.', do: () => ({ cost: { crew: 0.8 } }) },
      gossipy: { name: 'Everyone knows everyone', icon: '🫂', desc: 'The bigger the shell, the better all townsfolk: +30% with 10 plates, +60% with 100.', do: log('crew', 'plate', 0.3) },
    } },
    gears: { name: 'Gears', icon: '🔧', nodes: {
      toolbox: { name: 'Toolbox', icon: '🧰', desc: 'Workshops cost 15% less.', do: () => ({ cost: { machine: 0.85 } }) },
      seedbag: { name: 'Seed bag', icon: '🌱', desc: 'You already know how to take trees along.', do: () => ({ know: 'roots', mul: { orchard: 1.2, mill: 1.2 } }) },
      harp: { name: 'Wind harps', icon: '🪁', desc: 'A new workshop, early in the game: berries, wood and stories, wherever you are.', do: () => ({ flag: 'harp' }) },
      gallop: { name: 'The shell turns the gears', icon: '💨', desc: 'Every shell plate makes all workshops 1% better, up to double.', do: () => ({ syn: { to: 'machine', per: 'plate', amt: 0.01, max: 100 } }) },
    } },
  },
  dough: {
    alive: { name: 'Alive', icon: '🫧', nodes: {
      oldjar: { name: 'A jar of the old dough', icon: '🫙', desc: 'Everything alive grows 25% faster.', do: () => ({ grow: { dough: 1.25, sour: 1.25 } }) },
      honey: { name: 'Honey', icon: '🐝', desc: 'A new way to feed it, from the start: ×2.5 growth for three times the flour.', do: () => ({ flag: 'honey' }) },
      woodbowl: { name: 'Grandmother’s bowls', icon: '🥣', desc: 'All bowls hold 40% more.', do: () => ({ cap: { dough: 1.4, sour: 1.4 } }) },
      selfish: { name: 'It bakes itself', icon: '🏃', desc: 'Rolls climb out of the bowl and sell themselves: every 100 dough brings 3 loaves and 3 coins a second.', do: () => ({ makes: { dough: { loaf: 0.046, coin: 0.046 } } }) },
    } },
    guests: { name: 'Guests', icon: '👵', nodes: {
      smile: { name: 'A real smile', icon: '🙂', desc: 'All guests bring 20% more.', do: pct('guest', 0.2) },
      famous: { name: 'Already famous', icon: '📰', desc: 'The shop window is there from the first minute.', do: () => ({ know: 'window' }) },
      friends: { name: 'And her friend', icon: '👭', desc: 'Guests cost 25% less.', do: () => ({ cost: { guest: 0.75 } }) },
      fair: { name: 'The regular’s table', icon: '🎪', desc: 'Every recipe you know makes all guests 3% better.', do: () => ({ syn: { to: 'guest', per: '@ideas', amt: 0.03 } }) },
    } },
    hands: { name: 'Bakers', icon: '🧑‍🍳', nodes: {
      wrists: { name: 'Strong wrists', icon: '💪', desc: 'All staff work 20% more.', do: pct('crew', 0.2) },
      millstone: { name: 'The old millstone', icon: '🪨', desc: 'All flour +40%.', do: () => ({ res: { flour: 1.4 } }) },
      clay: { name: 'Clay ovens', icon: '🧱', desc: 'A new machine, early in the game: two loaves from one dough.', do: () => ({ flag: 'clay' }) },
      crumbs: { name: 'Nothing is wasted', icon: '♻️', desc: 'Everything that uses flour, dough, sour or bread needs a third less of it.', do: () => ({ eat: { flour: 0.67, dough: 0.67, sour: 0.67, loaf: 0.67, black: 0.67 } }) },
    } },
  },
  weather: {
    window: { name: 'Window', icon: '🪟', nodes: {
      apron: { name: 'Clean aprons', icon: '🥼', desc: 'Clerks and balloons sell 20% more.', do: pct(['clerk', 'balloon'], 0.2) },
      regulars: { name: 'Regulars', icon: '🤝', desc: 'Prices in the window fall 25% slower.', do: () => ({ fade: 0.75 }) },
      shine: { name: 'Polished bottles', icon: '✨', desc: 'Everything you sell is worth 20% more.', do: () => ({ worth: { all: 1.2 } }) },
      second: { name: 'A second window', icon: '🏪', desc: 'Two goods stand in the window at once, and everything is worth 60% more.', do: () => ({ windows: 1, worth: { all: 1.6 } }) },
    } },
    sky: { name: 'Sky', icon: '☁️', nodes: {
      mittens: { name: 'Old mittens', icon: '🧤', desc: 'All puffs +25%.', do: () => ({ res: { puff: 1.25 } }) },
      string: { name: 'A ball of string', icon: '🧵', desc: 'You already know how to fly a puff kite.', do: () => ({ know: 'kites' }) },
      whale: { name: 'A friend with fins', icon: '🐋', desc: 'A new helper, early in the game: a cloud whale that breathes out puffs and rain.', do: () => ({ flag: 'whale' }) },
      high: { name: 'Higher', icon: '🪜', desc: 'Puff kites work twice as well, and each one lifts everything on the cloud by 2%, up to double.', do: () => ({ mul: { kite: 2 }, syn: { to: 'machine', per: 'kite', amt: 0.02, max: 50 } }) },
    } },
    post: { name: 'Post', icon: '💌', nodes: {
      pen: { name: 'A good pen', icon: '🖋️', desc: 'Letters +25%.', do: () => ({ res: { letter: 1.25 } }) },
      staffroom: { name: 'Tea for everyone', icon: '🍵', desc: 'Staff cost 20% less.', do: () => ({ cost: { crew: 0.8 } }) },
      longing: { name: 'Read between the lines', icon: '💭', desc: 'When people are longing for something, they pay 30% more.', do: () => ({ crave: 1.3 }) },
      friends2: { name: 'Pen friends', icon: '📬', desc: 'Every wish you have granted makes all staff 4% better.', do: () => ({ syn: { to: 'crew', per: '@ideas', amt: 0.04 } }) },
    } },
  },
  planet: {
    ground: { name: 'Ground', icon: '🌍', nodes: {
      compost: { name: 'Good compost', icon: '🪱', desc: 'New fields grow twice as fast, and seeds +15%.', do: () => ({ sprout: 2, res: { seed: 1.15 } }) },
      lungs: { name: 'Strong lungs', icon: '🌬️', desc: 'The planet has already taken its first deep breath: one more field from the start.', do: () => ({ know: 'breath' }) },
      sugar: { name: 'Borrowed sugar', icon: '🧂', desc: 'Fields next to one they love work another 20% better.', do: () => ({ love: 0.2 }) },
      bigger: { name: 'It remembers its size', icon: '🪐', desc: 'Two more fields, from the start.', do: () => ({ slots: 2 }) },
    } },
    folk: { name: 'Folk', icon: '🦆', nodes: {
      boots: { name: 'Little boots', icon: '🥾', desc: 'All folk work 20% more.', do: pct('folk', 0.2) },
      invite: { name: 'An invitation', icon: '✉️', desc: 'Folk cost 20% less.', do: () => ({ cost: { folk: 0.8 } }) },
      bees: { name: 'Space bees', icon: '🐝', desc: 'A new helper, early in the game: seeds and a little song, and it needs no land.', do: () => ({ flag: 'bees' }) },
      mix: { name: 'All kinds', icon: '🎨', desc: 'Every different kind of field on the planet makes all folk 7% better.', do: () => ({ flag: 'mix' }) },
    } },
    sky: { name: 'Sky', icon: '🌙', nodes: {
      blueprint: { name: 'Blueprints', icon: '📐', desc: 'Everything you build costs 15% less.', do: () => ({ cost: { machine: 0.85 } }) },
      tune: { name: 'A tune in your head', icon: '🎶', desc: 'Songs +25%.', do: () => ({ res: { song: 1.25 } }) },
      pane: { name: 'A pane of glass', icon: '🪟', desc: 'Greenhouses and fountains are known from the start.', do: () => ({ know: 'glass' }) },
      stars: { name: 'Written in the stars', icon: '🌟', desc: 'Every song you know makes everything you build 3% better.', do: () => ({ syn: { to: 'machine', per: '@ideas', amt: 0.03 } }) },
    } },
  },
  underhill: {
    deep: { name: 'Deep', icon: '⛏️', nodes: {
      claws: { name: 'Sharp claws', icon: '🐾', desc: 'Digging and mining +20%.', do: pct(['digger', 'coaler', 'orer', 'singer'], 0.2) },
      oldshaft: { name: 'The old shaft', icon: '🪜', desc: 'Start five metres down.', do: () => ({ start: { depth: 5 } }) },
      worm: { name: 'A friendly worm', icon: '🪱', desc: 'A new helper, early in the game: digs day and night, eats roots, has no opinions.', do: () => ({ flag: 'worm' }) },
      pull: { name: 'It pulls you down', icon: '🌋', desc: 'Every 10 metres make every mole 3% better.', do: () => ({ syn: { to: 'job', per: 'depth', amt: 0.003 } }) },
    } },
    mind: { name: 'Mind', icon: '💡', nodes: {
      notes: { name: 'Notes on the wall', icon: '✏️', desc: 'Thinking and studying +25%.', do: pct(['thinker', 'scholar'], 0.25) },
      shelf: { name: 'A shelf of books', icon: '📚', desc: 'Baskets and pointy sticks are known from the start.', do: () => ({ know: ['baskets', 'picks'] }) },
      eureka: { name: 'The wall answers', icon: '⚡', desc: 'Digging moles have notions too, a few.', do: () => ({ makes: { digger: { notion: 0.08 } } }) },
      wise: { name: 'Wise moles', icon: '🎓', desc: 'Every notion you know makes every mole 3% better.', do: () => ({ syn: { to: 'job', per: '@ideas', amt: 0.03 } }) },
    } },
    hearth: { name: 'Hearth', icon: '🔥', nodes: {
      scarves: { name: 'Long scarves', icon: '🧣', desc: 'The right warmth is easier to hit, and moles eat 10% less.', do: () => ({ gaugeWide: 0.15, eat: { mole: 0.9 } }) },
      stew: { name: 'Bottomless stew', icon: '🍲', desc: 'Root gathering +30%.', do: pct('forager', 0.3) },
      cousins: { name: 'Cousins', icon: '🦔', desc: 'New moles cost 20% less.', do: () => ({ cost: { mole: 0.8 } }) },
      dragon: { name: 'A very small dragon', icon: '🐉', desc: 'It lives in the stove. From the start, warmth is always just right, and helps a little more.', do: () => ({ flag: 'dragon' }) },
    } },
  },
};
export const branchesOf = (id) => ({ ...(OWN[id] || {}), memory: MEMORY });
export const perksOf = (id) => { const out = {}; for (const [b, B] of Object.entries(branchesOf(id))) { let prev = null, i = 0; for (const [k, p] of Object.entries(B.nodes)) { out[k] = { max: 1, cost: () => PRICE, ...p, last: i === 3, id: k, branch: b, row: i++, needs: prev }; prev = k; } } return out; };
// the bottom step owned already, if k is another one
export const rival = (id, levels, k) => { const P = perksOf(id); return P[k].last ? Object.keys(levels).find((x) => x !== k && levels[x] > 0 && P[x]?.last) : null; };
export const canTake = (id, levels, k) => { const p = perksOf(id)[k], l = levels[k] || 0; return l < p.max && (!p.needs || (levels[p.needs] || 0) > 0) && !rival(id, levels, k); };
// games that were started with the older, flat keepsakes keep them until they end
export const perkEffects = (levels, world) => { const P = perksOf(world.id), O = OLD(world.id); return Object.entries(levels || {}).filter(([k, l]) => l > 0 && (P[k] || O[k])).map(([k, l]) => (P[k] || O[k]).do(l, world)); };
export const spent = (id, levels) => { const P = perksOf(id); return Object.entries(levels || {}).reduce((s, [k, l]) => { for (let i = 0; i < l && P[k]; i++) s += P[k].cost(i); return s; }, 0); };
