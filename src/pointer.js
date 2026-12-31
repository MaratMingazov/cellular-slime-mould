// Mouse and touch: which tile or drone is under the pointer, and clicks that are not drags.
import * as THREE from 'three';

const DRAG = 5; // pixels; a longer move turns the island instead of clicking

// flying(): drones and where they are seen
export function createPointer(canvas, camera, tiles, tileMesh, flying) {
  const ray = new THREE.Raycaster(), at = new THREE.Vector2(), box = new THREE.Box3(), hit = new THREE.Vector3();
  let over = null, press = null, turning = false, click = () => {}, clickDrone = () => {}, allowed = () => true; // over: last mouse position, press: where a possible click began

  // the nearest thing on the ray: { drone }, or a tile, also by the model standing on it
  function pick({ x, y }) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(at.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), camera);
    const ground = ray.intersectObject(tileMesh)[0];
    let found = ground ? tiles[ground.instanceId] : null, near = ground ? ground.distance : Infinity;
    for (const t of tiles) if (t.thing) {
      box.min.set(t.X - .35, t.top, t.Z - .35);
      box.max.set(t.X + .35, t.top + t.look.tall, t.Z + .35);
      if (!ray.ray.intersectBox(box, hit)) continue;
      const d = hit.distanceTo(ray.ray.origin);
      if (d < near) { near = d; found = t; }
    }
    let drone = null;
    for (const f of flying()) {
      box.min.set(f.x - .45, f.y - .3, f.z - .45);
      box.max.set(f.x + .45, f.y + .3, f.z + .45);
      if (!ray.ray.intersectBox(box, hit)) continue;
      const d = hit.distanceTo(ray.ray.origin);
      if (d < near) { near = d; drone = f.drone; }
    }
    if (drone) return { drone };
    return found && found.play && allowed(found) ? found : null;
  }

  const point = e => ({ x: e.clientX, y: e.clientY });
  canvas.addEventListener('pointerdown', e => {
    press = e.isPrimary && e.button === 0 ? point(e) : null;
    turning = !press;
  });
  canvas.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse') over = point(e);
    if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > DRAG) { press = null; turning = true; }
  });
  canvas.addEventListener('pointerup', e => {
    const found = press && pick(point(e));
    press = null;
    turning = false;
    if (found?.drone) clickDrone(found.drone);
    else if (found) click(found);
  });
  canvas.addEventListener('pointercancel', () => { press = null; turning = false; });
  canvas.addEventListener('pointerleave', () => { over = null; });

  return {
    // the tile under the mouse, or { drone }. Asked every frame, because the island moves under a resting mouse
    hovered() {
      const tile = over && !turning ? pick(over) : null;
      canvas.style.cursor = tile ? 'pointer' : '';
      return tile;
    },
    onClick(f) { click = f; },
    onDroneClick(f) { clickDrone = f; },
    // f: may this tile be clicked now? The others are not highlighted
    allow(f) { allowed = f; },
  };
}
