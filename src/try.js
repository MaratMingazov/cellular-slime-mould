// Buttons that change the season, the weather and the hour, and how greedy the slime is. Loaded only at the address with #try, players never see them.
import { SEASONS } from './seasons.js';
import { KINDS } from './weather.js';

const { island } = window, skies = [null, ...KINDS]; // null: whatever the day brings
let sky = 0;

const box = document.createElement('div');
box.style.cssText = 'position: fixed; left: 16px; top: 16px; display: grid; gap: 6px; justify-items: start';
function button(label, press) {
  const b = document.createElement('button');
  b.style.background = 'var(--button)';
  b.onclick = () => { press(); b.textContent = label(); };
  b.textContent = label();
  box.append(b);
}
button(() => `Season: ${island.season}`, () => { island.season = SEASONS[(SEASONS.indexOf(island.season) + 1) % 4]; });
button(() => `Weather: ${skies[sky] ?? 'auto'}`, () => { sky = (sky + 1) % skies.length; island.weather = skies[sky]; });
button(() => '+6 hours', () => { island.hour += 6; });
button(() => `Slime on tiles: ${island.slimeShown ? 'on' : 'off'}`, () => { island.slimeShown = !island.slimeShown; });

// how greedy the slime is: to the left many ways side by side, to the right a few thin ones
const { min, max } = island.greedRange, greed = Object.assign(document.createElement('input'), { type: 'range', min, max, step: .05, value: island.greed });
const label = document.createElement('label'), value = document.createElement('span');
label.style.cssText = 'display: grid; gap: 4px; padding: 9px 16px; border-radius: 20px; background: var(--button); color: var(--ink); font: 400 17px var(--hand)';
greed.oninput = () => { island.greed = +greed.value; value.textContent = `Greed: ${(+greed.value).toFixed(2)}`; };
greed.oninput();
label.append(value, greed);
box.append(label);
document.body.append(box);
