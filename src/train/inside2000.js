import * as THREE from 'three';

/**
 * 3.20 m wide LRTA 2000 Class heavy-rail saloon interior.
 * Includes longitudinal fiberglass benches, handrails/overhead straps,
 * stainless keystone floor, dual ceiling LED strips, Courtesy Area / Green Zone,
 * and live PIDS (LED route strip + PARDS/TUBE LCD screens).
 */
export function buildInside2000(m, pids, { isFrontCar = false, isRearCar = false } = {}) {
  const g = new THREE.Group();
  const L = 22.8;
  const W = 2.98;
  const FLOOR_Y = 1.12;
  const CEIL_Y = 3.55;

  // Keystone non-slip floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.05, L), m.keystoneFloor);
  floor.position.set(0, FLOOR_Y, 0);
  floor.receiveShadow = true;
  g.add(floor);

  // Curved inner ceiling
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(W, 0.08, L), m.interiorCeiling);
  ceil.position.set(0, CEIL_Y, 0);
  g.add(ceil);

  // Twin longitudinal ceiling LED light strips
  const stripGeo = new THREE.BoxGeometry(0.18, 0.04, L - 1.2);
  for (const side of [-1, 1]) {
    const s = new THREE.Mesh(stripGeo, m.ledStrip);
    s.position.set(side * 0.72, CEIL_Y - 0.05, 0);
    g.add(s);
  }

  // Longitudinal fiberglass bench seats (1.9 m segments between the 5 doors)
  const benchZs = [-8.2, -4.1, 0, 4.1, 8.2];
  const seatGeo = new THREE.BoxGeometry(0.46, 0.09, 2.05);
  const backGeo = new THREE.BoxGeometry(0.08, 0.48, 2.05);
  const baseGeo = new THREE.BoxGeometry(0.42, 0.36, 1.95);

  for (const side of [-1, 1]) {
    for (let i = 0; i < benchZs.length; i++) {
      const z = benchZs[i];
      // Leave open Green Zone wheelchair / folding bike bay at rear car
      if (isRearCar && i === 4) continue;
      const isPriority = isFrontCar && i === 0;
      const mat = isPriority ? m.seatPriority : m.seatFiberglass;
      const seat = new THREE.Mesh(seatGeo, mat);
      seat.position.set(side * (W / 2 - 0.28), FLOOR_Y + 0.44, z);
      g.add(seat);
      const back = new THREE.Mesh(backGeo, mat);
      back.position.set(side * (W / 2 - 0.06), FLOOR_Y + 0.72, z);
      g.add(back);
      const base = new THREE.Mesh(baseGeo, m.accentMetal);
      base.position.set(side * (W / 2 - 0.27), FLOOR_Y + 0.22, z);
      g.add(base);
    }
  }

  // Vertical stanchion poles & overhead grab rails
  const poleGeo = new THREE.CylinderGeometry(0.022, 0.022, CEIL_Y - FLOOR_Y, 6);
  const railGeo = new THREE.CylinderGeometry(0.02, 0.02, L - 1.8, 6);
  railGeo.rotateX(Math.PI / 2);
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeo, m.accentMetal);
    rail.position.set(side * 0.66, FLOOR_Y + 1.96, 0);
    g.add(rail);
    for (const z of [-6.2, -2.0, 2.0, 6.2]) {
      const pole = new THREE.Mesh(poleGeo, m.accentMetal);
      pole.position.set(side * 0.66, (FLOOR_Y + CEIL_Y) * 0.5, z);
      g.add(pole);
    }
    // Center vestibule poles near doorways
    const strapGeo = new THREE.BoxGeometry(0.03, 0.26, 0.03);
    for (let z = -9.0; z <= 9.0; z += 1.5) {
      const st = new THREE.Mesh(strapGeo, m.purpleTrim);
      st.position.set(side * 0.66, FLOOR_Y + 1.82, z);
      g.add(st);
    }
  }

  // Working Overhead LED Route Map Strip above middle doors (both sides)
  const routeMat = new THREE.MeshBasicMaterial({ map: pids.routeTex });
  for (const side of [-1, 1]) {
    for (const z of [-2.05, 6.15]) {
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.22), routeMat);
      sign.position.set(side * (W / 2 - 0.03), FLOOR_Y + 2.08, z);
      sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      g.add(sign);
    }
  }

  // Working Ceiling PARDS / TUBE LCD Screens (2 double-sided monitors per car)
  const lcdMat = new THREE.MeshBasicMaterial({ map: pids.lcdTex });
  for (const z of [-4.6, 4.6]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.44, 0.08), m.darkMetal);
    box.position.set(0, CEIL_Y - 0.34, z);
    g.add(box);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.39), lcdMat);
    f.position.set(0, CEIL_Y - 0.34, z + 0.044);
    g.add(f);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.39), lcdMat);
    b.position.set(0, CEIL_Y - 0.34, z - 0.044);
    b.rotation.y = Math.PI;
    g.add(b);
  }

  // Open end bulkhead framing (1.5 m wide open gangway)
  const endWallMat = m.interiorWall;
  const sideEndGeo = new THREE.BoxGeometry(0.74, 2.4, 0.14);
  for (const zEnd of [-L / 2, L / 2]) {
    for (const side of [-1, 1]) {
      const ew = new THREE.Mesh(sideEndGeo, endWallMat);
      ew.position.set(side * 1.12, FLOOR_Y + 1.2, zEnd);
      g.add(ew);
    }
  }

  return g;
}
