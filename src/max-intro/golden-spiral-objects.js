// The eight objects of the golden spiral. Each builder returns { root, update(t, kicks) }.
// Every object fits a sphere of radius 1. t is ms since it appeared; kicks are times it was hovered or tapped.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';

const TAU = Math.PI * 2;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = v => v * v * (3 - 2 * v);

// An angle that whips round on entry and on each kick, then drifts.
const spin = (t, kicks, burst, idle) =>
  [0, ...kicks].reduce((a, k) => a + (t > k ? burst * (1 - Math.exp(-(t - k) / 420)) : 0), idle * t / 1000);

const mat = (color, roughness = .5, metalness = 0, more = {}) =>
  new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...more });

function add(parent, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = !material.transparent; // a material list counts as solid
  parent.add(m);
  return m;
}
const box = (w, h, d, r = 2, s = 3) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));

function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// A closed outline with its corners rounded off.
function shape(points, r = 7) {
  const s = new THREE.Shape(), v = points.map(p => new THREE.Vector2(p[0], p[1]));
  v.forEach((p, i) => {
    const a = v.at(i - 1), b = v[(i + 1) % v.length];
    const from = p.clone().lerp(a, Math.min(.48, r / p.distanceTo(a))), to = p.clone().lerp(b, Math.min(.48, r / p.distanceTo(b)));
    s[i ? 'lineTo' : 'moveTo'](from.x, from.y);
    s.quadraticCurveTo(p.x, p.y, to.x, to.y);
  });
  s.closePath();
  return s;
}
function roundRect(x, y, w, h, r, Type = THREE.Shape) {
  const s = new Type();
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -TAU / 4, 0);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, TAU / 4);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, TAU / 4, TAU / 2);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, TAU / 2, TAU * .75);
  return s;
}
// Extrude a side profile and centre it on z.
function slab(s, depth, bevel, curveSegments = 12) {
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 6, curveSegments });
  g.translate(0, 0, -(depth - 2 * bevel) / 2);
  return toCreasedNormals(g, .62);
}

/* ---------- balls: colour and relief computed per texel from the point on the sphere ---------- */

const hash = (x, y, z) => { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); };
function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), a = ease(x - i), b = ease(y - j), c = ease(z - k);
  const L = (p, q, u) => p + (q - p) * u, h = (l, m, n) => hash(i + l, j + m, k + n);
  return L(L(L(h(0, 0, 0), h(1, 0, 0), a), L(h(0, 1, 0), h(1, 1, 0), a), b), L(L(h(0, 0, 1), h(1, 0, 1), a), L(h(0, 1, 1), h(1, 1, 1), a), b), c);
}
function pebble(x, y, z) { // distance to the nearest of a jittered lattice of points
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let best = 9;
  for (let l = -1; l < 2; l++) for (let m = -1; m < 2; m++) for (let n = -1; n < 2; n++) {
    const a = i + l, b = j + m, c = k + n;
    const d = (a + hash(a, b, c) - x) ** 2 + (b + hash(b, c, a) - y) ** 2 + (c + hash(c, a, b) - z) ** 2;
    if (d < best) best = d;
  }
  return Math.sqrt(best);
}
function sphereMaps(w, fn) {
  const h = w / 2, colour = new ImageData(w, h), relief = new ImageData(w, h);
  for (let j = 0, o = 0; j < h; j++) {
    const th = (j + .5) / h * Math.PI, y = Math.cos(th), s = Math.sin(th);
    for (let i = 0; i < w; i++, o += 4) {
      const ph = (i + .5) / w * TAU, [r, g, b, e] = fn(-Math.cos(ph) * s, y, Math.sin(ph) * s);
      colour.data.set([r, g, b, 255], o);
      relief.data.set([e * 255, e * 255, e * 255, 255], o);
    }
  }
  return { map: canvasTexture(w, h, c => c.putImageData(colour, 0, 0)), bumpMap: canvasTexture(w, h, c => c.putImageData(relief, 0, 0), false) };
}
const groove = (d, width) => ease(clamp(d / width)); // 0 in the seam, 1 on the panel

export function basketball() {
  const root = new THREE.Group(), pivot = new THREE.Group();
  const maps = sphereMaps(768, (x, y, z) => {
    const side = .62 - .13 * y * y;
    const seam = groove(Math.min(Math.abs(x), Math.abs(y), Math.abs(Math.abs(x) - side)) - .012, .03);
    const p = clamp(1 - pebble(x * 21, y * 21, z * 21) * 1.25), tone = .86 + .14 * noise(x * 3, y * 3, z * 3) + .1 * p;
    const mix = (a, b) => a + (b - a) * seam;
    return [mix(24, 206 * tone), mix(16, 92 * tone), mix(12, 34 * tone), seam * (.55 + .45 * p)];
  });
  add(pivot, new THREE.SphereGeometry(.98, 64, 48), mat(0xffffff, .58, 0, { ...maps, bumpScale: 2, clearcoat: .15, clearcoatRoughness: .5 }));
  pivot.rotation.set(.45, 0, .4);
  root.add(pivot);
  return { root, update: (t, kicks) => { pivot.children[0].rotation.y = -.5 + spin(t, kicks, TAU, .5); } };
}

export function tennisBall() {
  const root = new THREE.Group(), pivot = new THREE.Group();
  const curve = Array.from({ length: 160 }, (_, i) => {
    const a = i / 160 * TAU;
    return [.75 * Math.cos(a) + .25 * Math.cos(3 * a), .75 * Math.sin(a) - .25 * Math.sin(3 * a), .866 * Math.sin(2 * a)];
  });
  const maps = sphereMaps(384, (x, y, z) => {
    let d = 9;
    for (const c of curve) d = Math.min(d, (c[0] - x) ** 2 + (c[1] - y) ** 2 + (c[2] - z) ** 2);
    const felt = groove(Math.sqrt(d) - .055, .03), f = .5 * noise(x * 40, y * 40, z * 40) + .5 * noise(x * 14, y * 14, z * 14);
    const tone = .84 + .28 * f, mix = (a, b) => a + (b - a) * felt;
    return [mix(240, 212 * tone), mix(242, 236 * tone), mix(232, 40 * tone), felt * (.6 + .4 * f)];
  });
  add(pivot, new THREE.SphereGeometry(.98, 48, 32), mat(0xffffff, .95, 0, { ...maps, bumpScale: 6, sheen: 1, sheenRoughness: .5, sheenColor: new THREE.Color(0xc8e84a) }));
  pivot.rotation.set(.35, 0, .5);
  root.add(pivot);
  return { root, update: (t, kicks) => { pivot.children[0].rotation.y = .5 + spin(t, kicks, TAU, .6); } };
}

