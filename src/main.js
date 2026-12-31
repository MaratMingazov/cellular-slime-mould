// Ties everything together: the world, the drones, the time, the buttons and the picture.
import { N } from './island.js';
import { at, createWorld, canClick, click, clear } from './world.js';
import { lookAt } from './look.js';
import { createSlime, adapt, step, thickness, GREED } from './slime.js';
import { createSwarm, launch, freePads, move, choices } from './swarm.js';
import { createDroneCard } from './dronecard.js';
import { createScene } from './scene.js';
import { DAY_LENGTH, START_HOUR } from './daylight.js';
import { SEASONS, SEASON_DAYS } from './seasons.js';

const TICK = 1 / 12; // seconds per tick of the slime
const MOVE = 1; // seconds per move of the drones
const $ = q => document.querySelector(q);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let days = START_HOUR / 24; // since the beginning of summer
let playing = false, last = 0, sinceTick = 0, sinceMove = 0;
let world = createWorld(), tool = 'target'; // tool: what a click puts on free ground
const slime = createSlime(world); // the slime on the tiles, a lesson without drones
let slimeShown = false;

const padsOf = world => world.flatMap((kind, i) => kind === 'base' ? [{ x: i % N, y: i / N | 0 }] : []);
let swarm = createSwarm(padsOf(world)), chosen = null; // chosen: the drone whose card is open

const scene = createScene({ calm });
scene.sync(lookAt(world), { instant: true });

/* ───────── Drones ───────── */
const card = createDroneCard(() => choose(null));
function choose(drone) {
  chosen = drone;
  showSwarm();
}
function showSwarm() {
  scene.showSwarm(swarm);
  scene.chooseDrone(chosen, chosen ? choices(swarm, chosen, world).filter(c => !c.why) : []);
  card.show(chosen, swarm, world);
}
function moveDrones() {
  sinceMove = 0;
  move(swarm, world);
  showSwarm();
}
scene.onDroneClick(drone => choose(drone === chosen ? null : drone));

/* ───────── Controls ───────── */
function toggle() {
  playing = !playing;
  $('#play').textContent = playing ? 'Stop' : 'Play';
}
$('#play').onclick = toggle;
// one move of the drones, then everything stands still again
$('#step').onclick = () => {
  if (playing) toggle();
  moveDrones();
};
addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.repeat || e.target.closest?.('button')) return; // a focused button handles Space itself
  e.preventDefault();
  toggle();
});

// after a mouse click a button lets go of the focus, so that Space stops and plays again and does not press it once more
addEventListener('click', e => { if (e.detail) e.target.closest?.('button')?.blur(); });

const tools = document.querySelectorAll('[data-tool]');
for (const button of tools) button.onclick = () => {
  tool = button.dataset.tool;
  for (const b of tools) b.setAttribute('aria-pressed', b === button);
};

function change(next) {
  world = next;
  adapt(slime, world);
  scene.sync(lookAt(world), { byHand: true });
}
$('#clear').onclick = () => {
  swarm = createSwarm(padsOf(world));
  chosen = null;
  change(clear(world));
  showSwarm();
};

// a click on the base launches a drone
const isBase = (x, y) => world[at(x, y)] === 'base';
scene.allowClick((x, y) => isBase(x, y) ? freePads(swarm).length > 0 : canClick(world, x, y, tool));
scene.onCellClick((x, y) => {
  if (isBase(x, y)) {
    launch(swarm, x, y);
    showSwarm();
    return;
  }
  change(click(world, x, y, tool));
  scene.ripple(x, y, world[at(x, y)] !== null);
});

/* ───────── Main loop ───────── */
scene.onFrame(ms => {
  const now = ms / 1000, dt = Math.max(0, Math.min(.05, now - last));
  last = now;
  if (playing) {
    days += dt / DAY_LENGTH;
    if ((sinceMove += dt) > MOVE) moveDrones();
    if (slimeShown) {
      for (sinceTick += dt; sinceTick > TICK; sinceTick -= TICK) step(slime);
      scene.showFlow(thickness(slime));
    }
  }
  const night = scene.draw({ dt, time: calm ? 0 : now, days, hour: days % 1 * 24 });
  document.body.classList.add('ready'); // the first frame is there, the island may fade in
  document.body.classList.toggle('dark', night > .2); // light text on dark buttons
});

// for console debugging: island.put('target', 20, 9), island.hour = 20, island.season = 'winter', island.weather = 'snow'
window.island = {
  get world() { return world; },
  get swarm() { return swarm; },
  launch(n = 1) { while (n-- > 0) launch(swarm); showSwarm(); },
  step: moveDrones,
  get slime() { return slime; },
  set slimeShown(on) { slimeShown = on; if (!on) scene.showFlow(new Float32Array(N * N)); },
  get slimeShown() { return slimeShown; },
  greedRange: GREED,
  set greed(g) { slime.greed = g; },
  get greed() { return slime.greed; },
  put(kind, x, y) { change(click(world, x, y, kind)); },
  set hour(h) { days = Math.floor(days) + h / 24; },
  get hour() { return days % 1 * 24; },
  set season(name) { days = SEASONS.indexOf(name) * SEASON_DAYS + 1 + days % 1; }, // the middle of a season, at the same hour
  get season() { return SEASONS[Math.floor(days / SEASON_DAYS) % 4]; },
  set weather(kind) { scene.weather = kind; }, // null: whatever the day brings
};

// buttons for the seasons and the weather: only at the address with #try
if (location.hash === '#try') import('./try.js');
