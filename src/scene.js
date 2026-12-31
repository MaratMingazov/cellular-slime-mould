// The 3D scene: camera, ground and whatever stands on the tiles. Shows what it is given, never changes it.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { N, C, edge, inside } from './island.js';
import { ISLAND, modelOf, isTree } from './look.js';
import { of } from './parts.js';
import { rng, seedOf } from './random.js';
import { GEO, MAT, coloredInstances, createInstances } from './instances.js';
import { createClouds, createBirds } from './scenery.js';
import { createSeasons } from './seasons.js';
import { createWeather } from './weather.js';
import { createDaylight } from './daylight.js';
import { createKeys } from './keys.js';
import { createPointer } from './pointer.js';
import { createFlight } from './flight.js';
import { createTouch } from './touch.js';
import { SHADOW_EVERY, createQuality } from './quality.js';

const RIM = 2.7; // width of the decorative rim around the playing field
const HOVER = new THREE.Color('#fff6e2'), MARK = new THREE.Color('#fff6e2'), FLOW = new THREE.Color('#ffd21f'); // FLOW: Physarum is bright yellow
const FLOW_LIFT = .12, FULL_FLOW = .5; // how much a tile with a thick tube rises; a tube this thick is shown at its brightest
const O = new THREE.Object3D(), tint = new THREE.Color();
const groundHeight = (x, y) => Math.round((Math.sin(x * .33 + 1) * Math.cos(y * .29) + Math.sin((x + y) * .19)) * 2) * .1;
const spring = q => 1 + 2.2 * (q - 1) ** 3 + 1.2 * (q - 1) ** 2; // slight overshoot while growing
const smooth = q => q * q * (3 - 2 * q);

// every part of a model gets its color for the season, slightly different from the others
const recolor = (p, seasons) => {
  seasons.part(p.col, p);
  if (p.vary) p.col.offsetHSL(p.vary[0], 0, p.vary[1]);
};
function colored(parts, r, seasons) {
  for (const p of parts) {
    p.col = new THREE.Color();
    if (!p.glow && !p.water && !p.snow) p.vary = [(r() - .5) * .02, (r() - .5) * .04];
    recolor(p, seasons);
  }
  return parts;
}
function cellModel(look, x, y, seasons) {
  const { parts, rot, size, r } = modelOf(look, x, y);
  return { parts: colored(parts, r, seasons), rot, size };
}
function rimModel(x, y, seasons) {
  const r = seedOf(x, y, 1), parts = colored(ISLAND.deco(r), r, seasons);
  return { parts, rot: r() * 6.28 };
}

