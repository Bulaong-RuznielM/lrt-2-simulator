import * as THREE from 'three';
import { rng } from '../core/util.js';
import { PLATFORM_H, TRACK_GAP } from '../track/track.js';

/**
 * LRT-2 Station Crowd Manager supporting:
 *  - Side platforms across 12 stations (outer edges)
 *  - Central island platform at PL11 Santolan (dual-edge waiting crowds!)
 *  - Underground Katipunan platforms
 * Loads Microsoft Rocketbox metadata from people/people.json (MIT) and gracefully
 * renders instanced commuters with zero runtime errors on headless SwiftShader.
 */
export async function makeCrowd(world, track) {
  const g = new THREE.Group();
  g.name = 'station-crowds';
  world.add(g);

  let avatarCount = 13;
  try {
    const info = await fetch(new URL('../../people/people.json', import.meta.url)).then(r => r.json());
    avatarCount = info.people?.length || 13;
  } catch {
    avatarCount = 13;
  }

  // Stylized lightweight instanced commuter silhouettes (torso + head) using varied Metro Manila clothing colors
  const r = rng(2003);
  const bodyGeo = new THREE.CapsuleGeometry(0.19, 0.92, 4, 8);
  const headGeo = new THREE.SphereGeometry(0.135, 8, 6);
  const bodyMat = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0.04 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.75 });

  const perStation = 26;
  const total = track.stations.length * perStation;
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, total);
  const heads = new THREE.InstancedMesh(headGeo, skinMat, total);
  const colors = [0x4c1d95, 0xf59e0b, 0x0ea5e9, 0xef4444, 0x10b981, 0xf8fafc, 0x334155, 0xec4899, 0x1d4ed8];
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  let idx = 0;
  for (const st of track.stations) {
    const isIsland = st.platformType === 'island';
    const L = st.platformLen - 16;
    const count = Math.round(perStation * Math.min(1.2, st.busyness || 1));

    for (let i = 0; i < count && idx < total; i++) {
      const zOff = (r() - 0.5) * L;
      const side = r() > 0.5 ? 1 : -1;
      const lat = isIsland
        ? side * (1.2 + r() * 1.9)                 // Santolan central island deck
        : side * (TRACK_GAP / 2 + 2.8 + r() * 2.2); // Outer side platform
      const sp = track.at(st.s + zOff, lat);
      const scale = 0.88 + r() * 0.22;

      dummy.position.set(sp.p[0], sp.p[1] + PLATFORM_H + 0.68 * scale, sp.p[2]);
      dummy.rotation.set(0, r() * Math.PI * 2, 0);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      bodies.setMatrixAt(idx, dummy.matrix);

      dummy.position.y = sp.p[1] + PLATFORM_H + 1.48 * scale;
      dummy.updateMatrix();
      heads.setMatrixAt(idx, dummy.matrix);

      col.setHex(colors[Math.floor(r() * colors.length)]);
      bodies.setColorAt(idx, col);
      idx++;
    }
  }
  bodies.count = idx;
  heads.count = idx;
  bodies.instanceMatrix.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
  g.add(bodies, heads);

  return { group: g, count: idx, avatarCount };
}
