import * as THREE from 'three';
import { Part, plate, box, shaft, turned, bolt, ring, tennisBall, smooth, clamp } from '../kit.js';
import { Rig, away } from './rig.js';

const R = 0.165;             // ball
const SHOTS = [1.35, 2.5];
const FEED = 0.45;           // seconds from hopper to flywheels

export default function tennisBallMachine() {
  const rig = new Rig();
  rig.length = 4.6;

  const frame = new Part('frame');
  frame.put(box(2.0, 0.1, 1.1), 'dark', [-0.1, 0.12, 0]);
  for (const x of [-0.95, 0.75]) for (const z of [-0.45, 0.45]) frame.put(shaft(0.07, 0.08, 'y', 20), 'rubber', [x, 0.04, z]);
  frame.put(box(0.44, 0.26, 0.5), 'cast', [-0.78, 0.3, 0.18]);               // electronics
  frame.put(box(0.3, 0.03, 0.34, 0.008), 'dark', [-0.78, 0.445, 0.18]);
  rig.part(frame);

  // Two mounts with lightening cuts hold both flywheel shafts.
  const mount = [[-0.62, 0.17], [0.72, 0.17], [0.72, 0.5], [0.62, 0.74], [0.62, 1.3], [0.72, 1.5], [0.72, 1.84], [0.56, 1.98], [-0.18, 1.98], [-0.34, 1.82], [-0.34, 0.9], [-0.62, 0.5]];
  for (const [name, z] of [['mount-left', -0.33], ['mount-right', 0.33]]) {
    const m = new Part(name, [0, 0, z]);
    m.put(plate(mount, 0.07, { holes: [[0.2, 0.53, 0.08], [0.2, 1.51, 0.08], [-0.16, 0.5, 0.1], [-0.12, 1.04, 0.13], [0.5, 0.34, 0.07], [-0.4, 0.34, 0.07], [0.52, 1.72, 0.07], [-0.12, 1.72, 0.08]] }), 'steel');
    for (const y of [0.53, 1.51]) {
      m.put(ring(0.16, 0.085, 0.05), 'cast', [0.2, y, Math.sign(z) * 0.055]);
      if (z > 0) m.put(shaft(0.15, 0.34), 'dark', [0.2, y, 0.24]).put(shaft(0.05, 0.05), 'steel', [0.2, y, 0.42]);
    }
    m.userData.explode = away(0, 0, Math.sign(z) * 0.95);
    rig.part(m);
  }

  const slot = new Part('slot', [0.84, 1.02, 0]);
  const face = new THREE.Shape([[-0.42, -0.42], [0.42, -0.42], [0.42, 0.42], [-0.42, 0.42]].map((p) => new THREE.Vector2(...p)));
  const opening = new THREE.Path([[-0.21, -0.27], [-0.21, 0.27], [0.21, 0.27], [0.21, -0.27]].map((p) => new THREE.Vector2(...p)));
  face.holes.push(opening);
  slot.put(plate(face, 0.09), 'cast', [0, 0, 0], [0, Math.PI / 2, 0]);
  for (const y of [-0.34, 0.34]) for (const z of [-0.34, 0.34]) slot.put(bolt(0.035), 'steel', [0.05, y, z], [0, Math.PI / 2, 0]);
  slot.put(box(0.12, 0.16, 0.24), 'dark', [0.02, 0.56, 0]).put(shaft(0.05, 0.06, 'x', 20), 'steel', [0.1, 0.56, 0]); // camera
  slot.userData.explode = away(0.85, 0, 0);
  rig.part(slot);

  const hopper = new Part('hopper', [-0.62, 1.5, 0]);
  const wall = [[-0.5, -0.12], [0.2, -0.36], [0.2, -0.28], [-0.42, -0.06], [-0.42, 0.56], [-0.5, 0.56]];
  hopper.put(plate(wall, 0.5), 'cast');
  for (const z of [-0.27, 0.27]) hopper.put(plate([[-0.5, -0.12], [0.2, -0.36], [0.28, -0.2], [0.1, 0.2], [0.1, 0.56], [-0.5, 0.56]], 0.05), 'cast', [0, 0, z]);
  hopper.put(box(0.1, 1.05, 0.3), 'steel', [-0.3, -0.75, 0]);
  hopper.userData.explode = away(-0.75, 0.55, 0);
  rig.part(hopper);

  const flywheels = [['flywheel-top', 1.51, -1], ['flywheel-bottom', 0.53, 1]].map(([name, y, dir]) => {
    const f = new Part(name, [0.2, y, 0]);
    f.put(turned([[0.12, -0.16], [0.35, -0.16], [0.31, -0.05], [0.3, 0], [0.31, 0.05], [0.35, 0.16], [0.12, 0.16]], 'z', 44), 'hot');
    f.put(shaft(0.12, 0.36), 'steel').put(shaft(0.05, 0.62), 'steel');
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      f.put(shaft(0.045, 0.335, 'z', 16), 'rubber', [Math.cos(a) * 0.22, Math.sin(a) * 0.22, 0]);
    }
    f.userData.explode = away(0.1, y > 1 ? 0.75 : -0.1, 0);
    f.userData.dir = dir;
    rig.part(f);
    return f;
  });

  // Balls. Four wait in the hopper and one at a time goes through.
  const waiting = [[-0.86, 1.62, 0.09], [-0.94, 1.9, -0.1], [-0.7, 1.86, 0.1], [-0.82, 2.12, 0.02]].map((p, i) => {
    const b = tennisBall(R);
    b.position.set(...p);
    b.rotation.set(i, i * 2, i * 3);
    rig.parts.hopper.add(b);
    b.position.sub(rig.parts.hopper.position);
    return b;
  });
  const shots = SHOTS.map(() => { const b = tennisBall(R); b.visible = false; rig.add(b); return b; });

  rig.anchor = () => {
    const s = rig.boxOf('slot');
    rig.muzzle = new THREE.Vector3(s.max.x, rig.parts.slot.position.y, (s.min.z + s.max.z) / 2);
  };

  const path = new THREE.CatmullRomCurve3([[-0.6, 1.5, 0], [-0.42, 1.36, 0], [-0.24, 1.12, 0], [0.2, 1.02, 0]].map((p) => new THREE.Vector3(...p)));

  rig.pose = (t, dt) => {
    let speed = 30 * smooth(t, 0.1, 1.0) * (1 - smooth(t, SHOTS[1] + 0.3, rig.length - 0.1));
    let recoil = 0;
    SHOTS.forEach((fire, i) => {
      const ball = shots[i];
      const since = t - fire;
      ball.visible = since > -FEED && since < 1.15 && rig.playing;
      if (!ball.visible) return;
      if (since < 0) {
        const k = clamp((since + FEED) / FEED);
        ball.position.copy(path.getPoint(k * k));
        ball.scale.setScalar(smooth(k, 0, 0.15));
        ball.rotation.z -= 9 * dt;
      } else {
        const m = rig.muzzle ?? path.points[3];
        // Leaves the flywheels level, clears the slot, then arcs away.
        ball.position.set(0.2 + 8.2 * since, m.y + 2.4 * since - 4.6 * since * since, m.z);
        if (ball.position.y < R) ball.position.y = R + Math.abs(Math.sin(since * 9)) * 0.3;
        ball.scale.setScalar(1 - smooth(since, 0.9, 1.15));
        ball.rotation.z += 26 * dt;
        speed *= 1 - 0.3 * Math.exp(-9 * since); // the wheels lose speed to the ball
        recoil -= 0.07 * Math.exp(-9 * since) * Math.cos(since * 30);
      }
    });
    for (const f of flywheels) f.rotation.z += f.userData.dir * -speed * dt;
    rig.body.position.x = recoil;
    // The stack settles as balls leave, and refills by the end of the run.
    waiting.forEach((b, i) => { b.visible = !(t > SHOTS[0] - FEED && i === 0) || t > rig.length - 0.4; });
  };

  rig.settle();
  return rig;
}
