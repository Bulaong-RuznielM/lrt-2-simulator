import * as THREE from 'three';
import { clamp } from '../core/util.js';

export const WHEEL_R = 0.425; // 850 mm new wheel diameter / 2
export const PANTO_BASE_Y = 4.10;

// Bolsterless bogie (2.3 m wheelbase, 1,435 mm standard gauge)
export function buildBogie2000(m) {
  const g = new THREE.Group();
  const axles = [];

  // Main H-frame side beams
  const beamGeo = new THREE.BoxGeometry(0.24, 0.28, 3.0);
  for (const side of [-1, 1]) {
    const b = new THREE.Mesh(beamGeo, m.darkMetal);
    b.position.set(side * 0.96, 0.46, 0);
    g.add(b);
    // Secondary diaphragm air spring
    const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.26, 14), m.rubber);
    spring.position.set(side * 0.96, 0.72, 0);
    g.add(spring);
  }
  const bolster = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 0.56), m.darkMetal);
  bolster.position.set(0, 0.58, 0);
  g.add(bolster);

  // Two powered wheelsets at z = ±1.15 m (2.3 m wheelbase)
  const wheelGeo = new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, 0.13, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const axleGeo = new THREE.CylinderGeometry(0.09, 0.09, 1.9, 10);
  axleGeo.rotateZ(Math.PI / 2);
  const flangeGeo = new THREE.CylinderGeometry(WHEEL_R + 0.03, WHEEL_R + 0.03, 0.035, 18);
  flangeGeo.rotateZ(Math.PI / 2);

  for (const zOff of [-1.15, 1.15]) {
    const ax = new THREE.Group();
    ax.position.set(0, WHEEL_R, zOff);
    ax.add(new THREE.Mesh(axleGeo, m.darkMetal));
    for (const side of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo, m.railSteel);
      w.position.set(side * 0.76, 0, 0);
      ax.add(w);
      const fl = new THREE.Mesh(flangeGeo, m.accentMetal);
      fl.position.set(side * 0.69, 0, 0);
      ax.add(fl);
    }
    // Traction motor + WN drive housing
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.65, 10), m.darkMetal);
    motor.rotation.z = Math.PI / 2;
    motor.position.set(0, 0.44, zOff * 0.78);
    g.add(motor);

    g.add(ax);
    axles.push(ax);
  }
  return { group: g, axles };
}

// Carrier 72FB-400X roof-mounted HVAC pod (2 per car, 8 per trainset)
export function buildHvacPod(m) {
  const g = new THREE.Group();
  const housing = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.42, 3.45), m.accentMetal);
  housing.position.set(0, 0.21, 0);
  housing.castShadow = true;
  g.add(housing);
  // Twin condenser fan grilles
  const grilleGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16);
  for (const z of [-0.88, 0.88]) {
    const gr = new THREE.Mesh(grilleGeo, m.darkMetal);
    gr.position.set(0, 0.42, z);
    g.add(gr);
  }
  return g;
}

// Underframe VVVF inverter, SIV, and air reservoir cabinets
export function buildUnderframe(m, isMotor = true) {
  const g = new THREE.Group();
  const specs = isMotor
    ? [[-0.95, 0.65, -4.2, 2.8], [0.95, 0.65, -4.2, 2.6], [-0.88, 0.62, 0.0, 3.8], [0.88, 0.62, 0.0, 3.6], [0, 0.58, 4.2, 2.4]]
    : [[-0.92, 0.62, -3.5, 2.4], [0.92, 0.62, 3.5, 2.4], [0, 0.58, 0, 2.8]];
  for (const [x, h, z, l] of specs) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.12, h, l), m.darkMetal);
    box.position.set(x, 0.72, z);
    g.add(box);
  }
  return g;
}

// Single-arm pantograph (mounted ONLY on intermediate cars M1 and M2)
export function buildPantograph(m) {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 1.4), m.darkMetal);
  base.position.set(0, 0.07, 0);
  g.add(base);

  // Ceramic insulators
  const insGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.16, 10);
  for (const [ix, iz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
    const ins = new THREE.Mesh(insGeo, m.accentMetal);
    ins.position.set(ix, 0.08, iz);
    g.add(ins);
  }

  const lower = new THREE.Group();
  lower.position.set(0, 0.16, -0.35);
  const lowBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.35, 0.09), m.accentMetal);
  lowBar.position.set(0, 0.675, 0);
  lower.add(lowBar);
  g.add(lower);

  const upper = new THREE.Group();
  upper.position.set(0, 1.35, 0);
  const upBar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.25, 0.07), m.accentMetal);
  upBar.position.set(0, 0.625, 0);
  upper.add(upBar);
  lower.add(upper);

  const head = new THREE.Group();
  head.position.set(0, 1.25, 0);
  const pan = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.06, 0.18), m.darkMetal);
  head.add(pan);
  const carbon = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.04, 0.12), m.rubber);
  carbon.position.set(0, 0.05, 0);
  head.add(carbon);
  upper.add(head);

  function setHeight(h) {
    const k = clamp(h, 0, 1);
    const tilt = 1.42 - k * 0.92; // Lowered flat -> raised cleanly to 5.18 m contact wire
    lower.rotation.x = tilt;
    upper.rotation.x = -2 * tilt;
    head.rotation.x = tilt;
  }
  setHeight(1);

  return { group: g, setHeight };
}
