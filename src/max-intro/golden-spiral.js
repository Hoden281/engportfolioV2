/* Golden spiral intro, rendered with three.js.
   import { goldenSpiral } from './golden-spiral.js';
   const g = goldenSpiral(element, { stagger: 200, autoplay: true });
   g.replay();  g.stagger = 80;  g.dispose();
   Hover or tap an object to set it going again. */
import * as THREE from 'three';
import * as objects from './golden-spiral-objects.js';

// Fibonacci squares, smallest first, on a 34 x 21 grid.
// ground, field: the raised corner and the back wall. `options.colours` ([field, ground] per square) replaces them.
// x, y: top-left corner. c: centre of the arc. from, to: arc ends.
const SQUARES = [
  { n: 1,  x: 24, y: 15, c: [25, 15], from: [24, 15], to: [25, 16], ground: 0xa43427, field: 0xe76250, art: objects.tennisBall },
  { n: 1,  x: 25, y: 15, c: [25, 15], from: [25, 16], to: [26, 15], ground: 0xa85e00, field: 0xf09638, art: objects.gear },
  { n: 2,  x: 24, y: 13, c: [24, 15], from: [26, 15], to: [24, 13], ground: 0xa5881a, field: 0xf1ce59, art: objects.basketball },
  { n: 3,  x: 21, y: 13, c: [24, 16], from: [24, 13], to: [21, 16], ground: 0x759646, field: 0xb5de7f, art: objects.johnDeere },
  { n: 5,  x: 21, y: 16, c: [26, 16], from: [21, 16], to: [26, 21], ground: 0x075e4a, field: 0x2f8c74, art: objects.impactDriver },
  { n: 8,  x: 26, y: 13, c: [26, 13], from: [26, 21], to: [34, 13], ground: 0x005363, field: 0x207e92, art: objects.cyclone },
  { n: 13, x: 21, y: 0,  c: [21, 13], from: [34, 13], to: [21, 0],  ground: 0x0e376b, field: 0x275799, art: objects.printer },
  { n: 21, x: 0,  y: 0,  c: [21, 21], from: [21, 0],  to: [0, 21],  ground: 0x1d1354, field: 0x312878, art: objects.rubiksCube },
];
const SIDE = 2.6;       // width of a square, in object radii
const OFF = .418;       // object centre from the arc centre, as a share of the square: a sphere just fits the quarter circle
const EYE = 7;          // camera distance
const BACK = -1.5, STEP = -1.22; // depth of the back wall and of the raised corner

