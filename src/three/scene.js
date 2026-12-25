import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { setHullView } from './kit.js';

export function makeScene(canvas, spread = 9) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.62;
  pmrem.dispose();

  const key = new THREE.DirectionalLight(0xfff6e4, 1.75);
  key.position.set(-5, 11, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(spread > 5 ? 4096 : 2048, 2048);
  Object.assign(key.shadow.camera, { left: -spread, right: spread, top: 4.5, bottom: -3.5, near: 1, far: 30 });
  key.shadow.radius = 5;
  key.shadow.normalBias = 0.045;
  scene.add(key);

  const resize = (w, h) => {
    renderer.setSize(w, h, false);
    setHullView(w, h);
  };
  return { renderer, scene, key, resize };
}

export const tablePaint = {
  top: new THREE.MeshStandardMaterial({ color: 0x9db8a6, roughness: 0.7 }),
  slot: new THREE.MeshStandardMaterial({ color: 0x2c4d40, roughness: 0.9 }),
  slab: new THREE.MeshBasicMaterial({ color: 0x17392e }), // same green as .slab in the CSS
  line: new THREE.LineBasicMaterial({ color: 0x10281f, transparent: true, opacity: 0.7 }),
};
