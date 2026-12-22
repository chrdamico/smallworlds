import rooftops from './rooftops.js';
import dough from './dough.js';
import underhill from './underhill.js';
import tortoise from './tortoise.js';
import weather from './weather.js';
import planet from './planet.js';
import train from './train.js';
export const WORLDS = [rooftops, tortoise, dough, planet, weather, underhill, train];
export const byId = Object.fromEntries(WORLDS.map((w) => [w.id, w]));
