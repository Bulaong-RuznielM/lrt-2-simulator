import * as THREE from 'three';
import { sweep, makeMesh, merge, lerp } from '../core/util.js';
import { HALF_GAUGE, TRACK_GAP } from './track.js';

export function buildViaducts(world, track, m) {
  const g = new THREE.Group();
  g.name = 'viaducts';
  world.add(g);

  const tun = track.tunnel;
  const CHUNK = 380;

  // Helper to sweep a segment in chunks for origin-rebasing precision
  function sweepChunked(a, b, step, profile, mat, opts = {}) {
    for (let s0 = a; s0 < b; s0 += CHUNK) {
      const s1 = Math.min(b, s0 + CHUNK);
      const pts = track.samples(s0, s1, step, opts.offFn);
      if (pts.length < 2) continue;
      const geo = sweep(pts, profile, {
        uScale: opts.uScale ?? 0.14,
        vScale: opts.vScale ?? 0.2,
        cant: opts.cant ?? false,
        off: opts.off ?? 0,
      });
      g.add(makeMesh(geo, mat, { cast: opts.cast ?? false, receive: opts.receive ?? true, name: opts.name || '' }));
    }
  }

  // 2003–2004 Precast segmental box-girder deck profile (tapered trapezoid + parapet walls)
  function boxGirderProfile(halfW) {
    return [
      [-halfW - 0.15, 0.85],
      [-halfW, 0.85],
      [-halfW, -0.22],
      [halfW, -0.22],
      [halfW, 0.85],
      [halfW + 0.15, 0.85],
      [halfW + 0.15, -0.62],
      [halfW - 1.35, -2.05],
      [-halfW + 1.35, -2.05],
      [-halfW - 0.15, -0.62],
      [-halfW - 0.15, 0.85],
    ];
  }

  // 2021 East Extension AASHTO girder deck-slab profile (wider vertical flange + purple fascia stripe)
  function aashtoProfile(halfW) {
    return [
      [-halfW - 0.2, 0.92],
      [-halfW, 0.92],
      [-halfW, -0.22],
      [halfW, -0.22],
      [halfW, 0.92],
      [halfW + 0.2, 0.92],
      [halfW + 0.2, -0.45],
      [halfW - 0.65, -0.58],
      [halfW - 0.65, -1.78],
      [-halfW + 0.65, -1.78],
      [-halfW + 0.65, -0.58],
      [-halfW - 0.2, -0.45],
      [-halfW - 0.2, 0.92],
    ];
  }

  // Purple accent fascia band for 2021 extension viaduct
  const fasciaR = [[4.95, 0.55], [5.02, 0.55], [5.02, -0.15], [4.95, -0.15]];
  const fasciaL = [[-5.02, 0.55], [-4.95, 0.55], [-4.95, -0.15], [-5.02, -0.15]];

  // Tunnel approach trough retaining walls (west & east ramps)
  const troughProfile = [
    [-5.3, 4.5], [-4.9, 4.5], [-4.9, -0.25], [4.9, -0.25], [4.9, 4.5], [5.3, 4.5],
    [5.3, -0.8], [-5.3, -0.8], [-5.3, 4.5],
  ];

  // Segment A: Recto -> Katipunan west ramp start (2003 box girder)
  sweepChunked(track.start, tun.westRampStart, 6, boxGirderProfile(4.75), m.concreteViaduct, { receive: true, cast: true });

  // Segment B: West ramp down into tunnel portal (retaining trough)
  sweepChunked(tun.westRampStart, tun.westPortal, 5, troughProfile, m.tunnelWall, { receive: true });

  // Segment C: East ramp out of tunnel portal back up to elevated (retaining trough)
  sweepChunked(tun.eastPortal, tun.eastRampEnd, 5, troughProfile, m.tunnelWall, { receive: true });

  // Segment D: East ramp -> Santolan (spread for island platform!) -> 2021 East Extension boundary
  const santolanStart = track.islandZone.start;
  const santolanEnd = track.islandZone.end;
  sweepChunked(tun.eastRampEnd, santolanStart, 6, boxGirderProfile(4.75), m.concreteViaduct, { receive: true, cast: true });
  sweepChunked(santolanStart, santolanEnd, 5, boxGirderProfile(8.2), m.concreteViaduct, { receive: true, cast: true });
  sweepChunked(santolanEnd, track.eastExtStart, 6, boxGirderProfile(4.75), m.concreteViaduct, { receive: true, cast: true });

  // Segment E: 2021 East Extension (Marikina-Pasig -> Antipolo) with AASHTO girder & purple trim
  sweepChunked(track.eastExtStart, track.end, 6, aashtoProfile(4.8), m.aashtoConcrete, { receive: true, cast: true });
  sweepChunked(track.eastExtStart, track.end, 8, fasciaR, m.purpleTrim, { receive: false });
  sweepChunked(track.eastExtStart, track.end, 8, fasciaL, m.purpleTrim, { receive: false });

  // Centerline ballast/slab trackbed & dual standard-gauge rails along entire line
  const railProfile = [
    [-0.075, -0.15], [0.075, -0.15], [0.075, -0.12], [0.02, -0.10],
    [0.02, -0.04], [0.04, -0.035], [0.04, 0], [-0.04, 0],
    [-0.04, -0.035], [-0.02, -0.04], [-0.02, -0.10], [-0.075, -0.12],
  ];
  const plinthProfile = [[-1.12, -0.22], [1.12, -0.22], [0.98, -0.13], [-0.98, -0.13]];

  for (const lane of [0, 1]) {
    const offFn = s => track.trackOffset(lane, s);
    sweepChunked(track.start, track.end, 6, plinthProfile, m.trackSlab, { offFn, uScale: 0.25, vScale: 0.4 });
    sweepChunked(track.start, track.end, 6, railProfile, m.railSteel, {
      offFn: s => offFn(s) - HALF_GAUGE,
      cant: true,
      uScale: 0.4,
      vScale: 2.0,
    });
    sweepChunked(track.start, track.end, 6, railProfile, m.railSteel, {
      offFn: s => offFn(s) + HALF_GAUGE,
      cant: true,
      uScale: 0.4,
      vScale: 2.0,
    });
  }

  // Center concrete walkway & metal safety railing between tracks (outside Santolan island)
  const walkProfile = [[-0.52, -0.12], [0.52, -0.12], [0.52, 0.04], [-0.52, 0.04]];
  sweepChunked(track.start, santolanStart, 8, walkProfile, m.walkway, { uScale: 0.5, vScale: 1.0 });
  sweepChunked(santolanEnd, track.end, 8, walkProfile, m.walkway, { uScale: 0.5, vScale: 1.0 });

  // Instanced sleepers (every 1.4 m for clean crisp density & fast draw calls)
  const sleeperGeo = new THREE.BoxGeometry(2.35, 0.14, 0.24);
  const sleeperMatrices = [];
  const dummy = new THREE.Object3D();
  for (let lane = 0; lane < 2; lane++) {
    for (let s = track.start + 12; s < track.end - 12; s += 1.8) {
      const sp = track.at(s, track.trackOffset(lane, s));
      dummy.position.set(sp.p[0], sp.p[1] - 0.18, sp.p[2]);
      dummy.rotation.set(0, Math.atan2(sp.t[0], sp.t[2]), sp.bank || 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      sleeperMatrices.push(dummy.matrix.clone());
    }
  }
  const sleepers = new THREE.InstancedMesh(sleeperGeo, m.sleeper, sleeperMatrices.length);
  sleeperMatrices.forEach((mtx, i) => sleepers.setMatrixAt(i, mtx));
  sleepers.instanceMatrix.needsUpdate = true;
  sleepers.receiveShadow = true;
  g.add(sleepers);

  // Instanced piers: separate shaft (scaled Y) from fixed-height cap (unscaled!)
  // so pier caps never stretch upward through tracks or station roofs.
  const shaft2003Geo = new THREE.CylinderGeometry(1.15, 1.32, 1, 14).translate(0, -0.5, 0);
  const cap2003Geo = new THREE.BoxGeometry(6.2, 1.1, 2.2);
  const shaft2021Geo = new THREE.BoxGeometry(2.4, 1, 2.0).translate(0, -0.5, 0);
  const cap2021Geo = new THREE.BoxGeometry(7.6, 1.2, 2.6);
  const s2003 = [], c2003 = [];
  const s2021 = [], c2021 = [];
  for (let s = track.start + 24; s < track.end - 24; s += 34) {
    if (s >= tun.westRampStart - 10 && s <= tun.eastRampEnd + 10) continue;
    const sp = track.at(s, 0);
    const pierH = Math.max(2.0, sp.p[1] - 2.0);
    const isExt = s >= track.eastExtStart;
    const yaw = Math.atan2(sp.t[0], sp.t[2]);
    // Shaft scaled vertically from deck soffit to ground
    dummy.position.set(sp.p[0], sp.p[1] - 2.2, sp.p[2]);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(1, pierH, 1);
    dummy.updateMatrix();
    if (isExt) s2021.push(dummy.matrix.clone());
    else s2003.push(dummy.matrix.clone());
    // Fixed-size pier cap directly under box-girder / AASHTO soffit
    dummy.position.set(sp.p[0], sp.p[1] - 2.25, sp.p[2]);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    if (isExt) c2021.push(dummy.matrix.clone());
    else c2003.push(dummy.matrix.clone());
  }
  const addInst = (geo, mat, list) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((mtx, i) => im.setMatrixAt(i, mtx));
    im.castShadow = true;
    im.receiveShadow = true;
    g.add(im);
  };
  addInst(shaft2003Geo, m.concretePier, s2003);
  addInst(cap2003Geo, m.concretePier, c2003);
  addInst(shaft2021Geo, m.aashtoConcrete, s2021);
  addInst(cap2021Geo, m.aashtoConcrete, c2021);

  // 1,500 V DC Catenary portal frames & contact wires (every 44 m)
  const portalGeo = merge([
    new THREE.CylinderGeometry(0.14, 0.16, 6.8, 6).translate(-4.65, 3.3, 0),
    new THREE.CylinderGeometry(0.14, 0.16, 6.8, 6).translate(4.65, 3.3, 0),
    new THREE.BoxGeometry(9.6, 0.24, 0.24).translate(0, 6.2, 0),
    new THREE.BoxGeometry(0.18, 0.85, 0.18).translate(-2.15, 5.75, 0),
    new THREE.BoxGeometry(0.18, 0.85, 0.18).translate(2.15, 5.75, 0),
  ]);
  const portalMats = [];
  for (let s = track.start + 18; s < track.end - 18; s += 44) {
    if (s > tun.westPortal - 15 && s < tun.eastPortal + 15) continue;
    if (s > santolanStart + 20 && s < santolanEnd - 20) continue;
    const sp = track.at(s, 0);
    dummy.position.set(sp.p[0], sp.p[1], sp.p[2]);
    dummy.rotation.set(0, Math.atan2(sp.t[0], sp.t[2]), 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    portalMats.push(dummy.matrix.clone());
  }
  const portals = new THREE.InstancedMesh(portalGeo, m.steelMast, portalMats.length);
  portalMats.forEach((mtx, i) => portals.setMatrixAt(i, mtx));
  portals.instanceMatrix.needsUpdate = true;
  g.add(portals);

  // Dual overhead contact & messenger wires
  const wirePts = [[ -0.025, 5.18 ], [ 0.025, 5.18 ], [ 0.025, 5.21 ], [ -0.025, 5.21 ]];
  const messPts = [[ -0.018, 5.95 ], [ 0.018, 5.95 ], [ 0.018, 5.98 ], [ -0.018, 5.98 ]];
  for (const lane of [0, 1]) {
    const offFn = s => track.trackOffset(lane, s);
    sweepChunked(track.start, track.end, 16, wirePts, m.wire, { offFn });
    sweepChunked(track.start, track.end, 16, messPts, m.wire, { offFn });
  }

  // Anonas Pocket Track third center rail section between Cubao and Anonas
  const anonas = track.stations[8];
  const pocketA = anonas.s - 290;
  const pocketB = anonas.s - 110;
  sweepChunked(pocketA, pocketB, 6, [[-1.15, -0.22], [1.15, -0.22], [1.0, -0.11], [-1.0, -0.11]], m.trackSlab, { off: 0 });
  sweepChunked(pocketA, pocketB, 6, railProfile, m.railSteel, { off: -HALF_GAUGE });
  sweepChunked(pocketA, pocketB, 6, railProfile, m.railSteel, { off: HALF_GAUGE });

  return { group: g };
}
