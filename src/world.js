// What stands on the island and what the player may change. Knows nothing about graphics.
import { N, inside } from './island.js';

export const REACH = 1; // an air defence hits the tiles this close around it, diagonals too

const BASE = [[6, 19], [7, 19], [6, 20], [7, 20]];
// rows of mountains: y, first x, last x. There is always more than one way around them
const MOUNTAINS = [
  [8, 13, 14], [9, 13, 15], [10, 14, 16], [11, 15, 17], [12, 16, 17], [13, 17, 18],
  [13, 8, 9], [14, 8, 10], [15, 9, 10],
  [17, 21, 22], [18, 21, 23], [19, 22, 23], [20, 22, 23],
  [20, 13, 14], [21, 13, 15], [22, 14, 15],
];
// what is placed when the game starts; the player may remove it. The defences stand in passes between the mountains
const TARGETS = [[20, 9], [24, 14]], DEFENCES = [[12, 17], [19, 15]];

export const at = (x, y) => y * N + x;
// the tiles not farther than REACH, with the tile itself
export function around(x, y) {
  const cells = [];
  for (let Y = y - REACH; Y <= y + REACH; Y++) for (let X = x - REACH; X <= x + REACH; X++) if (inside(X, Y)) cells.push(at(X, Y));
  return cells;
}

// one of null, 'base', 'mountain', 'target', 'defence' for every tile
export function createWorld() {
  const world = Array(N * N).fill(null);
  for (const [x, y] of BASE) world[at(x, y)] = 'base';
  for (const [y, from, to] of MOUNTAINS) for (let x = from; x <= to; x++) world[at(x, y)] = 'mountain';
  for (const [x, y] of TARGETS) world[at(x, y)] = 'target';
  for (const [x, y] of DEFENCES) world[at(x, y)] = 'defence';
  return world;
}

const isPlaced = kind => kind === 'target' || kind === 'defence';

// the player's move: a click removes what was placed before, on free ground it puts a new one
export function canClick(world, x, y, kind) {
  if (!inside(x, y)) return false;
  const there = world[at(x, y)];
  if (there) return isPlaced(there);
  return kind !== 'defence' || !around(x, y).some(i => world[i] === 'base'); // the base must stay out of reach
}
export function click(world, x, y, kind) {
  if (!canClick(world, x, y, kind)) return world;
  const next = world.slice(), i = at(x, y);
  next[i] = world[i] ? null : kind;
  return next;
}
export const clear = world => world.map(kind => isPlaced(kind) ? null : kind);
