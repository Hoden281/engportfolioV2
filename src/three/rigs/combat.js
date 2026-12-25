// Shared by both combat robots: spin up, drop a steel block on the weapon,
// throw sparks, get kicked back, drive home.
import * as THREE from 'three';
import { Part, box, clamp, smooth } from '../kit.js';
import { Sparks } from '../sparks.js';
import { Rig } from './rig.js';

const START = 0.25;
const HIT = 2.2;
const FULL_SPEED = 36; // rad/s

export class CombatRig extends Rig {
  constructor({ wheelRadius, kick, block }) {
    super();
    this.length = 6;
    this.wheelRadius = wheelRadius;
    this.kick = kick;
    this.block = new Part('block').put(box(...block, 0.03), 'steel').done();
    this.block.visible = false;
    this.sparks = new Sparks(kick / 0.9);
    this.add(this.block, this.sparks);
    this.flight = new THREE.Vector3();
  }

  // The block lands on the front of the weapon, wherever that turns out to be.
  anchor() {
    const b = this.boxOf('weapon');
    this.contact = new THREE.Vector3(b.max.x - 0.04, (b.min.y + b.max.y) / 2 + (b.max.y - b.min.y) * 0.22, (b.min.z + b.max.z) / 2);
  }

  begin() { this.landed = false; }

  pose(t, dt) {
    const { weapon } = this.parts;
    const up = clamp((t - START) / (HIT - START - 0.1));
    let speed = FULL_SPEED * up * up;
    if (t > HIT) speed = FULL_SPEED * (0.42 + 0.3 * smooth(t, HIT, HIT + 0.9)) * (1 - smooth(t, HIT + 1.3, this.length - 0.2));
    weapon.rotation.z += speed * dt; // front edge travels upward

    // Kick: thrown back, nose bucks, then it drives home.
    const after = t - HIT;
    let x = 0;
    let pitch = 0;
    let hop = 0;
    if (after > 0) {
      x = -this.kick * (1 - Math.exp(-7 * after)) * (1 - smooth(after, 1.3, 2.7));
      pitch = 0.3 * Math.exp(-4.2 * after) * Math.sin(17 * after);
      hop = 0.16 * this.kick * Math.exp(-5 * after) * Math.abs(Math.sin(12 * after));
    } else {
      this.body.position.z = Math.sin(t * 90) * 0.004 * up; // the buzz of a spun-up weapon
    }
    this.body.position.x = x;
    this.body.position.y = hop;
    this.body.rotation.z = pitch;
    for (const p of Object.values(this.parts)) if (p.name.startsWith('wheel')) p.rotation.z = -x / this.wheelRadius;

    // The block.
    const block = this.block;
    const g = 15;
    const drop = 0.56;
    if (this.contact && t > HIT - drop && t < HIT) {
      const s = t - (HIT - drop);
      block.visible = true;
      block.scale.setScalar(smooth(s, 0, 0.12));
      block.position.copy(this.contact);
      block.position.y += 0.12 + 0.5 * g * (drop * drop - s * s);
      block.rotation.set(0, 0, 0);
    } else if (this.contact && after >= 0 && after < 1.35 && dt > 0) {
      if (!this.landed) {
        this.landed = true;
        this.flight.set(2.5, 5.6, 0.5);
        this.sparks.burst(this.contact, new THREE.Vector3(0.55, 0.8, 0.1).normalize());
        this.impact?.();
      }
      this.flight.y -= g * dt;
      block.position.addScaledVector(this.flight, dt);
      if (block.position.y < 0.14 && this.flight.y < 0) { this.flight.y *= -0.35; this.flight.x *= 0.6; block.position.y = 0.14; }
      block.rotation.z += 11 * dt;
      block.rotation.x += 5 * dt;
      block.scale.setScalar(1 - smooth(after, 0.95, 1.3));
      block.visible = after < 1.3;
    } else {
      block.visible = false;
    }
    this.sparks.step(dt);
  }
}
