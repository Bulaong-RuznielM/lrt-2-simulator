import * as THREE from 'three';
import { rng } from '../core/util.js';

/**
 * 3D Falling Rain Streaks wrapped in a camera-centered volume.
 * Completely blocked inside Katipunan Underground Tunnel (inTunnel > 0.25).
 */
export function makeRain(world) {
  const MAX = 1400;
  const r = rng(303);
  const geo = new THREE.BoxGeometry(0.018, 0.9, 0.018);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xcbd5e1,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.frustumCulled = false;
  mesh.visible = false;
  world.add(mesh);

  const offsets = new Float32Array(MAX * 3);
  const speeds = new Float32Array(MAX);
  for (let i = 0; i < MAX; i++) {
    offsets[i * 3] = (r() - 0.5) * 44;
    offsets[i * 3 + 1] = r() * 26;
    offsets[i * 3 + 2] = (r() - 0.5) * 44;
    speeds[i] = 18 + r() * 8;
  }

  const dummy = new THREE.Object3D();
  let t = 0;

  function update(dt, camPos, amount, blocked = false) {
    if (blocked || amount <= 0.02) {
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    mesh.count = Math.round(MAX * amount);
    t += dt;
    for (let i = 0; i < mesh.count; i++) {
      const ox = offsets[i * 3];
      const oy = ((offsets[i * 3 + 1] - t * speeds[i]) % 26 + 26) % 26 - 8;
      const oz = offsets[i * 3 + 2];
      dummy.position.set(camPos.x + ox, camPos.y + oy, camPos.z + oz);
      dummy.rotation.set(0.08, 0, 0.05);
      dummy.scale.set(1, 0.8 + amount * 0.7, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  return { mesh, update };
}