/* ---------- gear ---------- */

export function gear() {
  const teeth = 12, step = TAU / teeth, s = new THREE.Shape();
  const at = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    s[i ? 'lineTo' : 'moveTo'](...at(.74, a - step * .29));
    s.lineTo(...at(.96, a - step * .15)); s.lineTo(...at(.96, a + step * .15)); s.lineTo(...at(.74, a + step * .29));
    s.absarc(0, 0, .74, a + step * .29, a + step * .71);
  }
  const hole = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, TAU, true); return p; };
  s.holes.push(hole(0, 0, .17));
  for (let i = 0; i < 6; i++) s.holes.push(hole(...at(.47, i * step * 2), .125));
  const steel = mat(0xc9ced6, .28, 1), dark = mat(0x8f96a1, .38, 1);
  const root = new THREE.Group(), wheel = new THREE.Group();
  add(wheel, slab(s, .34, .03, 8), steel);
  const hub = new THREE.Shape();
  hub.absarc(0, 0, .3, 0, TAU);
  hub.holes.push(hole(0, 0, .17));
  add(wheel, slab(hub, .5, .025, 32), dark);
  root.add(wheel);
  root.rotation.set(-.3, .55, 0);
  return { root, update: (t, kicks) => { wheel.rotation.z = spin(t, kicks, -TAU * .75, -.6); } };
}

/* ---------- John Deere shield, from the simple-icons path (24 x 24) ---------- */

const DEERE = 'M11.9985 1.1609c-3.457.0002-6.9828.7454-10.2957 2.3475C.5331 6.3093 0 9.1929 0 12.0069c0 2.806.5258 5.6572 1.6956 8.4841 3.3292 1.61 6.8415 2.3481 10.3041 2.3481 3.4644 0 6.9774-.738 10.3029-2.348C23.4723 17.6637 24 14.8127 24 12.0068c0-2.814-.5345-5.6976-1.7034-8.4985-3.3123-1.602-6.8372-2.3473-10.2969-2.3475h-.0006z';
const DEERE_REST = 'm0 .916c3.4185 0 6.6966.7568 9.5728 2.1054.9712 2.4297 1.5026 5.0671 1.5026 7.8246 0 2.7508-.5279 5.3856-1.496 7.8096-2.8779 1.3506-6.1578 2.1073-9.5794 2.1073-3.4197 0-6.6996-.7567-9.5775-2.1073-.967-2.424-1.4967-5.0586-1.4967-7.8096 0-2.7574.5304-5.3947 1.502-7.8246 2.8783-1.3487 6.155-2.1055 9.5722-2.1055zm-.0006.687c-3.1279 0-6.2393.6677-9.0219 1.9239-.8997 2.3398-1.3586 4.7996-1.3586 7.319 0 2.5135.4581 4.968 1.3532 7.3066 2.783 1.258 5.8979 1.9227 9.0273 1.9227 3.131 0 6.2453-.6647 9.0279-1.9227l.0041-.003-.0006-.0006c-.6049-.9957-1.4173-1.7997-1.4261-1.8073-.01-.005-.1691-.0544-.1691-.0544-1.7246-.53-2.8551-.9283-3.3548-1.1872-.6876-.3571-1.41-1.2241-1.4895-1.3216-.8061-.0608-1.4729-.0478-2.1145.0299l-.4087.0531c-.7793.1006-1.584.2073-2.3726.0807-.525-.086-1.0346-.2537-1.5749-.4296-.8324-.2726-1.685-.5524-2.6594-.5509H5.421l.0167.0347c.2214.4306 1.0958 1.7369 2.191 2.096.2416.058.4165.1223.4923.1816 0 .0026.4192.8556.5335 1.0862-.6814-.3094-2.789-1.3813-4.4894-3.4504v-.003c0-.0276-.044-.43-.0532-.518 1.0126-.3778 3.2927-.597 3.5496-.6214l.0186-.0018.0083-.0203c.1361-1.1996.4201-2.1597.9524-3.2109.0153-.0317.0245-.0608.0245-.086a.1175.1175 0 0 0-.0132-.052c-.0298-.0566-.1026-.0675-.1057-.0675L6.9946 9.219a222.297 222.297 0 0 0-.1678-.5126c1.1184-.416 2.4974-.8055 3.2867-.9769.1334-.213.1708-.3286.1708-.4678 0-.1181-.0569-.219-.1708-.2963-.5595-.3794-2.3215-.1508-4.104.533-.004-.0073-.0037-.0092-.009-.0168.3701-.2769 1.0317-.688 1.5223-.916l.0191-.0107-.006-.0185c-.133-.4509-1.0038-.796-1.1017-.8311.002-.0153.0039-.0252.0054-.037.8852-.0605 1.4727.3536 1.652.6488l.009.0143.0173-.0053c.1136-.0367.5135-.1639.9464-.2151l.0257-.0012-.0072-.0263c-.1422-.7583-.8658-1.2647-1.1125-1.4172.007-.0123.0093-.017.0162-.0257.8546.0661 1.6439.8023 1.8217 1.4244l.0047.0167.018.0018c.2294.008.5074.0332.6936.0645l.0192.0036.0071-.0161a1.3133 1.3133 0 0 0 .1034-.5174c0-.5602-.3164-1.1606-.7056-1.5403.0076-.0107.011-.0207.0209-.0299 1.1227.426 1.4082 1.2351 1.4082 1.9884 0 .5273-.1398 1.0297-.23 1.3497l-.0376.1326 1.7649-.2133c-.1682.213-.5309.5922-1.2547.9918 0-.0038-.7462-.095-.7462-.095l-.0192-.003-.0065.0192c-.0501.154-.487 1.5335-.4894 2.5476 0 .376.1068.6676.3167.8687.374.3599.9933.3801 1.4262.3633 1.8404-.0673 3.2765.0457 4.2731.3406l.0592.0161.009-.0137c.0619-.0953.1105-.272.1105-.5061 0-.4443-.1781-1.1067-.7762-1.8558.0065-.0053.0067-.0092.0144-.0149.099.0547 1.7136.9716 1.9292 2.3558-.0378.0146-.7737.315-.7737.315l.0239.0238c.6822.7143.9176 1.5776 1.1065 2.2686.1503.5476.3298.897.5676 1.1024.2757.2378 1.32.7366 1.6335.883.2607.3705.7092 1.0643 1.0343 1.6019a20.315 20.315 0 0 0 1.067-6.5077c0-2.5195-.46-4.9795-1.3586-7.3191-2.7818-1.2561-5.896-1.9239-9.0237-1.9239Z';

