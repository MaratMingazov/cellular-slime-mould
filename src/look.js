// What a cell looks like. Reads the world, never changes it.
import { N, inside } from './island.js';
import { at, around } from './world.js';
import { mountain, pad, beacon, turret } from './objects.js';
import { P, of, snow } from './parts.js';
import { seedOf } from './random.js';
import { grass, pine, leafy, G1, G3, FALL, PINE } from './nature.js';

const anyWay = r => r() * 6.28;
const straight = () => 0;

// Everything a cell can look like:
// tile: shades of the tile, lift: how much it rises,
// make: what stands on it, if anything, turn: how that is turned, any way if not given,
// tall: height of the model, for picking with the mouse, size: its scale, 1 if not given,
// floor: height of the flat thing under a drone's shadow, 0 if not given,
// seed: starts the random numbers of the model, tree: birds may sit on it
const LOOKS = {
  empty: { tile: ['#b3c46c', '#bcca75', '#adbf67', '#c0cb79'], lift: 0 },
  danger: { tile: ['#dc9f7e', '#d79777', '#e0a786'], lift: 0 }, // an air defence reaches it
  // edge and middle of a mountain ridge
  hill: { tile: ['#a3a57a'], lift: .02, tall: 1.2, seed: 2, make: r => mountain(r, 1 + r() * .35, false) },
  peak: { tile: ['#9a9880'], lift: .05, tall: 2.2, seed: 3, make: r => mountain(r, 1.9 + r() * .6, true) },
  base: { tile: ['#a9ada0'], lift: .06, tall: .3, floor: .11, seed: 4, turn: straight, make: pad },
  target: { tile: ['#8fc0cf'], lift: .08, tall: 1.7, floor: .12, seed: 5, make: beacon },
  defence: { tile: ['#c4775c'], lift: .06, tall: .9, seed: 6, make: turret },
};
export const isTree = look => !!look.tree;

// the look of every cell
export function lookAt(world) {
  const inDanger = new Set();
  world.forEach((kind, i) => { if (kind === 'defence') around(i % N, i / N | 0).forEach(j => inDanger.add(j)); });
  return world.map((kind, i) => {
    if (kind === 'mountain') return ridgeAround(world, i % N, i / N | 0) > 3 ? LOOKS.peak : LOOKS.hill;
    return kind ? LOOKS[kind] : inDanger.has(i) ? LOOKS.danger : LOOKS.empty;
  });
}
function ridgeAround(world, x, y) {
  let n = 0;
  for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) if ((j || k) && inside(x + k, y + j) && world[at(x + k, y + j)] === 'mountain') n++;
  return n;
}

// the model of a look for the tile x, y: always the same one for the same tile
export function modelOf({ seed, turn = anyWay, make, size = 1 }, x, y) {
  const r = seedOf(x, y, seed), rot = turn(r);
  return { parts: make(r), rot, size, r };
}

export const ISLAND = {
  soil: ['#b98a5b', '#ad7f53', '#c09466'],
  rock: ['#93806f', '#9d8a78', '#877466'],
  rim: ['#9db262', '#a6b968', '#93a95d'],
  // what stands on the rim
  deco: r => {
    if (r() < .38) return leafy(r, .8 + r() * .4, r() < .25 ? FALL : G3);
    if (r() < .3) return pine(r, .9, PINE);
    if (r() < .3) return [P('cyl', 0, .18, 0, .24, .34, .24, '#e2ba5c'), P('cone', 0, .42, 0, .28, .2, .28, '#d3a548'), snow('cone', 0, .47, 0, .21, .14, .21)]; // haystack
    return grass(r, 3, G1, .22);
  },
};
