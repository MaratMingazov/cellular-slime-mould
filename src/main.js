// Ties everything together: the world, the time, the buttons and the picture.
import { at, createWorld, canClick, click, clear } from './world.js';
import { lookAt } from './look.js';
import { createSlime, adapt, step, thickness, GREED } from './slime.js';
import { createScene } from './scene.js';
import { DAY_LENGTH, START_HOUR } from './daylight.js';
import { SEASONS, SEASON_DAYS } from './seasons.js';

const TICK = 1 / 12; // seconds per tick of the slime
const $ = q => document.querySelector(q);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

let days = START_HOUR / 24; // since the beginning of summer
let playing = true, last = 0, sinceTick = 0;
let world = createWorld(), tool = 'target'; // tool: what a click puts on free ground
const slime = createSlime(world);

const scene = createScene({ calm });
scene.sync(lookAt(world), { instant: true });

/* ───────── Controls ───────── */
function toggle() {
  playing = !playing;
  $('#play').textContent = playing ? 'Pause' : 'Resume';
}
$('#play').onclick = toggle;
addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.repeat || e.target.closest?.('button')) return; // a focused button handles Space itself
  e.preventDefault();
  toggle();
});

// after a mouse click a button lets go of the focus, so that Space pauses again and does not press it once more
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
$('#clear').onclick = () => change(clear(world));

scene.allowClick((x, y) => canClick(world, x, y, tool));
scene.onCellClick((x, y) => {
  change(click(world, x, y, tool));
  scene.ripple(x, y, world[at(x, y)] !== null);
});

/* ───────── Main loop ───────── */
scene.onFrame(ms => {
  const now = ms / 1000, dt = Math.max(0, Math.min(.05, now - last));
  last = now;
  if (playing) {
    days += dt / DAY_LENGTH;
    for (sinceTick += dt; sinceTick > TICK; sinceTick -= TICK) step(slime);
    scene.showFlow(thickness(slime));
  }
  const night = scene.draw({ dt, time: calm ? 0 : now, days, hour: days % 1 * 24 });
  document.body.classList.add('ready'); // the first frame is there, the title may go
  document.body.classList.toggle('dark', night > .2); // light text on dark buttons
});

// for console debugging: island.put('target', 20, 9), island.hour = 20, island.season = 'winter', island.weather = 'snow'
window.island = {
  get world() { return world; },
  get slime() { return slime; },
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
