const NOTCHES = ['EB', 'B7', 'B6', 'B5', 'B4', 'B3', 'B2', 'B1', 'N', 'P1', 'P2', 'P3', 'P4'];

// Left 768x576 Siemens TBS100 ATP/ATO Driver Machine Interface (DMI)
export function drawDriverScreen(ctx, w, h, st) {
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, w, h);

  if (!st.power) {
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 28px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ATP / ATO DISPLAY OFF', w / 2, h / 2);
    return;
  }

  // Header strip
  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(0, 0, w, 58);
  ctx.fillStyle = '#7c3aed';
  ctx.fillRect(0, 58, w, 4);

  const modeColors = { manual: '#64748b', atp: '#f59e0b', ato: '#10b981' };
  const modeNames = { manual: 'MANUAL ADVISORY', atp: 'ATP PROTECTED', ato: st.atoActive ? 'ATO GoA 2 ACTIVE' : 'ATO STANDBY' };
  ctx.fillStyle = modeColors[st.mode] || '#64748b';
  ctx.fillRect(18, 12, 232, 34);
  ctx.fillStyle = '#020617';
  ctx.font = 'bold 18px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(modeNames[st.mode], 134, 35);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(st.clock || '08:00', w - 22, 37);

  // Main circular speedometer
  const cx = 250, cy = 300, r = 165;
  const startA = Math.PI * 0.78;
  const endA = Math.PI * 2.22;
  const toA = v => startA + (Math.min(100, Math.max(0, v)) / 100) * (endA - startA);

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA, endA);
  ctx.stroke();

  // ATP limit arc (green)
  ctx.strokeStyle = '#22c55e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 14, startA, toA(st.limitKmh));
  ctx.stroke();

  // Overspeed / target marker arc (amber/red)
  if (st.targetKmh < st.limitKmh) {
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 14, startA, toA(st.targetKmh));
    ctx.stroke();
  }

  // Current speed arc
  ctx.strokeStyle = st.overspeed ? '#ef4444' : '#38bdf8';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startA, toA(st.kmh));
  ctx.stroke();

  // Ticks
  ctx.strokeStyle = '#cbd5e1';
  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (let v = 0; v <= 100; v += 20) {
    const a = toA(v);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 22), cy + Math.sin(a) * (r - 22));
    ctx.lineTo(cx + Math.cos(a) * (r + 2), cy + Math.sin(a) * (r + 2));
    ctx.stroke();
    ctx.fillText(String(v), cx + Math.cos(a) * (r - 42), cy + Math.sin(a) * (r - 42) + 7);
  }

  // Digital speed readout
  ctx.fillStyle = st.overspeed ? '#f87171' : '#ffffff';
  ctx.font = 'bold 88px "JetBrains Mono", monospace';
  ctx.fillText(String(Math.round(st.kmh)), cx, cy + 16);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 20px Inter, sans-serif';
  ctx.fillText('km/h', cx, cy + 54);
  ctx.fillStyle = '#a78bfa';
  ctx.font = 'bold 17px Inter, sans-serif';
  ctx.fillText(`LIMIT ${Math.round(st.limitKmh)}  ·  NOTCH ${NOTCHES[st.notch] || 'N'}`, cx, cy + 124);

  // Right side: Target distance log bar + Next station + Tunnel/Switch status
  const bx = 490, by = 115, bw = 42, bh = 300;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(bx, by, bw, bh);
  const logFrac = Math.min(1, Math.max(0, Math.log10(Math.max(1, st.distToStop)) / 3));
  ctx.fillStyle = st.distToStop < 80 ? '#f59e0b' : '#22c55e';
  ctx.fillRect(bx, by + bh * (1 - logFrac), bw, bh * logFrac);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 18px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DIST', bx + bw / 2, by - 14);
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(`${Math.max(0, Math.round(st.distToStop))}m`, bx + bw / 2, by + bh + 28);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 16px Inter, sans-serif';
  ctx.fillText('NEXT STOP', 562, 130);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px Inter, sans-serif';
  ctx.fillText(st.nextName || '—', 562, 166);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 17px Inter, sans-serif';
  ctx.fillText(st.nextMeta || '', 562, 196);

  // Tunnel badge
  if (st.inTunnel > 0.1) {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(562, 224, 184, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px Inter, sans-serif';
    ctx.fillText('UNDERGROUND BOX', 576, 247);
  }

  // Next switch status
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 15px Inter, sans-serif';
  ctx.fillText('SWITCH AHEAD', 562, 296);
  ctx.fillStyle = st.switchLabel ? '#38bdf8' : '#475569';
  ctx.font = 'bold 18px Inter, sans-serif';
  ctx.fillText(st.switchLabel || 'CLEAR MAIN', 562, 324);

  // Footer status/alarm bar
  ctx.fillStyle = st.alarm ? '#7f1d1d' : '#0f172a';
  ctx.fillRect(0, h - 66, w, 66);
  ctx.fillStyle = st.alarm ? '#fecaca' : '#c4b5fd';
  ctx.font = 'bold 24px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(st.alarm || `SIEMENS TBS100 · ${st.doorsOpen ? 'DOORS OPEN' : 'ALL DOORS LOCKED'}`, w / 2, h - 25);
}

