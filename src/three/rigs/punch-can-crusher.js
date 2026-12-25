import * as THREE from 'three';
import { Part, plate, box, shaft, turned, bolt, helix, solidMesh, smooth, clamp } from '../kit.js';
import { Rig, away } from './rig.js';

const CAN_R = 0.2;
const CAN_L = 0.74;
const STROKE = 0.52;
const HIT = 0.75;
const AXIS = 0.86; // height of the ram

// A can that crumples along its length. `crush` runs from 0 to 1.
class Can extends THREE.Group {
  constructor() {
    super();
    const rows = 34;
    this.shell = new THREE.CylinderGeometry(1, 1, 1, 40, rows, false);
    this.shell.rotateZ(-Math.PI / 2);
    this.flat = this.shell.attributes.position.clone();
    const mesh = solidMesh(this.shell, 'tin', { edges: 0 });
    this.add(mesh);
    this.band = new THREE.CylinderGeometry(1, 1, 1, 40, rows, true);
    this.band.rotateZ(-Math.PI / 2);
    this.bandFlat = this.band.attributes.position.clone();
    this.add(solidMesh(this.band, 'label', { edges: 0, outline: false }));
    this.crush(0);
  }

  crush(c) {
    if (c === this.now) return;
    this.now = c;
    const shape = (geo, from, span, grow) => {
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const u = from.getX(i) * span + 0.5;     // 0..1 along the can
        const y = from.getY(i);
        const z = from.getZ(i);
        const rim = Math.min(u, 1 - u);
        let r = CAN_R * (0.84 + 0.16 * smooth(rim, 0.015, 0.09)) + grow;
        const a = Math.atan2(z, y);
        const fold = Math.sin(u * Math.PI * 7 + Math.sin(a * 3) * 1.3);
        r *= 1 + c * smooth(rim, 0, 0.12) * (0.17 * fold + 0.1);
        const k = Math.hypot(y, z);              // 0 on the end caps' centres
        p.setXYZ(i, (u - 0.5) * CAN_L * (1 - 0.7 * c) + c * 0.012 * fold * k, y * r, z * r);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    };
    shape(this.shell, this.flat, 1, 0);
    shape(this.band, this.bandFlat, 0.62, 0.004);
  }
}

