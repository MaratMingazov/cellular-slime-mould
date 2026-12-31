// The rule of Physarum: a tube that carries much grows thicker, a tube that carries little withers.
// Every tile has tubes to its 8 neighbours. Knows nothing about graphics or drones.
import { N, inside } from './island.js';
import { at, around } from './world.js';

export const FILM = .002; // the thinnest a tube gets. It never dies completely, so a new way can grow out of it
const SWEEPS = 30, HASTE = 1.7; // how many times a tick every tile evens its pressure out with its neighbours, and how eagerly
const RATE = .06; // how fast tubes change, part per tick
const PUMP = .2; // how much flows from one end to the other
const HALF = .05; // the flow that keeps a tube at half of its full thickness
const WAYS = [[1, 0, 1], [0, 1, 1], [1, 1, Math.SQRT2], [-1, 1, Math.SQRT2]]; // dx, dy, length: every tube is counted once

// greed: how strongly a big flow is preferred to a small one. Low: many ways side by side, high: a few thin ones
export const GREED = { min: 1.2, max: 2.6, usual: 1.8 };
export function createSlime(world, greed = GREED.usual) {
  const slime = { greed, tubes: [], links: [], pairs: [], turn: 0 };
  return adapt(slime, world);
}

// the island has changed: tubes that can stay keep their thickness, new ones begin as a film
export function adapt(slime, world) {
  const closed = new Set(), first = !slime.tubes.length, old = new Map(slime.tubes.map(t => [t.a * N * N + t.b, t.d]));
  world.forEach((kind, i) => {
    if (kind === 'mountain') closed.add(i);
    if (kind === 'defence') around(i % N, i / N | 0).forEach(j => closed.add(j));
  });
  const open = (x, y) => inside(x, y) && !closed.has(at(x, y));
  slime.tubes = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (open(x, y)) for (const [dx, dy, length] of WAYS) {
    if (!open(x + dx, y + dy) || (dx && dy && !open(x + dx, y) && !open(x, y + dy))) continue; // no squeezing between two corners
    const a = at(x, y), b = at(x + dx, y + dy);
    slime.tubes.push({ a, b, length, d: old.get(a * N * N + b) ?? (first ? .5 : FILM) });
  }
  slime.links = Array.from({ length: N * N }, () => []);
  for (const t of slime.tubes) { slime.links[t.a].push([t.b, t]); slime.links[t.b].push([t.a, t]); }

  // everybody exchanges with everybody: the base and all the targets. Those that cannot reach each other do not
  const base = [], ends = [base];
  world.forEach((kind, i) => {
    if (kind === 'base') base.push(i);
    if (kind === 'target') ends.push([i]);
  });
  const before = new Map(slime.pairs.map(p => [p.key, p.pressure]));
  slime.pairs = [];
  ends.forEach((from, k) => {
    const near = reachable(slime, from[0]);
    for (const to of ends.slice(k + 1)) if (near.has(to[0])) {
      const key = `${from[0]}-${to[0]}`;
      slime.pairs.push({ key, from, to, pressure: before.get(key) ?? new Float64Array(N * N) });
    }
  });
  return slime;
}
function reachable({ links }, start) {
  const seen = new Set([start]);
  for (const i of seen) for (const [j] of links[i]) seen.add(j);
  return seen;
}

// one tick: the next pair pumps, the flow finds its way, the tubes change
export function step(slime) {
  const { tubes, pairs, greed } = slime, pair = pairs[slime.turn++ % pairs.length];
  if (pair) settle(slime, pair);
  for (const t of tubes) {
    const flow = pair ? Math.abs(pair.pressure[t.a] - pair.pressure[t.b]) * t.d / t.length : 0;
    const q = (flow / HALF) ** greed;
    t.d = Math.max(FILM, t.d + RATE * (q / (1 + q) - t.d));
  }
}
// A tile knows only its neighbours: its pressure moves to the average of theirs, thick and short tubes count more.
// The pressure of a pair is kept until its next turn, so it only has to be corrected a little
function settle({ links }, { from, to, pressure }) {
  const pumped = new Map([...from.map(i => [i, PUMP / from.length]), ...to.map(i => [i, -PUMP / to.length])]);
  for (let k = 0; k < SWEEPS; k++) for (let i = 0; i < links.length; i++) {
    if (!links[i].length) continue;
    let sum = pumped.get(i) ?? 0, weight = 0;
    for (const [j, t] of links[i]) { const w = t.d / t.length; weight += w; sum += w * pressure[j]; }
    pressure[i] += HASTE * (sum / weight - pressure[i]);
  }
}

// how thick the thickest tube of every tile is, 0..1
export function thickness({ tubes }) {
  const thick = new Float32Array(N * N);
  for (const { a, b, d } of tubes) { thick[a] = Math.max(thick[a], d); thick[b] = Math.max(thick[b], d); }
  return thick;
}
