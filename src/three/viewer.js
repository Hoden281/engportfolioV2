// The model on a project page, sitting on a rotary table. Dragging sideways
// turns the table and dragging up or down tilts the view. The whole thing also
// slides a little with your hand.
import * as THREE from 'three';
import { makeScene, tablePaint } from './scene.js';
import { rigs } from './rigs/index.js';
import { applyCad, clearStandinNote } from './cad.js';
import { setAccent, setLook, clamp } from './kit.js';
import { theme, mix } from '../theme.js';
import { Slide } from './hold.js';

const FOV = 24;

// Rotary table with a tick every 5 degrees and a longer one every 15.
function rotaryTable(r) {
  const group = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 96), tablePaint.top);
  top.position.y = -0.08;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.07, 0.34, 96), tablePaint.skirt);
  skirt.position.y = -0.33;
  top.receiveShadow = skirt.receiveShadow = true;
  group.add(top, skirt);
  const ticks = [];
  for (let deg = 0; deg < 360; deg += 5) {
    const a = THREE.MathUtils.degToRad(deg);
    const inner = r * (deg % 15 ? 0.965 : 0.93);
    ticks.push(Math.cos(a) * inner, 0.004, Math.sin(a) * inner, Math.cos(a) * r * 0.995, 0.004, Math.sin(a) * r * 0.995);
  }
  for (let i = 0; i < 96; i++) {
    for (const [rr, y] of [[r, 0.002], [r, -0.16], [r * 0.9, 0.003]]) {
      const [a, b] = [(i / 96) * Math.PI * 2, ((i + 1) / 96) * Math.PI * 2];
      ticks.push(Math.cos(a) * rr, y, Math.sin(a) * rr, Math.cos(b) * rr, y, Math.sin(b) * rr);
    }
  }
  const lines = new THREE.LineSegments(new THREE.BufferGeometry(), tablePaint.line);
  lines.geometry.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
  group.add(lines);
  // T-slots
  for (let i = 0; i < 3; i++) {
    const slot = new THREE.Mesh(new THREE.BoxGeometry(r * 1.76, 0.004, 0.1), tablePaint.slot);
    slot.position.y = 0.001;
    slot.rotation.y = (i * Math.PI) / 3;
    slot.receiveShadow = true;
    group.add(slot);
  }
  return group;
}

