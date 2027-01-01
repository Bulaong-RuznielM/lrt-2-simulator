import * as THREE from 'three';
import { buildNose2000 } from './nose2000.js';
import { buildBogie2000, buildHvacPod, buildUnderframe, buildPantograph, WHEEL_R, PANTO_BASE_Y } from './gear2000.js';
import { buildInside2000 } from './inside2000.js';
import { makeWrapTexture } from './wraps.js';

export const CAR_LENGTH = 23.3;
export const TRAIN_LENGTH = CAR_LENGTH * 4; // 93.2 m total
export const CAR_WIDTH = 3.2;
export const CAR_HEIGHT = 4.1;
export const CAPACITY = 1628;
export const DOOR_ZS = [-8.2, -4.1, 0, 4.1, 8.2]; // 5 double-leaf pocket doors per side per car!

/**
 * Build an authentic 4-car LRTA 2000 class EMU:
 * Mc1 (2001, cab) – M1 (2002, panto) – M2 (2003, panto) – Mc2 (2004, cab)
 */
export function buildTrain2000(m, pids, { fleetBase = 2001, dest = 'ANTIPOLO', includeInterior = true } = {}) {
  const root = new THREE.Group();
  root.name = 'train-2000-class';

  const cars = [];
  const doors = []; // { side, dir, mesh, baseZ }
  const axles = [];
  const pantos = [];
  const noses = [];
  const doorLamps = [];
  const wrapPanels = [];

  // Build 3 flexible 1.5 m open-gangway bellows between cars
  const bellows = [];
  const bellowGeo = new THREE.BoxGeometry(2.6, 2.75, 0.72);
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(bellowGeo, m.rubber);
    root.add(b);
    bellows.push(b);
  }

  for (let c = 0; c < 4; c++) {
    const carNum = String(fleetBase + c);
    const isMc = c === 0 || c === 3;
    const isFront = c === 0;
    const isRear = c === 3;
    const hasPanto = c === 1 || c === 2;

    const cg = new THREE.Group();
    cg.name = `car-${carNum}`;

    // Car body shell (hollowed side walls, floor skirt, rounded roof)
    const bodyL = isMc ? 22.1 : 22.7;
    const bodyShiftZ = isFront ? 0.35 : (isRear ? -0.35 : 0);

    // Lower floor & underframe skirt
    const floor = new THREE.Mesh(new THREE.BoxGeometry(CAR_WIDTH, 0.24, bodyL), m.darkMetal);
    floor.position.set(0, 1.0, bodyShiftZ);
    floor.castShadow = true;
    cg.add(floor);

    // Roof shell (slightly crowned heavy-rail profile)
    const roof = new THREE.Mesh(new THREE.BoxGeometry(CAR_WIDTH, 0.38, bodyL), m.stainless);
    roof.position.set(0, 3.82, bodyShiftZ);
    roof.castShadow = true;
    roof.receiveShadow = true;
    cg.add(roof);
    const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.22, bodyL), m.stainless);
    roofCrown.position.set(0, 4.02, bodyShiftZ);
    cg.add(roofCrown);

    // Side body walls + Mango Yellow upper stripe + Ube Purple ethnic lower stripe
    const wallLowerGeo = new THREE.BoxGeometry(0.11, 1.15, bodyL);
    const wallUpperGeo = new THREE.BoxGeometry(0.11, 0.48, bodyL);
    const yellowGeo = new THREE.BoxGeometry(0.125, 0.24, bodyL);
    const purpleGeo = new THREE.BoxGeometry(0.128, 0.38, bodyL);
    const winBandGeo = new THREE.BoxGeometry(0.08, 1.12, bodyL - 0.6);
    const wrapGeo = new THREE.PlaneGeometry(bodyL - 0.2, 1.12);

    for (const side of [-1, 1]) {
      const wl = new THREE.Mesh(wallLowerGeo, m.stainless);
      wl.position.set(side * (CAR_WIDTH / 2 - 0.055), 1.62, bodyShiftZ);
      wl.castShadow = true;
      wl.receiveShadow = true;
      cg.add(wl);

      const wu = new THREE.Mesh(wallUpperGeo, m.stainless);
      wu.position.set(side * (CAR_WIDTH / 2 - 0.055), 3.44, bodyShiftZ);
      cg.add(wu);

      // Mango yellow upper cheatline
      const yLine = new THREE.Mesh(yellowGeo, m.mangoYellow);
      yLine.position.set(side * (CAR_WIDTH / 2 - 0.05), 3.60, bodyShiftZ);
      cg.add(yLine);

      // Ube purple geometric ethnic lower band
      const pLine = new THREE.Mesh(purpleGeo, m.purpleBand);
      pLine.position.set(side * (CAR_WIDTH / 2 - 0.05), 1.72, bodyShiftZ);
      cg.add(pLine);

      // Tinted window band (recessed slightly so doors pop)
      const wb = new THREE.Mesh(winBandGeo, m.windowGlass);
      wb.position.set(side * (CAR_WIDTH / 2 - 0.09), 2.74, bodyShiftZ);
      cg.add(wb);

      // Optional full-body ad-wrap film panel (hidden when 'none')
      const wp = new THREE.Mesh(wrapGeo, m.wrapMat);
      wp.position.set(side * (CAR_WIDTH / 2 + 0.006), 1.62, bodyShiftZ);
      wp.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      wp.visible = false;
      cg.add(wp);
      wrapPanels.push(wp);

      // 5 double-leaf pocket doors per side (1.4 m × 1.9 m)
      for (const dz of DOOR_ZS) {
        const doorZ = dz + bodyShiftZ * 0.4;
        for (const leafDir of [-1, 1]) {
          const leaf = new THREE.Group();
          const leafPanel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.94, 0.69), m.stainless);
          leaf.add(leafPanel);
          const leafStripe = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.36, 0.69), m.purpleBand);
          leafStripe.position.set(0, -0.36, 0);
          leaf.add(leafStripe);
          const leafWin = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.68, 0.42), m.windowGlass);
          leafWin.position.set(0, 0.42, 0);
          leaf.add(leafWin);

          const baseZ = doorZ + leafDir * 0.35;
          leaf.position.set(side * (CAR_WIDTH / 2 - 0.02), 2.08, baseZ);
          cg.add(leaf);
          doors.push({ side, leafDir, mesh: leaf, baseZ });
        }
        // Exterior amber door warning lamp above each doorway
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.09, 0.24), m.doorAmber.clone());
        lamp.position.set(side * (CAR_WIDTH / 2 + 0.015), 3.16, doorZ);
        cg.add(lamp);
        doorLamps.push({ side, mesh: lamp });
      }
    }

    // Two bolsterless bogies per car (8 bogies total across consist)
    for (const bz of [-7.6, 7.6]) {
      const bog = buildBogie2000(m);
      bog.group.position.set(0, 0, bz);
      cg.add(bog.group);
      axles.push(...bog.axles);
    }

    // Underframe cabinets
    cg.add(buildUnderframe(m, true));

    // Two Carrier 72FB-400X roof HVAC pods per car (8 total)
    for (const hz of [-5.8, 5.8]) {
      const pod = buildHvacPod(m);
      pod.position.set(0, PANTO_BASE_Y, hz);
      cg.add(pod);
    }

    // Single-arm pantograph ONLY on intermediate motor cars M1 & M2
    if (hasPanto) {
      const pan = buildPantograph(m);
      pan.group.position.set(0, PANTO_BASE_Y + 0.02, c === 1 ? -1.0 : 1.0);
      cg.add(pan.group);
      pantos.push(pan);
    }

    // Saloon interior with working LED route map & PARDS LCDs (or opaque dark core for showroom)
    if (includeInterior) {
      cg.add(buildInside2000(m, pids, { isFrontCar: isFront, isRearCar: isRear }));
    } else {
      const core = new THREE.Mesh(new THREE.BoxGeometry(CAR_WIDTH - 0.34, 1.82, bodyL - 0.8), m.maskBlack);
      core.position.set(0, 2.48, bodyShiftZ);
      cg.add(core);
    }

    // Rounded Korail-style driving noses on Mc1 (front -Z) & Mc2 (rear +Z)
    if (isFront) {
      const nose = buildNose2000(m, { carNum, dest });
      nose.group.position.set(0, 0, -CAR_LENGTH / 2 + 1.05);
      cg.add(nose.group);
      noses.push(nose);
    } else if (isRear) {
      const nose = buildNose2000(m, { carNum, dest });
      nose.group.rotation.y = Math.PI;
      nose.group.position.set(0, 0, CAR_LENGTH / 2 - 1.05);
      cg.add(nose.group);
      noses.push(nose);
    }

    root.add(cg);
    cars.push({
      index: c,
      carNum,
      group: cg,
      offset: (c + 0.5) * CAR_LENGTH, // Distance behind nose (local forward is +s -> -Z)
    });
  }

  // Runtime state setters
  function place(track, noseS, lane = 0, sus = null, activeEnd = 0) {
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    const m4 = new THREE.Matrix4();

    for (let i = 0; i < cars.length; i++) {
      const car = cars[i];
      const sc = noseS - car.offset;
      const a = track.at(sc + 7.5, track.trackOffset(lane, sc + 7.5));
      const b = track.at(sc - 7.5, track.trackOffset(lane, sc - 7.5));
      const mid = track.at(sc, track.trackOffset(lane, sc));

      const yaw = Math.atan2(a.p[0] - b.p[0], a.p[2] - b.p[2]);
      const distXZ = Math.max(0.01, Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]));
      const pitch = Math.atan2(a.p[1] - b.p[1], distXZ);

      const sOff = sus ? sus[i] : null;
      car.group.position.set(
        mid.p[0] + (sOff ? mid.r[0] * sOff.x : 0),
        mid.p[1] + (mid.lift || 0) + (sOff ? sOff.y : 0),
        mid.p[2] + (sOff ? mid.r[2] * sOff.x : 0)
      );
      // Local -Z points forward along travel direction (+s), so rotate +Math.PI
      car.group.rotation.order = 'YXZ';
      car.group.rotation.set(
        -pitch + (sOff ? sOff.pitch : 0),
        yaw + Math.PI,
        (mid.bank || 0) + (sOff ? sOff.roll : 0)
      );
    }

    // Place 3 bellows between cars
    for (let i = 0; i < 3; i++) {
      const sMid = noseS - (i + 1) * CAR_LENGTH;
      const sp = track.at(sMid, track.trackOffset(lane, sMid));
      bellows[i].position.set(sp.p[0], sp.p[1] + 2.45, sp.p[2]);
      bellows[i].rotation.y = Math.atan2(sp.t[0], sp.t[2]);
    }

    // Spin wheels proportionally to travelled distance s
    const spin = -(noseS / WHEEL_R);
    for (const ax of axles) ax.rotation.x = spin;

    // Show/hide front/rear car mesh depending on active cab end
    void activeEnd;
    void tmpA; void tmpB; void m4;
  }

  function setDoors(rightOpen, leftOpen) {
    for (const d of doors) {
      const k = d.side > 0 ? rightOpen : leftOpen;
      d.mesh.position.z = d.baseZ + d.leafDir * 0.65 * k;
    }
  }

  function setDoorLamps(rightWarn, leftWarn, time) {
    const blink = Math.floor(time * 4) % 2 === 0;
    for (const dl of doorLamps) {
      const w = dl.side > 0 ? rightWarn : leftWarn;
      dl.mesh.material.color.setHex(w ? (blink ? 0xef4444 : 0x450a0a) : 0x334155);
    }
  }

  function setPanto(h) {
    pantos.forEach(p => p.setHeight(h));
  }

  function setLights(on, activeEnd = 0) {
    noses.forEach((n, idx) => {
      const isFront = idx === activeEnd;
      n.setLights(on && isFront, !isFront);
    });
  }

  function setWiper(phase) {
    noses.forEach(n => n.setWiper(phase));
  }

  function setDest(label) {
    noses.forEach(n => n.led.setText(label));
  }

  function setWrap(id) {
    if (!id || id === 'none') {
      wrapPanels.forEach(p => (p.visible = false));
      return;
    }
    const tex = makeWrapTexture(id);
    m.wrapMat.map = tex;
    m.wrapMat.needsUpdate = true;
    wrapPanels.forEach(p => (p.visible = true));
  }

  function headMatrix(activeEnd = 0) {
    const car = cars[activeEnd === 0 ? 0 : 3];
    car.group.updateMatrixWorld(true);
    return car.group.matrixWorld;
  }

  return {
    root,
    cars,
    noses,
    pantos,
    place,
    setDoors,
    setDoorLamps,
    setPanto,
    setLights,
    setWiper,
    setDest,
    setWrap,
    headMatrix,
  };
}