export function johnDeere() {
  const parse = d => new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap(p => p.toShapes());
  const root = new THREE.Group(), badge = new THREE.Group();
  const paint = { clearcoat: 1, clearcoatRoughness: .08 };
  const extrude = (shapes, depth, bevel) => new THREE.ExtrudeGeometry(shapes, { depth, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 10 });
  add(badge, extrude(parse(DEERE), 1.6, .12), mat(0xffd800, .42, .1, paint), -12, -12, -.8);
  const relief = extrude(parse(DEERE + DEERE_REST), .62, .07);
  relief.translate(-12, -12, 0);
  const green = mat(0x1f6f24, .32, .1, paint);
  add(badge, relief, green, 0, 0, -1.5);
  add(badge, relief, green, 0, 0, 1.5).rotation.y = TAU / 2; // same face on the back, for when it spins
  badge.scale.set(.076, -.076, -.076);
  root.add(badge);
  return {
    root,
    update: (t, kicks) => root.rotation.set(-.06, .42 * Math.sin(t / 1500 - .5) + spin(t, kicks, TAU, 0) - TAU, 0),
  };
}

/* ---------- Iowa State cyclone, redrawn as clean curves from the logo (147 x 187) ---------- */

const CYCLONE = 'M.5 20C18 5 48 1 76 1C108 1 136 5 147.5 19.5C147 60 124 88 100 106C72 126 54 148 65.5 187.5C38 176 8 142 8 100C8 84 14 50 .5 20Z';
const CYCLONE_RED = 'M13 30.5C34 39 62 43 94 41C60 41 27 34 27 24C27 14 50 8.7 78 8.7C110 8.7 136 15 136.5 25.5C136.5 30 130 34 116 37.5C130 35.5 137 31.5 142.5 27C141 60 118 84 96 100C72 120 48 146 57 177C40 168 26 150 19.5 132C26 133.5 36 132.5 46 131.5C30 129.5 17 127 15.5 119C14.7 115 14.5 110 14 106C24 109.5 40 110.5 58 110C40 108 22 104 16 98C14 95 14.5 88 16 82C32 86.5 56 89 80 87.5C56 85.5 36 81 22.5 76C18 73 17.7 66 18.2 57C36 62 66 64.5 98 62C68 60.5 42 56 25 51.5C17 47 16.5 40 13 30.5Z';

