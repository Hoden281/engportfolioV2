// What every project model has in common.
//
//   parts    named, movable pieces. An STL with the same name replaces the
//            stand-in for that piece and keeps its motion.
//   length   seconds for one run of the animation. It starts and ends at rest.
//   pose(t, dt)  puts everything where it belongs at time t
import * as THREE from 'three';

export class Rig extends THREE.Group {
  constructor() {
    super();
    this.body = new THREE.Group(); // recoil and kick move this
    this.add(this.body);
    this.parts = {};
    this.length = 4;
    this.time = 0;
    this.playing = false;
    this.looping = false;
  }

  // Parts hang off the body unless given a parent part.
  part(p, parent) {
    this.parts[p.name] = p.done();
    p.userData.parent = parent ?? null;
    (parent ?? this.body).add(p);
    return p;
  }

  // Record the rest position of every part. Runs again after CAD is swapped in.
  settle() {
    this.pose(0, 0);
    for (const p of Object.values(this.parts)) p.userData.home = p.position.clone();
    this.anchor?.();
    this.pose(0, 0);
  }

  // Box around some parts, in body space, at rest. Falls back to the whole
  // machine when those parts have no geometry of their own (a one-file model).
  boxOf(...names) {
    this.updateWorldMatrix(true, true);
    const inverse = this.body.matrixWorld.clone().invert();
    const toBody = new THREE.Matrix4();
    const out = new THREE.Box3();
    for (const n of names) {
      this.parts[n]?.skin.traverse((o) => {
        if (!o.isMesh || o.userData.role === 'hull') return;
        o.geometry.computeBoundingBox();
        out.union(o.geometry.boundingBox.clone().applyMatrix4(toBody.multiplyMatrices(inverse, o.matrixWorld)));
      });
    }
    const all = Object.keys(this.parts);
    return out.isEmpty() && names.length < all.length ? this.boxOf(...all) : out;
  }

  // Slide each part away from the middle of the machine. 0 is assembled.
  explode(amount) {
    for (const p of Object.values(this.parts)) {
      const away = p.userData.explode;
      if (away) p.position.copy(p.userData.home).addScaledVector(away, amount);
    }
  }

  play(loop = false) {
    this.looping = loop;
    if (!this.playing) { this.playing = true; this.time = 0; this.begin?.(); }
  }

  // Finish the current run, then stop.
  finish() { this.looping = false; }

  step(dt) {
    if (!this.playing) return false;
    this.time += dt;
    if (this.time >= this.length) {
      if (this.looping) { this.time -= this.length; this.begin?.(); } else {
        this.playing = false;
        this.time = 0;
      }
    }
    this.pose(this.time, dt);
    return true;
  }
}

export const away = (x, y, z) => new THREE.Vector3(x, y, z);