export async function mountViewer(page) {
  const id = page.dataset.project;
  const canvas = page.querySelector('.viewer-canvas');
  const runButton = page.querySelector('[data-run]');
  const slider = page.querySelector('[data-explode]');
  const { renderer, scene, resize } = makeScene(canvas, 4);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 60);
  const spin = new THREE.Group();
  const rig = rigs[id]();
  const accent = theme[page.dataset.color];
  setAccent(rig, accent);
  // The table is a faded disc of the project's colour.
  tablePaint.top.color.set(mix(accent, theme.paper, 0.45));
  tablePaint.skirt.color.set(mix(accent, theme.paper, 0.2));
  tablePaint.slot.color.set(mix(accent, theme.ink, 0.35));
  spin.add(rig);
  scene.add(spin);

  let radius = 1;
  let middle = 0.7;
  let bed;
  const measure = () => {
    const b = rig.boxOf(...Object.keys(rig.parts));
    const s = b.getSize(new THREE.Vector3());
    rig.position.x = -(b.min.x + b.max.x) / 2;
    radius = Math.hypot(s.x, s.y, s.z) / 2;
    middle = s.y / 2;
    if (bed) spin.remove(bed);
    bed = rotaryTable(Math.hypot(s.x, s.z) / 2 + 0.45);
    spin.add(bed);
  };
  measure();

  const view = { yaw: -0.7, tilt: 0.34, yawV: 0, tiltV: 0, pull: 0, pullGoal: 0 };
  const slide = new Slide();
  let dirty = true;
  let running = false;
  let visible = true;
  let last = 0;

  const paintLook = () => {
    const simple = document.documentElement.dataset.mode === 'simple';
    setLook(rig, simple ? 'drawing' : 'painted');
    bed.visible = !simple;
    renderer.shadowMap.enabled = !simple;
  };

  function layout() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    resize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    paintLook();
    wake();
  }

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 1 / 24);
    last = now;
    let moving = dirty;
    dirty = false;
    if (!grab) {
      view.yaw += view.yawV * dt;
      view.tilt = clamp(view.tilt + view.tiltV * dt, 0.03, 1.25);
      const slow = Math.exp(-3.2 * dt);
      view.yawV *= slow;
      view.tiltV *= slow;
      if (Math.abs(view.yawV) + Math.abs(view.tiltV) > 0.01) moving = true; else { view.yawV = 0; view.tiltV = 0; }
    }
    const step = (view.pullGoal - view.pull) * (1 - Math.exp(-9 * dt));
    if (Math.abs(step) > 0.0004) { view.pull += step; moving = true; } else view.pull = view.pullGoal;
    if (rig.step(dt)) moving = true;
    else rig.explode(view.pull);

    const held = grab && document.documentElement.dataset.mode === 'full' ? { x: grab.x - grab.x0, y: grab.y - grab.y0 } : null;
    if (slide.step(dt, held)) moving = true;

    if (moving) {
      const { clientWidth: w, clientHeight: h } = canvas;
      camera.setViewOffset(w, h, -slide.x, -slide.y, w, h);
      spin.rotation.y = view.yaw;
      const narrow = Math.min(1, camera.aspect);
      const fit = (radius * ((bed.visible ? 1.36 : 0.98) + view.pull * 0.55)) / Math.sin(THREE.MathUtils.degToRad(FOV / 2)) / narrow;
      const eye = middle + view.pull * 0.25;
      camera.position.set(0, eye + Math.sin(view.tilt) * fit, Math.cos(view.tilt) * fit);
      camera.lookAt(0, eye - (bed.visible ? radius * 0.17 : 0), 0); // a little low, so the front of the table is in view
      renderer.render(scene, camera);
    }
    if ((moving || grab) && visible) requestAnimationFrame(tick); else running = false;
  }
  function wake() {
    dirty = true;
    if (running || !visible) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }

  let grab = null;
  canvas.addEventListener('pointerdown', (e) => {
    grab = { x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now() };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('is-held');
    wake();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!grab) return;
    const now = performance.now();
    const dt = Math.max(now - grab.t, 8) / 1000;
    const dx = (e.clientX - grab.x) * 0.0085;
    const dy = (e.clientY - grab.y) * 0.006;
    view.yaw += dx;
    view.tilt = clamp(view.tilt + dy, 0.03, 1.25);
    view.yawV = view.yawV * 0.6 + (dx / dt) * 0.4;
    view.tiltV = view.tiltV * 0.6 + (dy / dt) * 0.4;
    Object.assign(grab, { x: e.clientX, y: e.clientY, t: now });
    dirty = true;
  });
  const drop = () => {
    if (grab && performance.now() - grab.t > 90) { view.yawV = 0; view.tiltV = 0; }
    grab = null;
    canvas.classList.remove('is-held');
    wake();
  };
  canvas.addEventListener('pointerup', drop);
  canvas.addEventListener('pointercancel', drop);
  canvas.addEventListener('keydown', (e) => {
    const push = { ArrowLeft: [-1.6, 0], ArrowRight: [1.6, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (!push) return;
    e.preventDefault();
    view.yawV = push[0];
    view.tiltV = push[1];
    wake();
  });

  runButton.addEventListener('click', () => {
    slider.value = 0; // a machine in pieces can't run
    view.pullGoal = 0;
    view.pull = 0;
    rig.explode(0);
    rig.play(false);
    wake();
  });
  slider.addEventListener('input', () => {
    if (rig.playing) { rig.playing = false; rig.time = 0; rig.pose(0, 0); }
    view.pullGoal = Number(slider.value);
    wake();
  });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake();
  }).observe(canvas);
  new ResizeObserver(layout).observe(canvas);
  addEventListener('modechange', layout);
  layout();

  try {
    if (await applyCad(rig, id)) clearStandinNote(id);
    measure();
    layout();
  } catch (e) {
    console.error(`models/${id}:`, e);
  }

  // Run once on arrival. Simple mode waits to be asked.
  if (document.documentElement.dataset.mode === 'full') setTimeout(() => { if (!rig.playing && !view.pullGoal) { rig.play(false); wake(); } }, 700);
  page.viewer = { rig, view, wake };
}
