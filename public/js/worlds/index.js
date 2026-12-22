import rooftops from './rooftops.js';
import dough from './dough.js';
import underhill from './underhill.js';
export const WORLDS = [rooftops, dough, underhill];
export const byId = Object.fromEntries(WORLDS.map((w) => [w.id, w]));
