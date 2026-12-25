// The home page projects: five models on one milling-machine table.
//
// The page lays out five columns ("bays"). Hovering one widens it, and because
// it widens around the cursor the cursor never falls out of it. The 3D scene
// reads those columns every frame and keeps each model in its own, so on phones
// the same code follows a swipeable row instead.
import * as THREE from 'three';
import { makeScene, tablePaint } from './scene.js';
import { rigs } from './rigs/index.js';
import { applyCad, clearStandinNote } from './cad.js';
import { clamp, lerp } from './kit.js';

const FOV = 23;
const DISTANCE = 18;
const TILT = THREE.MathUtils.degToRad(17);
const FRONT = 2.35; // z of the table's front edge

// yaw at rest, yaw when zoomed, relative size, and room to leave for a part that
// swings outside the resting outline
const look = {
  'corn-cobbler': { yaw: -0.62, near: -0.8, size: 1 },
  'tennis-ball-machine': { yaw: -0.6, near: -0.5, size: 1 },
  'so-101-arm': { yaw: -0.45, near: -0.2, size: 1, swing: 0.76 },
  'punch-can-crusher': { yaw: -0.5, near: -0.42, size: 1, swing: 0.9 },
  'one-pound-bot': { yaw: -0.62, near: -0.85, size: 0.86 },
};

function table() {
  const group = new THREE.Group();
  const width = 60;
  const back = -2.6;
  const rails = 4;
  const gap = 0.13;
  const depth = (FRONT - back - gap * (rails - 1)) / rails;
  const outline = [];
  for (let i = 0; i < rails; i++) {
    const z = back + depth / 2 + i * (depth + gap);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(width, 0.2, depth), tablePaint.top);
    rail.position.set(0, -0.1, z);
    rail.receiveShadow = true;
    group.add(rail);
    for (const e of [z - depth / 2, z + depth / 2]) outline.push(-width / 2, 0.002, e, width / 2, 0.002, e);
  }
  const floor = new THREE.Mesh(new THREE.BoxGeometry(width, 0.1, FRONT - back - 0.02), tablePaint.slot);
  floor.position.set(0, -0.2, (FRONT + back) / 2);
  floor.receiveShadow = true;
  group.add(floor);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(width, 14), tablePaint.slab);
  apron.position.set(0, -7.16, FRONT + 0.004);
  group.add(apron);
  outline.push(-width / 2, -0.16, FRONT + 0.005, width / 2, -0.16, FRONT + 0.005);
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), tablePaint.line);
  lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(outline, 3));
  group.add(lines);
  return group;
}

