import * as THREE from 'three';

/**
 * Iconic LRT Line 2 Hero Landmarks:
 *  - Recto -> LRT-1 Doroteo Jose covered walkway
 *  - San Juan River & Skyway Stage 3 overpass (near J. Ruiz)
 *  - NLEX Connector elevated expressway (near V. Mapa)
 *  - Smart Araneta Coliseum ribbed dome + perpendicular MRT-3 EDSA viaduct (Cubao)
 *  - Marikina River channel + bridge embankments (west of Santolan)
 *  - Sierra Madre mountain ridge backdrop behind Antipolo (45 m ASL terminus)
 */
export function buildLandmarks(world, track, m) {
  const g = new THREE.Group();
  g.name = 'lrt2-landmarks';
  world.add(g);

  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x365b63,
    metalness: 0.42,
    roughness: 0.24,
  });

  // 1. Recto -> Doroteo Jose LRT-1 covered transfer walkway
  {
    const st = track.stations[0];
    const sp = track.at(st.s, 0);
    const walkway = new THREE.Mesh(new THREE.BoxGeometry(5.2, 3.6, 86), m.buildingGlass);
    walkway.position.set(sp.p[0] + sp.r[0] * 18, sp.p[1] - 0.8, sp.p[2] - 46);
    walkway.rotation.y = Math.atan2(sp.t[0], sp.t[2]) + 1.48;
    g.add(walkway);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.55, 86.2), m.purpleTrim);
    trim.position.set(sp.p[0] + sp.r[0] * 18, sp.p[1] + 1.1, sp.p[2] - 46);
    trim.rotation.y = walkway.rotation.y;
    g.add(trim);
  }

  // 2. NLEX Connector & Skyway Stage 3 Elevated Overpasses crossing over LRT-2 corridor
  for (const [stIdx, offset, hAdd, rotOff] of [[3, 180, 12.2, 1.42], [4, -140, 13.5, 1.55]]) {
    const sp = track.at(track.stations[stIdx].s + offset, 0);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(16, 1.8, 360), m.aashtoConcrete);
    deck.position.set(sp.p[0], sp.p[1] + hAdd, sp.p[2]);
    deck.rotation.y = Math.atan2(sp.t[0], sp.t[2]) + rotOff;
    deck.castShadow = true;
    g.add(deck);
  }

  // 3. San Juan River (near J. Ruiz)
  {
    const sj = track.at(track.stations[4].s - 220, 0);
    const river = new THREE.Mesh(new THREE.PlaneGeometry(42, 480), waterMat);
    river.rotation.x = -Math.PI / 2;
    river.rotation.z = Math.atan2(sj.t[0], sj.t[2]) + 0.15;
    river.position.set(sj.p[0], 0.35, sj.p[2]);
    g.add(river);
  }

  // 4. Smart Araneta Coliseum ribbed dome + perpendicular MRT-3 EDSA elevated viaduct (Cubao)
  {
    const cubao = track.at(track.stations[7].s, 0);
    const yaw = Math.atan2(cubao.t[0], cubao.t[2]);

    // Iconic Big Dome
    const dome = new THREE.Group();
    dome.position.set(cubao.p[0] + cubao.r[0] * 175, 0, cubao.p[2] + cubao.r[2] * 175);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(58, 55, 22, 32), m.concretePier);
    base.position.y = 11;
    dome.add(base);
    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(58, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.44),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.48, metalness: 0.3 })
    );
    cap.scale.set(1, 0.46, 1);
    cap.position.y = 19;
    dome.add(cap);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(58.4, 58.4, 2.5, 32), m.mangoYellow);
    band.position.y = 21;
    dome.add(band);
    g.add(dome);

    // Gateway Mall gleaming glass tower next to Cubao station
    const mall = new THREE.Mesh(new THREE.BoxGeometry(62, 38, 86), m.buildingGlass);
    mall.position.set(cubao.p[0] + cubao.r[0] * 62, 19, cubao.p[2] + cubao.r[2] * 62);
    mall.rotation.y = yaw;
    g.add(mall);

    // Perpendicular MRT-3 EDSA elevated viaduct crossing under/beside LRT-2 Cubao
    const mrt3 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 1.8, 720), m.concreteViaduct);
    mrt3.position.set(cubao.p[0] - cubao.t[0] * 185, 8.2, cubao.p[2] - cubao.t[2] * 185);
    mrt3.rotation.y = yaw + Math.PI * 0.48;
    g.add(mrt3);
  }

  // 5. Marikina River wide crossing (west of PL11 Santolan)
  {
    const mr = track.at(track.stations[10].s - 310, 0);
    const river = new THREE.Mesh(new THREE.PlaneGeometry(118, 1200), waterMat);
    river.rotation.x = -Math.PI / 2;
    river.rotation.z = Math.atan2(mr.t[0], mr.t[2]) + 0.1;
    river.position.set(mr.p[0], 0.4, mr.p[2]);
    g.add(river);
    // Concrete riverbank embankments
    const bankGeo = new THREE.BoxGeometry(6, 3.8, 1200);
    for (const side of [-1, 1]) {
      const bank = new THREE.Mesh(bankGeo, m.concretePier);
      bank.position.set(mr.p[0] + mr.t[0] * side * 62, 1.9, mr.p[2] + mr.t[2] * side * 62);
      bank.rotation.y = Math.atan2(mr.t[0], mr.t[2]) + 0.1;
      g.add(bank);
    }
  }

  // 6. Sierra Madre mountain ridge backdrop rising behind Antipolo (eastern horizon)
  {
    const ant = track.at(track.stations[12].s, 0);
    const ridgeMat = new THREE.MeshStandardMaterial({ color: 0x365445, roughness: 0.96, metalness: 0.0 });
    for (let i = 0; i < 12; i++) {
      const ang = -0.65 + (i / 11) * 1.3;
      const dist = 1600 + (i % 3) * 420;
      const h = 210 + ((i * 73) % 190);
      const peak = new THREE.Mesh(new THREE.ConeGeometry(420 + (i % 4) * 110, h, 7), ridgeMat);
      peak.position.set(
        ant.p[0] + Math.cos(ang) * dist,
        h * 0.42,
        ant.p[2] + Math.sin(ang) * dist
      );
      peak.scale.set(1.3, 1.0, 0.85);
      g.add(peak);
    }
  }

  return { group: g };
}
