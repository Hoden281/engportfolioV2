// The background: a field of small gears that never touch each other. The
// cursor acts like a rack dragged across them, so a gear on its left turns the
// opposite way to a gear on its right, and small gears turn faster than big ones.
import { gearPath } from './gear-shape.js';

const PITCH = 64;          // distance between gear centres
const CLEAR = 30;          // room kept between text and gear centres
const REACH = 190;         // how far the cursor's pull extends
const FRICTION = 1.5;      // per second
const TOP_SPEED = 15;      // rad/s
const MODULE = 2.1;
const SIZES = [
  { teeth: 12, holes: 0, bore: 0.34 },
  { teeth: 16, holes: 0, bore: 0.4 },
  { teeth: 21, holes: 6, bore: 0.2 },
].map((s) => ({ ...s, r: (s.teeth * MODULE) / 2, path: new Path2D(gearPath(s.teeth, MODULE, s)) }));

// Resting tint to alert orange, in steps. One ramp per background colour.
const ramp = (r, g, b, a) => Array.from({ length: 17 }, (_, i) => {
  const t = i / 16;
  const mix = (from, to) => Math.round(from + (to - from) * t);
  return `rgba(${mix(r, 255)},${mix(g, 90)},${mix(b, 31)},${(a + (1 - a) * t).toFixed(3)})`;
});
const ON_PAINT = ramp(16, 60, 44, 0.2);
const ON_SLAB = ramp(200, 226, 208, 0.1);

export function startGears(canvas) {
  const ctx = canvas.getContext('2d');
  const slab = document.querySelector('.slab');
  let gears = [];
  let boxes = [];
  let live = [];
  let slabTop = Infinity;
  let w = 0;
  let h = 0;
  let frame = 0;
  let last = 0;
  let running = false;

  function layout() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const nw = document.documentElement.clientWidth;
    const nh = innerHeight;
    if (nw !== w || nh !== h || !gears.length) {
      w = nw; h = nh;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const rowStep = PITCH * 0.866;
      const cols = Math.ceil(w / PITCH) + 1;
      const rows = Math.ceil(h / rowStep) + 1;
      const old = gears;
      gears = [];
      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < cols; col++) {
          const i = gears.length;
          gears.push({
            x: col * PITCH + (row % 2 ? PITCH / 2 : 0),
            y: row * rowStep + 12,
            size: SIZES[(col + (row % 2) + row * 2) % 3],
            angle: old[i]?.angle ?? Math.random() * Math.PI,
            speed: 0,
            scale: 1,
          });
        }
      }
    }
    // Text boxes in page coordinates. Gears under them shrink out of the way.
    boxes = [];
    live = [];
    for (const el of document.querySelectorAll('[data-clear]')) {
      if (el.dataset.clear === 'live') { live.push(el); continue; }
      const b = el.getBoundingClientRect();
      if (b.width) boxes.push([b.left, b.top + scrollY, b.right, b.bottom + scrollY]);
    }
    slabTop = slab ? slab.getBoundingClientRect().top + scrollY : Infinity;
    wake();
  }

  function wake() {
    if (running || document.documentElement.dataset.mode === 'simple') return;
    running = true;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  // Drag the field at (x, y) with velocity (vx, vy) in px/s.
  function drag(x, y, vx, vy, reach = REACH) {
    for (const g of gears) {
      const dx = g.x - x;
      const dy = g.y - y;
      const d = Math.hypot(dx, dy);
      if (d > reach || d < 1) continue;
      const r = g.size.r;
      // Contact point on the side of the gear that faces the cursor.
      const qx = (-dx / d) * r;
      const qy = (-dy / d) * r;
      const wanted = ((qx * vy - qy * vx) / (r * r)) * (1 - d / reach) * 0.55;
      const clamped = Math.max(-TOP_SPEED, Math.min(TOP_SPEED, wanted));
      if (Math.abs(clamped) > Math.abs(g.speed) || clamped * g.speed < 0) {
        g.speed += (clamped - g.speed) * 0.45;
      }
    }
    wake();
  }

  function tick(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const top = scrollY;
    const near = boxes
      .filter((b) => b[3] - top > -40 && b[1] - top < h + 40)
      .map((b) => [b[0], b[1] - top, b[2], b[3] - top]);
    for (const el of live) {
      if (!el.closest('.is-active, .no-3d')) continue;
      const b = el.getBoundingClientRect();
      if (b.bottom > 0 && b.top < h) near.push([b.left, b.top, b.right, b.bottom]);
    }

    let busy = false;
    const slow = Math.exp(-FRICTION * dt);
    const ease = 1 - Math.exp(-11 * dt);
    ctx.clearRect(0, 0, w, h);
    for (const g of gears) {
      let covered = false;
      for (const b of near) {
        const px = Math.max(b[0], Math.min(g.x, b[2])) - g.x;
        const py = Math.max(b[1], Math.min(g.y, b[3])) - g.y;
        if (px * px + py * py < CLEAR * CLEAR) { covered = true; break; }
      }
      const goal = covered ? 0 : 1;
      g.scale += (goal - g.scale) * ease;
      if (Math.abs(goal - g.scale) < 0.004) g.scale = goal; else busy = true;
      g.angle += g.speed * dt;
      g.speed *= slow;
      if (Math.abs(g.speed) < 0.02) g.speed = 0; else busy = true;
      if (g.scale < 0.02) continue;

      const heat = Math.min(16, Math.round(Math.abs(g.speed) * 3.4));
      const c = Math.cos(g.angle) * g.scale;
      const s = Math.sin(g.angle) * g.scale;
      ctx.save();
      ctx.transform(c, s, -s, c, g.x, g.y);
      ctx.fillStyle = (g.y + top > slabTop ? ON_SLAB : ON_PAINT)[heat];
      ctx.fill(g.size.path, 'evenodd');
      ctx.restore();
    }
    if (busy || live.some((el) => el.closest('.is-active'))) frame = requestAnimationFrame(tick);
    else running = false;
  }

  let px = null;
  let py = 0;
  let pt = 0;
  const move = (x, y) => {
    const now = performance.now();
    const dt = Math.max(now - pt, 8) / 1000;
    if (px !== null && dt < 0.12) drag(x, y, (x - px) / dt, (y - py) / dt);
    px = x; py = y; pt = now;
  };
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') move(e.clientX, e.clientY); }, { passive: true });
  addEventListener('touchmove', (e) => move(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
  addEventListener('touchend', () => { px = null; }, { passive: true });
  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', layout);
  addEventListener('modechange', () => { cancelAnimationFrame(frame); running = false; layout(); });
  new ResizeObserver(layout).observe(document.body);
  document.fonts?.ready.then(layout);
  layout();

  // One sweep across the field on load, so people can see that it moves.
  if (scrollY < 40 && document.documentElement.dataset.mode === 'full') {
    const t0 = performance.now() + 350;
    const sweep = (now) => {
      const t = (now - t0) / 1300;
      if (t > 1) return;
      if (t > 0) {
        for (let k = 0; k < 7; k++) {
          drag(-120 + (w + 240) * t + (k - 3) * 26, h * (0.06 + k * 0.147), 900, k % 2 ? 420 : -420, 150);
        }
      }
      requestAnimationFrame(sweep);
    };
    requestAnimationFrame(sweep);
  }
  return { wake, layout };
}