export function createScene({ calm }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  document.body.prepend(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(28, 1, 1, 300);
  camera.position.set(26, 43, 44);
  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: true, autoRotate: !calm, autoRotateSpeed: .2, maxPolarAngle: 1.35, minDistance: 18, maxDistance: 100 });
  controls.target.set(0, -2.5, 0);
  const moveView = createKeys(camera, controls);

  const scene = new THREE.Scene();
  const seasons = createSeasons();
  const { tiles, tileMesh, dressRim } = createGround(scene, seasons);
  const things = createInstances(scene, 7000), standing = new Set(); // what stands on the tiles, including what is withering
  const clouds = createClouds(scene), birds = createBirds(scene);
  const weather = createWeather(scene, camera, { calm });
  const daylight = createDaylight(scene, clouds.material, birds.material);

  const touch = calm ? null : createTouch(scene, tiles, isTree, birds.material);
  const tileAt = new Map(tiles.map(t => [t.y * 100 + t.x, t]));
  const flight = createFlight(scene, (x, y) => tileAt.get(y * 100 + x).h, (x, y) => {
    const t = tileAt.get(y * 100 + x);
    return t.shown + (t.look?.floor ?? 0);
  });
  const pointer = createPointer(renderer.domElement, camera, tiles, tileMesh, flight.seen);

  const quality = createQuality(() => size());
  let frame = 0;
  function size() {
    renderer.setPixelRatio(quality.ratio);
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.fov = camera.aspect < 1 ? 50 : 28;
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', size);
  size();

  function drawTiles(dt, hovered) {
    const f = 1 - Math.exp(-dt * 2.6), quick = 1 - Math.exp(-dt * 14);
    O.rotation.set(0, 0, 0);
    O.scale.set(1, 1, 1);
    tiles.forEach((t, i) => {
      t.color.lerp(t.toColor, f);
      t.top += (t.h + (t.play ? t.look.lift : 0) - t.top) * f;
      t.hover += ((t === hovered ? 1 : 0) - t.hover) * quick;
      t.mark += ((t.marked ? 1 : 0) - t.mark) * quick;
      t.flow += (t.toFlow - t.flow) * f;
      t.shown = t.top + t.flow * FLOW_LIFT + (touch && t.play ? touch.lift(t) : 0);
      O.position.set(t.X, t.shown - .3, t.Z);
      O.updateMatrix();
      tileMesh.setMatrixAt(i, O.matrix);
      tileMesh.setColorAt(i, tint.copy(t.color).lerp(FLOW, t.flow * .9).lerp(MARK, t.mark * .5).lerp(HOVER, t.hover * .6));
    });
    tileMesh.instanceMatrix.needsUpdate = tileMesh.instanceColor.needsUpdate = true;
  }
  function drawThings(dt, time, night) {
    things.begin();
    for (const o of standing) {
      if (o.wait > 0) o.wait -= dt;
      else if (o.dying) { o.grown -= dt / .9; if (o.grown <= 0) { standing.delete(o); continue; } }
      else if (o.grown < 1) o.grown = Math.min(1, o.grown + dt / 1.1);
      if (o.grown <= .01) continue;
      const grow = Math.max(.001, o.dying ? smooth(o.grown) : spring(o.grown)) * o.size;
      for (const p of o.parts) {
        const color = p.water ? tint.copy(p.col).lerp(HOVER, o.tile.hover * .6) : p.col; // water covers the tile, so it shows the highlight itself
        things.put(p, o.tile.X, o.tile.shown, o.tile.Z, o.rot, grow, time, night, color);
      }
    }
    things.end();
  }

  // days: since the beginning of summer
  function changeSeason(days) {
    if (!seasons.update(days)) return;
    for (const t of tiles) seasons.tile(t.toColor, t.hex);
    for (const o of standing) for (const p of o.parts) if (p.kind) recolor(p, seasons);
    things.snow = seasons.snow;
    dressRim();
  }

  return {
    // looks: one of LOOKS for every cell. Old things wither, new ones sprout, each with its own delay.
    // instant: skip the animation, byHand: a click, so there is no delay
    sync(looks, { instant = false, byHand = false } = {}) {
      for (const t of tiles) if (t.play) {
        const look = looks[t.i];
        if (look === t.look) continue;
        t.hex = look.tile[Math.floor(t.v * look.tile.length)];
        seasons.tile(t.toColor, t.hex);
        if (instant) { t.color.copy(t.toColor); t.top = t.h + look.lift; }
        if (t.thing && instant) standing.delete(t.thing);
        else if (t.thing) { t.thing.dying = true; t.thing.wait = byHand ? 0 : t.v * .7; }
        t.thing = null;
        t.look = look;
        if (look.make) {
          t.thing = { tile: t, grown: instant ? 1 : 0, wait: instant || byHand ? 0 : .35 + t.v * .8, ...cellModel(look, t.x, t.y, seasons) };
          standing.add(t.thing);
        }
      }
    },
    // thick: for every cell, how thick its tubes are, 0..1
    showFlow(thick) { for (const t of tiles) if (t.play) t.toFlow = Math.min(1, thick[t.i] / FULL_FLOW); },
    showSwarm(swarm) { flight.sync(swarm); },
    // the drone to mark, null for none, and the tiles it can fly to
    chooseDrone(drone, cells) {
      flight.choose(drone);
      for (const t of tiles) t.marked = cells.some(c => c.x === t.x && c.y === t.y);
    },
    // the ground answers a click. planted: something was put there, otherwise it was removed
    ripple(x, y, planted = true) { touch?.at(tileAt.get(y * 100 + x), planted); },
    // returns how dark it is, 0..1
    draw({ dt, time, days, hour }) {
      changeSeason(days);
      quality.frame();
      const night = daylight.update(hour, time, weather.gloom);
      weather.update({ dt, time, days, night, snow: seasons.snow, water: [] });
      const hovered = pointer.hovered();
      const moved = moveView(dt);
      controls.autoRotate = !calm && !hovered && !moved; // hold still while the player aims
      touch?.update(dt);
      drawTiles(dt, hovered);
      drawThings(dt, time, night);
      flight.draw(dt, time);
      clouds.update(time);
      birds.update(time);
      controls.update();
      renderer.shadowMap.needsUpdate = frame++ % SHADOW_EVERY === 0;
      // Three.js sends instances to the GPU once per frame number, and drawing shadows already takes the next number.
      // Without this the frame after the shadows would show old data, and new parts as black stones in the middle
      renderer.info.render.frame++;
      renderer.render(scene, camera);
      return night;
    },
    // one of the KINDS in weather.js, null: whatever the day brings
    set weather(kind) { weather.forced = kind; },
    onCellClick: f => pointer.onClick(t => f(t.x, t.y)),
    onDroneClick: f => pointer.onDroneClick(f),
    allowClick: f => pointer.allow(t => f(t.x, t.y)),
    onFrame: f => renderer.setAnimationLoop(f),
  };
}

