import * as THREE from 'three';
import { canvasTex } from '../core/util.js';
import { PLATFORM_H, TRACK_GAP } from '../track/track.js';

function makeStationSign(code, name, era = '2003', isUG = false, isIsland = false) {
  return canvasTex(512, 112, (c, w, h) => {
    c.fillStyle = isUG ? '#3b0764' : (era === '2021' ? '#4c1d95' : '#5b21b6');
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#f5b800';
    c.fillRect(0, h - 14, w, 14);
    // Code pill
    c.fillStyle = isIsland ? '#f59e0b' : (isUG ? '#0ea5e9' : '#ffffff');
    c.fillRect(18, 22, 92, 54);
    c.fillStyle = '#0f172a';
    c.font = 'bold 30px "JetBrains Mono", monospace';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(code, 64, 49);
    // Name
    c.fillStyle = '#ffffff';
    c.font = 'bold 34px Inter, sans-serif';
    c.textAlign = 'left';
    c.fillText(name, 126, 48);
    c.fillStyle = '#e9d5ff';
    c.font = 'bold 14px Inter, sans-serif';
    c.fillText(isUG ? 'UNDERGROUND STATION · AIR-CONDITIONED' : (isIsland ? 'ISLAND PLATFORM · DEPOT INTERCHANGE' : (era === '2021' ? 'LRT LINE 2 · EAST EXTENSION' : 'LRT LINE 2 · PURPLE LINE')), 128, 76);
  });
}

/**
 * Builds all 13 LRT-2 stations across 4 procedural archetypes:
 *  - Classic 2003–2004 Elevated (PL01–PL09): curved vaulted canopy, side platforms, concourse below
 *  - Katipunan Underground (PL10): cut-and-cover concrete box, linear LED ceiling, upper concourse
 *  - Santolan Island Platform (PL11): central island platform between split tracks + depot gantry
 *  - 2021 East Extension (PL12–PL13): cantilevered high-clearance steel-and-glass roof + footbridges
 */
