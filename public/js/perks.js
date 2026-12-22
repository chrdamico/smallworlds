// Kept between worlds. Bought with sparks. `do(level)` returns an effect in the same language as ideas.
export const PERKS = {
  bones: { name: 'Good bones', icon: '🦴', max: 5, cost: (l) => 2 + l, desc: 'Everything produces 20% more.', do: (l) => ({ all: 1 + 0.2 * l }) },
  start: { name: 'Packed lunch', icon: '🧺', max: 3, cost: (l) => 2 + 2 * l, desc: 'Start with a few helpers and supplies.', do: (l, w) => ({ start: Object.fromEntries(Object.entries(w.packed || {}).map(([k, v]) => [k, v * [0, 1, 4, 15][l]])) }) },
  haggle: { name: 'Old friends', icon: '🤝', max: 4, cost: (l) => 2 + l, desc: 'Everyone you hire costs 12% less.', do: (l, w) => ({ cost: Object.fromEntries(Object.keys(w.kinds).map((k) => [k, 0.88 ** l])) }) },
  ideas: { name: 'I knew that', icon: '💭', max: 3, cost: (l) => 3 + l, desc: 'Ideas cost 20% less.', do: (l) => ({ ideas: 0.8 ** l }) },
  hands: { name: 'Quick hands', icon: '👐', max: 2, cost: () => 2, desc: 'Tapping gives 4 times as much.', do: (l) => ({ tap: 4 ** l }) },
  both: { name: 'Why not both', icon: '☯️', max: 1, cost: () => 10, desc: 'When two ideas exclude each other, take both.', do: () => ({ bothWays: true }) },
};
export const perkEffects = (levels, world) => Object.entries(levels || {}).filter(([k, l]) => l > 0 && PERKS[k]).map(([k, l]) => PERKS[k].do(l, world));
