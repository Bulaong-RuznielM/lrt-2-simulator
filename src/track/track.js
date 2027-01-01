import { clamp, lerp, smoothstep } from '../core/util.js';

// Mid-corridor equirectangular projection anchored at Cubao / Aurora Blvd
export const LAT0 = 14.6180;
export const LON0 = 121.0530;
export const M_PER_DEG = 111195;
export const KX = Math.cos((LAT0 * Math.PI) / 180);

export const RAIL_Y = 12.0;     // Nominal elevated railhead height (m)
export const TRACK_GAP = 4.3;   // Center-to-center spacing for 3.20 m heavy-rail cars
export const HALF_GAUGE = 0.7175; // 1,435 mm standard gauge / 2
export const PLATFORM_H = 1.10; // LRTA 2000 class floor/platform height (m)

export function project(lat, lon) {
  return [
    (lon - LON0) * M_PER_DEG * KX,
    -(lat - LAT0) * M_PER_DEG,
  ];
}

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    (2 * p1) +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function resamplePolyline(pts, step = 4) {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const total = cum[cum.length - 1];
  const out = [];
  let idx = 0;
  for (let d = 0; d <= total; d += step) {
    while (idx < cum.length - 2 && cum[idx + 1] < d) idx++;
    const seg = Math.max(1e-6, cum[idx + 1] - cum[idx]);
    const t = clamp((d - cum[idx]) / seg, 0, 1);
    out.push([lerp(pts[idx][0], pts[idx + 1][0], t), lerp(pts[idx][1], pts[idx + 1][1], t)]);
  }
  return out;
}

function smoothPts(pts, passes = 3, win = 7) {
  let cur = pts.map(p => [p[0], p[1]]);
  for (let k = 0; k < passes; k++) {
    const next = cur.map(p => [p[0], p[1]]);
    const h = win >> 1;
    for (let i = 1; i < cur.length - 1; i++) {
      let sx = 0, sz = 0, cnt = 0;
      for (let j = -h; j <= h; j++) {
        const idx = clamp(i + j, 0, cur.length - 1);
        sx += cur[idx][0];
        sz += cur[idx][1];
        cnt++;
      }
      next[i] = [sx / cnt, sz / cnt];
    }
    cur = next;
  }
  return cur;
}