export function goldenSpiral(host, options = {}) {
  const api = { stagger: options.stagger ?? 200, replay, seek, dispose };
  const clamp = v => Math.min(1, Math.max(0, v));
  const outExpo = v => (v >= 1 ? 1 : 1 - 2 ** (-10 * v));
  const outBack = v => 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2;

  const walls = SQUARES.map((s, i) => { const [field, ground] = options.colours?.[i] ?? []; return { ...s, field: field ?? s.field, ground: ground ?? s.ground }; });

  const stage = document.createElement('div');
  stage.style.cssText = 'position:relative;width:100%;height:100%';
  host.append(stage);
  const canvas = document.createElement('canvas');
  canvas.style.cssText = 'position:absolute;display:block;touch-action:pan-y';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', options.label ?? 'A golden spiral of squares holding a tennis ball, a gear, a basketball, a John Deere badge, a DeWalt impact driver, an Iowa State cyclone, a Bambu Lab X2D 3D printer and a Rubik’s cube being solved');
  stage.append(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch { // no 3D graphics here: show the plain coloured spiral instead
    const hex = v => typeof v === 'string' ? v : '#' + v.toString(16).padStart(6, '0');
    options.onDrawn?.();
    stage.innerHTML = `<svg viewBox="0 0 34 21" style="width:100%;height:100%">${walls.map(s => `<rect x="${s.x}" y="${s.y}" width="${s.n}" height="${s.n}" fill="${hex(s.ground)}"/><path fill="${hex(s.field)}" d="M${s.c}L${s.from}A${s.n} ${s.n} 0 0 0 ${s.to}Z"/>`).join('')}</svg>`;
    return { stagger: api.stagger, replay() {}, seek() {}, dispose: () => stage.remove() };
  }
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setScissorTest(true);
  renderer.setClearColor(0, 0);
  const environment = studio(renderer), print = speckle();

  /* ---------- squares: each is a small lit box with its own camera ---------- */

  const tiles = walls.map(s => {
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), art = s.art();
    scene.environment = environment;
    scene.environmentIntensity = .8;
    camera.position.z = EYE;
    const key = new THREE.DirectionalLight(0xfff3e2, 2.7);
    key.position.set(-3.2, 4.6, 6);
    key.castShadow = true;
    key.shadow.mapSize.setScalar(s.n > 13 ? 2048 : s.n > 1 ? 1024 : 512);
    key.shadow.radius = 14;
    key.shadow.bias = -.0006;
    key.shadow.normalBias = .03;
    Object.assign(key.shadow.camera, { left: -2.7, right: 2.7, top: 2.7, bottom: -2.7, near: 1, far: 16 });
    const rim = new THREE.DirectionalLight(0xbcd2ff, 1.1);
    rim.position.set(4, 1.5, -1);
    scene.add(key, rim);
    const matte = (color, repeat) => { // walls carry the grain of a print, the same size in every square
      const map = print.clone();
      map.repeat.setScalar(repeat);
      return new THREE.MeshStandardMaterial({ color, roughness: .95, map });
    };
    const field = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), matte(s.field, s.n / 6)), corner = new THREE.Mesh(new THREE.BufferGeometry(), matte(s.ground, s.n / 6 / SIDE));
    field.receiveShadow = corner.receiveShadow = corner.castShadow = true;
    scene.add(field, corner);
    const pop = new THREE.Group();
    pop.add(art.root);
    scene.add(pop);
    return { s, scene, camera, art, field, corner, pop, kicks: [], start: 0 };
  });

  // The spiral line sits on top as SVG.
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.append(e); return e; };
  const svg = el('svg', { 'aria-hidden': true });
  svg.style.cssText = 'position:absolute;pointer-events:none;overflow:visible';
  stage.append(svg);
  const lines = el('g', { fill: 'none', stroke: '#fff', 'stroke-width': .1, 'stroke-linecap': 'round' }, svg);
  for (const p of tiles) p.line = el('path', { pathLength: 1 }, lines);

  /* ---------- layout ---------- */

  let tall = null, rect = null, quality = 1;
  function layout() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    const flip = h > w, cols = flip ? 21 : 34, rows = flip ? 34 : 21, unit = Math.min(w / cols, h / rows);
    const css = { left: (w - unit * cols) / 2, top: (h - unit * rows) / 2, width: unit * cols, height: unit * rows };
    for (const e of [canvas, svg]) for (const k in css) e.style[k] = css[k] + 'px';
    const ratio = Math.min(devicePixelRatio || 1, 2) * quality;
    canvas.width = Math.round(css.width * ratio);
    canvas.height = Math.round(css.height * ratio);
    renderer.setViewport(0, 0, canvas.width, canvas.height);
    rect = { cols, rows, css: unit };
    if (flip === tall) return;
    tall = flip; // tall containers get the same spiral, flipped on its diagonal
    svg.setAttribute('viewBox', `0 0 ${cols} ${rows}`);
    const m = p => (tall ? [p[1], p[0]] : p);
    for (const p of tiles) {
      const { s } = p, [x, y] = m([s.x, s.y]), c = m(s.c), a = m(s.from), b = m(s.to);
      const cross = (a[0] - c[0]) * (b[1] - c[1]) - (a[1] - c[1]) * (b[0] - c[0]);
      p.line.setAttribute('d', `M${a}A${s.n} ${s.n} 0 0 ${cross > 0 ? 1 : 0} ${b}`);
      Object.assign(p, { x, y, c });
      // Scene coordinates: object at the origin, y up. (dx, dy) points from the arc centre into the square.
      const dx = Math.sign(x + s.n / 2 - c[0]), dy = -Math.sign(y + s.n / 2 - c[1]);
      const ox = -dx * OFF * SIDE, oy = -dy * OFF * SIDE, mx = ox + dx * SIDE / 2, my = oy + dy * SIDE / 2;
      const near = 1, f = near / EYE;
      p.camera.near = near; p.camera.far = 20;
      p.camera.projectionMatrix.makePerspective((mx - SIDE / 2) * f, (mx + SIDE / 2) * f, (my + SIDE / 2) * f, (my - SIDE / 2) * f, near, 20);
      p.camera.projectionMatrixInverse.copy(p.camera.projectionMatrix).invert();
      // Pushed back, a wall must grow by k to fill the same view.
      const k = (EYE - BACK) / EYE, q = (EYE - STEP) / EYE, R = SIDE * q;
      p.field.position.set(mx * k, my * k, BACK);
      p.field.scale.set(SIDE * k * 1.02, SIDE * k * 1.02, 1);
      const g = new THREE.Shape(), far = R * 1.02;
      const past = .3 * SIDE; // runs on past the square, so no cut end shows
      g.moveTo(dx * R, 0); g.lineTo(dx * R, -dy * past); g.lineTo(dx * far, -dy * past); g.lineTo(dx * far, dy * far); g.lineTo(-dx * past, dy * far); g.lineTo(-dx * past, dy * R); g.lineTo(0, dy * R);
      const from = Math.atan2(dy, 0), to = Math.atan2(0, dx);
      g.absarc(0, 0, R, from, to, Math.sin(to - from) < 0);
      p.corner.geometry.dispose();
      p.corner.geometry = new THREE.ExtrudeGeometry(g, { depth: STEP - BACK, bevelEnabled: false, curveSegments: 72 });
      p.corner.position.set(ox * q, oy * q, BACK);
    }
  }

  /* ---------- timeline ---------- */

  let now = 0, last = null, raf = 0, visible = false, started = false, ready = false, stopAt = Infinity, slow = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function draw(p, grow) {
    const ux = canvas.width / rect.cols, uy = canvas.height / rect.rows, n = p.s.n;
    const edge = (v, c) => c + (v - c) * grow;
    const x0 = Math.round(edge(p.x, p.c[0]) * ux), x1 = Math.round(edge(p.x + n, p.c[0]) * ux);
    const y0 = Math.round(edge(p.y, p.c[1]) * uy), y1 = Math.round(edge(p.y + n, p.c[1]) * uy);
    if (x1 <= x0 || y1 <= y0) return;
    renderer.setViewport(x0, canvas.height - y1, x1 - x0, y1 - y0);
    renderer.setScissor(x0, canvas.height - y1, x1 - x0, y1 - y0);
    renderer.render(p.scene, p.camera);
  }
  let told = false; // options.onDrawn is called once, when the line reaches the outer edge
  function render(t) {
    if (!rect) return;
    if (!told && t >= tiles.length * api.stagger + 220) { told = true; options.onDrawn?.(); }
    renderer.setScissor(0, 0, canvas.width, canvas.height);
    renderer.clear();
    tiles.forEach((p, i) => {
      p.start = i * api.stagger;
      const local = t - p.start;
      const drawn = clamp((local - 220) / Math.max(1, api.stagger)); // each arc hands over to the next
      p.line.style.display = drawn > 0 ? '' : 'none';
      p.line.setAttribute('stroke-dasharray', drawn < 1 ? '1 2' : 'none');
      p.line.setAttribute('stroke-dashoffset', 1 - drawn);
      if (local <= 0) return;
      p.pop.scale.setScalar(Math.max(.001, outBack(clamp((local - 60) / 480))));
      p.art.update(local, p.kicks.map(k => k - p.start));
      draw(p, outExpo(clamp(local / 420)));
    });
  }
  function frame(ts) {
    raf = 0;
    const dt = last === null ? 16 : ts - last;
    last = ts;
    now += Math.min(50, dt);
    // On slow graphics hardware, trade resolution for smoothness.
    slow = dt > 26 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 24 && quality > .5) { quality *= .75; slow = 0; layout(); }
    render(now);
    if (now < stopAt) run(); else last = null;
  }
  function run() { if (!raf && visible && started) raf = requestAnimationFrame(frame); }
  function halt() { cancelAnimationFrame(raf); raf = 0; last = null; }
  function prepare() { // compile every material first, so nothing stutters as it pops in
    if (ready || !rect) return;
    ready = true;
    for (const p of tiles) { p.art.update(1000, []); draw(p, 1); }
  }
  function replay(wait = 0) { // wait: ms of empty stage before the first square
    halt();
    now = -wait;
    for (const p of tiles) p.kicks = [];
    started = true;
    stopAt = still.matches ? 13000 : Infinity; // with reduced motion, play once on request and then rest
    prepare();
    render(now);
    run();
  }
  function seek(t) { halt(); started = false; now = t; for (const p of tiles) p.kicks = []; prepare(); render(t); }

  let over = null;
  function hit(e) {
    const b = canvas.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * rect.cols, y = (e.clientY - b.top) / b.height * rect.rows;
    return tiles.find(p => x >= p.x && x < p.x + p.s.n && y >= p.y && y < p.y + p.s.n);
  }
  function kick(p) { if (p && now - (p.kicks.at(-1) ?? p.start) > (p.art.busy ?? 1500)) { p.kicks.push(now); run(); } }
  canvas.addEventListener('pointermove', e => { const p = hit(e); if (p !== over && e.pointerType === 'mouse') kick(p); over = p; });
  canvas.addEventListener('pointerleave', () => { over = null; });
  canvas.addEventListener('click', e => kick(hit(e)));

  layout();
  const resize = new ResizeObserver(() => { layout(); if (ready) render(now); });
  resize.observe(stage);
  const watch = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (!visible) return halt();
    if (started) run();
    else if (now === 0 && options.autoplay !== false) still.matches ? seek(16000) : replay();
  }, { threshold: .25 });
  watch.observe(stage);

  function dispose() {
    halt(); resize.disconnect(); watch.disconnect();
    for (const p of tiles) p.scene.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(m => { m?.map?.dispose(); m?.dispose(); }); });
    renderer.dispose();
    renderer.forceContextLoss(); // browsers allow only a few live 3D canvases, so give this one back at once
    stage.remove();
  }
  return api;
}

// Uneven ink: fine light and dark specks.
function speckle() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d'), d = g.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4) { const v = 255 - 62 * Math.random() ** 1.6; d.data.set([v, v, v, 255], i); }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// A photo studio to reflect: dim room, big softbox above, strip lights left and right.
function studio(renderer) {
  const room = new THREE.Scene();
  const panel = (w, h, power, x, y, z, tint = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(.34, .35, .38), side: THREE.BackSide })));
  panel(5, 4, 11, -3, 8, 2, 0xfff6ea);
  panel(3, 3, 5, 4, 8, -2);
  panel(3, 9, 6, -8, 1, 4);
  panel(1.6, 9, 8, 8, 2, 2, 0xdfe9ff);
  panel(7, 2.2, 2.2, 1, -1, 9);
  panel(16, 16, .16, 0, -8, 0);
  const pmrem = new THREE.PMREMGenerator(renderer), map = pmrem.fromScene(room, .02).texture;
  pmrem.dispose();
  return map;
}
