import * as THREE from 'three';
import { canvasTex, noise2D, normalFrom, rng } from '../core/util.js';

export function makeMaterials() {
  // Brushed stainless steel (anisotropic horizontal streaks)
  const steelN = noise2D(256, 256, 8, 64, 11, 1);
  const stainlessTex = canvasTex(512, 256, (c, w, h) => {
    const img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const band = Math.sin(y * 0.45) * 6;
      for (let x = 0; x < w; x++) {
        const n = steelN[(y % 256) * 256 + (x % 256)];
        const v = Math.max(150, Math.min(238, Math.round(198 + (n - 0.5) * 32 + band)));
        const i = (y * w + x) * 4;
        img.data[i] = v - 2;
        img.data[i + 1] = v;
        img.data[i + 2] = v + 5;
        img.data[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  }, { repeat: [2, 1] });

  // Iconic Ube Purple geometric ethnic motif stripe (authentic LRTA 2000 class band)
  const ethnicTex = canvasTex(512, 96, (c, w, h) => {
    c.fillStyle = '#5B21B6';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#4C1D95';
    c.fillRect(0, 0, w, 10);
    c.fillRect(0, h - 10, w, 10);
    c.strokeStyle = '#E9D5FF';
    c.lineWidth = 3;
    for (let x = 0; x < w; x += 64) {
      c.beginPath();
      c.moveTo(x + 32, 16);
      c.lineTo(x + 56, h / 2);
      c.lineTo(x + 32, h - 16);
      c.lineTo(x + 8, h / 2);
      c.closePath();
      c.stroke();
      c.beginPath();
      c.moveTo(x + 32, 28);
      c.lineTo(x + 44, h / 2);
      c.lineTo(x + 32, h - 28);
      c.lineTo(x + 20, h / 2);
      c.closePath();
      c.stroke();
      c.fillStyle = '#F5B800';
      c.beginPath();
      c.arc(x + 32, h / 2, 4.5, 0, Math.PI * 2);
      c.fill();
    }
  }, { repeat: [3, 1] });

  // Concrete viaduct & AASHTO concrete textures
  const concN = noise2D(256, 256, 24, 24, 31);
  const concreteTex = canvasTex(256, 256, (c, w, h) => {
    const img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      const seam = (y % 64 < 2) ? -22 : 0;
      for (let x = 0; x < w; x++) {
        const n = concN[y * 256 + x];
        const v = Math.max(90, Math.min(220, Math.round(166 + (n - 0.5) * 42 + seam)));
        const i = (y * w + x) * 4;
        img.data[i] = v;
        img.data[i + 1] = v - 2;
        img.data[i + 2] = v - 5;
        img.data[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  });
  const concreteNorm = normalFrom(concN, 256, 256, 1.4);

  const aashtoTex = canvasTex(256, 256, (c, w, h) => {
    const img = c.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const n = concN[y * 256 + x];
        const v = Math.max(130, Math.min(235, Math.round(192 + (n - 0.5) * 28)));
        const i = (y * w + x) * 4;
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v + 4;
        img.data[i + 3] = 255;
      }
    }
    c.putImageData(img, 0, 0);
  });

  // Tunnel dark weathered concrete
  const tunnelTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#334155';
    c.fillRect(0, 0, w, h);
    const r = rng(99);
    for (let i = 0; i < 650; i++) {
      const shade = Math.round(42 + r() * 34);
      c.fillStyle = `rgb(${shade},${shade + 4},${shade + 9})`;
      c.fillRect(r() * w, r() * h, 4 + r() * 24, 3 + r() * 14);
    }
    c.strokeStyle = 'rgba(15,23,42,0.55)';
    c.lineWidth = 3;
    for (let x = 0; x < w; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = 0; y < h; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  }, { repeat: [2, 1] });

  // Tactile yellow paving strip
  const tactileTex = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#EAB308';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#CA8A04';
    for (let y = 12; y < h; y += 26) {
      for (let x = 12; x < w; x += 26) {
        c.beginPath();
        c.arc(x, y, 6.5, 0, Math.PI * 2);
        c.fill();
      }
    }
  }, { repeat: [12, 1] });

  // Station speckled light-grey tile
  const tileTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#D7DCE2';
    c.fillRect(0, 0, w, h);
    const r = rng(202);
    for (let i = 0; i < 1200; i++) {
      const v = Math.round(180 + r() * 55);
      c.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      c.fillRect(r() * w, r() * h, 2, 2);
    }
    c.strokeStyle = '#94A3B8';
    c.lineWidth = 2;
    for (let k = 0; k < 256; k += 64) {
      c.beginPath(); c.moveTo(k, 0); c.lineTo(k, h); c.stroke();
      c.beginPath(); c.moveTo(0, k); c.lineTo(w, k); c.stroke();
    }
  }, { repeat: [20, 2] });

  // Keystone non-slip saloon floor
  const keystoneTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#7C8798';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#525E6E';
    c.lineWidth = 3;
    for (let x = 0; x < w; x += 16) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke();
    }
    const r = rng(505);
    for (let i = 0; i < 800; i++) {
      c.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
      c.fillRect(r() * w, r() * h, 3, 2);
    }
  }, { repeat: [2, 12] });

  // Gravel ballast texture for depot
  const balTex = canvasTex(256, 256, (c, w, h) => {
    c.fillStyle = '#6B7280';
    c.fillRect(0, 0, w, h);
    const r = rng(777);
    for (let i = 0; i < 2400; i++) {
      const v = Math.round(70 + r() * 88);
      c.fillStyle = `rgb(${v},${v - 2},${v - 6})`;
      c.fillRect(r() * w, r() * h, 2 + r() * 5, 2 + r() * 4);
    }
  }, { repeat: [14, 28] });

  const shiny = [];
  const trackShiny = mat => { shiny.push(mat); return mat; };

  const stainless = trackShiny(new THREE.MeshPhysicalMaterial({
    map: stainlessTex,
    color: 0xe6eaf0,
    metalness: 0.78,
    roughness: 0.28,
    clearcoat: 0.25,
    clearcoatRoughness: 0.22,
  }));

  const purpleBand = trackShiny(new THREE.MeshPhysicalMaterial({
    map: ethnicTex,
    metalness: 0.15,
    roughness: 0.34,
    clearcoat: 0.55,
    clearcoatRoughness: 0.1,
  }));

  const mangoYellow = trackShiny(new THREE.MeshPhysicalMaterial({
    color: 0xf5b800,
    metalness: 0.08,
    roughness: 0.32,
    clearcoat: 0.55,
    clearcoatRoughness: 0.1,
  }));

  const maskBlack = new THREE.MeshPhysicalMaterial({
    color: 0x161922,
    metalness: 0.2,
    roughness: 0.32,
    clearcoat: 0.5,
  });

  const windowGlass = trackShiny(new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    metalness: 0.25,
    roughness: 0.08,
    transmission: 0,
    transparent: true,
    opacity: 0.62,
    clearcoat: 0.9,
  }));

  const windGlass = new THREE.MeshPhysicalMaterial({
    color: 0x0e1828,
    transparent: true,
    opacity: 0.34,
    roughness: 0.06,
    metalness: 0.1,
    side: THREE.DoubleSide,
  });

  const concreteViaduct = new THREE.MeshStandardMaterial({ map: concreteTex, normalMap: concreteNorm, roughness: 0.88, metalness: 0.04 });
  const aashtoConcrete = new THREE.MeshStandardMaterial({ map: aashtoTex, normalMap: concreteNorm, roughness: 0.84, metalness: 0.04 });
  const concretePier = new THREE.MeshStandardMaterial({ map: concreteTex, color: 0xcbd5e1, roughness: 0.9, metalness: 0.02 });
  const tunnelWall = new THREE.MeshStandardMaterial({ map: tunnelTex, roughness: 0.92, metalness: 0.05 });
  const trackSlab = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.92 });
  const ballastGround = new THREE.MeshStandardMaterial({ map: balTex, roughness: 0.96 });
  const walkway = new THREE.MeshStandardMaterial({ color: 0xd9a406, roughness: 0.78 });
  const sleeper = new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.9 });
  const railSteel = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.26 });
  const steelMast = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.42 });
  const wire = new THREE.MeshBasicMaterial({ color: 0x1f2937 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.55, roughness: 0.52 });
  const accentMetal = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.28 });
  const purpleTrim = new THREE.MeshStandardMaterial({ color: 0x5b21b6, roughness: 0.45, metalness: 0.15 });
  const stationRoof2003 = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.42, roughness: 0.46, side: THREE.DoubleSide });
  const stationRoof2021 = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.35, roughness: 0.36, side: THREE.DoubleSide });
  const stationTile = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.45, metalness: 0.05 });
  const tactile = new THREE.MeshStandardMaterial({ map: tactileTex, roughness: 0.65 });
  const keystoneFloor = new THREE.MeshStandardMaterial({ map: keystoneTex, roughness: 0.78 });
  const seatFiberglass = new THREE.MeshStandardMaterial({ color: 0x6d28d9, roughness: 0.42, metalness: 0.08 });
  const seatPriority = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.42, metalness: 0.08 });
  const interiorWall = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });
  const interiorCeiling = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
  const ledStrip = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const ledCool = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
  const lampGlow = new THREE.MeshBasicMaterial({ color: 0xfff7ed });
  const buildingGlass = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.22 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92 });
  const doorRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const doorAmber = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
  const wrapMat = trackShiny(new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.36,
    metalness: 0.08,
    clearcoat: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -4,
  }));

  return {
    shiny,
    stainless,
    purpleBand,
    mangoYellow,
    maskBlack,
    windowGlass,
    windGlass,
    concreteViaduct,
    aashtoConcrete,
    concretePier,
    tunnelWall,
    trackSlab,
    ballastGround,
    walkway,
    sleeper,
    railSteel,
    steelMast,
    wire,
    darkMetal,
    accentMetal,
    purpleTrim,
    stationRoof2003,
    stationRoof2021,
    stationTile,
    tactile,
    keystoneFloor,
    seatFiberglass,
    seatPriority,
    interiorWall,
    interiorCeiling,
    ledStrip,
    ledCool,
    lampGlow,
    buildingGlass,
    rubber,
    doorRed,
    doorAmber,
    wrapMat,
    ethnicTex,
    stainlessTex,
    concreteTex,
  };
}
