// Building blocks for the stand-in models: chamfered plates, shafts, bolts, and
// the materials. Colour carries meaning: anything that does the work is in the project's own colour.
import * as THREE from 'three';
import { theme, mix } from '../theme.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const INK = theme.ink;
const solid = (color, roughness = 0.6, metalness = 0) => new THREE.MeshStandardMaterial({
  color, roughness, metalness, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
});
const flat = (color) => new THREE.MeshBasicMaterial({
  color, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1,
});

// Two looks: painted (full site) and drawing (simple mode, black line on white).
const LOOKS = {
  painted: {
    cast: solid(mix(theme.mist, theme.line, 0.45), 0.75),
    steel: solid('#a3a5b3', 0.38, 0.45),
    dark: solid(theme.slate, 0.7),
    rubber: solid(theme.ink, 0.9),
    hot: solid(theme.red, 0.6),
    corn: solid(theme.yellow, 0.5),
    ball: solid(mix(theme.yellow, theme.sage, 0.4), 0.95),
    seam: solid(theme.paper, 0.9),
    tin: solid(theme.line, 0.3, 0.55),
    label: solid(theme.sky, 0.4, 0.2),
    spark: new THREE.MeshBasicMaterial({ color: 0xffffff }), // each spark brings its own colour
    fineEdge: new THREE.LineBasicMaterial({ visible: false }),
    edge: new THREE.LineBasicMaterial({ color: INK, transparent: true, opacity: 0.62 }),
  },
  drawing: {
    cast: flat(0xffffff),
    steel: flat(0xffffff),
    dark: flat(0xffffff),
    rubber: flat(0xdedede),
    hot: flat(0xd0d0d0),
    corn: flat(0xffffff),
    ball: flat(0xffffff),
    seam: flat(0x000000),
    tin: flat(0xffffff),
    label: flat(0xe6e6e6),
    spark: new THREE.MeshBasicMaterial({ color: 0x000000 }),
    fineEdge: new THREE.LineBasicMaterial({ color: 0x000000 }),
    edge: new THREE.LineBasicMaterial({ color: 0x000000 }),
  },
};

