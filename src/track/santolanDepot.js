import * as THREE from 'three';

/**
 * Santolan Depot & Operations Control Center (OCC) along Marcos Highway.
 * Built beside PL11 Santolan with 24-train stabling yard capacity, maintenance
 * workshop shed with portal cutouts, floodlight masts, and parked 2000-class silhouettes.
 */
export function buildSantolanDepot(world, track, m) {
  const g = new THREE.Group();
  g.name = 'santolan-depot';
  world.add(g);

  const santolan = track.stations[10]; // PL11
  const sp = track.at(santolan.s, 0);
  const yaw = Math.atan2(sp.t[0], sp.t[2]);

  // Anchor depot south of Santolan station along Marcos Hwy / Pasig boundary
  const origin = new THREE.Group();
  origin.position.set(sp.p[0] + sp.r[0] * 115, 0.25, sp.p[2] + sp.r[2] * 115);
  origin.rotation.y = yaw;
  g.add(origin);

  // Gravel yard apron (260 m × 115 m)
  const yardSlab = new THREE.Mesh(new THREE.BoxGeometry(118, 0.5, 290), m.ballastGround);
  yardSlab.position.set(0, 0, 0);
  yardSlab.receiveShadow = true;
  origin.add(yardSlab);

  // Perimeter security fence wall
  const fenceGeo = new THREE.BoxGeometry(1.0, 2.8, 290);
  const fL = new THREE.Mesh(fenceGeo, m.concretePier); fL.position.set(-59, 1.4, 0); origin.add(fL);
  const fR = new THREE.Mesh(fenceGeo, m.concretePier); fR.position.set(59, 1.4, 0); origin.add(fR);

  // 12 stabling tracks × 2 four-car slots = 24-train yard capacity
  const railGeo = new THREE.BoxGeometry(0.14, 0.14, 240);
  const parkedCarGeo = new THREE.BoxGeometry(3.2, 3.0, 23.0);
  for (let t = 0; t < 12; t++) {
    const x = -46 + t * 8.2;
    const r1 = new THREE.Mesh(railGeo, m.railSteel); r1.position.set(x - 0.72, 0.32, 0); origin.add(r1);
    const r2 = new THREE.Mesh(railGeo, m.railSteel); r2.position.set(x + 0.72, 0.32, 0); origin.add(r2);

    // Park 6 static inactive 2000-class trainsets (representing parts/stored fleet)
    if (t === 1 || t === 3 || t === 5 || t === 7 || t === 9 || t === 10) {
      const zOff = (t % 2 === 0 ? -42 : 34);
      for (let c = 0; c < 4; c++) {
        const car = new THREE.Mesh(parkedCarGeo, m.stainless);
        car.position.set(x, 2.45, zOff + c * 23.5 - 35);
        car.castShadow = true;
        origin.add(car);
        const stripeP = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.42, 23.0), m.purpleBand);
        stripeP.position.set(x, 1.75, zOff + c * 23.5 - 35);
        origin.add(stripeP);
        const stripeY = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.28, 23.0), m.mangoYellow);
        stripeY.position.set(x, 3.45, zOff + c * 23.5 - 35);
        origin.add(stripeY);
      }
    }
  }

  // Maintenance Workshop Shed with portal bay openings
  const shed = new THREE.Group();
  shed.position.set(0, 0.25, -72);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(82, 0.9, 98), m.stationRoof2003);
  roof.position.set(0, 10.8, 0);
  roof.castShadow = true;
  shed.add(roof);
  const backW = new THREE.Mesh(new THREE.BoxGeometry(82, 10.8, 0.8), m.concretePier);
  backW.position.set(0, 5.4, -48.6);
  shed.add(backW);
  const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 10.8, 98), m.concretePier);
  sideL.position.set(-40.6, 5.4, 0);
  shed.add(sideL);
  const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 10.8, 98), m.concretePier);
  sideR.position.set(40.6, 5.4, 0);
  shed.add(sideR);
  // Purple depot header fascia
  const banner = new THREE.Mesh(new THREE.BoxGeometry(82.6, 2.0, 0.6), m.purpleTrim);
  banner.position.set(0, 9.8, 49.0);
  shed.add(banner);
  origin.add(shed);

  // Operations Control Center (OCC) Administration Building
  const occ = new THREE.Group();
  occ.position.set(46, 0.25, 76);
  const body = new THREE.Mesh(new THREE.BoxGeometry(22, 18, 46), m.buildingGlass);
  body.position.set(0, 9, 0);
  body.castShadow = true;
  occ.add(body);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(23.2, 2.4, 47.2), m.purpleTrim);
  cap.position.set(0, 18.2, 0);
  occ.add(cap);
  origin.add(occ);

  // Elevated access ramp linking Santolan East Double Lead down toward depot apron
  const rampGeo = new THREE.BoxGeometry(8.5, 1.4, 155);
  const ramp = new THREE.Mesh(rampGeo, m.concreteViaduct);
  ramp.position.set(sp.p[0] + sp.t[0] * 140 + sp.r[0] * 55, 6.2, sp.p[2] + sp.t[2] * 140 + sp.r[2] * 55);
  ramp.rotation.y = yaw + 0.62;
  ramp.rotation.x = 0.068;
  g.add(ramp);

  // High-mast yard floodlights
  const mastGeo = new THREE.CylinderGeometry(0.18, 0.26, 20, 6);
  const headGeo = new THREE.BoxGeometry(2.6, 0.55, 1.1);
  for (const [mx, mz] of [[-52, -100], [52, -100], [-52, 0], [52, 0], [-52, 100], [52, 100]]) {
    const mast = new THREE.Mesh(mastGeo, m.steelMast);
    mast.position.set(mx, 10, mz);
    origin.add(mast);
    const head = new THREE.Mesh(headGeo, m.lampGlow);
    head.position.set(mx, 20.1, mz);
    origin.add(head);
  }

  return { group: g, origin };
}
