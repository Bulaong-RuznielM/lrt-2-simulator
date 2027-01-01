import * as THREE from 'three';
import { buildTrain2000, CAR_LENGTH } from '../train/train2000.js';

/**
 * Dedicated 3D Showroom preview stage for inspecting the LRTA 2000 Class EMU
 * and switching ad wraps before starting a run.
 */
export function makeShowroom(renderer, m, pids) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0f172a);
  scene.fog = new THREE.Fog(0x0f172a, 35, 95);

  const cam = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.2, 200);

  const hemi = new THREE.HemisphereLight(0xe2e8f0, 0x334155, 1.35);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xfff7ed, 2.2);
  key.position.set(22, 24, 28);
  key.castShadow = true;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xa78bfa, 1.2);
  rim.position.set(-20, 12, -24);
  scene.add(rim);

  // Studio turntable floor
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(46, 64),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58, metalness: 0.22 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Studio rail stub (shows Car 1 + Car 2 cleanly)
  const railGeo = new THREE.BoxGeometry(0.12, 0.14, 62);
  for (const rx of [-0.7175, 0.7175]) {
    const r = new THREE.Mesh(railGeo, m.railSteel);
    r.position.set(rx, 0.07, 0);
    scene.add(r);
  }
  const slGeo = new THREE.BoxGeometry(2.4, 0.09, 0.26);
  for (let z = -30; z <= 30; z += 1.2) {
    const s = new THREE.Mesh(slGeo, m.sleeper);
    s.position.set(0, 0.03, z);
    scene.add(s);
  }

  const demoTrain = buildTrain2000(m, pids, { fleetBase: 2001, dest: 'ANTIPOLO', includeInterior: false });
  demoTrain.setLights(true, 0);
  demoTrain.setPanto(0.95);
  // Display first two cars (Mc1 + M1 with raised pantograph!)
  demoTrain.cars[0].group.position.set(0, 0.14, -11.65);
  demoTrain.cars[1].group.position.set(0, 0.14, 11.65);
  demoTrain.cars[2].group.visible = false;
  demoTrain.cars[3].group.visible = false;
  scene.add(demoTrain.root);

  let active = false;
  let angle = Math.PI - 0.68;
  let pitch = 0.14;
  let dist = 42;
  let pause = 0;

  return {
    get on() { return active; },
    open() { active = true; },
    close() { active = false; },
    setWrap(id) { demoTrain.setWrap(id); },
    turn(dx, dy) {
      angle -= dx * 0.006;
      pitch = Math.max(0.06, Math.min(0.65, pitch + dy * 0.004));
      pause = 2.5;
    },
    zoom(d) {
      dist = Math.max(12, Math.min(64, dist + d * 0.03));
    },
    render(dt) {
      if (pause > 0) pause -= dt;
      else angle += dt * 0.22;
      cam.aspect = innerWidth / innerHeight;
      cam.updateProjectionMatrix();
      cam.position.set(
        Math.sin(angle) * Math.cos(pitch) * dist,
        2.8 + Math.sin(pitch) * dist,
        -6 + Math.cos(angle) * Math.cos(pitch) * dist
      );
      cam.lookAt(0, 2.4, -7.5);
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(scene, cam);
    },
  };
}
