import * as THREE from 'three';

/**
 * Working Saloon PIDS for LRTA 2000 Class:
 * 1) Overhead illuminated LED station-progress map above doors
 * 2) PARDS / TUBE ceiling LCD passenger information display
 */
export function makePids(stations) {
  // 1. Overhead LED route strip (1024 x 128)
  const routeC = document.createElement('canvas');
  routeC.width = 1024;
  routeC.height = 128;
  const rCtx = routeC.getContext('2d');
  const routeTex = new THREE.CanvasTexture(routeC);
  routeTex.colorSpace = THREE.SRGBColorSpace;

  // 2. Ceiling PARDS/TUBE LCD (512 x 256)
  const lcdC = document.createElement('canvas');
  lcdC.width = 512;
  lcdC.height = 256;
  const lCtx = lcdC.getContext('2d');
  const lcdTex = new THREE.CanvasTexture(lcdC);
  lcdTex.colorSpace = THREE.SRGBColorSpace;

  function draw({ currentIdx = 0, nextIdx = 1, dir = 1, doorSide = '', clock = '08:00', blink = true, kmh = 0, status = 'running' } = {}) {
    // Route Strip
    rCtx.fillStyle = '#0f172a';
    rCtx.fillRect(0, 0, routeC.width, routeC.height);
    rCtx.fillStyle = '#5b21b6';
    rCtx.fillRect(0, 0, routeC.width, 20);
    rCtx.fillStyle = '#fef3c7';
    rCtx.font = 'bold 12px Inter, sans-serif';
    rCtx.textAlign = 'left';
    rCtx.fillText('LRT LINE 2 · PURPLE LINE  ·  ' + (dir > 0 ? 'EASTBOUND → ANTIPOLO' : 'WESTBOUND → RECTO'), 14, 14);

    // Line bar
    const x0 = 38, x1 = routeC.width - 38;
    rCtx.strokeStyle = '#6d28d9';
    rCtx.lineWidth = 6;
    rCtx.beginPath();
    rCtx.moveTo(x0, 62);
    rCtx.lineTo(x1, 62);
    rCtx.stroke();

    const n = stations.length;
    for (let i = 0; i < n; i++) {
      const x = x0 + (i / (n - 1)) * (x1 - x0);
      const passed = dir > 0 ? i < currentIdx : i > currentIdx;
      const isCur = i === currentIdx;
      const isNext = i === nextIdx && !isCur;
      let col = '#64748b';
      if (isCur) col = '#22c55e';
      else if (isNext) col = blink ? '#f59e0b' : '#78350f';
      else if (passed) col = '#475569';
      else col = '#e2e8f0';

      rCtx.fillStyle = col;
      rCtx.beginPath();
      rCtx.arc(x, 62, isCur || isNext ? 9 : 6, 0, Math.PI * 2);
      rCtx.fill();
      rCtx.strokeStyle = '#0f172a';
      rCtx.lineWidth = 2;
      rCtx.stroke();

      rCtx.fillStyle = isCur || isNext ? '#ffffff' : '#cbd5e1';
      rCtx.font = (isCur || isNext ? 'bold ' : '') + '11px Inter, sans-serif';
      rCtx.textAlign = 'center';
      const short = stations[i].name.replace('Araneta Center–Cubao', 'Cubao').replace('Betty Go-Belmonte', 'B. Go').replace('Marikina–Pasig', 'Marikina');
      rCtx.fillText(short, x, i % 2 === 0 ? 92 : 112);
    }
    routeTex.needsUpdate = true;

    // Ceiling PARDS / TUBE LCD
    lCtx.fillStyle = '#0b1120';
    lCtx.fillRect(0, 0, lcdC.width, lcdC.height);
    lCtx.fillStyle = '#5b21b6';
    lCtx.fillRect(0, 0, lcdC.width, 46);
    lCtx.fillStyle = '#fbbf24';
    lCtx.fillRect(0, 46, lcdC.width, 5);

    lCtx.fillStyle = '#ffffff';
    lCtx.font = 'bold 20px Inter, sans-serif';
    lCtx.textAlign = 'left';
    lCtx.fillText('LRT-2  PARDS', 18, 30);
    lCtx.textAlign = 'right';
    lCtx.font = 'bold 18px "JetBrains Mono", monospace';
    lCtx.fillText(clock, lcdC.width - 18, 30);

    const stNext = stations[nextIdx] || stations[currentIdx];
    const stCur = stations[currentIdx];
    lCtx.textAlign = 'left';
    lCtx.fillStyle = '#94a3b8';
    lCtx.font = '600 14px Inter, sans-serif';
    lCtx.fillText(status === 'stopped' ? 'NOW AT / NASA ISTASYON' : 'NEXT STATION / SUSUNOD NA ISTASYON', 20, 82);

    lCtx.fillStyle = '#ffffff';
    lCtx.font = 'bold 34px Inter, sans-serif';
    const label = (status === 'stopped' ? stCur.name : stNext.name);
    lCtx.fillText(label, 20, 124);

    lCtx.fillStyle = '#c4b5fd';
    lCtx.font = '600 15px Inter, sans-serif';
    lCtx.fillText(`${(status === 'stopped' ? stCur.code : stNext.code)} · ${stNext.city}${stNext.level === 'underground' ? ' · UNDERGROUND' : stNext.platformType === 'island' ? ' · ISLAND PLATFORM' : ''}`, 20, 152);

    // Door side badge
    const sideText = doorSide === 'L' ? '◄ DOORS OPEN LEFT' : (doorSide === 'R' ? 'DOORS OPEN RIGHT ►' : `SPEED: ${Math.round(kmh)} km/h`);
    lCtx.fillStyle = doorSide ? '#059669' : '#1e293b';
    lCtx.fillRect(20, 180, 472, 52);
    lCtx.fillStyle = '#ffffff';
    lCtx.font = 'bold 24px Inter, sans-serif';
    lCtx.textAlign = 'center';
    lCtx.fillText(sideText, 256, 214);

    lcdTex.needsUpdate = true;
  }

  draw();
  return { routeTex, lcdTex, update: draw };
}
