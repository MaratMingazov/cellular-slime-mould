// The arrow keys move the view over the island, as long as they are held down.
import * as THREE from 'three';

const WAYS = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }; // to the right, away from the camera
const SPEED = .18; // how far in a second, compared to the distance to the camera
const FAR = 16; // the view stays this close to the middle of the island

export function createKeys(camera, controls) {
  const held = new Set(), speed = new THREE.Vector2(), wanted = new THREE.Vector2(), ahead = new THREE.Vector3(), step = new THREE.Vector3();
  addEventListener('keydown', e => {
    if (!WAYS[e.key] || e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('input')) return; // a slider needs the arrows itself
    e.preventDefault();
    held.add(e.key);
  });
  addEventListener('keyup', e => held.delete(e.key));
  addEventListener('blur', () => held.clear()); // the key may be let go in another window

  // returns true once the view was moved: from then on the island must not turn by itself, or the view would drift away
  let moved = false;
  return dt => {
    wanted.set(0, 0);
    for (const key of held) wanted.add(step.set(...WAYS[key], 0));
    speed.lerp(wanted.normalize(), 1 - Math.exp(-dt * 10)); // starts and stops softly
    if (speed.length() < .001) return moved;
    moved = true;
    const { target } = controls, long = SPEED * dt * camera.position.distanceTo(target);
    ahead.subVectors(target, camera.position).setY(0).normalize();
    step.set(-ahead.z * speed.x + ahead.x * speed.y, 0, ahead.x * speed.x + ahead.z * speed.y).multiplyScalar(long).add(target);
    const out = Math.hypot(step.x, step.z);
    if (out > FAR) { step.x *= FAR / out; step.z *= FAR / out; }
    step.sub(target);
    target.add(step);
    camera.position.add(step);
    return moved;
  };
}
