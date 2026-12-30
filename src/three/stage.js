// The home page projects: five models drifting around an oval. Hovering one
// brings it closer, opens its note, and runs it. The rest move out of the way.
// Models lean toward the cursor, and the open one can be dragged to turn it.
import * as THREE from 'three';
import { makeScene } from './scene.js';
import { rigs } from './rigs/index.js';
import { applyCad, clearStandinNote } from './cad.js';
import { clamp, lerp, setAccent } from './kit.js';
import { theme } from '../theme.js';
import { Slide } from './hold.js';

const FOV = 20;
const DISTANCE = 22;
const TAU = Math.PI * 2;
const NOTE = 300;   // note width, matches .bay in the CSS
const GAP = 44;     // between a model and its note
const KICK_ROOM = 50;
const TURN = 0.009; // radians per pixel dragged
const LEAN = 270;   // px from the cursor at which models start to lean
const EDGE = 64;    // kept clear on the right for the scroll rack

// Angle each model turns to when it runs, and its size. An arm that swings past
// its resting outline gets a smaller size.
const look = {
  'corn-cobbler': { near: -0.75, size: 1, throws: true },
  'tennis-ball-machine': { near: -0.5, size: 1, throws: true },
  'so-101-arm': { near: -0.25, size: 0.86 },
  'punch-can-crusher': { near: -0.45, size: 0.95 },
  'one-pound-bot': { near: -0.8, size: 0.92, throws: true },
};

const turnBy = new THREE.Quaternion();
const axis = new THREE.Vector3();
const level = new THREE.Quaternion();
const tip = new THREE.Euler();

// Turn q the way a ball turns under a finger that moves (x, y).
function roll(q, x, y) {
  const angle = Math.hypot(x, y);
  if (angle > 1e-6) q.premultiply(turnBy.setFromAxisAngle(axis.set(y / angle, x / angle, 0), angle));
}

