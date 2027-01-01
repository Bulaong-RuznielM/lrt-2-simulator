import * as THREE from 'three';
import { sweep, makeMesh, lerp, clamp } from './util.js';

/**
 * Katipunan Underground Tunnel Geometry & Seamless Lighting/Acoustic Transition Engine.
 * Sweeps the enclosed concrete cut-and-cover box between westPortal and eastPortal,
 * places twin LED marker strips every 25 m, ventilation fans, and provides smooth
 * inTunnel ∈ [0, 1] crossfading for sun, ambient, cab lights, rain, and tunnel reverb.
 */
export function buildTunnel(world, track, m) {
  const g = new THREE.Group();
  g.name = 'katipunan-tunnel';
  world.add(g);

  const tun = track.tunnel;
  const stKat = track.stations[9];

  // Cross-section of concrete cut-and-cover double-track tunnel box
  const boxInnerProfile = [
    [-5.2, -0.25], [-5.2, 6.2], [5.2, 6.2], [5.2, -0.25],
  ];
  const boxOuterProfile = [
    [-5.9, -0.7], [-5.9, 6.8], [5.9, 6.8], [5.9, -0.7],
  ];

  // Sweep west bore (westPortal -> Katipunan station west) and east bore (station east -> eastPortal)
  for (const [a, b] of [[tun.westPortal, tun.stationWest], [tun.stationEast, tun.eastPortal]]) {
    const pts = track.samples(a, b, 8);
    const inner = makeMesh(sweep(pts, boxInnerProfile, { uScale: 0.12, vScale: 0.2 }), m.tunnelWall, { receive: true });
    // Flip normals inward via BackSide clone so inside walls shade properly
    inner.material = m.tunnelWall.clone();
    inner.material.side = THREE.DoubleSide;
    g.add(inner);

    const outer = makeMesh(sweep(pts, boxOuterProfile, { uScale: 0.1, vScale: 0.15 }), m.concretePier, { cast: true, receive: true });
    g.add(outer);

    // Concrete portal facade frames at tunnel mouths
    const isWest = a === tun.westPortal;
    const sp = track.at(isWest ? a : b, 0);
    const head = new THREE.Group();
    head.position.set(sp.p[0], sp.p[1], sp.p[2]);
    head.rotation.y = Math.atan2(sp.t[0], sp.t[2]);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(12.4, 2.4, 1.8), m.concretePier);
    lintel.position.set(0, 7.1, 0);
    head.add(lintel);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.5, 1.9), m.purpleTrim);
    stripe.position.set(0, 6.2, 0);
    head.add(stripe);
    g.add(head);

    // Overhead linear tunnel LED marker fixtures every 28 m
    const ledGeo = new THREE.BoxGeometry(0.18, 0.08, 3.6);
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xbae6fd });
    for (let s = a + 16; s < b - 16; s += 28) {
      const lp = track.at(s, 0);
      const lx = new THREE.Mesh(ledGeo, ledMat);
      lx.position.set(lp.p[0], lp.p[1] + 5.95, lp.p[2]);
      lx.rotation.y = Math.atan2(lp.t[0], lp.t[2]);
      g.add(lx);
    }
  }

  // Dynamic ambient light fixtures pooled inside the tunnel around Katipunan
  const tunnelLights = [];
  for (let i = 0; i < 4; i++) {
    const pl = new THREE.PointLight(0xdbeafe, 24, 58, 1.3);
    const s = stKat.s - 60 + i * 40;
    const sp = track.at(s, 0);
    pl.position.set(sp.p[0], sp.p[1] + 5.2, sp.p[2]);
    world.add(pl);
    tunnelLights.push(pl);
  }

  // Subtle volumetric headlight cone attached outside when entering tunnel
  const beamCone = new THREE.Mesh(
    new THREE.ConeGeometry(4.2, 34, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff8dc,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    })
  );
  beamCone.rotation.x = Math.PI / 2;
  beamCone.visible = false;
  world.add(beamCone);

  let factor = 0;

  function update(camS, baseSunI, baseAmbI, sun, amb, fog, baseFogColor, baseFogDensity, headOn) {
    factor = track.tunnelFactor(camS);
    const inv = 1 - factor;

    // Crossfade outdoor daylight smoothly into cool concrete subterranean lighting
    sun.intensity = baseSunI * inv;
    amb.intensity = lerp(baseAmbI, 0.92, factor);

    // Fog deepens inside tunnel to dark slate so far ends feel genuinely subterranean
    fog.color.copy(baseFogColor).lerp(new THREE.Color(0x0b1220), factor * 0.92);
    fog.density = lerp(baseFogDensity, 0.0042, factor);

    // Volumetric cone glow boost inside tunnel when headlights are on
    const showBeam = factor > 0.12 && headOn;
    beamCone.visible = showBeam;
    if (showBeam) {
      beamCone.material.opacity = clamp(factor * 0.16, 0, 0.16);
    }

    return factor;
  }

  function placeBeam(pos, dirVec) {
    if (!beamCone.visible) return;
    beamCone.position.set(pos.x + dirVec.x * 17, pos.y + 1.35 + dirVec.y * 17, pos.z + dirVec.z * 17);
    beamCone.lookAt(pos.x + dirVec.x * 40, pos.y + 1.2 + dirVec.y * 40, pos.z + dirVec.z * 40);
    beamCone.rotateX(Math.PI / 2);
  }

  return {
    group: g,
    tunnelLights,
    update,
    placeBeam,
    get factor() { return factor; },
  };
}
