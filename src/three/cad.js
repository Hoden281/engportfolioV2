// Swaps stand-in geometry for real STL files.
//
// Files live in /models/<project id>/<part name>.stl. Vite lists them at build
// time, so adding a file is all it takes. A part keeps its motion because only
// its skin changes. See /models/README.md for the part names.
import * as THREE from 'three';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMesh } from './kit.js';
import { settings } from '../../models/settings.js';

const urls = import.meta.glob('../../models/*/*.{stl,STL}', { query: '?url', import: 'default', eager: true });
const files = {};
for (const [path, url] of Object.entries(urls)) {
  const [project, name] = path.split('/').slice(-2);
  (files[project] ??= {})[name.replace(/\.stl$/i, '').toLowerCase()] = url;
}

const DETAIL_LIMIT = 200_000; // triangles; beyond this, skip edge lines
const spins = (name) => /weapon|wheel/.test(name);
const roleOf = (name) => {
  if (/weapon|flywheel|jaw|^ram|^pad/.test(name)) return 'hot';
  if (/wheel/.test(name)) return 'rubber';
  if (/mount|spring/.test(name)) return 'steel';
  if (/frame|lid/.test(name)) return 'dark';
  return 'cast';
};

const uprightMatrix = ({ up = 'z', turn = 0 }) => {
  const m = new THREE.Matrix4();
  if (up === 'z') m.makeRotationX(-Math.PI / 2);
  return new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(turn)).multiply(m);
};

// Uniform scale into the target box, sitting on its floor and centred on it.
const fitMatrix = (from, to) => {
  const a = from.getSize(new THREE.Vector3());
  const b = to.getSize(new THREE.Vector3());
  const k = Math.min(b.x / a.x, b.y / a.y, b.z / a.z);
  const ca = from.getCenter(new THREE.Vector3());
  const cb = to.getCenter(new THREE.Vector3());
  return new THREE.Matrix4().makeTranslation(cb.x, to.min.y, cb.z)
    .multiply(new THREE.Matrix4().makeScale(k, k, k))
    .multiply(new THREE.Matrix4().makeTranslation(-ca.x, -from.min.y, -ca.z));
};

// Some exports come out inside-out. A negative volume gives them away.
const faceOutward = (geo) => {
  const p = geo.attributes.position.array;
  let volume = 0;
  for (let i = 0; i < p.length; i += 9) {
    volume += p[i] * (p[i + 4] * p[i + 8] - p[i + 5] * p[i + 7])
      - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 5] * p[i + 6])
      + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 4] * p[i + 6]);
  }
  if (volume < 0) {
    for (let i = 0; i < p.length; i += 9) {
      for (let k = 0; k < 3; k++) [p[i + k], p[i + 3 + k]] = [p[i + 3 + k], p[i + k]];
    }
  }
  geo.computeVertexNormals();
};

const skinFrom = (geo, role) => {
  const triangles = geo.attributes.position.count / 3;
  const fine = triangles < DETAIL_LIMIT;
  return solidMesh(fine ? toCreasedNormals(geo, 0.6) : geo, role, { edges: fine ? 30 : 0 });
};

// Returns true once nothing on the model is a stand-in any more.
export async function applyCad(rig, id) {
  const found = files[id];
  if (!found) return false;
  const config = settings[id] ?? {};
  const names = Object.keys(rig.parts);
  const whole = 'assembly' in found;
  const usable = whole ? ['assembly'] : names.filter((n) => n in found);
  const unknown = Object.keys(found).filter((n) => n !== 'assembly' && !names.includes(n));
  if (unknown.length) console.warn(`models/${id}: no part named ${unknown.join(', ')}. Parts are: ${names.join(', ')}`);
  if (!usable.length) return false;

  const loader = new STLLoader();
  const upright = uprightMatrix(config);
  const geometry = {};
  await Promise.all(usable.map(async (n) => {
    const g = await loader.loadAsync(found[n]);
    g.deleteAttribute('color');
    g.applyMatrix4(upright);
    g.computeBoundingBox();
    // Measure volume near the origin, where the sum is accurate.
    const centre = g.boundingBox.getCenter(new THREE.Vector3());
    g.translate(-centre.x, -centre.y, -centre.z);
    faceOutward(g);
    g.translate(centre.x, centre.y, centre.z);
    g.computeBoundingBox();
    geometry[n] = g;
  }));

  // Work with every joint at zero so boxes and pivots line up with the axes.
  for (const p of Object.values(rig.parts)) p.rotation.set(0, 0, 0);
  const place = (part, geo, pivot) => {
    geo.translate(-pivot.x, -pivot.y, -pivot.z);
    part.skin.clear();
    part.skin.add(skinFrom(geo, config.parts?.[part.name]?.role ?? roleOf(part.name)));
  };
  const pivotOf = (part) => {
    const v = part.position.clone();
    for (let p = part.userData.parent; p; p = p.userData.parent) v.add(p.position);
    return v;
  };

  if (whole) {
    const geo = geometry.assembly;
    geo.applyMatrix4(fitMatrix(geo.boundingBox, rig.boxOf(...names)));
    for (const p of Object.values(rig.parts)) p.skin.clear();
    const holder = rig.parts[names[0]];
    holder.skin.add(skinFrom(geo.translate(...pivotOf(holder).negate().toArray()), 'cast'));
  } else if (usable.length === names.length) {
    // Every part is here, so trust the coordinates they were exported with.
    const all = new THREE.Box3();
    for (const g of Object.values(geometry)) all.union(g.boundingBox);
    const fit = fitMatrix(all, rig.boxOf(...names));
    const pivots = {};
    for (const n of names) {
      const g = geometry[n].applyMatrix4(fit);
      g.computeBoundingBox();
      const given = config.parts?.[n]?.pivot;
      if (given) pivots[n] = new THREE.Vector3(...given).applyMatrix4(upright).applyMatrix4(fit);
      else pivots[n] = spins(n) ? g.boundingBox.getCenter(new THREE.Vector3()) : pivotOf(rig.parts[n]);
    }
    for (const n of names) {
      const part = rig.parts[n];
      part.position.copy(pivots[n]);
      if (part.userData.parent) part.position.sub(pivots[part.userData.parent.name]);
      place(part, geometry[n], pivots[n]);
    }
  } else {
    // Some parts are still stand-ins, so squeeze each file into the space of the
    // piece it replaces.
    for (const n of usable) {
      const part = rig.parts[n];
      const g = geometry[n].applyMatrix4(fitMatrix(geometry[n].boundingBox, rig.boxOf(n)));
      g.computeBoundingBox();
      const pivot = pivotOf(part);
      if (spins(n)) {
        const centre = g.boundingBox.getCenter(new THREE.Vector3());
        part.position.add(centre.clone().sub(pivot));
        pivot.copy(centre);
      }
      place(part, g, pivot);
    }
  }
  rig.settle();
  return whole || usable.length === names.length;
}

// "Stand-in model" notes disappear once a project's CAD is complete.
export const clearStandinNote = (id) => {
  for (const el of document.querySelectorAll(`[data-standin="${id}"]`)) el.hidden = true;
};