export async function loadTrack() {
  const res = await fetch(new URL('../../data/stations-lrt2.json', import.meta.url));
  const raw = await res.json();

  // Build dense spline through the R-6 waypoints
  const wp = raw.waypoints.map(([lat, lon]) => project(lat, lon));
  const dense = [];
  for (let i = 0; i < wp.length - 1; i++) {
    const p0 = wp[Math.max(0, i - 1)];
    const p1 = wp[i];
    const p2 = wp[i + 1];
    const p3 = wp[Math.min(wp.length - 1, i + 2)];
    const steps = 28;
    for (let j = 0; j < steps; j++) {
      const t = j / steps;
      dense.push([
        catmullRom(p0[0], p1[0], p2[0], p3[0], t),
        catmullRom(p0[1], p1[1], p2[1], p3[1], t),
      ]);
    }
  }
  dense.push(wp[wp.length - 1]);

  const STEP = 4;
  let pts = smoothPts(resamplePolyline(dense, STEP), 3, 7);
  pts = smoothPts(resamplePolyline(pts, STEP), 2, 5);

  const n = pts.length;
  const xs = new Float32Array(n);
  const zs = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    xs[i] = pts[i][0];
    zs[i] = pts[i][1];
  }

  // Locate each station's arc-length index s along the spline
  const findNearestIdx = (lat, lon) => {
    const [px, pz] = project(lat, lon);
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < n; i++) {
      const d = (xs[i] - px) ** 2 + (zs[i] - pz) ** 2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };

  const rectoIdx = findNearestIdx(raw.stations[0].lat, raw.stations[0].lon);
  const s0 = rectoIdx * STEP; // s = 0 at PL01 Recto center
  const start = -s0;
  const end = (n - 1) * STEP - s0;

  const stations = raw.stations.map(st => {
    const idx = findNearestIdx(st.lat, st.lon);
    return {
      ...st,
      s: idx * STEP - s0,
      wx: xs[idx],
      wz: zs[idx],
    };
  });

  // Reference stations for key structural zones
  const stAnonas = stations[8];      // PL09
  const stKatipunan = stations[9];   // PL10 (underground)
  const stSantolan = stations[10];   // PL11 (island platform)
  const stMarikina = stations[11];   // PL12 (2021 east ext)
  const stAntipolo = stations[12];   // PL13 (45 m ASL peak)

  // Key structural boundaries (chainage s from Recto = 0)
  const tunnel = {
    westRampStart: stAnonas.s + 260,
    westPortal: stKatipunan.s - 310,
    stationWest: stKatipunan.s - 72,
    stationEast: stKatipunan.s + 72,
    eastPortal: stKatipunan.s + 310,
    eastRampEnd: stKatipunan.s + 820,
    floorY: -10.0,
  };
  const eastExtStart = stSantolan.s + 360; // Transition from 2003 box girder to 2021 AASHTO girder
  const islandZone = {
    start: stSantolan.s - 180,
    end: stSantolan.s + 180,
    extraHalfGap: 3.4, // Extra track separation around Santolan's central island platform
  };

  // Build smooth vertical elevation profile H(s)
  const ys = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const s = i * STEP - s0;
    let y = RAIL_Y;
    // Gentle rise from Recto to Cubao / Anonas (12 -> 14 m)
    if (s <= stAnonas.s) {
      const t = smoothstep(0, stations[7].s, s);
      const t2 = smoothstep(stations[7].s, stAnonas.s, s);
      y = lerp(12.0, 14.0, t) - 1.0 * t2;
    } else if (s < tunnel.westPortal) {
      // Max ~5% ramp descending into Katipunan west portal
      const u = smoothstep(tunnel.westRampStart, tunnel.westPortal, s);
      y = lerp(13.0, -9.2, u);
    } else if (s <= tunnel.eastPortal) {
      // Flat underground box through Katipunan station
      y = tunnel.floorY + 0.8 * (1 - smoothstep(0, 60, Math.min(s - tunnel.westPortal, tunnel.eastPortal - s)));
    } else if (s < tunnel.eastRampEnd) {
      // Climb out of east portal up to elevated Marikina River bridge & Santolan
      const u = smoothstep(tunnel.eastPortal, tunnel.eastRampEnd, s);
      y = lerp(-9.2, 12.5, u);
    } else if (s <= stSantolan.s + 200) {
      y = 12.5;
    } else if (s <= stMarikina.s) {
      y = lerp(12.5, 14.5, smoothstep(stSantolan.s + 200, stMarikina.s, s));
    } else {
      // Scenic climb to Antipolo (45 m ASL peak elevation)
      y = lerp(14.5, 22.0, smoothstep(stMarikina.s, stAntipolo.s - 100, s));
    }
    ys[i] = y;
  }
  // Smooth vertical grades lightly so trains never kink at transitions
  for (let pass = 0; pass < 3; pass++) {
    const ny = ys.slice();
    for (let i = 2; i < n - 2; i++) {
      ny[i] = (ys[i - 2] + 2 * ys[i - 1] + 4 * ys[i] + 2 * ys[i + 1] + ys[i + 2]) / 10;
    }
    ys.set(ny);
  }

  // Precompute curvature & superelevation bank angle
  const bankArr = new Float32Array(n);
  for (let i = 4; i < n - 4; i++) {
    const dx1 = xs[i] - xs[i - 4], dz1 = zs[i] - zs[i - 4];
    const dx2 = xs[i + 4] - xs[i], dz2 = zs[i + 4] - zs[i];
    const cross = dx1 * dz2 - dz1 * dx2;
    const len = Math.max(1e-3, Math.hypot(dx1, dz1) * Math.hypot(dx2, dz2));
    const curv = (cross / len) / (4 * STEP);
    bankArr[i] = clamp(curv * 14, -0.065, 0.065);
  }
  // Calm cant near stations & switches
  const calm = s => {
    let f = 1;
    for (const st of stations) {
      f = Math.min(f, smoothstep(55, 95, Math.abs(s - st.s)));
    }
    return f;
  };

  // Spatial hash for fast nearest-track lookups (128 m cells)
  const CELL = 128;
  const grid = new Map();
  for (let i = 0; i < n; i += 2) {
    const key = `${Math.floor(xs[i] / CELL)},${Math.floor(zs[i] / CELL)}`;
    let list = grid.get(key);
    if (!list) {
      list = [];
      grid.set(key, list);
    }
    list.push(i);
  }

  // Extra lateral spread around Santolan's central island platform
  function islandSpread(s) {
    const w = 1 - smoothstep(0, 110, Math.max(0, Math.abs(s - stSantolan.s) - 68));
    return islandZone.extraHalfGap * w;
  }

  function at(s, off = 0) {
    const u = clamp((s + s0) / STEP, 0, n - 1.001);
    const i = Math.floor(u);
    const f = u - i;
    const i0 = Math.max(0, i - 1);
    const i1 = i;
    const i2 = Math.min(n - 1, i + 1);
    const i3 = Math.min(n - 1, i + 2);

    const x = catmullRom(xs[i0], xs[i1], xs[i2], xs[i3], f);
    const z = catmullRom(zs[i0], zs[i1], zs[i2], zs[i3], f);
    const y = lerp(ys[i1], ys[i2], f);

    const txRaw = xs[i2] - xs[i0];
    const tzRaw = zs[i2] - zs[i0];
    const tLen = Math.max(1e-6, Math.hypot(txRaw, tzRaw));
    const tx = txRaw / tLen;
    const tz = tzRaw / tLen;
    // Right-hand perpendicular vector (+X East, -Z North => right of East is South (+Z))
    const rx = -tz;
    const rz = tx;

    // Slope dy/ds
    const g = (ys[i2] - ys[i0]) / Math.max(STEP, (i2 - i0) * STEP);
    const bank = lerp(bankArr[i1], bankArr[i2], f) * calm(s);
    const lift = HALF_GAUGE * Math.sin(Math.abs(bank));

    return {
      s,
      p: [x + rx * off, y, z + rz * off],
      t: [tx, g, tz],
      r: [rx, 0, rz],
      g,
      bank,
      lift,
    };
  }

  function samples(a, b, step = 4, offFn = null) {
    const out = [];
    for (let s = a; s < b; s += step) {
      const o = typeof offFn === 'function' ? offFn(s) : (offFn || 0);
      out.push(at(s, o));
    }
    const oEnd = typeof offFn === 'function' ? offFn(b) : (offFn || 0);
    out.push(at(b, oEnd));
    return out;
  }

  function trackOffset(lane, s) {
    // lane 0 = eastbound (right/south track), lane 1 = westbound (left/north track)
    const spread = islandSpread(s);
    return lane === 0 ? (TRACK_GAP / 2 + spread) : -(TRACK_GAP / 2 + spread);
  }

  function near(x, z) {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    let bestD = Infinity;
    let bestI = 0;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const list = grid.get(`${cx + dx},${cz + dz}`);
        if (!list) continue;
        for (const i of list) {
          const d = (xs[i] - x) ** 2 + (zs[i] - z) ** 2;
          if (d < bestD) {
            bestD = d;
            bestI = i;
          }
        }
      }
    }
    if (bestD === Infinity) return { s: 0, dist: 9999 };
    return { s: bestI * STEP - s0, dist: Math.sqrt(bestD) };
  }

  // Rivers projected for bridges & city landmarks
  const rivers = {
    sanJuan: raw.rivers.sanJuan.map(([lat, lon]) => project(lat, lon)),
    marikina: raw.rivers.marikina.map(([lat, lon]) => project(lat, lon)),
  };

  // Depot location projected
  const depotPos = project(raw.depot.lat, raw.depot.lon);

  // Switches / crossovers (mainline + Anonas pocket + Santolan depot leads)
  const crossings = [
    { id: 'SW-RECTO', name: 'Recto Turnback', s: stations[0].s + 95, len: 42, dir: 1, kind: 'crossover' },
    { id: 'SW-CUBAO', name: 'Cubao Crossover', s: stations[7].s + 130, len: 42, dir: 1, kind: 'crossover' },
    { id: 'SW-ANONAS-W', name: 'Anonas Pocket West', s: stAnonas.s - 280, len: 46, dir: 1, kind: 'pocket' },
    { id: 'SW-ANONAS-E', name: 'Anonas Pocket East', s: stAnonas.s - 120, len: 46, dir: -1, kind: 'pocket' },
    { id: 'SW-DEPOT-W', name: 'Santolan Depot (West Lead)', s: stSantolan.s - 230, len: 44, dir: 1, kind: 'depot' },
    { id: 'SW-DEPOT-E', name: 'Santolan Depot (East Double)', s: stSantolan.s + 225, len: 48, dir: -1, kind: 'depot' },
    { id: 'SW-ANTIPOLO', name: 'Antipolo Turnback', s: stAntipolo.s - 110, len: 42, dir: -1, kind: 'crossover' },
  ];

  // Block signals placed at approaches & starters of every station
  const signalDefs = [];
  for (let i = 0; i < stations.length; i++) {
    const st = stations[i];
    const half = st.platformLen / 2;
    signalDefs.push({ s: st.s - half - 95, station: i, role: 'approach', lane: 0 });
    signalDefs.push({ s: st.s + half + 10, station: i, role: 'starter', lane: 0 });
    signalDefs.push({ s: st.s + half + 95, station: i, role: 'approach', lane: 1 });
    signalDefs.push({ s: st.s - half - 10, station: i, role: 'starter', lane: 1 });
  }

  return {
    meta: raw,
    stations,
    start,
    end,
    step: STEP,
    tunnel,
    eastExtStart,
    islandZone,
    islandSpread,
    trackOffset,
    at,
    samples,
    near,
    rivers,
    depotPos,
    crossings,
    signalDefs,
    isTunnel: s => s >= tunnel.westPortal && s <= tunnel.eastPortal,
    isEastExt: s => s >= eastExtStart,
    tunnelFactor(s) {
      if (s < tunnel.westPortal - 35 || s > tunnel.eastPortal + 35) return 0;
      const inW = smoothstep(tunnel.westPortal - 35, tunnel.westPortal + 25, s);
      const outE = 1 - smoothstep(tunnel.eastPortal - 25, tunnel.eastPortal + 35, s);
      return clamp(Math.min(inW, outE), 0, 1);
    },
    groundY(s) {
      if (s >= tunnel.westRampStart && s <= tunnel.eastRampEnd) return -18;
      return 0;
    },
  };
}
