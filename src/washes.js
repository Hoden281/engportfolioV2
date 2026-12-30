// The background: large, soft washes of ink that drift, overlap, and lean toward
// the cursor. They are drawn small and the browser scales them up, which is
// cheap and hides nothing, since they have no hard edges.
import { theme } from './theme.js';
import { grain, GRAIN } from './grain.js';

const TAU = Math.PI * 2;
const SHRINK = 8;       // one drawn pixel covers this many on the page
const FRAME = 1000 / 34; // about 30 pictures a second is plenty for something this slow
const LEAN = 0.62;      // how much of the way to the cursor the nearest wash goes
const STRENGTH = 1;     // 0 is bare paper, 1 is the full colour
const DARKEST = 0.4;    // overlaps never get darker than this (0 black, 1 white), so text on them reads
const KNEE = 0.14;      // how far above that they start to level off

// Where each wash rests, as a share of the window, and its size.
const WASHES = [
  { colour: 'sky', x: 0.1, y: 0.15, r: 0.34 },
  { colour: 'cobalt', x: 0.5, y: 0.05, r: 0.3 },
  { colour: 'pink', x: 0.9, y: 0.2, r: 0.36 },
  { colour: 'apricot', x: 0.72, y: 0.5, r: 0.33 },
  { colour: 'sage', x: 0.3, y: 0.45, r: 0.3 },
  { colour: 'yellow', x: 0.05, y: 0.8, r: 0.28 },
  { colour: 'sky', x: 0.45, y: 0.85, r: 0.26 },
  { colour: 'orange', x: 0.85, y: 0.85, r: 0.32 },
  { colour: 'red', x: 0.62, y: 0.25, r: 0.22 },
];

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function startWashes(box) {
  const canvas = box.querySelector('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const list = WASHES.map((wash, i) => ({ ...wash, rgb: channels(theme[wash.colour]), seed: i * 7.3, cx: 0, cy: 0, leanX: 0, leanY: 0 }));
  const mouse = { x: 0, y: 0, on: 0, here: false };
  let clock = 40;
  let w = 1;
  let h = 1;
  let raf = 0;
  let last = 0;

  box.style.setProperty('--grain', `url(${grain(255).toDataURL()})`);

  function draw(dt) {
    const ease = 1 - Math.exp(-2.4 * dt);
    const size = Math.sqrt(w * h) * 1.02;
    mouse.on += ((mouse.here ? 1 : 0) - mouse.on) * (1 - Math.exp(-3 * dt));
    let nearest = null;
    let gap = Infinity;
    for (const b of list) {
      b.cx = (b.x + 0.09 * Math.sin(clock * 0.21 + b.seed) + 0.04 * Math.sin(clock * 0.47 + b.seed * 2)) * w;
      b.cy = (b.y + 0.1 * Math.cos(clock * 0.18 + b.seed * 1.4) + 0.04 * Math.cos(clock * 0.39 + b.seed)) * h;
      b.size = b.r * size * (1 + 0.1 * Math.sin(clock * 0.33 + b.seed));
      const d = Math.hypot(b.cx - mouse.x, b.cy - mouse.y);
      if (d < gap) { gap = d; nearest = b; }
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = theme.paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(1 / SHRINK, 0, 0, 1 / SHRINK, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    for (const b of list) {
      const pull = b === nearest ? mouse.on * LEAN : 0;
      b.leanX += ((mouse.x - b.cx) * pull - b.leanX) * ease;
      b.leanY += ((mouse.y - b.cy) * pull - b.leanY) * ease;
      // Three lobes that turn slowly, so the edge wanders.
      for (let lobe = 0; lobe < 3; lobe++) {
        const a = b.seed + clock * 0.09 + (lobe * TAU) / 3;
        const x = b.cx + b.leanX + Math.cos(a) * b.size * 0.3;
        const y = b.cy + b.leanY + Math.sin(a) * b.size * 0.24;
        const r = b.size * 0.78;
        const fill = ctx.createRadialGradient(x, y, 0, x, y, r);
        for (const [at, alpha] of [[0, 0.3], [0.55, 0.21], [0.85, 0.06], [1, 0]]) fill.addColorStop(at, `rgba(${b.rgb}, ${alpha * STRENGTH})`);
        ctx.fillStyle = fill;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
    }
    lift();
  }

  // Lighten the places where several washes pile up, keeping their hue.
  function lift() {
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const p = image.data;
    const white = 255 * 255; // squared values are close enough to real light
    for (let i = 0; i < p.length; i += 4) {
      const [r, g, b] = [p[i] * p[i], p[i + 1] * p[i + 1], p[i + 2] * p[i + 2]];
      const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / white;
      if (light >= DARKEST + KNEE) continue;
      const t = (DARKEST + KNEE * Math.exp((light - DARKEST - KNEE) / KNEE) - light) / (1 - light);
      p[i] = Math.sqrt(r + (white - r) * t);
      p[i + 1] = Math.sqrt(g + (white - g) * t);
      p[i + 2] = Math.sqrt(b + (white - b) * t);
    }
    ctx.putImageData(image, 0, 0);
  }

  function tick(now) {
    raf = requestAnimationFrame(tick);
    if (now - last < FRAME) return;
    const dt = Math.min((now - last) / 1000, 0.1);
    last = now;
    clock += dt;
    draw(dt);
  }

  function layout() {
    cancelAnimationFrame(raf);
    if (document.documentElement.dataset.mode !== 'full') return;
    w = box.clientWidth;
    h = box.clientHeight;
    canvas.width = Math.ceil(w / SHRINK);
    canvas.height = Math.ceil(h / SHRINK);
    box.style.setProperty('--grain-size', `${GRAIN / Math.min(devicePixelRatio || 1, 2)}px`);
    draw(0);
    last = performance.now();
    if (!calm.matches) raf = requestAnimationFrame(tick); // reduced motion gets a still picture
  }

  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    Object.assign(mouse, { x: e.clientX, y: e.clientY, here: true });
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { mouse.here = false; });
  addEventListener('resize', layout);
  addEventListener('modechange', layout);
  calm.addEventListener('change', layout);
  layout();

  return {
    // The palette name of the wash that is strongest at a point in the window.
    // `was` keeps its place until another is clearly stronger, so it never flickers.
    colourAt(x, y, was) {
      let best = null;
      let most = -Infinity;
      for (const b of list) {
        const near = 1 - Math.hypot(x - b.cx - b.leanX, y - b.cy - b.leanY) / b.size + (b.colour === was ? 0.08 : 0);
        if (near > most) { most = near; best = b.colour; }
      }
      return best;
    },
  };
}
