// Short streaks thrown from a hit. They fall, bounce once off the table, and cool
// from white to the motion colour.
import * as THREE from 'three';
import { lookMaterial } from './kit.js';
import { theme } from '../theme.js';

const COUNT = 64;
const up = new THREE.Vector3(1, 0, 0);

export class Sparks extends THREE.InstancedMesh {
  constructor(size = 1) {
    super(new THREE.BoxGeometry(1, 1, 1), lookMaterial('spark'), COUNT);
    this.userData.role = 'spark';
    this.size = size;
    this.bits = Array.from({ length: COUNT }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 9, life: 1 }));
    this.hot = new THREE.Color(0xffffff);
    this.cool = new THREE.Color(theme.motion);
    this.frustumCulled = false;
    this.step(0);
  }

  burst(at, dir) {
    for (const s of this.bits) {
      const spread = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.35, Math.random() - 0.5).multiplyScalar(6.5);
      s.p.copy(at);
      s.v.copy(dir).multiplyScalar(2 + Math.random() * 5.5).add(spread).multiplyScalar(this.size);
      s.age = -Math.random() * 0.05;
      s.life = 0.28 + Math.random() * 0.6;
    }
  }

  step(dt) {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const tint = new THREE.Color();
    this.bits.forEach((s, i) => {
      s.age += dt;
      const t = s.age / s.life;
      if (t >= 0 && t < 1) {
        s.v.y -= 11 * dt;
        s.v.multiplyScalar(Math.exp(-1.1 * dt));
        s.p.addScaledVector(s.v, dt);
        if (s.p.y < 0.02) { s.p.y = 0.02; s.v.y *= -0.45; }
        const speed = s.v.length();
        q.setFromUnitVectors(up, dir.copy(s.v).normalize());
        const thick = 0.019 * this.size * (1 - t * 0.7);
        scale.set(Math.max(0.03, speed * 0.05), thick, thick);
        m.compose(s.p, q, scale);
        tint.copy(this.hot).lerp(this.cool, Math.min(1, t * 1.5));
      } else {
        m.makeScale(0, 0, 0);
      }
      this.setMatrixAt(i, m);
      this.setColorAt(i, tint);
    });
    this.instanceMatrix.needsUpdate = true;
    this.instanceColor.needsUpdate = true;
  }
}
