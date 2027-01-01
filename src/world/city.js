import * as THREE from 'three';
import { rng, noise2D, canvasTex } from '../core/util.js';

/**
 * R-6 Corridor Cityscape Builder (Manila -> San Juan -> QC -> Marikina -> Antipolo).
 * Uses procedural facade atlases (with nighttime emissive maps), arterial roads beneath
 * the viaduct, trees, and a clean subterranean excavation around Katipunan tunnel so
 * ground never intersects the underground station or portal ramps.
 */
export function buildCity(world, track, m, { quality = 'high' } = {}) {
  const g = new THREE.Group();
  g.name = 'r6-city';
  world.add(g);

  const tun = track.tunnel;

  // Procedural multi-variant building facade texture with emissive windows
  const facN = noise2D(128, 128, 16, 16, 404);
  const facTex = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#cbd5e1';
    c.fillRect(0, 0, w, h);
    const r = rng(808);
    for (let y = 0; y < h; y += 32) {
      c.fillStyle = 'rgba(71,85,105,0.22)';
      c.fillRect(0, y, w, 4);
      for (let x = 8; x < w; x += 28) {
        const lit = r() > 0.35;
        c.fillStyle = lit ? '#334155' : '#1e293b';
        c.fillRect(x, y + 8, 18, 18);
      }
    }
    for (let i = 0; i < 400; i++) {
      const v = Math.round(facN[i % facN.length] * 40);
      c.fillStyle = `rgba(30,41,59,${0.06 + v / 600})`;
      c.fillRect(r() * w, r() * h, 6, 18);
    }
  }, { repeat: [1, 2] });

  const facEm = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#000000';
    c.fillRect(0, 0, w, h);
    const r = rng(909);
    for (let y = 0; y < h; y += 16) {
      for (let x = 4; x < w; x += 14) {
        if (r() > 0.62) {
          c.fillStyle = r() > 0.3 ? '#fde68a' : '#bae6fd';
          c.fillRect(x, y + 4, 9, 9);
        }
      }
    }
  }, { repeat: [1, 2] });

  const bldgMat = new THREE.MeshStandardMaterial({
    map: facTex,
    emissive: 0xffffff,
    emissiveMap: facEm,
    emissiveIntensity: 0.0,
    roughness: 0.78,
    metalness: 0.08,
  });

  // Ground plane segmented along track s so Katipunan tunnel zone sits completely clear!
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x3b483d, roughness: 0.96, metalness: 0.02 });
  const roadMat = new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.9 });

  const makeGroundPatch = (sA, sB, width = 1200) => {
    const mid = track.at((sA + sB) * 0.5, 0);
    const len = sB - sA + 20;
    const plane = new THREE.Mesh(new THREE.BoxGeometry(width, 0.8, len), groundMat);
    plane.position.set(mid.p[0], -0.4, mid.p[2]);
    plane.rotation.y = Math.atan2(mid.t[0], mid.t[2]);
    plane.receiveShadow = true;
    g.add(plane);
  };
  // Ground strictly east & west of the Katipunan underground ramp box
  makeGroundPatch(track.start - 400, tun.westRampStart - 30, 1800);
  makeGroundPatch(tun.eastRampEnd + 30, track.end + 600, 1800);

  // Avenue road ribbon directly beneath elevated viaduct (Recto Ave -> Aurora Blvd -> Marcos Hwy)
  const roadGeo = new THREE.BoxGeometry(26, 0.14, 48);
  const roadMatrices = [];
  const dummy = new THREE.Object3D();
  for (let s = track.start; s < track.end; s += 44) {
    if (s >= tun.westRampStart - 20 && s <= tun.eastRampEnd + 20) continue;
    const sp = track.at(s, 0);
    dummy.position.set(sp.p[0], 0.07, sp.p[2]);
    dummy.rotation.set(0, Math.atan2(sp.t[0], sp.t[2]), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    roadMatrices.push(dummy.matrix.clone());
  }
  const roads = new THREE.InstancedMesh(roadGeo, roadMat, roadMatrices.length);
  roadMatrices.forEach((mtx, i) => roads.setMatrixAt(i, mtx));
  roads.receiveShadow = true;
  g.add(roads);

  // Instanced urban buildings lining both sides of R-6 (densely packed Manila/QC/Marikina)
  const r = rng(1337);
  const count = quality === 'low' ? 650 : (quality === 'medium' ? 1100 : 1650);
  const bGeo = new THREE.BoxGeometry(1, 1, 1);
  const bMesh = new THREE.InstancedMesh(bGeo, bldgMat, count);
  const col = new THREE.Color();
  const palette = [0xe2e8f0, 0xd6d3d1, 0xfef3c7, 0xdbeafe, 0xede9fe, 0xcbd5e1, 0xfce7f3];

  let placed = 0;
  let guard = 0;
  while (placed < count && guard < count * 4) {
    guard++;
    const s = track.start + r() * (track.end - track.start);
    if (s > tun.westPortal - 30 && s < tun.eastPortal + 30) {
      // Keep buildings back from underground headhouses
      if (r() < 0.7) continue;
    }
    const sp = track.at(s, 0);
    const side = r() > 0.5 ? 1 : -1;
    const dist = 28 + Math.pow(r(), 1.35) * 260;
    const bx = sp.p[0] + sp.r[0] * side * dist;
    const bz = sp.p[2] + sp.r[2] * side * dist;

    // Height profile: taller around Cubao (s ~ 8200) and Recto, lower toward Marikina/Antipolo hills
    const isCubao = Math.abs(s - track.stations[7].s) < 900;
    const isEast = s > track.eastExtStart;
    const bw = 12 + r() * (isCubao ? 28 : 20);
    const bd = 12 + r() * 24;
    const bh = isCubao
      ? 18 + r() * 72
      : (isEast ? 8 + r() * 24 : 10 + r() * 34);

    dummy.position.set(bx, bh * 0.5, bz);
    dummy.rotation.set(0, Math.atan2(sp.t[0], sp.t[2]) + (r() - 0.5) * 0.14, 0);
    dummy.scale.set(bw, bh, bd);
    dummy.updateMatrix();
    bMesh.setMatrixAt(placed, dummy.matrix);
    col.setHex(palette[Math.floor(r() * palette.length)]);
    bMesh.setColorAt(placed, col);
    placed++;
  }
  bMesh.count = placed;
  bMesh.instanceMatrix.needsUpdate = true;
  if (bMesh.instanceColor) bMesh.instanceColor.needsUpdate = true;
  bMesh.castShadow = quality === 'high';
  bMesh.receiveShadow = true;
  g.add(bMesh);

  // Tropical roadside trees (Katipunan ridge, Marikina riverbanks, Antipolo)
  const treeCount = quality === 'low' ? 280 : 620;
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.38, 4.5, 5);
  const crownGeo = new THREE.IcosahedronGeometry(3.4, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.95 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3c, roughness: 0.88 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const crowns = new THREE.InstancedMesh(crownGeo, leafMat, treeCount);
  let tPlaced = 0;
  for (let i = 0; i < treeCount * 2 && tPlaced < treeCount; i++) {
    const s = track.start + r() * (track.end - track.start);
    if (s >= tun.westRampStart - 15 && s <= tun.eastRampEnd + 15) continue;
    const sp = track.at(s, 0);
    const side = r() > 0.5 ? 1 : -1;
    const off = 16.5 + r() * (s > track.eastExtStart ? 90 : 32);
    const scale = 0.75 + r() * 0.75;
    const tx = sp.p[0] + sp.r[0] * side * off;
    const tz = sp.p[2] + sp.r[2] * side * off;
    dummy.position.set(tx, 2.2 * scale, tz);
    dummy.rotation.set(0, r() * Math.PI, 0);
    dummy.scale.set(scale, scale, scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(tPlaced, dummy.matrix);
    dummy.position.y = 5.4 * scale;
    dummy.updateMatrix();
    crowns.setMatrixAt(tPlaced, dummy.matrix);
    tPlaced++;
  }
  trunks.count = tPlaced;
  crowns.count = tPlaced;
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  g.add(trunks, crowns);

  return { group: g, bldgMat };
}
