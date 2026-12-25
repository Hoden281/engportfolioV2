import * as THREE from 'three';
import { Part, plate, box, shaft, bolt, tennisBall, clamp, lerp } from '../kit.js';
import { Rig, away } from './rig.js';

const R = 0.17; // ball

// [time, pan angle, reach, height, gripper pitch, jaw opening]
// The ball goes from one side to the other, so odd runs mirror the pan angle.
const REST = [0, 0, 0.98, 1.2, -0.75, 0.12];
const MOVES = [
  REST,
  [1.0, 0.82, 1.18, 0.78, -1.5, 0.62],
  [1.7, 0.82, 1.18, R, -1.5, 0.62],
  [2.1, 0.82, 1.18, R, -1.5, 0.06],
  [2.9, 0.82, 1.02, 1.15, -1.3, 0.06],
  [4.2, -0.82, 1.02, 1.15, -1.3, 0.06],
  [4.9, -0.82, 1.18, R, -1.5, 0.06],
  [5.2, -0.82, 1.18, R, -1.5, 0.62],
  [5.9, -0.82, 1.14, 0.85, -1.4, 0.5],
  [7.0, ...REST.slice(1)],
];
const GRAB = 2.0;
const LET_GO = 5.05;

export default function so101Arm() {
  const rig = new Rig();
  rig.length = 7.4;
  rig.flip = 1;

  const servo = (p, at, turn = [0, 0, 0]) => p
    .put(box(0.34, 0.27, 0.24), 'dark', at, turn);
  const horn = (p, at) => p.put(shaft(0.1, 0.05, 'z', 24), 'hot', at).put(bolt(0.03), 'steel', [at[0], at[1], at[2] + Math.sign(at[2]) * 0.035]);

  const base = new Part('base');
  base.put(box(0.98, 0.09, 0.84), 'cast', [-0.06, 0.05, 0]);
  base.put(plate([[-0.42, 0.09], [0.32, 0.09], [0.26, 0.4], [-0.3, 0.4]], 0.52), 'cast');
  base.put(box(0.3, 0.18, 0.4), 'dark', [-0.42, 0.18, 0]);
  for (const x of [-0.46, 0.34]) for (const z of [-0.33, 0.33]) base.put(bolt(0.035), 'steel', [x, 0.11, z], [Math.PI / 2, 0, 0]);
  base.put(shaft(0.24, 0.05, 'y', 36), 'steel', [0, 0.42, 0]);
  rig.part(base);

  // Every link is drawn lying along +x from its own joint.
  const turret = new Part('shoulder', [0, 0.44, 0]);
  turret.put(shaft(0.25, 0.06, 'y', 36), 'hot', [0, 0.03, 0]);
  turret.put(box(0.36, 0.3, 0.3), 'cast', [0, 0.2, 0]);
  for (const z of [-0.2, 0.2]) turret.put(plate([[-0.17, 0.06], [0.17, 0.06], [0.15, 0.42], [-0.15, 0.42]], 0.06), 'cast', [0, 0, z]);
  turret.userData.explode = away(0, 0.35, 0);
  rig.part(turret);

  const link = (length, w) => plate([[-0.13, -0.12], [length + 0.02, -0.1], [length + 0.12, 0], [length + 0.02, 0.1], [-0.13, 0.12], [-0.19, 0]], w, {
    holes: [[length * 0.36, 0, 0.045], [length * 0.54, 0, 0.045], [length * 0.72, 0, 0.045]],
  });

  const upper = new Part('upper-arm', [0, 0.32, 0]);
  servo(upper, [0.04, 0, 0]);
  for (const z of [-0.155, 0.155]) { upper.put(link(0.86, 0.05), 'cast', [0, 0, z]); horn(upper, [0, 0, z + Math.sign(z) * 0.1]); }
  upper.put(box(0.3, 0.14, 0.26), 'cast', [0.46, 0, 0]);
  upper.userData.explode = away(0.35, 0, 0);
  rig.part(upper, turret);

  const fore = new Part('forearm', [0.86, 0, 0]);
  servo(fore, [0.05, 0, 0]);
  for (const z of [-0.155, 0.155]) { fore.put(link(0.78, 0.045), 'cast', [0, 0, z * 0.9]); horn(fore, [0, 0, z + Math.sign(z) * 0.06]); }
  fore.put(box(0.26, 0.12, 0.24), 'cast', [0.4, 0, 0]);
  fore.userData.explode = away(0.35, 0, 0);
  rig.part(fore, upper);

  const wrist = new Part('wrist', [0.78, 0, 0]);
  servo(wrist, [0.06, 0, 0]);
  horn(wrist, [0, 0, 0.17]); horn(wrist, [0, 0, -0.17]);
  wrist.put(shaft(0.12, 0.08, 'x', 28), 'steel', [0.25, 0, 0]);
  wrist.put(box(0.12, 0.3, 0.3), 'cast', [0.32, 0, 0]);
  wrist.put(plate([[0.3, -0.24], [0.5, -0.27], [0.74, -0.2], [0.75, -0.16], [0.5, -0.19], [0.36, -0.14], [0.3, -0.1]], 0.2), 'cast');
  wrist.userData.explode = away(0.3, 0, 0);
  rig.part(wrist, fore);

  const jaw = new Part('jaw', [0.36, 0.14, 0]);
  jaw.put(plate([[-0.06, -0.05], [0.02, -0.06], [0.16, 0.05], [0.39, 0.02], [0.4, 0.06], [0.16, 0.12], [-0.02, 0.07]], 0.2), 'hot');
  jaw.put(shaft(0.05, 0.28, 'z', 20), 'steel');
  jaw.userData.explode = away(0.2, 0.3, 0);
  rig.part(jaw, wrist);

  const ball = tennisBall(R);
  rig.add(ball);
  const HOLD = 0.6; // wrist joint to the middle of a held ball

  // Joint positions come from the parts, so real CAD with its own pivots works too.
  const linkOf = (child) => ({ length: Math.hypot(child.position.x, child.position.y), angle: Math.atan2(child.position.y, child.position.x) });

  const reach = { pan: 0, rho: 1, y: 1, pitch: 0, open: 0 };
  const at = (t) => {
    let i = 0;
    while (i < MOVES.length - 2 && t > MOVES[i + 1][0]) i++;
    const [a, b] = [MOVES[i], MOVES[i + 1]];
    let k = clamp((t - a[0]) / (b[0] - a[0]));
    k = k * k * k * (k * (6 * k - 15) + 10);
    reach.pan = lerp(a[1], b[1], k) * rig.flip;
    reach.rho = lerp(a[2], b[2], k);
    reach.y = lerp(a[3], b[3], k);
    reach.pitch = lerp(a[4], b[4], k);
    reach.open = lerp(a[5], b[5], k);
  };
  const spot = (pan) => new THREE.Vector3(Math.cos(pan) * 1.18, R, -Math.sin(pan) * 1.18);

  rig.begin = () => { rig.flip = rig.side ?? 1; };
  rig.pose = (t) => {
    at(t);
    const L1 = linkOf(fore);
    const L2 = linkOf(wrist);
    const hinge = turret.position.y + upper.position.y;
    // Two-link inverse kinematics, elbow up, in the plane of the arm.
    const wx = reach.rho - HOLD * Math.cos(reach.pitch);
    const wy = reach.y - HOLD * Math.sin(reach.pitch) - hinge;
    const d = clamp(Math.hypot(wx, wy), 0.2, L1.length + L2.length - 0.001);
    const lift = Math.atan2(wy, wx) + Math.acos(clamp((d * d + L1.length ** 2 - L2.length ** 2) / (2 * d * L1.length), -1, 1));
    const ex = Math.cos(lift) * L1.length;
    const ey = Math.sin(lift) * L1.length;
    const bend = Math.atan2(wy - ey, wx - ex);
    turret.rotation.y = reach.pan;
    upper.rotation.z = lift - L1.angle;
    fore.rotation.z = bend - L2.angle - upper.rotation.z;
    wrist.rotation.z = reach.pitch - (bend - L2.angle);
    jaw.rotation.z = reach.open;

    const from = 0.82 * rig.flip;
    if (t > GRAB && t < LET_GO) ball.position.set(Math.cos(reach.pan) * reach.rho, reach.y, -Math.sin(reach.pan) * reach.rho);
    else ball.position.copy(spot(t <= GRAB ? from : -from));
    // The next run starts from wherever the ball was left.
    rig.side = t >= LET_GO ? -rig.flip : rig.flip;
    if (!rig.playing && t === 0) ball.position.copy(spot(0.82 * rig.side));
  };

  rig.settle();
  return rig;
}