export async function mountStage(section) {
  const canvas = section.querySelector('.stage-canvas');
  const list = section.querySelector('.bays');
  const { renderer, scene, resize } = makeScene(canvas);
  renderer.shadowMap.enabled = false; // nothing for them to land on
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 60);
  camera.position.z = DISTANCE;

  const items = [...list.children].map((bay, i, all) => {
    const id = bay.dataset.project;
    const holder = new THREE.Group();
    const rig = rigs[id]();
    if (rig.kick) rig.kick *= 0.5; // shorter than on the project page, to stay clear of the note
    setAccent(rig, theme[bay.dataset.color]);
    holder.add(rig);
    scene.add(holder);
    const item = {
      id, bay, holder, rig, ...look[id],
      slot: (i / all.length) * TAU + (Math.random() - 0.5) * 0.35,
      seed: Math.random() * 100,
      turn: look[id].near, a: 0, v: 0, x: 0, y: 0, r: 1, pushX: 0, pushY: 0, shrink: 1,
      turned: new THREE.Quaternion(), spinX: 0, spinY: 0, slide: new Slide(), leanX: 0, leanY: 0,
    };
    item.measure = () => {
      const b = rig.boxOf(...Object.keys(rig.parts));
      item.round = b.getSize(new THREE.Vector3()).length() / 2;
      rig.position.copy(b.getCenter(new THREE.Vector3())).negate();
    };
    item.measure();
    applyCad(rig, id).then((done) => {
      if (done) { clearStandinNote(id); setAccent(rig); }
      item.measure();
    }).catch((e) => console.error(`models/${id}:`, e));
    return item;
  });

  let active = -1;
  let side = 1;          // the note sits right (1) or left (-1) of the model
  let start = null;      // where the cursor was when the model was picked
  let anchor = { x: 0, y: 0 };
  let cursor = null;     // last mouse position, in window coordinates
  let local = null;      // the same, measured from the canvas; null when outside it
  let hold = null;       // the drag in progress on the open model
  let away = 0;          // seconds since the cursor left the open project
  let calm = 0;          // 1 while something is open: the drifting pauses
  let clock = Math.random() * 60;
  let visible = false;
  let running = false;
  let last = 0;
  let w = 1;
  let h = 1;

  const narrow = () => w < 800;
  // Robots that get kicked back need room to roll before they reach the note.
  const gap = () => GAP + (items[active]?.rig.kick ? KICK_ROOM : 0);

  const setActive = (i, at = null) => {
    if (i === active) return;
    hold = null;
    active = i;
    away = 0;
    start = at;
    if (i >= 0) {
      const it = items[i];
      anchor = { x: it.x, y: it.y };
      side = it.x < (w - EDGE) / 2 ? 1 : -1;
      // Machines that throw things face away from their note.
      it.turn = it.throws && side > 0 && !narrow() ? -Math.PI - it.near : it.near;
    }
    items.forEach((it, k) => {
      it.bay.classList.toggle('is-active', k === i);
      if (k === i) it.rig.play(true); else it.rig.finish();
    });
    section.classList.toggle('has-active', i >= 0);
    wake();
  };

  // Where the open model goes: grown in place, nudged so it and its note fit.
  function openSpot() {
    if (narrow()) return { x: w * 0.47, y: h * 0.34, r: Math.min(w * 0.43, h * 0.25) };
    const r = Math.min(w * 0.17, h * 0.31);
    const note = NOTE + gap();
    const min = r + 16 + (side < 0 ? note : 0);
    const max = w - EDGE - r - (side > 0 ? note : 0);
    return { x: clamp(anchor.x, min, Math.max(min, max)), y: clamp(anchor.y, r + 76, Math.max(r + 76, h - r - 24)), r };
  }

  // The cursor can roam this box without closing the project.
  function openBox(spot) {
    const note = NOTE + gap();
    const box = {
      l: spot.x - spot.r - (side < 0 ? note : 0),
      r: spot.x + spot.r + (side > 0 ? note : 0),
      t: spot.y - spot.r,
      b: spot.y + spot.r,
    };
    return box;
  }

  const nearest = (x, y) => {
    let best = -1;
    let gap = Infinity;
    items.forEach((it, i) => {
      const d = Math.hypot(it.x - x, it.y - y);
      if (d < it.r * 0.95 && d < gap) { best = i; gap = d; }
    });
    return best;
  };

  const onOpenModel = (x, y) => active >= 0 && Math.hypot(items[active].x - x, items[active].y - y) < items[active].r * 1.1;

  function followCursor(dt) {
    local = null;
    if (!cursor) { canvas.style.cursor = ''; return; }
    const c = canvas.getBoundingClientRect();
    const x = cursor.x - c.left;
    const y = cursor.y - c.top;
    const inside = x >= 0 && y >= 0 && x <= w && y <= h;
    if (inside) local = { x, y };
    canvas.style.cursor = hold ? 'grabbing' : onOpenModel(x, y) ? 'grab' : '';
    if (hold) { away = 0; return; }
    if (active >= 0) {
      let keep = inside;
      if (inside && !narrow()) {
        const b = openBox(openSpot());
        const pad = 18;
        keep = x > Math.min(b.l, start?.x ?? b.l) - pad && x < Math.max(b.r, start?.x ?? b.r) + pad
          && y > Math.min(b.t, start?.y ?? b.t) - pad && y < Math.max(b.b, start?.y ?? b.b) + pad;
      }
      if (keep) { away = 0; return; }
      away += dt;
      if (away < 0.12) return;
    }
    setActive(inside ? nearest(x, y) : -1, { x, y });
  }

  // Everything the cursor does to a model: lean, turn, slide.
  function handle(it, open, dt, unit) {
    let toX = 0;
    let toY = 0;
    if (local && !hold) {
      const reach = open ? it.r * 1.3 : LEAN;
      const dx = (local.x - it.x) / reach;
      const dy = (local.y - it.y) / reach;
      // Leans further the closer the cursor is; an open model just looks at it.
      const pull = open ? 1 : Math.max(0, 1 - Math.hypot(dx, dy)) * 2.6;
      toX = clamp(dx * pull, -1, 1);
      toY = clamp(dy * pull, -1, 1);
    }
    if (!(hold && open)) {
      const ease = 1 - Math.exp(-7 * dt);
      it.leanX += (toX - it.leanX) * ease;
      it.leanY += (toY - it.leanY) * ease;
      const slow = Math.exp(-2.6 * dt);
      roll(it.turned, it.spinX * dt, it.spinY * dt);
      it.spinX *= slow;
      it.spinY *= slow;
      if (!open) { it.spinX = it.spinY = 0; it.turned.slerp(level, 1 - Math.exp(-5 * dt)); }
    }
    it.slide.step(dt, hold && open ? { x: hold.x - hold.x0, y: hold.y - hold.y0 } : null);
    it.holder.quaternion.premultiply(turnBy.setFromEuler(tip.set(it.leanY * 0.24, it.leanX * 0.34, 0))).premultiply(it.turned);
    it.holder.position.x += (it.slide.x + it.leanX * 12) * unit;
    it.holder.position.y -= (it.slide.y + it.leanY * 12) * unit;
  }

  function arrange(dt) {
    calm += ((active >= 0 ? 1 : 0) - calm) * (1 - Math.exp(-5 * dt));
    clock += dt * (1 - calm);
    const unit = (2 * DISTANCE * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / h; // world units per px
    const midX = (w - (narrow() ? 30 : 0)) / 2;
    const midY = h * (narrow() ? 0.59 : 0.53);
    const rx = narrow() ? w * 0.27 : w * 0.345;
    const ry = narrow() ? h * 0.28 : h * 0.31;
    const rest = narrow() ? Math.min(w * 0.23, h * 0.13) : Math.min(w * 0.1, h * 0.185);
    const spot = active >= 0 ? openSpot() : null;
    const box = spot && openBox(spot);
    const ease = 1 - Math.exp(-6 * dt);

    items.forEach((it, i) => {
      const goal = i === active ? 1 : 0;
      it.v += ((goal - it.a) * 80 - it.v * 16) * dt;
      it.a += it.v * dt;
      const a = clamp(it.a);

      // Drift: a slow lap of the oval, with each model wandering on its own.
      const s = clock + it.seed;
      const angle = it.slot + clock * 0.045 + 0.13 * Math.sin(s * 0.31);
      const wide = 1 + 0.09 * Math.sin(s * 0.43 + 1) + 0.05 * Math.sin(s * 0.97);
      let x = midX + Math.cos(angle) * rx * wide;
      let y = midY + Math.sin(angle) * ry * wide + Math.sin(s * 0.8) * 9;

      // Make room for the open project and its note.
      let pushX = 0;
      let pushY = 0;
      let shrink = 1;
      if (box && i !== active) {
        shrink = narrow() ? 0 : 0.72;
        const r = rest * shrink * 1.05 + 14; // with a little air around the note
        if (x + r > box.l && x - r < box.r && y + r > box.t && y - r < box.b) {
          const exits = [[box.l - r - x, 0], [box.r + r - x, 0], [0, box.t - r - y], [0, box.b + r - y]]
            .map(([dx, dy]) => ({ dx, dy, off: Math.max(0, r * 0.6 - x - dx, x + dx - w + r * 0.6, 60 - y - dy, y + dy - h + r * 0.6) }))
            .sort((p, q) => p.off * 4 + Math.hypot(p.dx, p.dy) - q.off * 4 - Math.hypot(q.dx, q.dy));
          pushX = exits[0].dx;
          pushY = exits[0].dy;
        }
      }
      it.pushX += (pushX - it.pushX) * ease;
      it.pushY += (pushY - it.pushY) * ease;
      it.shrink += (shrink - it.shrink) * ease;
      x += it.pushX;
      y += it.pushY;
      let r = rest * it.shrink;
      if (goal) it.open = spot;
      if (it.open && a > 0) {
        x = lerp(x, it.open.x, a);
        y = lerp(y, it.open.y, a);
        r = lerp(r, it.open.r, a);
      }
      it.x = x; it.y = y; it.r = r;

      it.holder.position.set((x - w / 2) * unit, (h / 2 - y) * unit, 0);
      it.holder.scale.setScalar(Math.max(0.001, (r * unit * 1.12 * it.size) / it.round));
      // Tumbles gently while adrift, stands level to run.
      it.holder.rotation.set(
        lerp(0.36 + 0.3 * Math.sin(s * 0.37), 0.3, a),
        lerp(-0.6 + 0.8 * Math.sin(s * 0.23), it.turn, a),
        lerp(0.2 * Math.sin(s * 0.41 + 2), 0, a),
      );
      handle(it, goal, dt, unit);
      it.rig.step(dt * (goal ? 1 : 1.8));
    });

    if (spot && !narrow()) {
      const { bay } = items[active];
      const left = side > 0 ? spot.x + spot.r + gap() : spot.x - spot.r - gap() - NOTE;
      bay.style.transform = `translate(${Math.round(left)}px, ${Math.round(spot.y - bay.offsetHeight / 2)}px)`;
    }
  }

  function tick(now) {
    if (!visible || document.documentElement.dataset.mode !== 'full') { running = false; return; }
    const dt = clamp((now - last) / 1000, 0, 1 / 24);
    last = now;
    followCursor(dt);
    arrange(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  function wake() {
    if (running || !visible) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }

  function layout() {
    if (!canvas.clientWidth) return;
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    resize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    for (const it of items) it.bay.style.transform = '';
    setActive(-1);
    arrange(0);
    wake();
  }

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    cursor = e.target.closest?.('.pendant, .pinion') ? null : { x: e.clientX, y: e.clientY };
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', (e) => { if (e.pointerType !== 'touch') cursor = { x: -1, y: -1 }; });
  // Drag the open model to turn it.
  let dragged = false;
  canvas.addEventListener('pointerdown', (e) => {
    dragged = false;
    if (e.button || hold) return;
    const c = canvas.getBoundingClientRect();
    if (!onOpenModel(e.clientX - c.left, e.clientY - c.top)) return;
    hold = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now() };
    items[active].spinX = items[active].spinY = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== hold?.id) return;
    const it = items[active];
    const now = performance.now();
    const dt = Math.max(now - hold.t, 8) / 1000;
    const dx = (e.clientX - hold.x) * TURN;
    const dy = (e.clientY - hold.y) * TURN;
    roll(it.turned, dx, dy);
    it.spinX = clamp(it.spinX * 0.6 + (dx / dt) * 0.4, -9, 9);
    it.spinY = clamp(it.spinY * 0.6 + (dy / dt) * 0.4, -9, 9);
    Object.assign(hold, { x: e.clientX, y: e.clientY, t: now });
    if (Math.hypot(hold.x - hold.x0, hold.y - hold.y0) > 6) dragged = true;
  });
  const letGo = (e) => {
    if (e.pointerId !== hold?.id) return;
    const it = items[active];
    if (performance.now() - hold.t > 90) it.spinX = it.spinY = 0; // held still, so no spin
    hold = null;
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(type, letGo);

  // Touch: tap a model to open it, tap elsewhere to close it.
  section.addEventListener('click', (e) => {
    if (e.pointerType === 'mouse' || dragged || e.target.closest('.bay')) return;
    cursor = null;
    const c = canvas.getBoundingClientRect();
    const i = nearest(e.clientX - c.left, e.clientY - c.top);
    setActive(i === active ? -1 : i);
  });
  items.forEach((it, i) => it.bay.addEventListener('focusin', () => {
    if (i === active) return;
    cursor = null;
    setActive(i);
  }));
  list.addEventListener('focusout', (e) => { if (!cursor && e.relatedTarget && !list.contains(e.relatedTarget)) setActive(-1); });

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) wake(); else setActive(-1);
  }, { threshold: 0.05 }).observe(canvas);
  new ResizeObserver(layout).observe(canvas);
  addEventListener('modechange', layout);
  layout();

  // For tests and for poking at from the console.
  section.stage = { setActive, items };
}