export async function mountStage(section) {
  const canvas = section.querySelector('.stage-canvas');
  const row = section.querySelector('.bays');
  const { renderer, scene, resize } = makeScene(canvas, 9);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60);
  camera.position.set(0, 0.9 + DISTANCE * Math.sin(TILT), DISTANCE * Math.cos(TILT));
  camera.lookAt(0, 0.9, 0);
  const forward = camera.getWorldDirection(new THREE.Vector3());
  scene.add(table());

  const items = [...row.children].map((bay) => {
    const id = bay.dataset.project;
    const holder = new THREE.Group();
    const rig = rigs[id]();
    holder.add(rig);
    scene.add(holder);
    const item = { id, bay, holder, rig, a: 0, v: 0, ...look[id] };
    item.measure = () => {
      const b = rig.boxOf(...Object.keys(rig.parts));
      const s = b.getSize(new THREE.Vector3());
      item.wide = Math.abs(Math.cos(item.yaw)) * s.x + Math.abs(Math.sin(item.yaw)) * s.z;
      item.tall = s.y;
      rig.position.x = -(b.min.x + b.max.x) / 2;
    };
    item.measure();
    applyCad(rig, id).then((done) => {
      if (done) clearStandinNote(id);
      item.measure();
      dirty = true;
    }).catch((e) => console.error(`models/${id}:`, e));
    return item;
  });

  let active = -1;
  let dirty = true;
  let visible = false;
  let running = false;
  let last = 0;
  let turn = 0;
  let turnGoal = 0;
  let swiping = false;
  let w = 1;
  let h = 1;

  const setActive = (i) => {
    if (i === active) return;
    active = i;
    items.forEach((it, k) => {
      it.bay.classList.toggle('is-active', k === i);
      if (k === i) it.rig.play(true); else it.rig.finish();
    });
    section.classList.toggle('has-active', i >= 0);
    dispatchEvent(new Event('scroll')); // nudge the gear field to clear the note
    wake();
  };

  function layout() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    swiping = getComputedStyle(row).overflowX !== 'visible';
    resize(w, h);
    camera.aspect = w / h;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // Slide the picture so the table's front edge meets the CSS line.
    const edge = new THREE.Vector3(0, 0, FRONT).project(camera);
    const wanted = parseFloat(getComputedStyle(section).getPropertyValue('--table-edge')) / 100;
    camera.setViewOffset(w, h, 0, ((1 - edge.y) / 2 - wanted) * h, w, h);
    dirty = true;
    if (swiping) pickCentred(); else if (!section.matches(':hover') && !section.contains(document.activeElement)) setActive(-1);
    wake();
  }

  function pickCentred() {
    if (!swiping || !visible) return;
    const mid = innerWidth / 2;
    let best = 0;
    let gap = Infinity;
    items.forEach((it, i) => {
      const b = it.bay.getBoundingClientRect();
      const d = Math.abs((b.left + b.right) / 2 - mid);
      if (d < gap) { gap = d; best = i; }
    });
    setActive(best);
  }

  function arrange(dt) {
    const c = canvas.getBoundingClientRect();
    const half = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * camera.aspect;
    let moving = false;
    turn += (turnGoal - turn) * (1 - Math.exp(-6 * dt));
    if (Math.abs(turnGoal - turn) > 0.001) moving = true;
    items.forEach((it, i) => {
      // Spring toward zoomed in (1) or back in line (0).
      const goal = i === active ? 1 : 0;
      it.v += ((goal - it.a) * 70 - it.v * 14) * dt;
      it.a += it.v * dt;
      if (Math.abs(goal - it.a) > 0.001 || Math.abs(it.v) > 0.01) moving = true; else { it.a = goal; it.v = 0; }

      const b = it.bay.getBoundingClientRect();
      const z = swiping ? 0 : lerp(-0.2, 0.55, it.a);
      const depth = new THREE.Vector3(0, 0.9, z).sub(camera.position).dot(forward);
      const span = 2 * depth * half;                       // world units across the canvas
      const room = (b.width / c.width) * span;
      const spot = swiping ? 0.5 : lerp(0.5, 0.3 * (it.swing ? 0.9 : 1), clamp(it.a, 0, 1));
      const x = ((b.left + b.width * spot - c.left) / c.width - 0.5) * span;
      const idle = Math.min((room * 0.84) / it.wide, 2.3 / it.tall);
      const zoomed = Math.min((room * 0.58) / it.wide, 3.3 / it.tall) * (it.swing ?? 1);
      const phone = Math.min((room * 0.8) / it.wide, 1.6 / it.tall);
      const size = (swiping ? phone * lerp(0.86, 1, it.a) : lerp(idle, zoomed, it.a)) * it.size;
      if (Math.abs(it.holder.position.x - x) > 0.0005 || Math.abs(it.holder.scale.x - size) > 0.0005) moving = true;
      it.holder.position.set(x, 0, z);
      it.holder.scale.setScalar(Math.max(size, 0.01));
      it.holder.rotation.y = lerp(it.yaw, it.near, it.a) + turn * lerp(0.35, 1, it.a);
      if (it.rig.step(dt * (i === active ? 1 : 1.6))) moving = true;
    });
    return moving;
  }

  function tick(now) {
    if (!visible || document.documentElement.dataset.mode !== 'full') { running = false; return; }
    const dt = Math.min((now - last) / 1000, 1 / 24);
    last = now;
    const moving = arrange(dt);
    if (moving || dirty) renderer.render(scene, camera);
    dirty = false;
    if (moving) requestAnimationFrame(tick); else running = false;
  }
  function wake() {
    dirty = true;
    if (running || !visible) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }

  items.forEach((it, i) => {
    it.bay.addEventListener('pointerenter', () => { if (!swiping) setActive(i); });
    it.bay.addEventListener('focusin', () => { if (!swiping) setActive(i); });
  });
  row.addEventListener('pointerleave', (e) => { if (!swiping && e.pointerType !== 'touch') setActive(-1); });
  row.addEventListener('focusout', (e) => { if (!swiping && !row.contains(e.relatedTarget) && !row.matches(':hover')) setActive(-1); });
  row.addEventListener('scroll', () => { pickCentred(); wake(); }, { passive: true });
  row.addEventListener('transitionrun', wake);
  section.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    // Covers a cursor that was already over a project before the models loaded.
    const over = swiping ? -1 : items.findIndex((it) => it.bay.contains(e.target));
    if (over >= 0) setActive(over);
    turnGoal = (e.clientX / innerWidth - 0.5) * 0.7;
    wake();
  }, { passive: true });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) { pickCentred(); wake(); } else if (!swiping) setActive(-1);
  }, { threshold: 0.12 }).observe(canvas);
  new ResizeObserver(layout).observe(canvas);
  addEventListener('modechange', () => { layout(); });
  layout();
  if (!swiping) setActive(items.findIndex((it) => it.bay.matches(':hover')));

  // For tests and for poking at from the console.
  section.stage = { setActive, items };
}