export function buildStations(world, track, m) {
  const g = new THREE.Group();
  g.name = 'stations';
  world.add(g);

  const signals = []; // { meshR, meshY, meshG, def }
  const clocks = [];

  for (let i = 0; i < track.stations.length; i++) {
    const st = track.stations[i];
    const sp = track.at(st.s, 0);
    const yaw = Math.atan2(sp.t[0], sp.t[2]);
    const stGroup = new THREE.Group();
    stGroup.name = `station-${st.code}-${st.name}`;
    stGroup.position.set(sp.p[0], sp.p[1], sp.p[2]);
    stGroup.rotation.y = yaw;

    const L = st.platformLen; // 110–120 m
    const isUG = st.level === 'underground';
    const isIsland = st.platformType === 'island';
    const is2021 = st.era === '2021';

    const signTex = makeStationSign(st.code, st.name, st.era, isUG, isIsland);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });

    if (isIsland) {
      // ==================== SANTOLAN CENTRAL ISLAND PLATFORM ====================
      // Spread tracks are at x ≈ ±5.55 m; island spans -3.9 to +3.9 m
      const iw = 7.4;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(iw, PLATFORM_H, L), m.stationTile);
      deck.position.set(0, PLATFORM_H * 0.5, 0);
      deck.receiveShadow = true;
      stGroup.add(deck);

      // Dual yellow tactile safety edges (both sides board trains!)
      for (const side of [-1, 1]) {
        const tac = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, L), m.tactile);
        tac.position.set(side * (iw / 2 - 0.55), PLATFORM_H + 0.02, 0);
        stGroup.add(tac);
      }

      // Central escalator bank + elevator shaft descending to concourse
      const esc = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 16), m.concretePier);
      esc.position.set(0, PLATFORM_H + 0.9, -6);
      stGroup.add(esc);

      // Wide vaulted steel roof spanning island + both tracks along Z
      const arch = new THREE.Mesh(
        new THREE.CylinderGeometry(10.6, 10.6, L + 6, 20, 1, true, Math.PI * 0.68, Math.PI * 0.64),
        m.stationRoof2003
      );
      arch.rotation.x = Math.PI / 2;
      arch.scale.set(1.0, 1.0, 0.36);
      arch.position.set(0, 3.6, 0);
      arch.castShadow = true;
      stGroup.add(arch);

      // Purple fascia bands & station name boards (front/back planes prevent mirrored text)
      for (const side of [-1, 1]) {
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.85, L + 6), m.purpleTrim);
        fascia.position.set(side * 9.3, 5.4, 0);
        stGroup.add(fascia);

        for (const sz of [-28, 28]) {
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.22), signMat);
          sign.position.set(side * 2.1, 4.15, sz);
          sign.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
          stGroup.add(sign);
          const signBack = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.22), signMat);
          signBack.position.set(side * 2.02, 4.15, sz);
          signBack.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          stGroup.add(signBack);
        }
      }

      // Support columns down center
      const colGeo = new THREE.BoxGeometry(0.55, 5.6, 0.55);
      for (let z = -L / 2 + 12; z <= L / 2 - 12; z += 18) {
        const col = new THREE.Mesh(colGeo, m.concretePier);
        col.position.set(0, PLATFORM_H + 2.8, z);
        stGroup.add(col);
      }
      // Concourse below
      const conc = new THREE.Mesh(new THREE.BoxGeometry(16.5, 4.2, 42), m.concretePier);
      conc.position.set(0, -3.5, 0);
      stGroup.add(conc);
    } else if (isUG) {
      // ==================== KATIPUNAN UNDERGROUND STATION ====================
      // Enclosed cut-and-cover concrete box hall (L + 28 m)
      const hallW = 18.8;
      const hallH = 7.4;
      const ceil = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.9, L + 28), m.tunnelWall);
      ceil.position.set(0, hallH, 0);
      stGroup.add(ceil);

      const floorSub = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.8, L + 28), m.tunnelWall);
      floorSub.position.set(0, -0.5, 0);
      stGroup.add(floorSub);

      for (const side of [-1, 1]) {
        // Side platform decks
        const pw = 5.4;
        const px = side * (TRACK_GAP / 2 + 1.7 + pw / 2);
        const deck = new THREE.Mesh(new THREE.BoxGeometry(pw, PLATFORM_H, L + 18), m.stationTile);
        deck.position.set(px, PLATFORM_H * 0.5, 0);
        deck.receiveShadow = true;
        stGroup.add(deck);

        // Tactile yellow safety edge
        const tac = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, L + 16), m.tactile);
        tac.position.set(side * (TRACK_GAP / 2 + 1.98), PLATFORM_H + 0.02, 0);
        stGroup.add(tac);

        // Outer concrete diaphragm wall
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.8, hallH + 0.5, L + 28), m.tunnelWall);
        wall.position.set(side * (hallW / 2), hallH * 0.5, 0);
        stGroup.add(wall);

        // Bold Ube Purple accent wall stripe
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, L + 24), m.purpleTrim);
        band.position.set(side * (hallW / 2 - 0.44), 3.35, 0);
        stGroup.add(band);

        // Illuminated Katipunan station signage on underground walls
        for (const sz of [-34, 0, 34]) {
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 1.26), signMat);
          sign.position.set(side * (hallW / 2 - 0.52), 3.35, sz);
          sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          stGroup.add(sign);
        }

        // Cool-white linear LED ceiling strips
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, L + 16), m.ledCool);
        strip.position.set(side * 4.9, hallH - 0.48, 0);
        stGroup.add(strip);

        // Structural concrete columns
        const colGeo = new THREE.BoxGeometry(0.7, hallH, 0.7);
        for (let z = -L / 2 + 8; z <= L / 2 - 8; z += 16) {
          const col = new THREE.Mesh(colGeo, m.concretePier);
          col.position.set(side * 6.8, hallH * 0.5, z);
          stGroup.add(col);
        }

        // Escalator bank rising upward to the street-level/mezzanine concourse
        const esc = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.6, 14), m.darkMetal);
        esc.position.set(side * 7.8, 3.6, 8);
        esc.rotation.x = -0.45;
        stGroup.add(esc);
      }

      // Street-level entrance headhouses above Katipunan (visible from outside/flycam)
      for (const side of [-1, 1]) {
        const hh = new THREE.Mesh(new THREE.BoxGeometry(10, 4.5, 16), m.buildingGlass);
        hh.position.set(side * 16, 12.2, 0); // +12.2 relative to -10 => ground +2.2 m
        stGroup.add(hh);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.9, 16.6), m.purpleTrim);
        cap.position.set(side * 16, 14.7, 0);
        stGroup.add(cap);
      }
    } else {
      // ==================== SIDE-PLATFORM ELEVATED (2003 CLASSIC & 2021 EAST EXT) ====================
      const pw = 4.6;
      const trackOuter = TRACK_GAP / 2 + 1.68;
      for (const side of [-1, 1]) {
        const px = side * (trackOuter + pw / 2);
        const deck = new THREE.Mesh(new THREE.BoxGeometry(pw, PLATFORM_H, L), m.stationTile);
        deck.position.set(px, PLATFORM_H * 0.5, 0);
        deck.receiveShadow = true;
        deck.castShadow = true;
        stGroup.add(deck);

        // Tactile yellow edge
        const tac = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, L), m.tactile);
        tac.position.set(side * (trackOuter + 0.55), PLATFORM_H + 0.02, 0);
        stGroup.add(tac);

        // Outer glass/concrete parapet wall
        const wallH = is2021 ? 1.45 : 2.1;
        const wallMat = is2021 ? m.buildingGlass : m.concretePier;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(0.28, wallH, L), wallMat);
        wall.position.set(side * (trackOuter + pw - 0.14), PLATFORM_H + wallH * 0.5, 0);
        stGroup.add(wall);

        // Iconic Purple fascia band
        const fascia = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.85, L + 2), m.purpleTrim);
        fascia.position.set(side * (trackOuter + pw + 0.05), is2021 ? 0.5 : 0.85, 0);
        stGroup.add(fascia);

        // Station signage boards
        for (const sz of [-26, 26]) {
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.15), signMat);
          sign.position.set(side * (trackOuter + pw - 0.35), 3.9, sz);
          sign.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
          stGroup.add(sign);
        }

        // Steel roof columns (keep cleanly below roof eaves)
        const colH = is2021 ? 5.1 : 4.5;
        const colGeo = new THREE.CylinderGeometry(0.18, 0.2, colH, 8);
        for (let z = -L / 2 + 10; z <= L / 2 - 10; z += 18) {
          const col = new THREE.Mesh(colGeo, is2021 ? m.accentMetal : m.steelMast);
          col.position.set(side * (trackOuter + pw - 0.65), PLATFORM_H + colH * 0.5, z);
          stGroup.add(col);
        }

        // Ceiling linear LED strip
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, L - 8), m.ledStrip);
        strip.position.set(side * (trackOuter + pw * 0.5), is2021 ? 6.1 : 5.4, 0);
        stGroup.add(strip);
      }

      if (is2021) {
        // 2021 East Extension: High-clearance cantilevered steel-and-glass pitched roof + skylight monitor
        const roofL = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.28, L + 8), m.stationRoof2021);
        roofL.position.set(-5.2, 7.3, 0);
        roofL.rotation.z = 0.16;
        roofL.castShadow = true;
        stGroup.add(roofL);
        const roofR = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.28, L + 8), m.stationRoof2021);
        roofR.position.set(5.2, 7.3, 0);
        roofR.rotation.z = -0.16;
        roofR.castShadow = true;
        stGroup.add(roofR);
        const monitor = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.72, L + 6), m.buildingGlass);
        monitor.position.set(0, 8.25, 0);
        stGroup.add(monitor);
        // Glass concourse & pedestrian mall footbridges
        const conc = new THREE.Mesh(new THREE.BoxGeometry(20, 4.4, 44), m.buildingGlass);
        conc.position.set(0, -3.2, 0);
        stGroup.add(conc);
        for (const side of [-1, 1]) {
          const bridge = new THREE.Mesh(new THREE.BoxGeometry(22, 3.2, 4.8), m.buildingGlass);
          bridge.position.set(side * 19, -2.5, 0);
          stGroup.add(bridge);
          const brTrim = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.5, 5.0), m.purpleTrim);
          brTrim.position.set(side * 19, -0.8, 0);
          stGroup.add(brTrim);
        }
      } else {
        // 2003–2004 Classic Elevated: Curved vaulted barrel-rib canopy roof spanning along Z
        const arch = new THREE.Mesh(
          new THREE.CylinderGeometry(9.6, 9.6, L + 6, 18, 1, true, Math.PI * 0.68, Math.PI * 0.64),
          m.stationRoof2003
        );
        arch.rotation.x = Math.PI / 2;
        arch.scale.set(1.0, 1.0, 0.34);
        arch.position.set(0, 3.5, 0);
        arch.castShadow = true;
        stGroup.add(arch);
        // Concourse below platform
        const conc = new THREE.Mesh(new THREE.BoxGeometry(16, 4.2, 38), m.concretePier);
        conc.position.set(0, -3.4, 0);
        stGroup.add(conc);
      }
    }

    // Yellow stopping-point marker plate at train nose stop mark
    const markGeo = new THREE.BoxGeometry(0.42, 0.62, 0.1);
    const markMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (const dir of [1, -1]) {
      const mk = new THREE.Mesh(markGeo, markMat);
      mk.position.set(dir > 0 ? TRACK_GAP / 2 + 1.55 : -(TRACK_GAP / 2 + 1.55), 2.35, dir * 46.6);
      stGroup.add(mk);
    }

    g.add(stGroup);
  }

  // Build trackside block signals (2-aspect LED heads)
  const mastGeo = new THREE.CylinderGeometry(0.08, 0.09, 4.0, 6);
  const headGeo = new THREE.BoxGeometry(0.38, 1.05, 0.28);
  const lensGeo = new THREE.CircleGeometry(0.11, 10);

  for (const def of track.signalDefs) {
    const off = track.trackOffset(def.lane, def.s) + (def.lane === 0 ? 1.95 : -1.95);
    const sp = track.at(def.s, off);
    const sg = new THREE.Group();
    sg.position.set(sp.p[0], sp.p[1], sp.p[2]);
    sg.rotation.y = Math.atan2(sp.t[0], sp.t[2]) + (def.lane === 1 ? Math.PI : 0);

    const mast = new THREE.Mesh(mastGeo, m.darkMetal);
    mast.position.set(0, 2.0, 0);
    sg.add(mast);
    const head = new THREE.Mesh(headGeo, m.maskBlack);
    head.position.set(0, 3.8, 0);
    sg.add(head);

    const mR = new THREE.MeshBasicMaterial({ color: 0x330a0a });
    const mY = new THREE.MeshBasicMaterial({ color: 0x332200 });
    const mG = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const lR = new THREE.Mesh(lensGeo, mR); lR.position.set(0, 4.1, -0.15); lR.rotation.y = Math.PI; sg.add(lR);
    const lY = new THREE.Mesh(lensGeo, mY); lY.position.set(0, 3.8, -0.15); lY.rotation.y = Math.PI; sg.add(lY);
    const lG = new THREE.Mesh(lensGeo, mG); lG.position.set(0, 3.5, -0.15); lG.rotation.y = Math.PI; sg.add(lG);

    g.add(sg);
    signals.push({ def, mR, mY, mG });
  }

  function updateSignals(playerS, playerLane) {
    for (const s of signals) {
      let aspect = 'green';
      // Show red behind player or briefly on starter signals ahead if very close terminus
      if (s.def.lane === playerLane) {
        const d = s.def.s - playerS;
        if (d < -15 && d > -220) aspect = 'red';
        else if (d < -220 && d > -450) aspect = 'yellow';
      }
      s.mR.color.setHex(aspect === 'red' ? 0xef4444 : 0x2a0909);
      s.mY.color.setHex(aspect === 'yellow' ? 0xf59e0b : 0x2b1d05);
      s.mG.color.setHex(aspect === 'green' ? 0x22c55e : 0x052e16);
    }
  }

  return { group: g, signals, clocks, updateSignals };
}
