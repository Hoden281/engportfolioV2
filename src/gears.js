// The background: a sheet of identical small gears that never touch. Every gear
// in a small circle around the cursor turns as it moves, those on its left one
// way and those on its right the other.
//
// There are thousands, so each one is stamped from a sheet of pre-drawn gears,
// and only the gears that are turning get redrawn.
import { gearPath } from './gear-shape.js';
import { theme, rgb } from './theme.js';

const PITCH = 22;          // distance between gear centres
const TEETH = 10;
const MODULE = 1.5;        // tooth size; tip radius is MODULE * (TEETH / 2 + 1)
const REACH = 62;          // radius of the circle that turns, in px
const FRICTION = 6.5;      // per second
const TOP_SPEED = 12;      // rad/s
const PULL = 0.22;

const R = (MODULE * TEETH) / 2;
const HALF = R + MODULE + 0.5; // half the size of one stamp
const STEP = (Math.PI * 2) / TEETH;
const PHASES = 14;         // a gear looks the same after turning one tooth
const HEATS = 17;          // resting grey to the motion colour

function stampSheet(dpr) {
  const size = Math.ceil(HALF * 2 * dpr);
  const sheet = document.createElement('canvas');
  sheet.width = size * PHASES;
  sheet.height = size * HEATS;
  const ctx = sheet.getContext('2d');
  const path = new Path2D(gearPath(TEETH, MODULE, { bore: 0.36 }));
  const cold = rgb(theme.soot).map((c) => c * 0.85); // a shade under the palette grey, so text stays readable
  const hot = rgb(theme.motion);
  for (let heat = 0; heat < HEATS; heat++) {
    const t = heat / (HEATS - 1);
    ctx.fillStyle = `rgb(${cold.map((c, i) => Math.round(c + (hot[i] - c) * t)).join(',')})`;
    for (let phase = 0; phase < PHASES; phase++) {
      ctx.setTransform(dpr, 0, 0, dpr, size * (phase + 0.5), size * (heat + 0.5));
      ctx.rotate((phase / PHASES) * STEP);
      ctx.fill(path, 'evenodd');
    }
  }
  return { sheet, size };
}

export function startGears(canvas) {
  const ctx = canvas.getContext('2d');
  let count = 0;
  let xs;
  let ys;
  let angles;
  let speeds;
  let stamp;
  let dpr = 1;
  let w = 0;
  let h = 0;
  let last = 0;
  let running = false;

  function draw(i) {
    const { sheet, size } = stamp;
    const turn = angles[i] / STEP;
    const phase = Math.floor((turn - Math.floor(turn)) * PHASES) % PHASES;
    const heat = Math.min(HEATS - 1, Math.round(Math.abs(speeds[i]) * 2.6));
    const x = Math.round(xs[i] * dpr - size / 2);
    const y = Math.round(ys[i] * dpr - size / 2);
    ctx.clearRect(x, y, size, size);
    ctx.drawImage(sheet, phase * size, heat * size, size, size, x, y, size, size);
  }

  function layout() {
    if (document.documentElement.dataset.mode === 'simple') return;
    const nw = canvas.clientWidth;
    const nh = canvas.clientHeight;
    const nd = Math.min(devicePixelRatio || 1, 2);
    if (nw === w && nh === h && nd === dpr && count) return;
    if (!stamp || nd !== dpr) stamp = stampSheet(nd);
    w = nw; h = nh; dpr = nd;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const rowStep = PITCH * 0.866;
    const cols = Math.ceil(w / PITCH) + 1;
    const rows = Math.ceil(h / rowStep) + 1;
    count = cols * rows;
    xs = new Float32Array(count);
    ys = new Float32Array(count);
    angles = new Float32Array(count);
    speeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / cols);
      xs[i] = (i % cols) * PITCH + (row % 2 ? PITCH / 2 : 0);
      ys[i] = row * rowStep;
      draw(i);
    }
  }

  // Drag the field at (x, y) with velocity (vx, vy) in px/s.
  function drag(x, y, vx, vy, reach = REACH) {
    const push = (Math.hypot(vx, vy) / R) * PULL;
    for (let i = 0; i < count; i++) {
      const dy = ys[i] - y;
      if (dy > reach || dy < -reach) continue;
      const dx = xs[i] - x;
      const near = 1 - (dx * dx + dy * dy) / (reach * reach);
      if (near <= 0) continue;
      const goal = Math.min(TOP_SPEED, push * near);
      if (goal <= Math.abs(speeds[i])) continue;
      // A gear already turning keeps its direction, so none stall in the path.
      const way = Math.sign(speeds[i]) || (dy * vx - dx * vy < 0 ? -1 : 1);
      speeds[i] += (goal * way - speeds[i]) * 0.45;
    }
    if (!running) {
      running = true;
      last = performance.now();
      requestAnimationFrame(tick);
    }
  }

  function tick(now) {
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.05);
    last = now;
    const slow = Math.exp(-FRICTION * dt);
    let busy = false;
    for (let i = 0; i < count; i++) {
      if (speeds[i] === 0) continue;
      angles[i] += speeds[i] * dt;
      speeds[i] *= slow;
      if (Math.abs(speeds[i]) < 0.04) speeds[i] = 0; else busy = true;
      draw(i);
    }
    if (busy) requestAnimationFrame(tick); else running = false;
  }

  let px = null;
  let py = 0;
  let pt = 0;
  const move = (x, y) => {
    const now = performance.now();
    const dt = Math.max(now - pt, 8) / 1000;
    if (px !== null && dt < 0.12) {
      // Fill in between events, so a fast flick leaves no gaps.
      const steps = Math.min(12, Math.ceil(Math.hypot(x - px, y - py) / (REACH / 2)));
      for (let k = 1; k <= steps; k++) drag(px + ((x - px) * k) / steps, py + ((y - py) * k) / steps, (x - px) / dt, (y - py) / dt);
    }
    px = x; py = y; pt = now;
  };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') move(e.clientX, e.clientY); }, { passive: true });
  addEventListener('touchmove', (e) => move(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  addEventListener('touchend', () => { px = null; }, { passive: true });
  addEventListener('resize', layout);
  addEventListener('modechange', layout);
  layout();
  canvas.gears = { near: (x, y, d) => [...xs.keys()].filter((i) => Math.hypot(xs[i] - x, ys[i] - y) < d).map((i) => speeds[i]) }; // for tests

  // One sweep across the field on load, so people can see that it moves.
  if (scrollY < 40 && document.documentElement.dataset.mode === 'full') {
    const t0 = performance.now() + 350;
    const sweep = (now) => {
      const t = (now - t0) / 1300;
      if (t > 1) return;
      if (t > 0) for (let k = 0; k < 7; k++) drag(-120 + (w + 240) * t + (k - 3) * 26, h * (0.06 + k * 0.147), 900, k % 2 ? 420 : -420, 110);
      requestAnimationFrame(sweep);
    };
    requestAnimationFrame(sweep);
  }
}