export function cyclone() {
  const parse = d => new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path d="${d}"/></svg>`).paths.flatMap(p => p.toShapes());
  const extrude = (d, depth, bevel) => {
    const g = new THREE.ExtrudeGeometry(parse(d), { depth, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 5, curveSegments: 28 });
    g.translate(-73.5, -94, -depth / 2);
    return g;
  };
  // The logo's darker shading: down the right flank, inside the mouth, and trailing off each swirl.
  const shade = canvasTexture(588, 748, c => {
    c.scale(4, 4);
    c.fillStyle = '#a80f29'; c.fillRect(0, 0, 147, 187);
    c.lineCap = 'round';
    const soft = (d, width, alpha) => { for (let i = 1; i <= 10; i++) { c.strokeStyle = `rgba(66,6,22,${alpha / 10})`; c.lineWidth = width * i / 10; c.stroke(new Path2D(d)); } };
    soft('M150 30C144 64 120 88 100 104C76 124 54 148 62 184', 62, 1);
    soft('M30 22C36 12 60 10 80 10C106 10 128 14 134 24', 17, .9);
    // Each swirl fades into the flank as a long tapering wisp.
    for (const [x, y, w] of [[88, 47, 46], [80, 69, 40], [66, 93, 34], [46, 115, 28], [36, 137, 20]]) for (let i = 1; i <= 8; i++) {
      const h = .55 * i;
      c.fillStyle = 'rgba(70,6,22,.075)';
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + w * .6, y - 1 - h * 1.6, x + w * 1.1, y - 8); c.quadraticCurveTo(x + w * .6, y + 1 + h * 1.6, x, y); c.fill();
    }
  });
  shade.flipY = false;
  shade.repeat.set(1 / 147, 1 / 187);
  const paint = { clearcoat: 1, clearcoatRoughness: .08 };
  const root = new THREE.Group(), badge = new THREE.Group();
  add(badge, extrude(CYCLONE, 13, 1.6), mat(0xffc62e, .4, .15, paint));
  const red = extrude(CYCLONE_RED, 18, 1.5);
  add(badge, red, mat(0xffffff, .34, .05, { ...paint, map: shade }));
  badge.scale.set(.0099, -.0099, .0099);
  badge.position.x = .1;
  root.add(badge);
  return { root, update: (t, kicks) => root.rotation.set(-.05, .34 * Math.sin(t / 1600 + .4) + spin(t, kicks, TAU * 2, 0) - TAU * 2, .05 * Math.sin(t / 1100)) };
}

/* ---------- DeWalt 20V MAX impact driver, in millimetres, nose towards -x ---------- */

export function impactDriver() {
  const root = new THREE.Group(), tool = new THREE.Group();
  const grain = canvasTexture(128, 128, (c, w, h) => {
    const d = c.createImageData(w, h);
    for (let i = 0; i < w * h; i++) d.data.set([...Array(3).fill(110 + 90 * Math.random()), 255], i * 4);
    c.putImageData(d, 0, 0);
  }, false);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.repeat.set(.03, .03);
  const ribs = canvasTexture(8, 64, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#000'; c.fillRect(0, 0, w, 24); }, false);
  ribs.wrapS = ribs.wrapT = THREE.RepeatWrapping;
  ribs.repeat.set(1, 1 / 5);
  const yellow = mat(0xffb500, .4, 0, { bumpMap: grain, bumpScale: .5, clearcoat: .25, clearcoatRoughness: .4 });
  const yellowPlain = mat(0xffb500, .4, 0, { clearcoat: .25, clearcoatRoughness: .4 });
  const rubber = mat(0x17181a, .72, 0, { bumpMap: grain, bumpScale: .6 });
  const rubberPlain = mat(0x17181a, .6);
  const grip = mat(0x1b1c1e, .75, 0, { bumpMap: ribs, bumpScale: 5 });
  const alloy = mat(0xc4c8cd, .36, 1), steel = mat(0xb9bec6, .2, 1), black = mat(0x24262a, .35, .7);

  // Turned parts share the barrel axis, y = 74.
  const barrel = new THREE.Group();
  barrel.position.y = 74;
  tool.add(barrel);
  const turned = (profile, m, seg = 64, parent = barrel) => {
    const g = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(p[1], p[0])), seg);
    g.rotateZ(TAU / 4); // lathe axis y becomes -x: profile [distance towards the nose, radius]
    const e = add(parent, g, m);
    e.material.side = THREE.DoubleSide;
    return e;
  };
  turned([[-44, 0], [-44, 27], [-42, 29], [-14, 30.5], [8, 30.5], [10, 29]], yellowPlain);
  turned([[-58, 0], [-58, 19], [-56, 23], [-46, 26.5], [-43, 30.5], [-39, 30.5], [-38, 29]], rubberPlain);
  for (let i = 0; i < 9; i++) { // rear vents
    const a = (i / 9) * TAU, v = add(barrel, box(8, 3.4, 9, 1), black, 50, 23 * Math.sin(a), 23 * Math.cos(a));
    v.rotation.x = -a;
  }
  turned([[5, 31.5], [6, 32.4], [11, 32.4], [12, 31.5], [12, 28]], rubberPlain);
  turned([[10, 29.5], [18, 30], [21, 28.2], [28, 28.6], [31, 26.6], [40, 24.5]], alloy);
  turned([[37, 24], [38, 26.4], [46, 25.4], [52, 19], [53, 14], [53, 0]], rubber);
  turned([[52, 7], [53, 10], [55, 10.6], [64, 10.6], [66, 9], [66, 0]], black, 28);
  const led = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdfefff, emissiveIntensity: 1 });
  for (let i = 0; i < 3; i++) {
    const a = TAU * (i / 3 + .25);
    add(barrel, new THREE.SphereGeometry(2.7, 20, 14), led, -48.5, 21.5 * Math.sin(a), 21.5 * Math.cos(a));
  }
  const bit = new THREE.Group();
  turned([[60, 3.6], [84, 3.6], [85.5, 2.6]], steel, 6, bit).geometry = turned([[60, 3.6], [84, 3.6], [85.5, 2.6]], steel, 6, bit).geometry.toNonIndexed();
  bit.children.length = 1;
  bit.children[0].geometry.computeVertexNormals();
  turned([[85, 2.5], [92, 2.5], [97, .9], [97, 0]], black, 24, bit);
  barrel.add(bit);

  // Housing under the barrel, grip, foot and battery are extruded side profiles with fat bevels.
  add(tool, slab(shape([[-30, 66], [44, 66], [44, 48], [36, 36], [30, 20], [-14, 24], [-22, 34], [-33, 42]]), 46, 9), yellow);
  add(tool, slab(shape([[-9, 44], [6, 52], [16, 62], [30, 50], [38, 40], [37, 10], [43, -30], [52, -52], [54, -62], [-20, -62], [4, -46], [3, -25], [-5, 5], [-8, 25]]), 41, 12), rubber);
  add(tool, slab(shape([[-7, 26], [22, 26], [27, -10], [31, -44], [6, -44], [2, -14], [-4, 8]]), 43.5, 9), grip);
  const trigger = add(tool, slab(shape([[-10, 42], [-26, 42], [-29, 34], [-24, 24], [-25, 12], [-10, 8]]), 20, 6), rubberPlain);
  add(tool, box(16, 6, 50, 3), rubberPlain, -2, 47, 0); // forward/reverse switch
  add(tool, slab(shape([[24, 22], [31, 24], [33, 8], [39, -26], [34, -34], [29, -22], [27, 0]]), 42.5, 2), yellowPlain);
  add(tool, slab(shape([[-46, -76], [56, -76], [57, -62], [46, -54], [2, -52], [-30, -58], [-44, -66]]), 68, 7), rubber);
  add(tool, box(99, 5, 69, 2), yellowPlain, 4, -77, 0);
  add(tool, slab(shape([[-48, -116], [50, -116], [54, -110], [54, -79], [-52, -79], [-55, -88], [-55, -108]]), 74, 6), rubber);
  add(tool, box(11, 20, 40, 3), rubberPlain, -55, -92, 0);
  add(tool, box(100, 3.5, 74.8, 1.5), yellowPlain, 0, -107, 0);
  const clip = add(tool, box(20, 34, 2, 1), steel, 40, -72, 41);
  clip.rotation.z = -.06;
  add(tool, box(20, 3, 10, 1), steel, 40, -56, 37);

  // Printed labels.
  const print = (w, h, draw) => new THREE.MeshPhysicalMaterial({ map: canvasTexture(w, h, draw), transparent: true, roughness: .45, polygonOffset: true, polygonOffsetFactor: -2 });
  const wordmark = (c, x, y, size, width) => {
    c.font = `900 ${size}px "Arial Black", Impact, "Helvetica Neue", Arial, sans-serif`;
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.save(); c.translate(x, y); c.scale(width / c.measureText('DEWALT').width, 1); c.fillText('DEWALT', 0, 0); c.restore();
  };
  const label = print(512, 340, (c, w) => {
    c.fillStyle = '#17181a';
    c.fillRect(10, 18, w - 20, 12); c.fillRect(10, 178, w - 20, 12);
    wordmark(c, w / 2, 164, 160, w - 24);
    c.fillRect(10, 205, w - 20, 112);
    c.fillStyle = '#fff';
    c.font = '900 84px Arial, sans-serif'; c.textAlign = 'left'; c.fillText('20V', 28, 291);
    c.font = '800 50px Arial, sans-serif'; c.fillText('BRUSHLESS', 196, 280, 290);
  });
  const arc = .95, patch = new THREE.CylinderGeometry(30.9, 30.9, 41, 24, 1, true, -arc / 2 + .12, arc);
  patch.rotateZ(TAU / 4); // the label now runs along x; turn its text upright below
  const at = patch.attributes.uv;
  for (let i = 0; i < at.count; i++) at.setXY(i, 1 - at.getY(i), at.getX(i));
  const plate = add(barrel, patch, label, 15.5, 0, 0);
  plate.userData.keepUv = true;
  const pack = print(512, 160, (c, w) => {
    c.fillStyle = '#ffb500'; wordmark(c, 150, 104, 74, 240);
    c.fillStyle = '#fff'; c.textAlign = 'right'; c.font = '900 70px Arial, sans-serif'; c.fillText('20V MAX', w - 14, 100, 210);
  });
  add(tool, new THREE.PlaneGeometry(64, 20), pack, -12, -94, 37.3);

  tool.scale.setScalar(1 / 115);
  tool.position.set(.1, .06, 0);
  root.add(tool);
  return { root, update(t, kicks) {
    // Pull the trigger: the bit spins up, the tool hammers, the lamp comes on.
    const since = t - (kicks.at(-1) ?? 350), on = since > 0 ? ease(clamp(since / 140)) * (1 - ease(clamp((since - 1000) / 400))) : 0;
    bit.rotation.x = -spin(t, kicks, 60, 0);
    trigger.position.x = 5 * on;
    led.emissiveIntensity = .5 + 3 * on;
    const j = on * .012;
    root.position.set(j * Math.sin(t * .19), j * Math.sin(t * .23), 0);
    root.rotation.set(.12, .5 + .1 * Math.sin(t / 1900), .03 + on * .02 * Math.sin(t * .17));
  } };
}

/* ---------- Bambu Lab X2D with AMS 2 Pro, in millimetres, origin at the base ---------- */

export function printer() {
  const root = new THREE.Group(), g = new THREE.Group();
  const shellGrey = mat(0x4a4c51, .42, .55), dark = mat(0x1b1c1f, .55, .2), inner = mat(0x3a3d42, .7);
  const gloss = mat(0x0c0d0f, .12, 0, { clearcoat: 1, clearcoatRoughness: .05 });
  const chrome = mat(0xd5d9de, .16, 1), alloy = mat(0xc3c7cc, .35, .6);
  const smoke = (opacity, color = 0x20242a) => new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: .05, clearcoat: 1, clearcoatRoughness: .02, depthWrite: false, side: THREE.DoubleSide, specularIntensity: 1 });
  const text = (w, h, draw, glow) => {
    const map = canvasTexture(w, h, draw);
    return glow ? new THREE.MeshBasicMaterial({ map, toneMapped: false }) : new THREE.MeshStandardMaterial({ map, transparent: true, roughness: .5 });
  };
  const W = 392, D = 380, H = 478, front = D / 2;

  // Body: a bezel with a window, two sides, back, floor and a glass lid.
  const bezel = roundRect(-W / 2, 0, W, H, 10);
  bezel.holes.push(roundRect(-158, 34, 316, 346, 8, THREE.Path));
  add(g, slab(bezel, 44, 9), shellGrey, 0, 0, front - 22);
  for (const s of [-1, 1]) {
    add(g, box(12, H, D - 30, 4), shellGrey, s * (W / 2 - 6), H / 2, -14);
    add(g, box(2, 300, 250, 1), gloss, s * (W / 2 + .5), 270, -30);
    add(g, box(2, 340, 300, 1), inner, s * (W / 2 - 14), 210, 0);
  }
  add(g, box(W, H, 14, 5), dark, 0, H / 2, -front + 7);
  add(g, box(W - 30, 330, 2, 1), inner, 0, 210, -front + 16);
  add(g, box(W, 26, D - 10, 5), dark, 0, 13, 0);
  add(g, box(W - 4, 12, D - 20, 5), shellGrey, 0, H - 10, -8);
  add(g, box(W - 34, 4, D - 60, 2), gloss, 0, H - 3, -8);
  for (const x of [-150, 150]) for (const z of [-140, 140]) add(g, new THREE.CylinderGeometry(16, 16, 10, 20), dark, x, -4, z);

  // Door, hinges and the white pull tab.
  const door = add(g, slab(roundRect(-168, 24, 336, 366, 8), 5, 1.5), smoke(.2), 0, 0, front + 4);
  door.renderOrder = 3;
  const rim = roundRect(-168, 24, 336, 366, 8);
  rim.holes.push(roundRect(-156, 38, 312, 340, 6, THREE.Path));
  add(g, slab(rim, 3, .8), gloss, 0, 0, front + 3);
  for (const y of [44, 372]) for (const x of [-146, -120]) add(g, new THREE.CylinderGeometry(6, 6, 5, 18), chrome, x, y, front + 8).rotation.x = TAU / 4;
  add(g, box(46, 17, 12, 8), mat(0xf2f2f0, .35), 158, 214, front + 12);
  add(g, new THREE.PlaneGeometry(38, 9), text(256, 60, (c, w) => { c.fillStyle = '#222'; c.font = '800 44px Arial, sans-serif'; c.textAlign = 'center'; c.fillText('Bambu Lab', w / 2, 46); }), 158, 214, front + 18.4);
  add(g, new THREE.PlaneGeometry(96, 20), text(480, 100, c => {
    c.fillStyle = '#0e0f11'; c.font = '700 34px Arial, sans-serif'; c.fillText('Bambu', 10, 44); c.fillText('Lab', 10, 80);
    c.font = '900 88px Arial, sans-serif'; c.save(); c.translate(150, 82); c.scale(1.35, 1); c.fillText('X2D', 0, 0); c.restore();
  }), 118, 432, front + .6);

  // Touchscreen.
  const screen = new THREE.Group();
  screen.position.set(-108, 446, front + 16);
  screen.rotation.x = -.22;
  add(screen, box(146, 86, 12, 7), dark);
  const ui = canvasTexture(584, 344, () => {}), uc = ui.image.getContext('2d');
  add(screen, new THREE.PlaneGeometry(134, 76), new THREE.MeshBasicMaterial({ map: ui, toneMapped: false }), 0, 0, 6.4);
  g.add(screen);
  let shown = -1;
  const drawUi = pct => {
    if (pct === shown) return;
    shown = pct;
    const r = (x, y, w, h, f) => { uc.fillStyle = f; uc.beginPath(); uc.roundRect(x, y, w, h, 12); uc.fill(); };
    uc.fillStyle = '#17191c'; uc.fillRect(0, 0, 584, 344);
    r(12, 12, 58, 320, '#24272b');
    ['#00ae42', '#8a9097', '#8a9097', '#8a9097'].forEach((f, i) => r(28, 34 + i * 76, 26, 26, f));
    r(84, 12, 240, 200, '#2b2f34'); r(338, 12, 232, 200, '#2b2f34'); r(84, 226, 486, 106, '#2b2f34');
    uc.fillStyle = '#e2553f'; uc.beginPath(); uc.moveTo(170, 172); uc.lineTo(150, 62); uc.lineTo(258, 62); uc.lineTo(238, 172); uc.fill();
    uc.fillStyle = '#e8eaec'; uc.font = '700 34px Arial, sans-serif'; uc.fillText('220°C', 400, 84); uc.fillText('55°C', 400, 158);
    uc.font = '700 40px Arial, sans-serif'; uc.fillText(pct + '%', 104, 274);
    r(104, 294, 446, 14, '#444a51'); r(104, 294, Math.max(14, 446 * pct / 100), 14, '#00ae42');
    ui.needsUpdate = true;
  };

  // Inside: lamp, rails, toolhead, bed and the growing print.
  add(g, box(250, 5, 5, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.2, 5.6) }), 0, 392, front - 52);
  const lamp = new THREE.PointLight(0xf2f6ff, 1, 0, 2);
  lamp.position.set(-40, 372, front - 70);
  g.add(lamp);
  const rod = (len, r, x, y, z, axis, parent = g) => { const m = add(parent, new THREE.CylinderGeometry(r, r, len, 20), chrome, x, y, z); if (axis === 'x') m.rotation.z = TAU / 4; if (axis === 'z') m.rotation.x = TAU / 4; return m; };
  for (const s of [-1, 1]) { rod(300, 5, s * 158, 352, 0, 'z'); rod(310, 4, s * 120, 190, -front + 34, 'y'); }
  const gantry = new THREE.Group(), head = new THREE.Group();
  rod(312, 5, 0, 344, -14, 'x', gantry); rod(312, 5, 0, 366, -14, 'x', gantry);
  gantry.position.y = -24;
  g.add(gantry);
  add(head, box(64, 88, 52, 9), alloy, 0, 350, 14);
  add(head, new THREE.CylinderGeometry(23, 23, 4, 40), dark, 0, 350, 41).rotation.x = TAU / 4;
  add(head, new THREE.TorusGeometry(23, 2.6, 12, 48), chrome, 0, 350, 43);
  add(head, new THREE.TorusGeometry(12, 2, 10, 40), alloy, 0, 350, 43.5);
  for (const x of [-11, 11]) add(head, new THREE.CylinderGeometry(6, 1.6, 16, 16), mat(0xc79a4a, .3, 1), x, 299, 14);
  gantry.add(head);
  const bed = new THREE.Group();
  add(bed, box(270, 7, 270, 3), dark, 0, -8, 0);
  add(bed, box(258, 3, 258, 1), mat(0xb08a4e, .62, .55), 0, -2, 0);
  g.add(bed);

  // A twisted two-colour vase, laid down one ring at a time.
  const LAYERS = 84, SEG = 120, TALL = 178, vp = [], vc = [], vi = [];
  const wall = (u, a) => {
    const star = 1 + .13 * Math.cos(6 * (a + u * 1.5));
    return (44 + 22 * Math.sin(u * 3.3 + .35)) * star;
  };
  const red = new THREE.Color(0xe2553f), gold = new THREE.Color(0xf3b62e);
  for (let l = 0; l <= LAYERS; l++) for (const lip of [0, 1]) for (let s = 0; s <= SEG; s++) {
    const u = l / LAYERS, a = s / SEG * TAU, r = wall(u, a) + (lip ? .0 : .9), c = gold.clone().lerp(red, ease(clamp((Math.sin(3 * (a + u * 1.5)) ** 2 - .5) * 5 + .5)));
    vp.push(r * Math.cos(a), (l + lip * .55) / LAYERS * TALL, r * Math.sin(a)); vc.push(c.r, c.g, c.b);
  }
  for (let q = 0; q < LAYERS * 2; q++) for (let s = 0; s < SEG; s++) { const a = q * (SEG + 1) + s, b = a + SEG + 1; vi.push(a, b, a + 1, a + 1, b, b + 1); }
  const vg = new THREE.BufferGeometry();
  vg.setAttribute('position', new THREE.Float32BufferAttribute(vp, 3));
  vg.setAttribute('color', new THREE.Float32BufferAttribute(vc, 3));
  vg.setIndex(vi);
  vg.computeVertexNormals();
  const vase = add(bed, vg, mat(0xffffff, .38, 0, { vertexColors: true, side: THREE.DoubleSide, clearcoat: .4, clearcoatRoughness: .3 }));
  vase.scale.setScalar(1.12);

  // AMS 2 Pro: smoked base, clear dome, four spools.
  const ams = new THREE.Group();
  ams.position.set(0, H + 6, -20);
  g.add(ams);
  add(ams, box(372, 16, 268, 6), dark, 0, 6, 0);
  for (const s of [-1, 1]) add(ams, box(9, 104, 268, 4), shellGrey, s * 182, 56, 0);
  add(ams, box(360, 104, 10, 4), dark, 0, 56, -129);
  add(ams, box(356, 96, 4, 2), smoke(.42, 0x0c0e11), 0, 56, 131).renderOrder = 4;
  add(ams, box(372, 8, 14, 3), dark, 0, 106, 129);
  add(ams, box(34, 7, 12, 3), alloy, 0, 112, 134);
  add(ams, new THREE.PlaneGeometry(112, 20), text(560, 100, c => {
    c.fillStyle = '#e9ebee'; c.font = '700 30px Arial, sans-serif'; c.fillText('Bambu', 6, 44); c.fillText('Lab', 6, 78);
    c.font = '900 76px Arial, sans-serif'; c.save(); c.translate(118, 78); c.scale(1.2, 1); c.fillText('AMS 2', 0, 0); c.restore();
    c.font = '800 30px Arial, sans-serif'; c.fillText('PRO', 425, 78);
  }), 112, 84, 134).renderOrder = 5;
  const arch = new THREE.Shape();
  arch.moveTo(-126, 0); arch.lineTo(126, 0); arch.lineTo(126, 18); arch.bezierCurveTo(124, 82, 78, 116, 0, 116); arch.bezierCurveTo(-78, 116, -124, 82, -126, 18);
  const dome = new THREE.ExtrudeGeometry(arch, { depth: 352, bevelThickness: 6, bevelSize: 6, bevelOffset: -6, bevelSegments: 4, curveSegments: 24 });
  dome.translate(0, 0, -176); dome.rotateY(TAU / 4);
  add(ams, dome, smoke(.2, 0x3a4048), 0, 110, 0).renderOrder = 6;
  const winding = canvasTexture(8, 256, (c, w, h) => { for (let y = 0; y < h; y += 8) { const q = c.createLinearGradient(0, y, 0, y + 8); q.addColorStop(0, '#222'); q.addColorStop(.5, '#fff'); q.addColorStop(1, '#222'); c.fillStyle = q; c.fillRect(0, y, w, 8); } }, false);
  const spools = [0xe2553f, 0xf3b62e, 0x2aa58a, 0x4a3fb8].map((color, i) => {
    const s = new THREE.Group();
    s.position.set(-129 + i * 86, 112, 0);
    const wound = add(s, new THREE.CylinderGeometry(86, 86, 56, 64), mat(color, .32, 0, { bumpMap: winding, bumpScale: 4, clearcoat: .5, clearcoatRoughness: .25 }));
    const flange = new THREE.Shape(); flange.absarc(0, 0, 98, 0, TAU);
    for (let k = 0; k < 6; k++) { const p = new THREE.Path(), a = k / 6 * TAU; p.absarc(66 * Math.cos(a), 66 * Math.sin(a), 15, 0, TAU, true); flange.holes.push(p); }
    const fg = slab(flange, 4, 1, 40); fg.rotateX(TAU / 4);
    add(s, fg, mat(0x25272b, .5), 0, 30, 0); add(s, fg, mat(0x25272b, .5), 0, -30, 0);
    wound.receiveShadow = false;
    s.rotation.z = TAU / 4;
    ams.add(s);
    return s;
  });
  const tube = new THREE.CatmullRomCurve3([V(-150, 540, -150), V(-190, 560, -205), V(-232, 480, -210), V(-226, 380, -200), V(-190, 340, -190)]);
  add(g, new THREE.TubeGeometry(tube, 40, 2.6, 8), mat(0xe8eaec, .3, 0));

  const k = 1 / 366;
  g.scale.setScalar(k);
  g.position.set(-.05, -355 * k + .05, 0);
  lamp.intensity = 55000 * k * k * 9;
  root.add(g);
  const PRINT = 9000;
  return { root, update(t, kicks) {
    const since = Math.max(0, t - (kicks.at(-1) ?? 250)), p = clamp(since / PRINT + .06), layer = Math.max(1, Math.floor(p * LAYERS));
    vg.setDrawRange(0, layer * 2 * SEG * 6);
    bed.position.y = 267 - layer / LAYERS * TALL * 1.12;
    const u = layer / LAYERS, a = since / 190, live = p < 1 ? 1 : Math.max(0, 1 - (since - PRINT * .94) / 500), r = wall(u, a) * 1.12;
    head.position.x = (r * Math.cos(a) - 11) * live + 110 * (1 - live);
    gantry.position.z = (r * Math.sin(a) - 14) * live - 60 * (1 - live);
    spools[0].rotation.x = since < PRINT ? since / 1400 : PRINT / 1400;
    spools[1].rotation.x = -spools[0].rotation.x * .8;
    drawUi(Math.round(p * 100));
    root.rotation.set(.2, -.4 + .1 * Math.sin(t / 2300) + .9 * Math.exp(-t / 380), 0);
  } };
}

/* ---------- Rubik's cube, solved with CFOP ---------- */
// Four real solves. White cross on the bottom, then each F2L pair (named by its slot), OLL, PLL.
const SOLVES = [
  { scramble: "R' D' U' R L2 F2 U D F R2 L2 U B L' U2 L2 B U' F R", cross: "U2 D R2 L2 B2",
    f2l: ['FR: F U F2 U2 F', "FL: L2 U L' U' L2", "BR: R' U' R", "BL: U' L U L2 B L B'"],
    oll: "U2 R U2 R' U' R U' R'", pll: "U R U R' U' R' F R2 U' R' U' R U R' F'" },
  { scramble: "R L2 U F U' L R B' R B2 F U B2 F2 R2 B L2 R U' F", cross: "R' L' F' B D' B'",
    f2l: ["BR: B R B2 R' U B'", "FR: R F U2 F' U' R'", 'BL: L U2 L U\' L U L2', "FL: F U' F' U F U F'"],
    oll: "U' F R U R' U' F'", pll: "U' F R U' R' U' R U R' F' R U R' U' R' F R F' U'" },
  { scramble: "R2 L2 B L' U D' B F' L' F U R2 L U' L R' D2 R2 F' B'", cross: "F R' F' D F2 L",
    f2l: ["FL: F2 L2 U2 L' U2 F2 L2", "FR: U R' U2 R2 U R'", "BR: U' B' U' B R' U' R", "BL: U2 L U' L'"],
    oll: "R U2 R2 F R F' R U2 R'", pll: "R2 U R' U R' U' R U' R2 D U' R' U R D'" },
  { scramble: "R F2 B U L D L B' D2 F' R' B2 R2 D2 L2 F L2 U' D2 B2", cross: "L F2 D' R' F B'",
    f2l: ["FL: F2 U F' U' F2", "BR: R' U' B' R' B R", "BL: U2 B' U2 B", "FR: R U2 R' F' U2 F"],
    oll: "U F' U' L' U L F", pll: "U R' U' F' R U R' U' R' F R2 U' R' U' R U R' U R U2" },
];

// One piece of a stickerless cube at grid position c. Edges are slightly rounded; where four pieces
// meet on a face their corners are cut round, which leaves the small dark diamonds of a speed cube.
function piece(c, E, colours) {
  const h = E * .489, r = E * .05, R = E * .2, dark = new THREE.Color(0x17171b);
  const g = new THREE.BoxGeometry(2, 2, 2, 18, 18, 18), pos = g.attributes.position, count = pos.count;
  const tint = new Float32Array(count * 3), sum = new Map(), keys = [];
  const v = [0, 0, 0], side = [0, 0, 0];
  for (let q = 0; q < count; q++) {
    const face = Math.floor(q / (count / 6)), axis = face >> 1, sign = face % 2 ? -1 : 1; // BoxGeometry order: +x -x +y -y +z -z
    for (let k = 0; k < 3; k++) { v[k] = Math.sin(pos.getComponent(q, k) * TAU / 4) * h; side[k] = Math.sign(v[k]); }
    // Colour: outer faces take their own; inner walls carry the neighbouring face's colour a little way down.
    let paint = c[axis] === sign ? colours[axis][sign > 0 ? 0 : 1] : dark;
    if (paint === dark) for (let k = 0, best = h * .9; k < 3; k++) if (k !== axis && c[k] && v[k] * c[k] > best) { best = v[k] * c[k]; paint = colours[k][c[k] > 0 ? 0 : 1].clone().multiplyScalar(.4); }
    paint.toArray(tint, q * 3);
    // Small rounding on every edge.
    const core = v.map(a => Math.min(h - r, Math.max(r - h, a))), d = v.map((a, k) => a - core[k]), len = Math.hypot(...d);
    if (len > 0) for (let k = 0; k < 3; k++) v[k] = core[k] + d[k] / len * r;
    // Large rounding where there are neighbours on both sides.
    for (let k = 0; k < 3; k++) {
      const i = (k + 1) % 3, j = (k + 2) % 3;
      if (!side[i] || !side[j] || c[i] === side[i] || c[j] === side[j]) continue;
      const a = Math.abs(v[i]) - (h - R), b = Math.abs(v[j]) - (h - R), reach = Math.hypot(a, b);
      if (a <= 0 || b <= 0) continue;
      const f = Math.max(a, b) / reach;
      v[i] = side[i] * (h - R + a * f); v[j] = side[j] * (h - R + b * f);
    }
    pos.setXYZ(q, ...v);
    keys.push(v.map(a => Math.round(a * 1e5)).join());
  }
  // Share normals between faces, so the rounded edges shade smoothly from one colour to the next.
  g.computeVertexNormals();
  const n = g.attributes.normal;
  keys.forEach((k, q) => { const t = sum.get(k) ?? [0, 0, 0]; for (let i = 0; i < 3; i++) t[i] += n.getComponent(q, i); sum.set(k, t); });
  keys.forEach((k, q) => { const t = sum.get(k), l = Math.hypot(...t) || 1; n.setXYZ(q, t[0] / l, t[1] / l, t[2] / l); });
  g.setAttribute('color', new THREE.BufferAttribute(tint, 3));
  g.groups.forEach((q, i) => { q.materialIndex = c[i >> 1] === (i % 2 ? -1 : 1) ? 0 : 1; }); // outside: glossy, inside: matte
  return g;
}

export function rubiksCube() {
  const root = new THREE.Group();
  const FACE = { U: [1, 1, -1], D: [1, -1, 1], R: [0, 1, -1], L: [0, -1, 1], F: [2, 1, -1], B: [2, -1, 1] }; // axis, layer, sign of a clockwise turn
  const AXES = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)], SLOT = { FR: 0, FL: 1, BL: 2, BR: 3 };
  const E = .395; // edge of one small cube

  const cubies = [];
  for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) cubies.push([x, y, z]);
  // Stickerless: every piece is moulded in its own colours.
  const colours = [[0xff6d05, 0xcf1a22], [0xf0d200, 0xf3f3ef], [0x0fa348, 0x1260d6]].map(c => c.map(v => new THREE.Color(v))); // [+, -] on x, y, z
  const plastic = mat(0xffffff, .3, 0, { vertexColors: true, clearcoat: .4, clearcoatRoughness: .2 });
  const inside = mat(0xffffff, 1, 0, { vertexColors: true, envMapIntensity: .25, specularIntensity: .1 });
  const pieces = cubies.map(c => add(root, piece(c, E, colours), [plastic, inside]));
  for (const p of pieces) p.matrixAutoUpdate = false;
  add(root, new THREE.SphereGeometry(E * 1.44, 48, 32), mat(0x08080a, 1, 0, { envMapIntensity: .2, specularIntensity: 0 })); // the dark core seen through the gaps

  // One clip per solve: moves with start times, and the state of every cubie before each move.
  const parse = s => s.split(' ').map(m => ({ face: m[0], turns: m.endsWith("'") ? -1 : m.endsWith('2') ? 2 : 1 }));
  const quarter = (face, amount) => new THREE.Matrix4().makeRotationAxis(AXES[FACE[face][0]], FACE[face][2] * amount * TAU / 4);
  const layerOf = m => (FACE[m.face][0]);
  const inLayer = (matrix, m) => Math.round(matrix.elements[12 + layerOf(m)] / E) === FACE[m.face][1];
  const home = cubies.map(c => new THREE.Matrix4().makeTranslation(...c.map(v => v * E)));
  const apply = (state, m) => { const r = quarter(m.face, m.turns); return state.map(s => (inLayer(s, m) ? r.clone().multiply(s) : s)); };
  const clips = SOLVES.map(s => {
    const run = (from, moves, t) => {
      const states = [from];
      let last = 0;
      for (const m of moves) {
        t += m.gap ?? 0;
        m.start = t; m.end = t += m.ms * (Math.abs(m.turns) === 2 ? 1.4 : 1);
        // Turn the whole cube the short way so the slot being filled faces the viewer.
        const want = (m.slot ?? 0) * TAU / 4;
        m.yaw = last = want + TAU * Math.round((last - want) / TAU);
        states.push(apply(states.at(-1), m));
      }
      return { moves, states, length: t };
    };
    const scramble = run(home, parse(s.scramble).map(m => ({ ...m, ms: 50 })), 0);
    const solve = [];
    const push = (text, slot, ms, gap) => parse(text).forEach((m, i) => solve.push({ ...m, slot, ms, gap: i ? 0 : gap }));
    push(s.cross, 0, 125, 0);
    s.f2l.forEach(p => push(p.slice(4), SLOT[p.slice(0, 2)], 108, 130));
    const end = SLOT[s.f2l.at(-1).slice(0, 2)];
    push(s.oll, end, 92, 240);
    push(s.pll, end, 88, 240);
    return { scramble, solve: run(scramble.states.at(-1), solve, 0) };
  });

  const m4 = new THREE.Matrix4();
  const WAIT = 520;
  let yaw = 0, lastT = 0;
  return { root, busy: Math.max(...clips.map(c => c.scramble.length + c.solve.length)) + 900, update(t, kicks) {
    const first = !kicks.length, clip = clips[kicks.length % clips.length];
    let time = t - (first ? WAIT : kicks.at(-1)), run = clip.solve;
    if (!first) { if (time < clip.scramble.length + 260) run = clip.scramble; else time -= clip.scramble.length + 260; }
    time = clamp(time, 0, run.length);
    let i = run.moves.findIndex(m => time < m.end);
    if (i < 0) i = run.moves.length;
    const move = run.moves[i], state = run.states[i];
    if (move) m4.copy(quarter(move.face, move.turns * ease(clamp((time - move.start) / (move.end - move.start)))));
    const pose = state.map(s => (move && inLayer(s, move) ? m4.clone().multiply(s) : s));
    pose.forEach((p, k) => { pieces[k].matrix.copy(p); pieces[k].matrixWorldNeedsUpdate = true; });
    const want = (move ?? run.moves.at(-1)).yaw, dt = t - lastT;
    yaw = dt < 0 || dt > 400 ? want : yaw + (want - yaw) * (1 - Math.exp(-dt / 110));
    lastT = t;
    root.rotation.set(.5, -.66 + yaw + .07 * Math.sin(t / 1700) - 1.6 * Math.exp(-t / 330), 0);
  } };
}
