import * as THREE from 'three';
import { canvasTex } from '../core/util.js';

// Build 5x7 dot-matrix amber LED destination sign texture for LRTA 2000 class
export function makeLedSign(text = 'ANTIPOLO') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  function draw(label) {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, c.width, c.height);
    // Subtle dark LED grid background
    ctx.fillStyle = '#1c1917';
    for (let y = 10; y < c.height - 6; y += 8) {
      for (let x = 10; x < c.width - 6; x += 8) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = '#f59e0b';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10;
    ctx.font = 'bold 50px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label.toUpperCase(), c.width / 2, c.height / 2 + 2);
    ctx.shadowBlur = 0;
    tex.needsUpdate = true;
  }
  draw(text);
  return { texture: tex, setText: draw };
}

/**
 * Korail-family rounded front end cab (resembling Korail Class 311000 / LRTA 2000 class).
 * Mounted at the forward end (+Z or -Z depending on orientation; local forward is -Z).
 */
export function buildNose2000(m, { carNum = '2001', dest = 'ANTIPOLO' } = {}) {
  const g = new THREE.Group();
  const W = 3.2;

  // Rounded nose shell constructed with beveled extrude cross-section
  const shape = new THREE.Shape();
  shape.moveTo(-W / 2, 1.05);
  shape.lineTo(-W / 2, 3.58);
  shape.quadraticCurveTo(-W / 2, 4.02, -W / 2 + 0.45, 4.05);
  shape.lineTo(W / 2 - 0.45, 4.05);
  shape.quadraticCurveTo(W / 2, 4.02, W / 2, 3.58);
  shape.lineTo(W / 2, 1.05);
  shape.quadraticCurveTo(W / 2, 0.96, W / 2 - 0.25, 0.96);
  shape.lineTo(-W / 2 + 0.25, 0.96);
  shape.quadraticCurveTo(-W / 2, 0.96, -W / 2, 1.05);

  const noseGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.72,
    bevelEnabled: true,
    bevelThickness: 0.24,
    bevelSize: 0.08,
    bevelSegments: 5,
    curveSegments: 10,
  });
  const nose = new THREE.Mesh(noseGeo, m.stainless);
  nose.position.set(0, 0, -0.78);
  nose.castShadow = true;
  nose.receiveShadow = true;
  g.add(nose);

  // Recessed black windscreen mask
  const mask = new THREE.Mesh(new THREE.BoxGeometry(2.74, 1.62, 0.14), m.maskBlack);
  mask.position.set(0, 2.86, -1.01);
  g.add(mask);

  // Curved front windscreen glass
  const ws = new THREE.Mesh(new THREE.BoxGeometry(2.56, 1.12, 0.06), m.windGlass);
  ws.position.set(0, 2.74, -1.07);
  g.add(ws);

  // Center pillar mullion dividing cab glass
  const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.16, 0.08), m.maskBlack);
  mullion.position.set(0, 2.74, -1.07);
  g.add(mullion);

  // Amber dot-matrix LED destination sign above windscreen
  const led = makeLedSign(dest);
  const ledMat = new THREE.MeshBasicMaterial({ map: led.texture });
  const ledMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.31), ledMat);
  ledMesh.position.set(0, 3.47, -1.09);
  ledMesh.rotation.y = Math.PI;
  g.add(ledMesh);

  // Signature Mango Yellow swept front band
  const yellowBar = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.26, 0.16), m.mangoYellow);
  yellowBar.position.set(0, 1.88, -0.99);
  g.add(yellowBar);

  // Signature Ube Purple lower front band
  const purpleBar = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.24, 0.16), m.purpleTrim);
  purpleBar.position.set(0, 1.44, -0.99);
  g.add(purpleBar);

  // Fleet car number plaque on mask corner
  const numTex = canvasTex(256, 64, (c, w, h) => {
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#F8FAFC';
    c.font = 'bold 42px Inter, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(carNum, w / 2, h / 2);
  });
  const numMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.16), new THREE.MeshBasicMaterial({ map: numTex, transparent: true }));
  numMesh.position.set(0.95, 2.09, -1.09);
  numMesh.rotation.y = Math.PI;
  g.add(numMesh);

  // Dual headlight / taillight round clusters
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0x991b1b });
  const lampHeads = [];
  const lampTails = [];
  for (const side of [-1, 1]) {
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.26, 0.1), m.darkMetal);
    bezel.position.set(side * 1.08, 1.45, -1.05);
    g.add(bezel);
    const hl = new THREE.Mesh(new THREE.CircleGeometry(0.095, 14), headMat.clone());
    hl.position.set(side * 1.2, 1.45, -1.11);
    hl.rotation.y = Math.PI;
    g.add(hl);
    lampHeads.push(hl);

    const tl = new THREE.Mesh(new THREE.CircleGeometry(0.075, 12), tailMat.clone());
    tl.position.set(side * 0.96, 1.45, -1.11);
    tl.rotation.y = Math.PI;
    g.add(tl);
    lampTails.push(tl);
  }

  // Shibata close-contact coupler + anti-climber ribs
  const anticlimber = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.16, 0.18), m.darkMetal);
  anticlimber.position.set(0, 1.02, -1.06);
  g.add(anticlimber);

  const coupler = new THREE.Group();
  const cBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.65), m.darkMetal);
  cBar.position.set(0, 0.72, -1.1);
  coupler.add(cBar);
  const cHead = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.38, 0.22), m.accentMetal);
  cHead.position.set(0, 0.72, -1.42);
  coupler.add(cHead);
  g.add(coupler);

  // Exterior wiper blade resting on windscreen
  const wiperPivot = new THREE.Group();
  wiperPivot.position.set(-0.35, 2.22, -1.11);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.78, 0.03), m.rubber);
  arm.position.set(0, 0.39, 0);
  wiperPivot.add(arm);
  g.add(wiperPivot);

  return {
    group: g,
    led,
    wiperPivot,
    setLights(headOn, tailOn) {
      lampHeads.forEach(l => l.material.color.setHex(headOn ? 0xfff8dc : 0x334155));
      lampTails.forEach(l => l.material.color.setHex(tailOn ? 0xff2222 : 0x450a0a));
    },
    setWiper(phase) {
      wiperPivot.rotation.z = -0.58 + phase * 1.16;
    },
  };
}