// Silhouette line: the mesh drawn again from behind, pushed out along its
// normals by a fixed number of pixels.
const hull = (color, px) => new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: { color: { value: new THREE.Color(color) }, px: { value: px }, view: { value: new THREE.Vector2(1, 1) } },
  vertexShader: `
    uniform float px; uniform vec2 view;
    #include <common>
    void main() {
      vec3 n = normalize(normalMatrix * normal);
      vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      vec2 dir = (projectionMatrix * vec4(n, 0.0)).xy;
      p.xy += (dir / max(length(dir), 1e-4)) * px * 2.0 / view * p.w * step(1e-4, length(dir));
      gl_Position = p;
    }`,
  fragmentShader: `
    uniform vec3 color;
    void main() {
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
});
LOOKS.painted.hull = hull(theme.ink, 0.9); // thin ink outline, so pale parts stand out on white
LOOKS.drawing.hull = hull(0x000000, 1.3);

export const setHullView = (w, h) => {
  LOOKS.painted.hull.uniforms.view.value.set(w, h);
  LOOKS.drawing.hull.uniforms.view.value.set(w, h);
};

export const lookMaterial = (role) => LOOKS.painted[role];

export function setLook(root, name) {
  const accent = name === 'painted' && root.userData.accent;
  root.traverse((o) => {
    const { role } = o.userData;
    if (role) o.material = accent && role === 'hot' ? accent : LOOKS[name][role];
  });
}

// Every project has its own colour for the parts that do the work.
export function setAccent(root, color) {
  if (color) root.userData.accent = solid(color, 0.6);
  setLook(root, 'painted');
}

/* ---------- geometry ---------- */

const place = new THREE.Object3D();
const moved = (geo, at = [0, 0, 0], turn = [0, 0, 0], scale = 1) => {
  place.position.set(...at);
  place.rotation.set(...turn);
  place.scale.setScalar(scale);
  place.updateMatrix();
  return geo.clone().applyMatrix4(place.matrix);
};

// Outline in the xy plane, thickness along z, centred, with a real chamfer.
export function plate(points, thickness, { chamfer = 0.02, holes = [], curve = 20 } = {}) {
  const shape = points instanceof THREE.Shape ? points : new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [x, y, r] of holes) {
    const hole = new THREE.Path();
    hole.absarc(x, y, r, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const c = Math.min(chamfer, thickness / 3);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 2 * c, bevelEnabled: c > 0, bevelThickness: c, bevelSize: c, bevelOffset: -c, bevelSegments: 1, curveSegments: curve,
  });
  return geo.translate(0, 0, -(thickness - 2 * c) / 2);
}

export const box = (w, h, d, chamfer = 0.025) => plate(
  [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], d, { chamfer: Math.min(chamfer, w / 4, h / 4) },
);

// Cylinder along the given axis.
export const shaft = (r, length, axis = 'z', seg = 32, r2 = r) => {
  const geo = new THREE.CylinderGeometry(r2, r, length, seg);
  if (axis === 'z') geo.rotateX(Math.PI / 2);
  if (axis === 'x') geo.rotateZ(-Math.PI / 2);
  return geo;
};

// Turned part: profile is [radius, position along axis] pairs.
export const turned = (profile, axis = 'z', seg = 40) => {
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  if (axis === 'z') geo.rotateX(Math.PI / 2);
  if (axis === 'x') geo.rotateZ(-Math.PI / 2);
  return geo;
};

export const ring = (R, r, thickness) => {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, R, 0, Math.PI * 2);
  return plate(shape, thickness, { holes: [[0, 0, r]], curve: 40, chamfer: 0.015 });
};

export const bolt = (r = 0.03) => shaft(r, r * 1.1, 'z', 6);

export function helix(R, wire, length, turns) {
  const points = [];
  for (let i = 0; i <= turns * 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    points.push(new THREE.Vector3((i / (turns * 14)) * length, Math.cos(a) * R, Math.sin(a) * R));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), turns * 14, wire, 6);
}

/* ---------- parts ---------- */

// A shaded mesh with its feature edges and silhouette.
export function solidMesh(geo, role, { edges = 30, outline = true, edgeRole = 'edge' } = {}) {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geo, LOOKS.painted[role]);
  mesh.userData.role = role;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  if (edges) {
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo, edges), LOOKS.painted[edgeRole]);
    lines.userData.role = edgeRole;
    group.add(lines);
  }
  if (outline) {
    const back = new THREE.Mesh(geo, LOOKS.painted.hull);
    back.userData.role = 'hull';
    group.add(back);
  }
  return group;
}

// A named, movable part. Its origin is its pivot. `.put()` collects geometry and
// `.done()` merges it into one mesh per material.
export class Part extends THREE.Group {
  constructor(name, pivot = [0, 0, 0]) {
    super();
    this.name = name;
    this.position.set(...pivot);
    this.pieces = new Map();
  }

  put(geo, role, at, turn, scale) {
    let g = moved(geo, at, turn, scale);
    if (g.index) g = g.toNonIndexed();
    for (const key of Object.keys(g.attributes)) if (key !== 'position' && key !== 'normal') g.deleteAttribute(key);
    if (!this.pieces.has(role)) this.pieces.set(role, []);
    this.pieces.get(role).push(g);
    return this;
  }

  done() {
    this.skin = new THREE.Group(); // what an STL replaces
    for (const [role, list] of this.pieces) {
      this.skin.add(solidMesh(mergeGeometries(list), role, role === 'corn' ? { outline: false, edgeRole: 'fineEdge' } : {}));
    }
    this.pieces = null;
    this.add(this.skin);
    return this;
  }
}

export function tennisBall(r) {
  const group = new THREE.Group();
  group.add(solidMesh(new THREE.SphereGeometry(r, 28, 20), 'ball', { edges: 0 }));
  const points = [];
  const a = 0.72;
  const b = 0.28;
  for (let i = 0; i < 64; i++) {
    const t = (i / 64) * Math.PI * 2;
    points.push(new THREE.Vector3(
      a * Math.cos(t) + b * Math.cos(3 * t),
      a * Math.sin(t) - b * Math.sin(3 * t),
      2 * Math.sqrt(a * b) * Math.sin(2 * t),
    ).multiplyScalar(r * 1.005));
  }
  const seam = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 72, r * 0.035, 5, true), LOOKS.painted.seam);
  seam.userData.role = 'seam';
  group.add(seam);
  return group;
}

/* ---------- maths ---------- */

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (x, a, b) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
