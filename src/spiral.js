// The golden spiral behind the page. It is the same spiral as the intro's: each
// new quarter turn sits in the next Fibonacci square (34, 55, 89, ...), exactly
// where that square belongs. Scrolling pulls the view back from the middle, so
// the intro shrinks into the eye while the line keeps winding outward.
import { theme } from './theme.js';

const PHI = (1 + Math.sqrt(5)) / 2;
const POLE = (5 + Math.sqrt(5)) / 10; // where a golden rectangle's spiral converges, as a share of its sides
const INTRO = 8;        // squares in the intro, on a 34 x 21 grid
const SEGMENTS = 56;    // per quarter turn
const WEIGHT = 0.07;    // line width as a share of the arc's radius
const START = 0.1;      // line width where it leaves the intro, in grid units
const TURN = 0.4;       // screens of scrolling per quarter turn
const TEASE = 0.09;     // how far the line runs on by itself once the intro has played
const RUSH = 1.4;        // extra quarter turns packed into the first half screen, after the intro
const LEAD = 2.7;       // and how far it races ahead once the scrolling starts, until it fills the window

const COLOURS = ['red', 'apricot', 'green', 'sky', 'yellow', 'cobalt', 'orange', 'sage', 'pink'];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (x) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const rush = (x) => 1 - (1 - clamp(x)) ** 2; // off at full speed, then settles
const lerp = (a, b, t) => a + (b - a) * t;

// Quarter arcs, each in the square that extends the rectangle so far.
function arcs(count) {
  let [l, t, r, b] = [24, 15, 25, 16];
  const out = [{ c: [25, 15], n: 1, a: Math.PI }];
  while (out.length < count) {
    const side = out.length % 4; // 1 right, 2 up, 3 left, 0 down
    const wide = r - l;
    const high = b - t;
    if (side === 1) { out.push({ c: [r, t], n: high, a: -Math.PI / 2 }); r += high; }
    if (side === 2) { out.push({ c: [l, t], n: wide, a: 0 }); t -= wide; }
    if (side === 3) { out.push({ c: [l, b], n: high, a: Math.PI / 2 }); l -= high; }
    if (side === 0) { out.push({ c: [r, b], n: wide, a: Math.PI }); b += wide; }
  }
  return out; // each runs anticlockwise from angle a to a + 90 degrees
}

// Width in grid units, `at` quarter turns out from the intro's edge.
function weight(at) {
  const full = WEIGHT * 21 * PHI ** (at + 0.5);
  return at < 0 ? full : lerp(START, full, smooth(at / 0.8));
}

// Specks of bare paper showing through the ink.
function grain() {
  const size = 256;
  const tile = document.createElement('canvas');
  tile.width = tile.height = size;
  const ctx = tile.getContext('2d');
  const data = ctx.createImageData(size, size);
  for (let i = 3; i < data.data.length; i += 4) data.data[i] = 105 * Math.random() ** 2.2;
  ctx.putImageData(data, 0, 0);
  return tile;
}