export default function punchCanCrusher() {
  const rig = new Rig();
  rig.length = 4.4;

  const frame = new Part('frame');
  frame.put(box(2.1, 0.1, 0.96), 'dark', [-0.1, 0.05, 0]);
  frame.put(plate([[-0.46, 0.1], [0.46, 0.1], [0.46, 0.9], [0.32, 1.32], [-0.32, 1.32], [-0.46, 0.9]], 0.16), 'cast', [-0.86, 0, 0], [0, Math.PI / 2, 0]); // anvil
  frame.put(plate([[-0.46, 0.1], [0.46, 0.1], [0.46, 0.9], [0.32, 1.32], [-0.32, 1.32], [-0.46, 0.9]], 0.14, { holes: [[0, AXIS, 0.1]] }), 'cast', [0.56, 0, 0], [0, Math.PI / 2, 0]);
  for (const [y, z] of [[0.4, 0.36], [0.4, -0.36], [1.06, 0.3], [1.06, -0.3]]) {
    frame.put(shaft(0.04, 1.62, 'x', 20), 'steel', [-0.15, y, z]);
    for (const x of [-0.97, 0.66]) frame.put(shaft(0.065, 0.05, 'x', 6), 'steel', [x, y, z]);
  }
  for (const z of [-0.15, 0.15]) frame.put(box(0.95, 0.04, 0.05, 0.01), 'steel', [-0.2, 0.62, z]); // rails the can sits on
  rig.part(frame);

  // The next can waits in the chute.
  const chute = new Part('chute', [-0.38, 1.3, 0]);
  for (const x of [-0.42, 0.42]) chute.put(box(0.04, 0.66, 0.46), 'cast', [x, 0.12, 0]);
  for (const x of [-0.36, 0.36]) for (const z of [-0.23, 0.23]) chute.put(box(0.1, 0.66, 0.03, 0.006), 'cast', [x, 0.12, z]);
  chute.userData.explode = away(0, 0.8, 0);
  rig.part(chute);

  const ram = new Part('ram', [0.95, AXIS, 0]);
  ram.put(shaft(0.075, 1.16, 'x', 28), 'steel', [-0.34, 0, 0]);
  ram.put(shaft(0.27, 0.08, 'x', 40), 'hot', [-0.9, 0, 0]);
  ram.put(shaft(0.2, 0.06, 'x', 32), 'steel', [0.27, 0, 0]);
  ram.userData.explode = away(0.7, 0, 0);
  rig.part(ram);

  const pad = new Part('pad', [1.34, AXIS, 0]);
  pad.put(turned([[0, -0.1], [0.4, -0.1], [0.44, -0.05], [0.44, 0.04], [0.38, 0.12], [0.24, 0.16], [0, 0.17]], 'x', 48), 'hot');
  pad.put(turned([[0, 0.168], [0.13, 0.166], [0.13, 0.172], [0, 0.174]], 'x', 40), 'cast');
  pad.userData.explode = away(1.05, 0, 0);
  rig.part(pad);

  const spring = new Part('spring', [0.64, AXIS, 0]);
  spring.put(helix(0.14, 0.02, 0.56, 7), 'steel');
  spring.userData.explode = away(0.85, 0, 0);
  rig.part(spring);
  spring.children[0].children.forEach((c) => { c.children[1].visible = false; }); // no facet lines on the coil

  const loaded = new Can();
  const queued = new Can();
  const inChamber = new THREE.Vector3(-0.4, AXIS, 0);
  const inChute = new THREE.Vector3(-0.4, 1.36, 0);
  rig.add(loaded, queued);
  loaded.position.copy(inChamber);
  queued.position.copy(inChute);
  const face = 0.05 - 0.78; // anvil face the can is crushed against
  const OUT = 1.5;
  const LOAD = 2.7;

  rig.pose = (t) => {
    // In fast, held for a beat, then the spring brings it back with a wobble.
    const inward = clamp((t - HIT) / 0.085);
    const back = smooth(t, 1.25, 1.75);
    const push = inward * inward * (1 - back) - 0.02 * Math.exp(-6 * Math.max(0, t - 1.7)) * Math.sin(Math.max(0, t - 1.7) * 26);
    const travel = -STROKE * push;
    ram.position.x = (ram.userData.home?.x ?? 0.95) + travel;
    pad.position.x = (pad.userData.home?.x ?? 1.34) + travel;
    spring.scale.x = clamp((0.56 + travel) / 0.56, 0.07, 1.1);

    const since = t - HIT - 0.085;
    const shock = since > 0 && since < 1.2 ? Math.exp(-7 * since) * Math.sin(since * 48) : 0;
    rig.body.position.x = -0.05 * shock;
    rig.body.rotation.z = 0.018 * shock;

    // The can only starts to fold once the ram reaches it.
    const crushed = t < HIT ? 0 : smooth(inward, 0.15, 1);
    loaded.crush(t > LOAD ? 0 : crushed);
    loaded.scale.setScalar(1);
    loaded.rotation.set(0, 0, 0);
    if (t < OUT) {
      loaded.position.copy(inChamber);
      loaded.position.x = face + (CAN_L * (1 - 0.7 * crushed)) / 2;
    } else if (t < LOAD) {
      // Drops out through the open front and rolls to a stop.
      const s = t - OUT;
      const fall = Math.max(CAN_R * 1.05, AXIS + 0.5 * s - 4.6 * s * s);
      loaded.position.set(face + CAN_L * 0.15, fall, 1.35 * (1 - Math.exp(-2.4 * s)));
      loaded.rotation.x = 7 * (1 - Math.exp(-2.4 * s));
      loaded.scale.setScalar(1 - smooth(t, LOAD - 0.35, LOAD - 0.02));
    } else {
      const s = t - LOAD;
      loaded.position.copy(inChamber);
      loaded.position.y = Math.max(AXIS, inChute.y - 5 * s * s);
    }
    queued.visible = t < LOAD || t > LOAD + 0.5;
    queued.scale.setScalar(t > LOAD ? smooth(t, LOAD + 0.5, LOAD + 0.8) : 1);
  };

  rig.settle();
  return rig;
}
