// Keepsakes: bought with the sparks of one world, and they work only in that world.
// `do(level, world)` returns an effect in the same language as ideas.
const COMMON = {
  bones: { name: 'Good bones', icon: '🦴', max: 5, cost: (l) => 1 + l, desc: 'Everything produces 20% more.', do: (l) => ({ all: 1 + 0.2 * l }) },
  start: { name: 'Packed lunch', icon: '🧺', max: 3, cost: (l) => 1 + 2 * l, desc: 'Start with a few helpers and supplies.', do: (l, w) => ({ start: Object.fromEntries(Object.entries(w.packed || {}).map(([k, v]) => [k, v * [0, 1, 4, 15][l]])) }) },
  haggle: { name: 'Old friends', icon: '🤝', max: 4, cost: (l) => 1 + l, desc: 'Everything you buy or hire costs 12% less.', do: (l, w) => ({ cost: Object.fromEntries(Object.keys(w.kinds).map((k) => [k, 0.88 ** l])) }) },
  ideas: { name: 'I knew that', icon: '💭', max: 3, cost: (l) => 2 + l, desc: 'Ideas cost 20% less.', do: (l) => ({ ideas: 0.8 ** l }) },
  hands: { name: 'Quick hands', icon: '👐', max: 2, cost: () => 1, desc: 'Tapping gives 4 times as much.', do: (l) => ({ tap: 4 ** l }) },
  both: { name: 'Why not both', icon: '☯️', max: 1, cost: () => 6, desc: 'When two ideas exclude each other, take both.', do: () => ({ bothWays: true }) },
};
const OWN = {
  rooftops: {
    lamp: { name: 'Street lamp', icon: '💡', max: 2, cost: (l) => 3 + 2 * l, desc: 'Birds work better at night.', do: (l) => ({ phase: { night: { bird: 0.3 + 0.25 * l } } }) },
    attic: { name: 'Attic window', icon: '🏠', max: 2, cost: (l) => 3 + 2 * l, desc: 'Every roof holds 30% more birds.', do: (l) => ({ cap: { space: 1 + 0.3 * l } }) },
  },
  tortoise: {
    compass: { name: 'Bent compass', icon: '🧭', max: 1, cost: () => 4, desc: 'One more road to choose from, from the start.', do: () => ({ forks: 1 }) },
    lettuce: { name: 'Favourite lettuce', icon: '🥬', max: 2, cost: (l) => 3 + 2 * l, desc: 'Every shell plate gives 30% more plots.', do: (l) => ({ cap: { space: 1 + 0.3 * l } }) },
  },
  dough: {
    jar: { name: 'A jar of the old dough', icon: '🫙', max: 3, cost: (l) => 3 + 2 * l, desc: 'Everything alive grows 25% faster.', do: (l) => ({ grow: { dough: 1 + 0.25 * l, sour: 1 + 0.25 * l } }) },
    chalk: { name: 'Wooden bowl', icon: '🥣', max: 2, cost: (l) => 3 + 2 * l, desc: 'All bowls hold 30% more.', do: (l) => ({ cap: { dough: 1 + 0.3 * l, sour: 1 + 0.3 * l } }) },
  },
  underhill: {
    scarf: { name: 'Long scarf', icon: '🧣', max: 2, cost: (l) => 3 + 2 * l, desc: 'The right warmth is easier to hit.', do: (l) => ({ gaugeWide: 0.12 * l }) },
    spoon: { name: 'Small spoon', icon: '🥄', max: 2, cost: (l) => 3 + 2 * l, desc: 'Moles eat 20% less.', do: (l) => ({ eat: { mole: 1 - 0.2 * l } }) },
  },
};
export const perksOf = (id) => ({ ...(OWN[id] || {}), ...COMMON });
export const perkEffects = (levels, world) => { const P = perksOf(world.id); return Object.entries(levels || {}).filter(([k, l]) => l > 0 && P[k]).map(([k, l]) => P[k].do(l, world)); };
export const spent = (id, levels) => { const P = perksOf(id); return Object.entries(levels || {}).reduce((s, [k, l]) => { for (let i = 0; i < l && P[k]; i++) s += P[k].cost(i); return s; }, 0); };
