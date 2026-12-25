import * as THREE from 'three';
import { Part, plate, box, shaft, bolt } from '../kit.js';
import { away } from './rig.js';
import { CombatRig } from './combat.js';
import { wheel } from './corn-cobbler.js';

export default function onePoundBot() {
  const rig = new CombatRig({ wheelRadius: 0.34, kick: 1, block: [0.26, 0.2, 0.3] });

  // Plan view of the frame, pinched toward the weapon.
  const plan = [[-0.86, -0.56], [0.12, -0.56], [0.42, -0.4], [0.42, -0.2], [0.1, -0.2], [0.1, 0.2], [0.42, 0.2], [0.42, 0.4], [0.12, 0.56], [-0.86, 0.56]];
  const chassis = new Part('chassis');
  chassis.put(plate(plan, 0.3, { chamfer: 0.03 }), 'cast', [0, 0.31, 0], [-Math.PI / 2, 0, 0]);
  // Forks out front, and the two uprights that hold the weapon.
  for (const z of [-0.33, 0.33]) {
    chassis.put(plate([[0.2, 0.17], [1.16, 0.03], [1.16, 0.07], [0.5, 0.36], [0.2, 0.44]], 0.07), 'dark', [0, 0, z]);
    chassis.put(plate([[0.24, 0.3], [0.86, 0.3], [0.78, 0.62], [0.56, 0.68], [0.3, 0.46]], 0.09, { holes: [[0.62, 0.52, 0.05]] }), 'cast', [0, 0, z * 0.72]);
    chassis.put(shaft(0.07, 0.05, 'z', 6), 'steel', [0.62, 0.52, z * 0.72 + Math.sign(z) * 0.06]);
  }
  rig.part(chassis);

  const lid = new Part('lid', [-0.4, 0.48, 0]);
  lid.put(plate([[-0.42, -0.5], [0.46, -0.5], [0.46, 0.5], [-0.42, 0.5]], 0.04, { holes: [[-0.2, -0.26, 0.07], [-0.2, 0, 0.07], [-0.2, 0.26, 0.07], [0.02, -0.13, 0.07], [0.02, 0.13, 0.07]] }), 'dark', [0, 0, 0], [-Math.PI / 2, 0, 0]);
  for (const x of [-0.36, 0.4]) for (const z of [-0.43, 0.43]) lid.put(bolt(0.028), 'steel', [x, 0.03, z], [Math.PI / 2, 0, 0]);
  lid.userData.explode = away(-0.1, 0.8, 0);
  rig.part(lid);

  for (const [n, z] of [['wheel-left', -1], ['wheel-right', 1]]) rig.part(wheel(n, [-0.42, 0.34, z * 0.72], 0.34, 0.2, z));

  // Single-tooth disc, counterweighted by its heavy side.
  const disc = new THREE.Shape();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const r = 0.3 + 0.17 * (1 - i / 60);
    disc[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const weapon = new Part('weapon', [0.62, 0.52, 0]);
  weapon.put(plate(disc, 0.13, { holes: [[-0.17, 0.08, 0.055], [-0.02, 0.21, 0.055], [-0.1, -0.15, 0.05]] }), 'hot', [0, 0, 0], [Math.PI, 0, 0]);
  weapon.put(shaft(0.1, 0.24), 'steel').put(shaft(0.04, 0.5), 'steel');
  weapon.userData.explode = away(0.7, 0.35, 0);
  rig.part(weapon);

  rig.settle();
  return rig;
}