// Right 768x576 TMS Consist & Electrical Monitor
export function drawTrainScreen(ctx, w, h, st) {
  ctx.fillStyle = '#020617';
  ctx.fillRect(0, 0, w, h);

  if (!st.power) {
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 28px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TMS MONITOR OFF', w / 2, h / 2);
    return;
  }

  ctx.fillStyle = '#3b0764';
  ctx.fillRect(0, 0, w, 58);
  ctx.fillStyle = '#f5b800';
  ctx.fillRect(0, 58, w, 4);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LRTA 2000 CLASS · TMS MONITOR', 22, 37);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fde68a';
  ctx.fillText((st.inverter || 'toshiba').toUpperCase() + ' VVVF', w - 22, 37);

  // 4-car consist diagram: Mc1 - M1 - M2 - Mc2
  const labels = ['Mc1 2001', 'M1 2002', 'M2 2003', 'Mc2 2004'];
  const capPerCar = [392, 422, 422, 392];
  for (let i = 0; i < 4; i++) {
    const x = 36 + i * 176;
    const y = 110;
    const cw = 160;
    const ch = 110;
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = i === 0 || i === 3 ? '#f5b800' : '#7c3aed';
    ctx.lineWidth = 3;
    ctx.fillRect(x, y, cw, ch);
    ctx.strokeRect(x, y, cw, ch);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(labels[i], x + cw / 2, y + 32);

    // Pantograph icon on M1 & M2
    if (i === 1 || i === 2) {
      ctx.fillStyle = st.panto > 0.9 ? '#22c55e' : '#f59e0b';
      ctx.font = 'bold 14px Inter, sans-serif';
      ctx.fillText(st.panto > 0.9 ? 'PANTO ▲ UP' : 'PANTO ▼ DOWN', x + cw / 2, y - 12);
    }

    // Load bar
    const loadCount = Math.round((st.aboard / 1628) * capPerCar[i]);
    const frac = Math.min(1, loadCount / capPerCar[i]);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x + 14, y + 54, cw - 28, 22);
    ctx.fillStyle = frac > 0.85 ? '#ef4444' : '#a78bfa';
    ctx.fillRect(x + 14, y + 54, (cw - 28) * frac, 22);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px "JetBrains Mono", monospace';
    ctx.fillText(`${loadCount}/${capPerCar[i]}`, x + cw / 2, y + 96);
  }

  // Voltage & Effort telemetry panels
  const volt = st.panto > 0.9 ? Math.round(1500 - st.effort * 38) : 0;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(36, 265, 336, 155);
  ctx.fillRect(396, 265, 336, 155);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 16px Inter, sans-serif';
  ctx.fillText('CATENARY LINE VOLTAGE', 58, 300);
  ctx.fillStyle = volt > 1200 ? '#22c55e' : '#ef4444';
  ctx.font = 'bold 54px "JetBrains Mono", monospace';
  ctx.fillText(`${volt} V`, 58, 368);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px Inter, sans-serif';
  ctx.fillText('1,500 V DC NOMINAL', 58, 400);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 16px Inter, sans-serif';
  ctx.fillText('TRACTION / REGEN EFFORT', 418, 300);
  ctx.fillStyle = st.effort >= 0 ? '#38bdf8' : '#fbbf24';
  ctx.font = 'bold 54px "JetBrains Mono", monospace';
  ctx.fillText(`${st.effort >= 0 ? '+' : ''}${Math.round(st.effort * 100 / 1.3)}%`, 418, 368);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px Inter, sans-serif';
  ctx.fillText(`TOTAL LOAD: ${st.aboard} PASSENGERS`, 418, 400);

  // Bottom status row
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(36, 452, 696, 86);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    `DIR:${st.dir > 0 ? 'F' : (st.dir < 0 ? 'R' : 'N')}   DOORS:${st.doorL > 0.1 ? 'L' : ''}${st.doorR > 0.1 ? 'R' : (!st.doorL && !st.doorR ? 'CLOSED' : '')}   HEAD:${st.headlights ? 'ON' : 'OFF'}   WIPER:${st.wiper}   HVAC:22°C`,
    w / 2, 502
  );
}
