import * as THREE from 'three';
import { Part, plate, box, shaft, turned, bolt } from '../kit.js';
import { away } from './rig.js';
import { CombatRig } from './combat.js';

export const tyre = (r, w) => turned([[r * 0.6, -w / 2], [r * 0.93, -w / 2], [r, -w * 0.32], [r, w * 0.32], [r * 0.93, w / 2], [r * 0.6, w / 2]]);
export const hub = (r, w) => turned([[0, -w / 2], [r * 0.6, -w / 2], [r * 0.6, w * 0.38], [r * 0.42, w * 0.5], [r * 0.2, w * 0.5], [r * 0.2, w * 0.62], [0, w * 0.62]]);

export function wheel(name, at, r, w, out) {
  const p = new Part(name, at).put(tyre(r, w), 'rubber').put(hub(r, w), 'cast', [0, 0, 0], [out > 0 ? 0 : Math.PI, 0, 0]);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    p.put(bolt(r * 0.07), 'dark', [Math.cos(a) * r * 0.32, Math.sin(a) * r * 0.32, out * w * 0.54]);
  }
  p.userData.explode = away(0, 0, out * 0.75);
  return p;
}

export default function cornCobbler() {
  const rig = new CombatRig({ wheelRadius: 0.4, kick: 0.9, block: [0.34, 0.24, 0.6] });

  const chassis = new Part('chassis');
  chassis.put(plate([[-1.12, 0.2], [0.42, 0.2], [0.42, 0.5], [0.2, 0.66], [-0.98, 0.66], [-1.12, 0.52]], 1.12, { chamfer: 0.03 }), 'cast');
  // Side plates run forward to carry the weapon shaft.
  const side = [[-1.2, 0.16], [0.7, 0.16], [1.16, 0.34], [1.16, 0.6], [1.02, 0.7], [0.5, 0.72], [0.3, 0.8], [-1.06, 0.8], [-1.2, 0.66]];
  for (const z of [-0.62, 0.62]) {
    chassis.put(plate(side, 0.09, { holes: [[0.56, 0.44, 0.09], [-0.3, 0.6, 0.06], [-0.1, 0.6, 0.06], [-0.5, 0.6, 0.06]] }), 'dark', [0, 0, z]);
    chassis.put(shaft(0.13, 0.07, 'z', 6), 'steel', [0.98, 0.46, z + Math.sign(z) * 0.06]);
    for (const [x, y] of [[-1.08, 0.3], [-1.08, 0.68], [0.24, 0.3], [0.36, 0.64]]) chassis.put(bolt(0.035), 'steel', [x, y, z + Math.sign(z) * 0.06]);
  }
  rig.part(chassis);

  const lid = new Part('lid', [-0.4, 0.69, 0]);
  lid.put(box(1.1, 0.05, 1.02), 'cast');
  for (let i = 0; i < 5; i++) lid.put(box(0.05, 0.02, 0.5, 0.005), 'dark', [-0.36 + i * 0.12, 0.03, 0]);
  lid.put(shaft(0.05, 0.05, 'y', 20), 'hot', [0.36, 0.05, 0.3]); // removable power link
  for (const x of [-0.49, 0.49]) for (const z of [-0.45, 0.45]) lid.put(bolt(0.03), 'steel', [x, 0.03, z], [Math.PI / 2, 0, 0]);
  lid.userData.explode = away(-0.15, 0.85, 0);
  rig.part(lid);

  for (const [n, x, z] of [['wheel-front-left', 0.1, -1], ['wheel-front-right', 0.1, 1], ['wheel-back-left', -0.78, -1], ['wheel-back-right', -0.78, 1]]) {
    rig.part(wheel(n, [x, 0.4, z * 0.82], 0.4, 0.22, z));
  }

  // A drum studded like an ear of corn, with two steel teeth that do the hitting.
  const weapon = new Part('weapon', [0.98, 0.46, 0]);
  weapon.put(shaft(0.3, 1.06), 'hot').put(shaft(0.075, 1.24), 'steel');
  for (const z of [-0.51, 0.51]) weapon.put(shaft(0.34, 0.06), 'hot', [0, 0, z]);
  const kernel = box(0.075, 0.085, 0.082, 0.018);
  for (let k = 0; k < 14; k++) {
    if (k % 7 === 0) continue;
    const a = (k / 14) * Math.PI * 2;
    for (let j = 0; j < 9; j++) weapon.put(kernel, 'corn', [Math.cos(a) * 0.315, Math.sin(a) * 0.315, -0.4 + j * 0.1], [0, 0, a]);
  }
  for (const a of [0, Math.PI]) weapon.put(box(0.2, 0.15, 0.86), 'steel', [Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0], [0, 0, a]);
  weapon.userData.explode = away(0.85, 0.25, 0);
  rig.part(weapon);

  rig.settle();
  return rig;
}
