import * as THREE from 'three';
import { clamp, lerp } from '../core/util.js';
import { HALF_GAUGE, TRACK_GAP } from './track.js';

export function buildSwitches(world, track, m) {
  const g = new THREE.Group();
  g.name = 'switches';
  world.add(g);

  const states = track.crossings.map(c => ({
    ...c,
    on: false,     // false = straight/normal, true = diverging
    pos: 0,        // animated 0..1
    locked: false,
    blade: null,
  }));

  const bladeMat = m.railSteel;
  const lampMatG = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const lampMatY = new THREE.MeshBasicMaterial({ color: 0xf59e0b });

  for (const sw of states) {
    const a = track.at(sw.s, 0);
    const b = track.at(sw.s + sw.len * sw.dir, 0);
    const group = new THREE.Group();
    const dx = b.p[0] - a.p[0];
    const dz = b.p[2] - a.p[2];
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    group.position.set(a.p[0], a.p[1], a.p[2]);
    group.rotation.y = yaw;

    // Diagonal crossover rails visually connecting lane 0 <-> lane 1
    const diagLen = Math.hypot(len, TRACK_GAP);
    const diagAng = Math.atan2(TRACK_GAP * sw.dir, len);
    const rGeo = new THREE.BoxGeometry(0.11, 0.14, diagLen);
    for (const off of [-HALF_GAUGE, HALF_GAUGE]) {
      const r = new THREE.Mesh(rGeo, bladeMat);
      r.position.set(off, -0.07, len * 0.5);
      r.rotation.y = diagAng;
      group.add(r);
    }

    // Switch machine box + illuminated indicator
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 1.15), m.darkMetal);
    box.position.set(TRACK_GAP * 0.5 + 1.55, 0.08, 1.2);
    group.add(box);

    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), lampMatG.clone());
    ind.position.set(TRACK_GAP * 0.5 + 1.55, 0.52, 1.2);
    group.add(ind);
    sw.ind = ind;

    // Pivoting moving blade highlight
    const pivot = new THREE.Group();
    pivot.position.set(TRACK_GAP * 0.5 - HALF_GAUGE, -0.05, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 7.5), m.accentMetal);
    blade.position.set(0, 0, 3.75);
    pivot.add(blade);
    group.add(pivot);
    sw.blade = pivot;

    g.add(group);
  }

  function update(dt) {
    for (const sw of states) {
      const target = sw.on ? 1 : 0;
      const step = dt / 0.66;
      if (sw.pos < target) sw.pos = Math.min(target, sw.pos + step);
      else if (sw.pos > target) sw.pos = Math.max(target, sw.pos - step);
      const p = sw.pos * sw.pos * (3 - 2 * sw.pos);
      if (sw.blade) sw.blade.rotation.y = lerp(0, sw.dir * 0.085, p);
      if (sw.ind) sw.ind.material.color.setHex(sw.on ? 0xf59e0b : 0x22c55e);
    }
  }

  function nextAhead(s, dir, maxDist = 750) {
    let best = null;
    let bestD = maxDist;
    for (const sw of states) {
      const d = (sw.s - s) * dir;
      if (d > -8 && d < bestD) {
        bestD = d;
        best = { ...sw, dist: d };
      }
    }
    return best;
  }

  function toggle(id) {
    const sw = states.find(x => x.id === id);
    if (!sw || sw.locked) return false;
    sw.on = !sw.on;
    return sw.on;
  }

  function set(id, val) {
    const sw = states.find(x => x.id === id);
    if (!sw || sw.locked) return false;
    sw.on = !!val;
    return true;
  }

  return { group: g, states, update, nextAhead, toggle, set };
}
