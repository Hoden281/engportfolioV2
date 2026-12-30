// A dot under the pointer with a ring trailing behind it. The ring stretches
// with speed and closes around links and buttons. Both take the colour of the
// ink wash beneath them, deepened so they stand out from it.
import { deepen } from './theme.js';

const SIZE = 38;    // the ring at rest
const DOT = 5;
const LINE = 3;
const HOVER = 'a, button, input';
const CONTRAST = 3.8; // of the ring against white

export function startCursor(canvas, washes) {
  // Touch screens have no pointer to follow, and reduced motion means no trailing.
  const allowed = matchMedia('(any-hover: hover) and (prefers-reduced-motion: no-preference)');
  const ctx = canvas.getContext('2d');
  const inks = {};
  const ink = (name) => (inks[name] ??= deepen(name, CONTRAST));
  const mouse = { x: 0, y: 0, down: false, here: false };
  const ring = { x: 0, y: 0, w: SIZE, h: SIZE, r: SIZE / 2 };
  let colour = null; // as [r, g, b], easing toward the wash's
  let wash = null;
  let angle = 0;
  let stretch = 0;
  let dot = DOT;     // shrinks over a link, so the words stay readable
  let pop = 0;       // 1 right after a click
  let raf = 0;
  let last = 0;
  let dpr = 1;

  const on = () => allowed.matches && document.documentElement.dataset.mode === 'full';

  function step(dt) {
    const ease = (rate) => 1 - Math.exp(-rate * dt);
    const over = mouse.down ? null : document.elementFromPoint(mouse.x, mouse.y)?.closest(HOVER);
    const box = over?.getBoundingClientRect();
    const goal = box
      ? { x: box.x + box.width / 2, y: box.y + box.height / 2, w: box.width + 14, h: box.height + 10, r: 10 }
      : { x: mouse.x, y: mouse.y, w: SIZE, h: SIZE, r: SIZE / 2 };
    const lag = Math.hypot(mouse.x - ring.x, mouse.y - ring.y);
    if (lag > 2) angle = Math.atan2(mouse.y - ring.y, mouse.x - ring.x);
    for (const k in ring) ring[k] += (goal[k] - ring[k]) * ease(box ? 17 : 12);
    stretch += ((box ? 0 : Math.min(0.6, lag / 130)) - stretch) * ease(16);
    dot += ((box ? 2 : DOT) - dot) * ease(16);
    pop *= Math.exp(-7 * dt);

    wash = washes.colourAt(mouse.x, mouse.y, wash);
    colour ??= [...ink(wash)];
    colour = colour.map((v, i) => v + (ink(wash)[i] - v) * ease(6));
    return Boolean(box);
  }

  function draw(held) {
    const paint = `rgb(${colour.map(Math.round)})`;
    // A thin white edge keeps it visible on dark buttons and the intro's squares.
    const strokes = [['rgba(255, 255, 255, 0.75)', LINE + 3], [paint, LINE]];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.translate(ring.x, ring.y);
    if (!held && Math.abs(ring.w - ring.h) < 3) {
      ctx.rotate(angle);
      ctx.scale(1 + stretch, 1 - stretch * 0.5);
    }
    ctx.scale(1 + pop * (held ? 0.08 : 0.45), 1 + pop * (held ? 0.08 : 0.45));
    ctx.beginPath();
    ctx.roundRect(-ring.w / 2, -ring.h / 2, ring.w, ring.h, Math.min(ring.r, ring.h / 2));
    for (const [style, width] of strokes) { ctx.strokeStyle = style; ctx.lineWidth = width; ctx.stroke(); }
    ctx.restore();
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, dot, 0, Math.PI * 2);
    ctx.strokeStyle = strokes[0][0];
    ctx.lineWidth = dot * 0.6;
    ctx.stroke();
    ctx.fillStyle = paint;
    ctx.fill();
  }

  function clear() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function tick(now) {
    raf = 0;
    clear();
    if (!mouse.here || !on()) return;
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.05);
    last = now;
    draw(step(dt));
    raf = requestAnimationFrame(tick); // the washes and the page move under a still pointer too
  }
  function wake() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  function layout() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    wake();
  }

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    Object.assign(mouse, { x: e.clientX, y: e.clientY, down: e.buttons > 0 });
    if (!mouse.here) { // arrive where the pointer is, rather than flying in
      mouse.here = true;
      Object.assign(ring, { x: mouse.x, y: mouse.y, w: SIZE, h: SIZE, r: SIZE / 2 });
      stretch = 0;
      colour = wash = null;
    }
    wake();
  }, { passive: true });
  addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') pop = 1; }, { passive: true });
  addEventListener('pointerup', () => { mouse.down = false; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mouse.here = false; });
  addEventListener('resize', layout);
  addEventListener('modechange', layout);
  allowed.addEventListener('change', wake);
  layout();
}
