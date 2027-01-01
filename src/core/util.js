import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

// Mulberry32 deterministic PRNG
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Tileable multi-octave value noise on [0..1]
export function noise2D(w, h, cellsX, cellsY, seed = 42, stretchX = 1) {
  const r = rng(seed);
  const gx = Math.max(2, Math.round(cellsX));
  const gy = Math.max(2, Math.round(cellsY));
  const grid = new Float32Array(gx * gy);
  for (let i = 0; i < grid.length; i++) grid[i] = r();
  const sample = (u, v) => {
    const x = ((u * gx * stretchX) % gx + gx) % gx;
    const y = ((v * gy) % gy + gy) % gy;
    const x0 = Math.floor(x) % gx;
    const y0 = Math.floor(y) % gy;
    const x1 = (x0 + 1) % gx;
    const y1 = (y0 + 1) % gy;
    const fx = x - Math.floor(x);
    const fy = y - Math.floor(y);
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = grid[y0 * gx + x0];
    const b = grid[y0 * gx + x1];
    const c = grid[y1 * gx + x0];
    const d = grid[y1 * gx + x1];
    return lerp(lerp(a, b, sx), lerp(c, d, sx), sy);
  };
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const v = y / h;
    for (let x = 0; x < w; x++) {
      out[y * w + x] = sample(x / w, v);
    }
  }
  return out;
}

export function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true, aniso = 4 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = aniso;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

export function normalFrom(heightArr, w, h, strength = 2.0) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(w, h);
  const d = img.data;
  const at = (x, y) => heightArr[((y + h) % h) * w + ((x + w) % w)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const inv = 1 / Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      d[i] = Math.round((-dx * inv * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((-dy * inv * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((inv * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/**
 * Origin-rebased extrusion sweep along track samples.
 * Keeps Float32 vertices crisp across the 17.6 km corridor by storing [ox, oz] in userData.o.
 */
export function sweep(samples, profile, { closed = false, uScale = 0.25, vScale = 0.25, cant = false, off = 0, flatY = false } = {}) {
  const n = samples.length;
  const m = profile.length;
  if (n < 2 || m < 2) return new THREE.BufferGeometry();

  const p0 = samples[0].p;
  const ox = Math.abs(p0[0]) + Math.abs(p0[2]) > 400 ? Math.round(p0[0]) : 0;
  const oz = Math.abs(p0[0]) + Math.abs(p0[2]) > 400 ? Math.round(p0[2]) : 0;

  const arcV = new Float32Array(m);
  for (let j = 1; j < m; j++) {
    arcV[j] = arcV[j - 1] + Math.hypot(profile[j][0] - profile[j - 1][0], profile[j][1] - profile[j - 1][1]);
  }

  const pos = new Float32Array(n * m * 3);
  const uv = new Float32Array(n * m * 2);
  let dist = 0;

  for (let i = 0; i < n; i++) {
    const s = samples[i];
    if (i > 0) {
      const a = samples[i - 1].p;
      const b = s.p;
      dist += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    }
    const rx = s.r[0];
    const rz = s.r[2];
    const cx = s.p[0] + rx * off - ox;
    const cy = flatY ? s.p[1] : s.p[1];
    const cz = s.p[2] + rz * off - oz;
    const bank = cant ? (s.bank || 0) : 0;
    const cosB = Math.cos(bank);
    const sinB = Math.sin(bank);
    const lift = cant ? (s.lift || 0) : 0;

    for (let j = 0; j < m; j++) {
      const px = profile[j][0];
      const py = profile[j][1];
      const bx = px * cosB - py * sinB;
      const by = px * sinB + py * cosB + lift;
      const idx = i * m + j;
      pos[idx * 3] = cx + rx * bx;
      pos[idx * 3 + 1] = cy + by;
      pos[idx * 3 + 2] = cz + rz * bx;
      uv[idx * 2] = dist * uScale;
      uv[idx * 2 + 1] = arcV[j] * vScale;
    }
  }

  const segs = closed ? m : m - 1;
  const idxArr = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const j2 = (j + 1) % m;
      const a = i * m + j;
      const b = (i + 1) * m + j;
      const c = (i + 1) * m + j2;
      const d = i * m + j2;
      idxArr.push(a, d, b, b, d, c);
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idxArr);
  g.computeVertexNormals();
  g.userData.o = [ox, oz];
  return g;
}

export function merge(geos) {
  const valid = geos.filter(g => g && g.attributes.position && g.attributes.position.count > 0);
  if (!valid.length) return null;
  if (valid.length === 1) return valid[0];
  // Reconcile origin offsets
  const baseO = valid[0].userData.o || [0, 0];
  const normalized = valid.map(g => {
    const c = g.index ? g.toNonIndexed() : g.clone();
    const o = g.userData.o || [0, 0];
    if (o[0] !== baseO[0] || o[1] !== baseO[1]) {
      c.translate(o[0] - baseO[0], 0, o[1] - baseO[1]);
    }
    if (!c.attributes.normal) c.computeVertexNormals();
    if (!c.attributes.uv) {
      const n = c.attributes.position.count;
      c.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    return c;
  });
  const out = mergeGeometries(normalized, false);
  if (out) out.userData.o = [baseO[0], baseO[1]];
  normalized.forEach(g => g.dispose());
  return out;
}

export function makeMesh(geo, mat, { cast = false, receive = true, name = '' } = {}) {
  const m = new THREE.Mesh(geo, mat);
  const o = geo.userData?.o;
  if (o) m.position.set(o[0], 0, o[1]);
  m.castShadow = cast;
  m.receiveShadow = receive;
  if (name) m.name = name;
  return m;
}

export function boxUV(geo, scale = 0.25) {
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal || (geo.computeVertexNormals(), geo.attributes.normal);
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    const nz = Math.abs(nor.getZ(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (ny >= nx && ny >= nz) {
      uv[i * 2] = x * scale;
      uv[i * 2 + 1] = z * scale;
    } else if (nx >= nz) {
      uv[i * 2] = z * scale;
      uv[i * 2 + 1] = y * scale;
    } else {
      uv[i * 2] = x * scale;
      uv[i * 2 + 1] = y * scale;
    }
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
