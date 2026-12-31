// Shows the drones in the air and thin lines between those that hear each other. Only for the eye.
import * as THREE from 'three';
import { P } from './parts.js';
import { C } from './island.js';
import { MOST } from './swarm.js';
import { createInstances } from './instances.js';

const HEIGHT = 2.3; // above the ground, over the trees
const FLY = .85; // seconds from tile to tile
const smooth = q => q * q * (3 - 2 * q);

const ARMS = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, z]) => [x * .27, z * .27]);
const ROTORS = ARMS.flatMap(([x, z], i) => [0, Math.PI / 2].map(turn => ({ ...P('box', x, .1, z, .34, .012, .035, '#e9eef0', { noShadow: 1 }), turn, way: i % 3 ? 1 : -1 })));
const MODEL = [
  P('rbox', 0, 0, 0, .3, .14, .38, '#f4efe4'),
  P('rbox', 0, .06, -.02, .2, .1, .24, '#e98b4a'),
  P('ball', 0, -.05, .17, .06, .06, .06, '#38424a'),
  P('box', 0, .03, 0, .76, .035, .05, '#4e5962', { r: Math.PI / 4 }),
  P('box', 0, .03, 0, .76, .035, .05, '#4e5962', { r: -Math.PI / 4 }),
  ...ARMS.map(([x, z]) => P('cyl', x, .06, z, .035, .09, .035, '#38424a')),
  P('ball', 0, .02, -.2, .045, .045, .045, '#7be0a0', { glow: 1, noShadow: 1 }),
  ...ROTORS,
];
const LINE = P('box', 0, 0, 0, .028, .028, 1, '#fff1b8', { glow: 1, noShadow: 1 });
const RING = P('cyl', 0, -.2, 0, .5, .02, .5, '#fff1b8', { glow: 1, noShadow: 1 }); // under the chosen drone
for (const p of [...MODEL, LINE, RING]) p.col = new THREE.Color(p.c);
for (const p of MODEL) p.noShadow = 1; // the sun would throw the shadow on some other tile, so drones have their own, see below

// The shadow of a drone lies straight below it, to show which tile it is above: the body and four rotors
function createShadows(scene) {
  const disc = (x, y, r) => new THREE.Shape().absarc(x, y, r, 0, Math.PI * 2);
  const shapes = [disc(0, 0, .19), ...ARMS.map(([x, z]) => disc(x, z, .17))];
  const material = new THREE.MeshBasicMaterial({ color: '#1f2a1c', transparent: true, opacity: .45, depthWrite: false });
  const mesh = new THREE.InstancedMesh(new THREE.ShapeGeometry(shapes, 16).rotateX(-Math.PI / 2), material, MOST);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const O = new THREE.Object3D();
  return {
    begin() { mesh.count = 0; },
    put(x, y, z, turn) {
      O.position.set(x, y + .02, z);
      O.rotation.y = turn;
      O.updateMatrix();
      mesh.setMatrixAt(mesh.count++, O.matrix);
    },
    end() { mesh.instanceMatrix.needsUpdate = true; },
  };
}

// groundAt(x, y): height of a tile, floorAt(x, y): the same with what lies flat on it, right now
export function createFlight(scene, groundAt, floorAt) {
  const air = createInstances(scene, 2000), shadows = createShadows(scene), flyers = new Map(); // drone → where it is seen now
  let links = [], chosen = null;

  const placeOf = d => ({ x: d.x - C, y: groundAt(d.x, d.y) + HEIGHT, z: d.y - C });
  function line(a, b, thick) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, long = Math.hypot(dx, dy, dz);
    if (long < .01) return;
    air.put({ ...LINE, sx: LINE.sx * thick, sy: LINE.sy * thick, sz: long, rx: -Math.asin(dy / long) }, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2, Math.atan2(dx, dz), 1, 0, 0);
  }
  return {
    // the drones have moved, or there are more or fewer of them
    sync({ drones, base }) {
      for (const d of flyers.keys()) if (!drones.includes(d)) flyers.delete(d);
      for (const d of drones) {
        const f = flyers.get(d), to = placeOf(d);
        if (!f) flyers.set(d, { from: { ...to, y: to.y - HEIGHT + .3 }, to, now: { ...to }, q: 0, turn: 0, toTurn: 0 }); // takes off
        else if (f.to.x !== to.x || f.to.z !== to.z) Object.assign(f, { from: { ...f.now }, to, q: 0, toTurn: Math.atan2(to.x - f.now.x, to.z - f.now.z) });
      }
      links = drones.flatMap(d => [
        ...d.heard.filter(o => o.id > d.id).map(o => [d, o]),
        ...(d.hearsBase ? [[d, null, base.reduce((a, b) => Math.hypot(b.x - d.x, b.y - d.y) < Math.hypot(a.x - d.x, a.y - d.y) ? b : a)]] : []), // the closest tile of the base
      ]);
    },
    choose(drone) { chosen = drone; },
    draw(dt, time) {
      air.begin();
      shadows.begin();
      for (const [d, f] of flyers) {
        f.q = Math.min(1, f.q + dt / FLY);
        const k = smooth(f.q);
        for (const axis of ['x', 'y', 'z']) f.now[axis] = f.from[axis] + (f.to[axis] - f.from[axis]) * k;
        f.turn += Math.atan2(Math.sin(f.toTurn - f.turn), Math.cos(f.toTurn - f.turn)) * (1 - Math.exp(-dt * 6)); // the shorter way round
        const bob = Math.sin(time * 1.7 + d.id * 2) * .05;
        for (const r of ROTORS) r.r = r.turn + (time * 23 + d.id) * r.way;
        for (const p of MODEL) air.put(p, f.now.x, f.now.y + bob, f.now.z, f.turn, 1, time, 0);
        shadows.put(f.now.x, floorAt(Math.round(f.now.x + C), Math.round(f.now.z + C)), f.now.z, f.turn);
        if (d === chosen) air.put(RING, f.now.x, f.now.y + bob, f.now.z, 0, 1, time, 0);
      }
      for (const [a, b, pad] of links) {
        const from = flyers.get(a)?.now, to = b ? flyers.get(b)?.now : { x: pad.x - C, y: groundAt(pad.x, pad.y) + .15, z: pad.y - C };
        if (from && to) line(from, to, a === chosen || b === chosen ? 2.2 : 1);
      }
      air.end();
      shadows.end();
    },
    // for picking with the mouse
    seen: () => [...flyers].map(([drone, { now }]) => ({ drone, ...now })),
  };
}
