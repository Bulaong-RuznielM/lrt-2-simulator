import * as THREE from 'three';
import { drawDriverScreen, drawTrainScreen } from './screens.js';

export const CAB_EYE = [0, 2.58, -0.28];
export const CAB_WINDOWS = [
  [[-1.36, 2.28, -1.55], [1.36, 2.28, -1.55], [1.36, 3.45, -1.55], [-1.36, 3.45, -1.55]],
];

/**
 * Interactive 3D Driver's Cab for the LRTA 2000 Class EMU.
 * Runs in its own dedicated scene/camera (near 0.03, far 20) to eliminate depth fighting
 * and enable windowArea() scissor-rect world culling.
 */
export function buildCab2000(m) {
  const scene = new THREE.Scene();
  const hot = []; // Raycast interactive controls
  const reg = (mesh, id, tip) => {
    mesh.userData.ctl = id;
    mesh.userData.tip = tip;
    hot.push(mesh);
    return mesh;
  };

  // Dedicated cab lighting
  const hemi = new THREE.HemisphereLight(0xf1f5f9, 0x334155, 1.15);
  scene.add(hemi);
  const cabSun = new THREE.DirectionalLight(0xfff7ed, 1.6);
  cabSun.position.set(1.8, 3.2, 1.2);
  scene.add(cabSun);

  const darkShell = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.72, metalness: 0.15 });
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x262c38, roughness: 0.58, metalness: 0.25 });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.65 });

  // Outer frame pillars surrounding wide panoramic windscreen
  const leftP = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.3, 1.8), pillarMat);
  leftP.position.set(-1.46, 2.55, -0.78); scene.add(leftP);
  const rightP = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.3, 1.8), pillarMat);
  rightP.position.set(1.46, 2.55, -0.78); scene.add(rightP);
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.34, 1.85), darkShell);
  topBar.position.set(0, 3.56, -0.72); scene.add(topBar);
  const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.25, 0.06), pillarMat);
  centerMullion.position.set(0, 2.86, -1.52); scene.add(centerMullion);

  // Lower apron & floor
  const floor = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.1, 2.6), darkShell);
  floor.position.set(0, 1.22, -0.35); scene.add(floor);
  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(3.15, 1.04, 0.16), darkShell);
  frontWall.position.set(0, 1.76, -1.52); scene.add(frontWall);

  // Wrap-around ergonomic control console desk (sloped cleanly below screens)
  const desk = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.18, 0.72), deskMat);
  desk.position.set(0, 2.02, -1.16);
  desk.rotation.x = 0.2;
  scene.add(desk);

  const hood = new THREE.Mesh(new THREE.BoxGeometry(2.94, 0.22, 0.26), pillarMat);
  hood.position.set(0, 2.18, -1.44);
  scene.add(hood);

  // Dual 768x576 Dynamic Canvas Displays (ATP/ATO DMI + TMS Monitor) facing driver cleanly
  const makeScreen = (x) => {
    const c = document.createElement('canvas');
    c.width = 768; c.height = 576;
    const ctx = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.305, 0.04), pillarMat);
    bezel.position.set(x, 2.26, -1.24);
    bezel.rotation.x = -0.26;
    scene.add(bezel);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.37, 0.278),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    mesh.position.set(x, 2.26, -1.216);
    mesh.rotation.x = -0.26;
    scene.add(mesh);
    return { canvas: c, ctx, tex, mesh };
  };
  const dmi = makeScreen(-0.22);
  const tms = makeScreen(0.22);

  // Master Controller Lever (left traction desk, 13 notches)
  const leverBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.38), pillarMat);
  leverBase.position.set(-0.74, 2.16, -1.06);
  scene.add(leverBase);
  const leverPivot = new THREE.Group();
  leverPivot.position.set(-0.74, 2.18, -1.06);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8), m.accentMetal);
  shaft.position.set(0, 0.08, 0);
  leverPivot.add(shaft);
  const grip = reg(
    new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.045), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })),
    'lever', 'Master Controller (W / S)'
  );
  grip.position.set(0, 0.16, 0);
  leverPivot.add(grip);
  scene.add(leverPivot);

  // Reverser handle
  const revMesh = reg(
    new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.06, 0.09), m.accentMetal),
    'reverser', 'Reverser F / N / R (R)'
  );
  revMesh.position.set(-0.56, 2.19, -1.1);
  scene.add(revMesh);

  // ATO Start illuminated green button + Mode toggle
  const atoBtn = reg(
    new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.07), new THREE.MeshBasicMaterial({ color: 0x10b981 })),
    'ato', 'ATO Start (B)'
  );
  atoBtn.position.set(0.56, 2.15, -1.12);
  scene.add(atoBtn);

  const modeBtn = reg(
    new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.04, 0.07), new THREE.MeshBasicMaterial({ color: 0x7c3aed })),
    'mode', 'Driving Mode: Manual / ATP / ATO (M)'
  );
  modeBtn.position.set(0.68, 2.15, -1.12);
  scene.add(modeBtn);

  // Door Open/Close pushbuttons (Left & Right)
  const dL = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 12), new THREE.MeshBasicMaterial({ color: 0x2563eb })), 'doorL', 'Left Doors (A)');
  dL.position.set(0.56, 2.13, -1.01); scene.add(dL);
  const dR = reg(new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 12), new THREE.MeshBasicMaterial({ color: 0x2563eb })), 'doorR', 'Right Doors (D)');
  dR.position.set(0.68, 2.13, -1.01); scene.add(dR);

  // Emergency Brake Mushroom Button
  const ebBtn = reg(
    new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.035, 0.05, 16), new THREE.MeshBasicMaterial({ color: 0xef4444 })),
    'eb', 'Emergency Brake (Space)'
  );
  ebBtn.position.set(0.02, 2.14, -1.0);
  scene.add(ebBtn);

  // Right-side OCC TETRA radio handset
  const radio = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.24), pillarMat);
  radio.position.set(0.95, 2.16, -1.06);
  scene.add(radio);

  // Interior wiper blade synchronized with exterior nose wiper
  const wiperPivot = new THREE.Group();
  wiperPivot.position.set(-0.32, 2.26, -1.50);
  const wArm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.72, 0.02), m.rubber);
  wArm.position.set(0, 0.36, 0);
  wiperPivot.add(wArm);
  scene.add(wiperPivot);

  function update(st) {
    // Master controller lever tilt (0=EB forward, 12=P4 back)
    leverPivot.rotation.x = -0.45 + (st.notch / 12) * 0.9;
    wiperPivot.rotation.z = -0.58 + st.wiperPhase * 1.16;
    atoBtn.material.color.setHex(st.atoActive ? 0x34d399 : 0x065f46);

    drawDriverScreen(dmi.ctx, dmi.canvas.width, dmi.canvas.height, st);
    dmi.tex.needsUpdate = true;
    drawTrainScreen(tms.ctx, tms.canvas.width, tms.canvas.height, st);
    tms.tex.needsUpdate = true;
  }

  return { scene, hot, cabSun, hemi, update };
}