// tiles of the playing field and the rim, with soil and rock hanging below
function createGround(scene, seasons) {
  const tiles = [], under = [], rim = [], r = rng(3), decor = createInstances(scene, 2600);
  for (let y = -5; y < N + 5; y++) for (let x = -5; x < N + 5; x++) {
    const e = edge(x, y);
    if (e >= RIM) continue;
    const play = inside(x, y), X = x - C, Z = y - C, h = groundHeight(x, y), depth = Math.max(0, 1 - Math.hypot(X, Z) / 18);
    // v: the tile's own random number, picks its shade and delays
    const t = { x, y, X, Z, h, play, i: play ? y * N + x : -1, v: r(), top: h, shown: h, hover: 0, flow: 0, toFlow: 0, marked: false, mark: 0, look: null, thing: null, hex: '#000000', color: new THREE.Color(), toColor: new THREE.Color() };
    tiles.push(t);
    if (!play) {
      t.hex = of(r, ISLAND.rim);
      seasons.tile(t.color, t.hex);
      rim.push({ X, Y: h, Z, ...rimModel(x, y, seasons) });
    }
    const soil = 1.1 + depth * 2 + r() * .7, rock = 1 + depth * 8 + r() * 1.7;
    under.push([X, h - .55 - soil / 2, Z, .985, soil, of(r, ISLAND.soil)]);
    if (e < .6) under.push([X, h - .5 - soil - rock / 2, Z, .965, rock, of(r, ISLAND.rock)]);
  }
  // the rim stands still, so it is drawn again only when the season changes
  function dressRim() {
    decor.snow = seasons.snow;
    decor.begin();
    for (const { X, Y, Z, rot, parts } of rim) for (const p of parts) {
      if (p.kind) recolor(p, seasons);
      decor.put(p, X, Y, Z, rot, 1, 0, 0);
    }
    decor.end();
  }

  const underMesh = coloredInstances(GEO.box, MAT.std, under.length), color = new THREE.Color();
  O.rotation.set(0, 0, 0);
  under.forEach(([X, Y, Z, w, h, c], i) => {
    O.position.set(X, Y, Z);
    O.scale.set(w, h, w);
    O.updateMatrix();
    underMesh.setMatrixAt(i, O.matrix);
    underMesh.setColorAt(i, color.set(c));
  });
  const tileMesh = coloredInstances(new RoundedBoxGeometry(.985, .6, .985, 1, .07), MAT.smooth, tiles.length);
  // Three.js measures the mesh once, the first time the mouse looks for a tile. If that happens before the first frame,
  // the tiles have no places yet, and no tile would ever be found again. So the size is given here
  tileMesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), N);
  for (const mesh of [underMesh, tileMesh]) { mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh); }
  return { tiles, tileMesh, dressRim };
}
