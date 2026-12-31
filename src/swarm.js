// Drones. Each one knows only itself and what its neighbours say. Knows nothing about graphics.
import { inside } from './island.js';
import { at } from './world.js';

export const HEAR = 2; // how far drones hear each other and the base, in tiles, diagonals too
export const MOST = 40; // drones in the air at once
const KEEP_WAY = .25, WHIM = .35; // how much a drone likes to fly on the same way, and how much it leaves to chance

const far = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const hears = (a, b) => far(a, b) <= HEAR;
const STEPS = [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => ({ dx, dy }))).filter(s => s.dx || s.dy);

// base: its tiles
export const createSwarm = (base, random = Math.random) => ({ base, random, drones: [], launched: 0 });

/* ───────── Talking ───────── */

// The base calls, every drone that hears it repeats the call with one hop more, and so on to the farthest one.
// After that every drone knows whom it hears, how many hops there are to the base,
// and holds: which neighbours are closer to the base than itself. One of them is enough to stay in touch
function talk({ base, drones }) {
  for (const d of drones) {
    d.hearsBase = base.some(b => hears(b, d));
    d.heard = drones.filter(o => o !== d && hears(o, d));
    d.hops = d.hearsBase ? 1 : Infinity;
  }
  for (let news = true; news;) {
    news = false;
    for (const d of drones) for (const o of d.heard) if (o.hops + 1 < d.hops) { d.hops = o.hops + 1; news = true; }
  }
  for (const d of drones) d.holds = d.heard.filter(o => o.hops < d.hops);
}

// what a drone says to everybody who hears it. Nothing else ever gets from one drone to another
export const messageOf = d => ({ id: d.id, x: d.x, y: d.y, hops: d.hops, hearsBase: d.hearsBase, holds: d.holds.map(o => o.id) });

/* ───────── Flying ───────── */

// Every tile around a drone, and what keeps it from going there: null if nothing does.
// d uses only its own memory, its eyes (mountains) and the last messages of its neighbours
export function choices({ base }, d, world) {
  const heard = d.heard.map(messageOf);
  return STEPS.map(({ dx, dy }) => {
    const to = { x: d.x + dx, y: d.y + dy, dx, dy };
    // somebody whose own way to the base does not lead through d: he has no more hops than d
    const inTouch = base.some(b => hears(b, to)) || heard.some(m => m.hops <= d.hops && hears(m, to));
    // neighbours that have nobody but d
    const left = heard.filter(m => !m.hearsBase && m.holds.length === 1 && m.holds[0] === d.id && !hears(m, to)).map(m => m.id);
    const why = !inside(to.x, to.y) ? 'shore' : world[at(to.x, to.y)] === 'mountain' ? 'mountain'
      : heard.some(m => m.x === to.x && m.y === to.y) ? 'busy' : !inTouch ? 'lost' : left.length ? 'leaves' : null;
    return { ...to, why, left };
  });
}

// a drone without work searches: it goes where fewer drones are. The base counts as a drone, or nobody would leave it
function decide(swarm, d, world) {
  const all = choices(swarm, d, world), free = all.filter(c => !c.why);
  const crowd = to => [...d.heard, ...(d.hearsBase ? swarm.base : [])].reduce((sum, o) => sum + 1 / Math.max(1, Math.hypot(o.x - to.x, o.y - to.y)), 0);
  const liking = c => -crowd(c) + (d.way && c.dx === d.way.dx && c.dy === d.way.dy ? KEEP_WAY : 0) + swarm.random() * WHIM;
  const best = free.map(c => ({ c, q: liking(c) })).sort((a, b) => b.q - a.q)[0]?.c ?? null;
  d.last = { from: { x: d.x, y: d.y }, to: best && { x: best.x, y: best.y }, free: free.length, blocked: all.filter(c => c.why) };
  d.way = best && { dx: best.dx, dy: best.dy };
  return best;
}

// a new drone above a free tile of the base, the given one if possible. Returns null if there is no room
export function launch(swarm, x, y) {
  const free = freePads(swarm), pad = free.find(b => b.x === x && b.y === y) ?? free[0];
  if (!pad) return null;
  const drone = { id: ++swarm.launched, x: pad.x, y: pad.y, way: null, last: null };
  swarm.drones.push(drone);
  talk(swarm);
  return drone;
}
export const freePads = ({ base, drones }) => drones.length >= MOST ? [] : base.filter(b => !drones.some(d => d.x === b.x && d.y === b.y));

// One move: the drones step one after another, in a different order every time, and talk after every step
export function move(swarm, world) {
  const order = swarm.drones.map(d => ({ d, q: swarm.random() })).sort((a, b) => a.q - b.q);
  for (const { d } of order) {
    const to = decide(swarm, d, world);
    if (!to) continue;
    d.x = to.x;
    d.y = to.y;
    talk(swarm);
  }
}
