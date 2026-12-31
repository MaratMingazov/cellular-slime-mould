// The card of the chosen drone: what it says, what it hears and why it flew where it did.
import { messageOf, choices } from './swarm.js';

const REASONS = {
  lost: 'would lose the base',
  leaves: 'would leave somebody alone',
  busy: 'another drone is there',
  mountain: 'mountain',
  shore: 'end of the island',
};
const tile = ({ x, y }) => `${x}, ${y}`;
const names = ids => ids.map(id => `drone ${id}`).join(', ');
const el = (tag, text, className = '') => Object.assign(document.createElement(tag), { textContent: text, className });

function table(rows) {
  const box = el('dl', '');
  for (const [name, value] of rows) box.append(el('dt', name), el('dd', value));
  return box;
}
function saying(m) {
  return [['tile', tile(m)], ['hops to base', m.hops], ['holds on to', [m.hearsBase && 'base', names(m.holds)].filter(Boolean).join(', ')]];
}
function whyNot(blocked) {
  const counts = {};
  for (const { why } of blocked) counts[why] = (counts[why] ?? 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([why, n]) => `${n} × ${REASONS[why]}`);
}

// onClose: the player closed the card
export function createDroneCard(onClose) {
  const card = document.querySelector('#drone'), body = card.querySelector('.body');
  card.querySelector('.close').onclick = onClose;
  addEventListener('keydown', e => { if (e.key === 'Escape' && !card.hidden) onClose(); });
  return {
    show(drone, swarm, world) {
      card.hidden = !drone;
      if (!drone) return;
      const { last } = drone, parts = [el('h1', `Drone ${drone.id}`), el('h2', 'Says'), table(saying(messageOf(drone)))];
      parts.push(el('h2', 'Hears'));
      if (drone.hearsBase) parts.push(el('p', 'Base: “I am the base”'));
      for (const m of drone.heard.map(messageOf)) parts.push(el('p', `Drone ${m.id}: tile ${tile(m)}, ${m.hops} ${m.hops === 1 ? 'hop' : 'hops'}, holds on to ${[m.hearsBase && 'base', names(m.holds)].filter(Boolean).join(', ')}`));
      if (!drone.hearsBase && !drone.heard.length) parts.push(el('p', 'Nobody'));
      parts.push(el('h2', 'Last move'));
      if (!last) parts.push(el('p', 'Has just taken off'));
      else {
        parts.push(el('p', last.to ? `Flew from ${tile(last.from)} to ${tile(last.to)}: of ${last.free} free tiles it liked this one best. Fewer drones around, the same way as before, and a bit of chance` : 'Stayed: there was nowhere to go'));
        if (last.blocked.length) parts.push(el('p', 'Could not fly to:'), el('ul', ''));
        for (const reason of whyNot(last.blocked)) parts.at(-1).append(el('li', reason));
      }
      const free = choices(swarm, drone, world).filter(c => !c.why).length;
      parts.push(el('h2', 'Now'), el('p', free ? `Can fly to ${free} of 8 tiles, they are light on the ground` : 'Cannot move without breaking the net'));
      body.replaceChildren(...parts);
    },
  };
}
