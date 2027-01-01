import * as THREE from 'three';

/**
 * Scheduled AI LRTA 2000-class fleet operating eastbound & westbound along the line.
 * Renders 4-car stainless/purple/mango consists cleanly with low draw-call cost.
 */
export function makeTraffic(world, track, m) {
  const g = new THREE.Group();
  g.name = 'ai-traffic';
  world.add(g);

  const trains = [];
  const fleet = [
    { lane: 1, s: track.stations[10].s, dir: -1, v: 16, dwell: 0 },
    { lane: 1, s: track.stations[6].s, dir: -1, v: 18, dwell: 0 },
    { lane: 1, s: track.stations[2].s, dir: -1, v: 14, dwell: 0 },
    { lane: 0, s: track.stations[4].s, dir: 1, v: 17, dwell: 0 },
    { lane: 0, s: track.stations[12].s - 400, dir: 1, v: 15, dwell: 0 },
  ];

  const bodyGeo = new THREE.BoxGeometry(3.2, 2.95, 22.8);
  const pGeo = new THREE.BoxGeometry(3.26, 0.4, 22.8);
  const yGeo = new THREE.BoxGeometry(3.26, 0.25, 22.8);
  const winGeo = new THREE.BoxGeometry(3.24, 0.92, 21.8);
  const maskGeo = new THREE.BoxGeometry(2.85, 1.55, 0.16);
  const hGeo = new THREE.BoxGeometry(2.4, 0.26, 0.18);
  const hMat = new THREE.MeshBasicMaterial({ color: 0xfff8dc });
  const tMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  for (const spec of fleet) {
    const tg = new THREE.Group();
    const cars = [];
    for (let c = 0; c < 4; c++) {
      const cg = new THREE.Group();
      const body = new THREE.Mesh(bodyGeo, m.stainless);
      body.position.set(0, 2.45, 0);
      cg.add(body);
      const win = new THREE.Mesh(winGeo, m.maskBlack);
      win.position.set(0, 2.75, 0);
      cg.add(win);
      const pb = new THREE.Mesh(pGeo, m.purpleBand);
      pb.position.set(0, 1.72, 0);
      cg.add(pb);
      const yb = new THREE.Mesh(yGeo, m.mangoYellow);
      yb.position.set(0, 3.55, 0);
      cg.add(yb);
      if (c === 0) {
        const mk = new THREE.Mesh(maskGeo, m.maskBlack);
        mk.position.set(0, 2.72, -11.42);
        cg.add(mk);
        const hl = new THREE.Mesh(hGeo, hMat);
        hl.position.set(0, 1.48, -11.46);
        cg.add(hl);
      } else if (c === 3) {
        const mk = new THREE.Mesh(maskGeo, m.maskBlack);
        mk.position.set(0, 2.72, 11.42);
        cg.add(mk);
        const tl = new THREE.Mesh(hGeo, tMat);
        tl.position.set(0, 1.48, 11.46);
        cg.add(tl);
      }
      tg.add(cg);
      cars.push(cg);
    }
    g.add(tg);
    trains.push({ ...spec, group: tg, cars });
  }

  function update(dt) {
    for (const tr of trains) {
      if (tr.dwell > 0) {
        tr.dwell -= dt;
      } else {
        tr.s += tr.dir * tr.v * dt;
        // Loop at termini
        if (tr.s > track.end - 180) {
          tr.s = track.start + 200;
        } else if (tr.s < track.start + 180) {
          tr.s = track.end - 200;
        }
        // Brief station dwell check
        for (const st of track.stations) {
          if (Math.abs(tr.s - st.s) < 6 && Math.random() < 0.02) {
            tr.dwell = 10;
            break;
          }
        }
      }
      for (let c = 0; c < 4; c++) {
        const sc = tr.s - tr.dir * (c * 23.3);
        const sp = track.at(sc, track.trackOffset(tr.lane, sc));
        const yaw = Math.atan2(sp.t[0], sp.t[2]);
        tr.cars[c].position.set(sp.p[0], sp.p[1] + (sp.lift || 0), sp.p[2]);
        tr.cars[c].rotation.y = yaw + (tr.dir > 0 ? Math.PI : 0);
      }
    }
  }

  update(0.016);
  return { group: g, trains, update };
}