// `stops` are { at(), x, y, ink, hole }: from scroll position at() on, the eye
// of the spiral sits at (x, y) as a share of the window, the line is `ink`
// strong, and turns smaller than `hole` px are left out.
// `slot` is the space the intro takes up in the page and `stage` the intro itself.
export function startSpiral(canvas, { stops, slot = null, stage = null, from = 0 }) {
  const ctx = canvas.getContext('2d');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const paper = grain();
  const list = arcs(40);
  let w = 0;
  let h = 0;
  let dpr = 1;
  let box = null;
  let tall = false;
  let marks = [];
  let shown = null;  // eased scroll position
  let tease = slot ? 0 : TEASE;
  let teaseFrom = 0;
  let raf = 0;
  let last = 0;

  const on = () => document.documentElement.dataset.mode === 'full';

  function layout() {
    if (!on()) return;
    w = document.documentElement.clientWidth;
    h = canvas.clientHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    if (slot) {
      const r = slot.getBoundingClientRect();
      box = { x: r.left, y: r.top + scrollY, w: r.width, h: r.height };
      tall = box.h > box.w;
      Object.assign(stage.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.w}px`, height: `${box.h}px` });
    } else {
      tall = h > w;
      box = tall ? { x: 0, y: 0, w: h * 0.5 * (21 / 34), h: h * 0.5 } : { x: 0, y: 0, w: w * 0.75, h: w * 0.75 * (21 / 34) };
    }
    const end = document.documentElement.scrollHeight - innerHeight;
    marks = stops(tall).map((s) => ({ ...s, y0: clamp(s.at(), 0, end) }));
    wake();
  }

  function view(y) {
    let i = marks.findLastIndex((m) => m.y0 <= y);
    if (i < 0) i = 0;
    const a = marks[i];
    const b = marks[i + 1] ?? a;
    const t = b === a ? 0 : (slot && i === 0 ? rush : smooth)((y - a.y0) / Math.max(1, b.y0 - a.y0));
    const spot = (m) => (m.x === undefined ? [box.x + box.w * POLE, box.y + box.h * POLE] : [m.x * w, m.y * h]);
    const [p, q] = [spot(a), spot(b)];
    return { x: lerp(p[0], q[0], t), y: lerp(p[1], q[1], t), ink: lerp(a.ink, b.ink, t), hole: lerp(a.hole ?? 0, b.hole ?? 0, t) };
  }

  function draw(y) {
    const still = calm.matches && slot;
    const v = view(y);
    const turns = still ? 0 : from + y / (innerHeight * TURN) + (slot ? RUSH * rush(y / (innerHeight * 0.6)) : 0);
    if (still) { v.x = box.x + box.w * POLE; v.y = box.y + box.h * POLE - y; v.hole = 0; }
    const scale = PHI ** -turns;
    const unit = (Math.max(box.w, box.h) / 34) * scale;

    let intro = 0;
    if (stage) {
      intro = clamp((scale - 0.08) / 0.03);
      const seen = intro > 0.01;
      stage.style.display = seen ? '' : 'none';
      if (seen) {
        stage.style.opacity = intro;
        stage.style.transform = `translate(${v.x - box.x - box.w * POLE}px, ${v.y - box.y - box.h * POLE}px) scale(${scale})`;
      }
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const head = still ? 3 : turns + tease + LEAD * (slot ? rush(turns / 1.8) : 1);
    list.forEach((arc, k) => {
      const at = k - INTRO;
      if (at >= head) return;
      const r = arc.n * unit;
      const room = v.hole ? smooth((r - v.hole * 0.7) / (v.hole * 0.6)) : 1;
      const alpha = v.ink * room * (at < 0 ? 1 - intro : 1);
      if (alpha < 0.01 || r < 1.5) return;
      const part = Math.min(1, head - at);
      const steps = Math.max(2, Math.ceil(SEGMENTS * part));
      const edge = [[], []];
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * part;
        const angle = arc.a + (t * Math.PI) / 2;
        const half = weight(at + t) / 2;
        [arc.n + half, arc.n - half].forEach((radius, j) => {
          const gx = arc.c[0] + radius * Math.cos(angle) - 34 * POLE;
          const gy = arc.c[1] - radius * Math.sin(angle) - 21 * POLE;
          edge[j].push(tall ? [gy, gx] : [gx, gy]); // upright layouts mirror the spiral on its diagonal
        });
      }
      if (part < 1) { // round off the moving end
        const [p, q] = [edge[0].at(-1), edge[1].at(-1)];
        const mid = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        const out = [(p[0] - q[0]) / 2, (p[1] - q[1]) / 2];
        const on = tall ? [-out[1], out[0]] : [out[1], -out[0]];
        for (let a = 0.2; a < Math.PI; a += 0.2) edge[0].push([0, 1].map((i) => mid[i] + out[i] * Math.cos(a) + on[i] * Math.sin(a)));
      }
      ctx.setTransform(dpr * unit, 0, 0, dpr * unit, v.x * dpr, v.y * dpr);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = theme[COLOURS[((at % 9) + 9) % 9]];
      ctx.beginPath();
      for (const p of edge[0]) ctx.lineTo(...p);
      for (const p of edge[1].reverse()) ctx.lineTo(...p);
      ctx.fill();
    });
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = ctx.createPattern(paper, 'repeat');
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  function tick(now) {
    raf = 0;
    if (!on() || !box) { shown = null; return; }
    const dt = Math.min(Math.max(now - last, 0) / 1000, 0.05);
    last = now;
    const goal = Math.max(0, scrollY);
    if (shown === null || calm.matches) shown = goal;
    shown += (goal - shown) * (1 - Math.exp(-14 * dt));
    if (Math.abs(goal - shown) < 0.3) shown = goal;
    if (teaseFrom) tease = TEASE * smooth((now - teaseFrom) / 900);
    draw(shown);
    if (shown !== goal || (teaseFrom && tease < TEASE)) raf = requestAnimationFrame(tick);
  }
  function wake() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }

  addEventListener('scroll', wake, { passive: true });
  addEventListener('resize', layout);
  addEventListener('modechange', layout);
  new ResizeObserver(layout).observe(document.body);
  layout();

  // Let the line run on past the intro's last square.
  return { extend() { if (!teaseFrom) { teaseFrom = performance.now(); wake(); } } };
}
