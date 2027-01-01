import * as THREE from 'three';
import { loadSettings, saveSettings, usePreset, SEE } from './settings.js';
import { clamp, lerp } from './util.js';
import { buildSky, applyWeather, TIMES } from './weather.js';
import { buildTunnel } from './tunnel.js';

import { loadTrack } from '../track/track.js';
import { buildViaducts } from '../track/viaducts.js';
import { buildSwitches } from '../track/switches.js';
import { makeRouteManager, ROUTES } from '../track/route.js';
import { buildSantolanDepot } from '../track/santolanDepot.js';

import { makeMaterials } from '../render/materials.js';
import { makeBloom } from '../render/bloom.js';
import { makeRain } from '../render/rain.js';
import { makeShowroom } from '../render/showroom.js';

import { makePids } from '../train/pids.js';
import { buildTrain2000, CAR_LENGTH, CAPACITY } from '../train/train2000.js';
import { WRAPS } from '../train/wraps.js';

import { buildCab2000, CAB_EYE, CAB_WINDOWS } from '../cab/cab2000.js';
import { makeTbs100 } from '../cab/tbs100.js';
import { makeMotion } from '../cab/physics.js';
import { makeRide } from '../cab/ride.js';

import { buildStations } from '../world/stations.js';
import { buildCity } from '../world/city.js';
import { buildLandmarks } from '../world/landmarks.js';

import { makeTraffic } from '../living/traffic.js';
import { makeCrowd } from '../living/crowd.js';
import { makeAudio } from '../living/audio.js';
import { makePa } from '../living/pa.js';

const $ = id => document.getElementById(id);
const NOTCHES = ['EB', 'B7', 'B6', 'B5', 'B4', 'B3', 'B2', 'B1', 'N', 'P1', 'P2', 'P3', 'P4'];
const VIEWS = ['cab', 'outside', 'saloon', 'trackside', 'free'];

const qs = new URLSearchParams(location.search);
const S = loadSettings(qs.get('q'));

// Renderer & HDR Bloom pipeline
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, S.cap));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = S.shadow !== 'off';
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.autoClear = false;
renderer.toneMapping = THREE.NoToneMapping; // Handled in bloom.js ACES pass

const fx = makeBloom(renderer, S.smooth ? 2 : 0);

// World Scene & Lights
const world = new THREE.Scene();
const fog = new THREE.FogExp2(0xbdd7ee, 0.00042);
world.fog = fog;
const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.35, SEE[S.far]?.far || 9000);
const cabCam = new THREE.PerspectiveCamera(64, innerWidth / innerHeight, 0.03, 24);
cabCam.position.set(...CAB_EYE);

const sun = new THREE.DirectionalLight(0xfff7ed, 2.35);
sun.castShadow = S.shadow !== 'off';
sun.shadow.mapSize.set(S.shadow === 'high' ? 2048 : 1024, S.shadow === 'high' ? 2048 : 1024);
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 360;
const sd = 95;
sun.shadow.camera.left = -sd; sun.shadow.camera.right = sd;
sun.shadow.camera.top = sd; sun.shadow.camera.bottom = -sd;
sun.shadow.bias = -0.0006;
world.add(sun, sun.target);

const amb = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.85);
world.add(amb);

const { sky, skyMat } = buildSky(world);

// Runtime State
let ready = false;
let started = false;
let view = 0; // 0=cab, 1=outside, 2=saloon, 3=trackside, 4=free
let track, m, pids, train, cab, showroom, routeMgr, tbs, motion, ride;
let viaducts, switches, depot, tunnel, stnSys, city, rain, traffic, crowd;
let audio = null;
let pa = null;
let weatherState = { sunDir: new THREE.Vector3(0.4, 0.7, 0.3), baseSunI: 2.35, baseAmbI: 0.85, baseFogColor: new THREE.Color(0xbdd7ee), baseFogDensity: 0.00042, rainAmount: 0, clock: '10:30', exp: 1.0 };

const st = {
  power: true,
  panto: 1.0,
  pantoTo: 1.0,
  headlights: true,
  wiper: 0,
  wiperPhase: 0,
  dir: 1,
  doorL: 0,
  doorR: 0,
  doorLTo: 0,
  doorRTo: 0,
  aboard: 620,
  notch: 8,
  noseS: 0,
  lane: 0,
  inverter: S.inverter || 'toshiba',
  wrap: 'none',
  inTunnel: 0,
};

let trip = null;
let paTimer = 0;
const look = { yaw: 0, pitch: 0, dist: 34, angle: 0.62 };
const freePos = new THREE.Vector3(0, 28, 0);
const keys = new Set();

function showPaBanner(text) {
  const el = $('paBanner');
  el.textContent = text;
  el.hidden = false;
  paTimer = 6.5;
}

// Compute scissor rect for cab windscreen so world only rasterizes visible window pixels
function windowArea() {
  cabCam.updateMatrixWorld(true);
  let x0 = 1, y0 = 1, x1 = -1, y1 = -1;
  for (const w of CAB_WINDOWS) {
    const projected = w.map(p => new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(cabCam.matrixWorldInverse));
    if (projected.some(p => p.z >= -0.05)) return null;
    for (const p of projected) {
      const ndc = p.clone().applyMatrix4(cabCam.projectionMatrix);
      x0 = Math.min(x0, ndc.x); x1 = Math.max(x1, ndc.x);
      y0 = Math.min(y0, ndc.y); y1 = Math.max(y1, ndc.y);
    }
  }
  x0 = clamp(x0, -1, 1); x1 = clamp(x1, -1, 1);
  y0 = clamp(y0, -1, 1); y1 = clamp(y1, -1, 1);
  if (x1 <= x0 || y1 <= y0) return [0, 0, 0, 0];
  return [
    ((x0 + 1) / 2) * innerWidth,
    ((y0 + 1) / 2) * innerHeight,
    ((x1 - x0) / 2) * innerWidth,
    ((y1 - y0) / 2) * innerHeight,
  ];
}

function updateWeather() {
  weatherState = applyWeather(S.time, S.rain, { sun, amb, fog, skyMat, bldgMat: city?.bldgMat });
  renderer.toneMappingExposure = weatherState.exp;
}

function startRoute(key) {
  const def = ROUTES[key] || ROUTES.tunnelRun;
  trip = routeMgr.makeTrip(def.from, def.to, { free: !!def.free });
  st.dir = trip.dir;
  st.lane = trip.lane;
  const startSt = track.stations[trip.from];
  // Position nose cleanly at station stopping mark (+46.6 m in direction of travel)
  st.noseS = startSt.s + trip.dir * 46.6;
  st.doorL = st.doorR = st.doorLTo = st.doorRTo = 0;
  st.notch = 8;
  st.power = true;
  st.panto = st.pantoTo = 1;
  motion.reset();
  ride.reset();
  tbs.atoActive = false;
  tbs.mode = S.mode || 'ato';
  pa.reset();

  const destName = trip.to === 12 ? 'ANTIPOLO' : (trip.to === 0 ? 'RECTO' : track.stations[trip.to].name.toUpperCase());
  train.setDest(destName);
  train.setLights(st.headlights, trip.dir > 0 ? 0 : 1);
  train.place(track, st.noseS, st.lane, null, trip.dir > 0 ? 0 : 1);
  const sp = track.at(st.noseS, track.trackOffset(st.lane, st.noseS));
  freePos.set(sp.p[0] + 25, sp.p[1] + 18, sp.p[2] + 35);
  look.pitch = -0.09;
  look.yaw = 0;
}

function togoDist() {
  if (!trip) return 0;
  const nextSt = track.stations[trip.next];
  const markS = nextSt.s + trip.dir * 46.6;
  return (markS - st.noseS) * trip.dir;
}

function setDoors(side, open) {
  if (side === 'L') {
    st.doorLTo = open ? 1 : 0;
    if (open) audio?.doorOpen(); else audio?.doorClose();
  } else {
    st.doorRTo = open ? 1 : 0;
    if (open) audio?.doorOpen(); else audio?.doorClose();
  }
  if (open && trip) {
    trip.doorsOpened = true;
    tbs.atoActive = false;
  }
}

function arriveAt(idx) {
  trip.current = idx;
  trip.stopped = true;
  trip.stopsDone++;
  const err = Math.abs(togoDist());
  trip.stopErrors.push(+err.toFixed(2));
  if (idx === trip.to && !trip.free) {
    trip.finished = true;
    showPaBanner(`Arrived at ${track.stations[idx].name} Terminal! Avg stop error: ${(trip.stopErrors.reduce((a, b) => a + b, 0) / trip.stopErrors.length).toFixed(2)} m.`);
  } else {
    trip.next = clamp(idx + trip.dir, 0, track.stations.length - 1);
    const side = routeMgr.platformSide(idx, trip.dir);
    showPaBanner(`Stopped at ${track.stations[idx].name} (err ${err.toFixed(2)} m). Open ${side === 'L' ? 'LEFT (A)' : 'RIGHT (D)'} doors.`);
  }
}

function simulate(dt) {
  if (!trip) return;

  // Doors animation
  st.doorL += clamp(st.doorLTo - st.doorL, -dt / 1.8, dt / 1.8);
  st.doorR += clamp(st.doorRTo - st.doorR, -dt / 1.8, dt / 1.8);
  const doorsClosed = st.doorL < 0.02 && st.doorR < 0.02;

  // Pantograph rise/lower
  st.panto += clamp(st.pantoTo - st.panto, -dt / 3.0, dt / 3.0);

  // Wiper animation
  if (st.wiper > 0 && st.power) {
    st.wiperPhase = (Math.sin(performance.now() * (st.wiper === 2 ? 0.009 : 0.0045)) + 1) * 0.5;
  } else {
    st.wiperPhase = lerp(st.wiperPhase, 0, dt * 6);
  }

  // Average track grade under 4-car consist
  const g1 = track.at(st.noseS - 12 * trip.dir).g;
  const g2 = track.at(st.noseS - 46 * trip.dir).g;
  const g3 = track.at(st.noseS - 80 * trip.dir).g;
  motion.slope = (g1 + g2 + g3) / 3;
  motion.load = st.aboard * 60;
  motion.notch = st.notch;

  const dist = togoDist();
  const kmh = motion.v * 3.6;

  // Siemens TBS100 ATC update (Manual Advisory / ATP Protected / ATO GoA 2)
  const atc = tbs.update({
    dt,
    kmh,
    distToStop: dist,
    nextStation: track.stations[trip.next],
    doorsClosed,
    powerOn: st.power,
    pantoReady: st.panto > 0.9,
    redAhead: false,
    curveAhead: Math.abs(track.at(st.noseS + 40 * trip.dir).bank || 0),
  });

  if (atc.autoNotch !== null) {
    st.notch = atc.autoNotch;
    motion.notch = st.notch;
  }

  const v = motion.step(dt, {
    canPower: st.power && st.panto > 0.9 && doorsClosed,
    dir: trip.dir,
    forceBrake: atc.forceBrake,
    eb: st.notch === 0,
  });

  // Advance train along track spline
  st.noseS = clamp(st.noseS + v * trip.dir * dt, track.start + 96, track.end - 96);

  // Auto-detect stop arrival at next station
  if (!trip.stopped && v < 0.08 && Math.abs(togoDist()) < 5.0 && trip.next !== trip.current) {
    motion.v = 0;
    arriveAt(trip.next);
  } else if (v > 0.5 && trip.stopped) {
    trip.stopped = false;
    trip.doorsOpened = false;
    // Advance target if leaving starting station
    if (trip.next === trip.current && !trip.finished) {
      trip.next = clamp(trip.current + trip.dir, 0, track.stations.length - 1);
    }
  }

  // Update switches, suspension, train transforms, signals, AI traffic, PA
  switches.update(dt);
  const sp = track.at(st.noseS, track.trackOffset(st.lane, st.noseS));
  const sus = ride.step(dt, st.noseS, v, motion.a, sp.bank || 0);
  train.place(track, st.noseS, st.lane, sus, trip.dir > 0 ? 0 : 1);
  train.setDoors(st.doorR, st.doorL);
  train.setDoorLamps(st.doorRTo !== st.doorR || st.doorR > 0.1, st.doorLTo !== st.doorL || st.doorL > 0.1, performance.now() * 0.001);
  train.setPanto(st.panto);
  train.setWiper(st.wiperPhase);
  train.setLights(st.headlights, trip.dir > 0 ? 0 : 1);

  stnSys.updateSignals(st.noseS, st.lane);
  traffic.update(dt);

  // Working Saloon PIDS update
  pids.update({
    currentIdx: trip.current,
    nextIdx: trip.next,
    dir: trip.dir,
    doorSide: st.doorL > 0.2 ? 'L' : (st.doorR > 0.2 ? 'R' : ''),
    clock: weatherState.clock,
    blink: Math.floor(performance.now() * 0.002) % 2 === 0,
    kmh: v * 3.6,
    status: trip.stopped ? 'stopped' : 'running',
  });

  // Bilingual EN/TL PA announcements
  pa.update({
    trip,
    stations: track.stations,
    distToStop: dist,
    kmh: v * 3.6,
    stopped: trip.stopped,
    audio,
  });

  if (paTimer > 0) {
    paTimer -= dt;
    if (paTimer <= 0) $('paBanner').hidden = true;
  }

  // Free cam keyboard movement
  if (view === 4) {
    const moveSpeed = (keys.has('shift') ? 65 : 22) * dt;
    const fwd = new THREE.Vector3();
    cam.getWorldDirection(fwd);
    const right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    if (keys.has('w')) freePos.addScaledVector(fwd, moveSpeed);
    if (keys.has('s')) freePos.addScaledVector(fwd, -moveSpeed);
    if (keys.has('d')) freePos.addScaledVector(right, moveSpeed);
    if (keys.has('a')) freePos.addScaledVector(right, -moveSpeed);
    if (keys.has('e')) freePos.y += moveSpeed;
    if (keys.has('q')) freePos.y = Math.max(0.5, freePos.y - moveSpeed);
  }

  // Audio DSP update with real-time tunnel reverb morph
  audio?.update({
    kmh: v * 3.6,
    effort: motion.effort,
    inverter: st.inverter,
    inTunnel: st.inTunnel,
    muted: !started,
  });
}

function updateCamerasAndTunnel(dt) {
  const activeMode = VIEWS[view];
  const nosePos = track.at(st.noseS, track.trackOffset(st.lane, st.noseS));
  const yaw = Math.atan2(nosePos.t[0], nosePos.t[2]) + (trip?.dir < 0 ? Math.PI : 0);

  if (activeMode === 'cab') {
    cabCam.position.set(CAB_EYE[0], CAB_EYE[1] + ride.head.z.x * 0.1, CAB_EYE[2] + ride.head.z.x * 0.3);
    cabCam.rotation.order = 'YXZ';
    cabCam.rotation.set(look.pitch + ride.head.pitch.x, look.yaw, ride.head.roll.x);
    cabCam.aspect = innerWidth / innerHeight;
    cabCam.updateProjectionMatrix();

    // Sync world camera to front nose position for aligned perspective through windscreen
    cam.position.set(nosePos.p[0], nosePos.p[1] + 2.52, nosePos.p[2]);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(
      look.pitch + ride.head.pitch.x - Math.atan(nosePos.g) * (trip?.dir < 0 ? -1 : 1),
      yaw + look.yaw + Math.PI,
      ride.head.roll.x
    );
    cam.fov = 64;
  } else if (activeMode === 'outside') {
    const midS = st.noseS - (trip?.dir || 1) * CAR_LENGTH * 0.7;
    const mid = track.at(midS, track.trackOffset(st.lane, midS));
    const inKat = track.tunnelFactor(midS) > 0.35;
    if (inKat) {
      // Frame cleanly inside the illuminated Katipunan Underground station hall
      cam.position.set(
        mid.p[0] - mid.r[0] * 6.8 + mid.t[0] * 14,
        mid.p[1] + 3.6,
        mid.p[2] - mid.r[2] * 6.8 + mid.t[2] * 14
      );
      cam.lookAt(mid.p[0], mid.p[1] + 2.3, mid.p[2]);
      cam.fov = 60;
    } else {
      const a = yaw + look.angle;
      cam.position.set(
        mid.p[0] + Math.sin(a) * look.dist,
        mid.p[1] + 5.8 + Math.sin(clamp(look.pitch + 0.14, 0.04, 0.7)) * look.dist * 0.35,
        mid.p[2] + Math.cos(a) * look.dist
      );
      cam.lookAt(mid.p[0], mid.p[1] + 2.4, mid.p[2]);
      cam.fov = 52;
    }
  } else if (activeMode === 'saloon') {
    // Inside Car 2 looking forward at working LED route strip + PARDS/TUBE LCDs
    const c2S = st.noseS - (trip?.dir || 1) * CAR_LENGTH * 1.45;
    const sp = track.at(c2S, track.trackOffset(st.lane, c2S));
    cam.position.set(sp.p[0], sp.p[1] + 2.65, sp.p[2]);
    const tgt = track.at(c2S + (trip?.dir || 1) * 12, track.trackOffset(st.lane, c2S + (trip?.dir || 1) * 12));
    cam.lookAt(tgt.p[0], tgt.p[1] + 2.7, tgt.p[2]);
    cam.fov = 68;
  } else if (activeMode === 'trackside') {
    const ts = track.at(st.noseS + (trip?.dir || 1) * 42, track.trackOffset(st.lane, st.noseS) + 12);
    cam.position.set(ts.p[0], ts.p[1] + 3.8, ts.p[2]);
    cam.lookAt(nosePos.p[0], nosePos.p[1] + 2.2, nosePos.p[2]);
    cam.fov = 48;
  } else {
    cam.position.copy(freePos);
    cam.rotation.order = 'YXZ';
    cam.rotation.set(look.pitch, look.yaw, 0);
    cam.fov = 58;
  }
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();

  // Keep sky dome centered on camera
  sky.position.copy(cam.position);

  // Determine nearest track s for camera -> Katipunan Underground Transition
  const nearCam = track.near(cam.position.x, cam.position.z);
  const camS = activeMode === 'cab' || activeMode === 'saloon' ? st.noseS : nearCam.s;
  st.inTunnel = tunnel.update(
    camS,
    weatherState.baseSunI,
    weatherState.baseAmbI,
    sun,
    amb,
    fog,
    weatherState.baseFogColor,
    weatherState.baseFogDensity,
    st.headlights
  );

  // Position headlight beam cone when in Katipunan tunnel
  const hDir = new THREE.Vector3(nosePos.t[0] * (trip?.dir || 1), nosePos.g, nosePos.t[2] * (trip?.dir || 1)).normalize();
  tunnel.placeBeam(new THREE.Vector3(...nosePos.p), hDir);

  // Sun shadow target tracks active train/camera
  sun.target.position.set(Math.round(cam.position.x / 6) * 6, 0, Math.round(cam.position.z / 6) * 6);
  sun.position.copy(sun.target.position).addScaledVector(weatherState.sunDir, 150);

  // Update 3D rain (blocked automatically inside Katipunan underground tunnel!)
  rain.update(dt, cam.position, weatherState.rainAmount, st.inTunnel > 0.25);

  // Hide front car mesh while in cab view so windscreen stays completely clear
  train.cars[0].group.visible = activeMode !== 'cab' || trip?.dir < 0;
  train.cars[3].group.visible = activeMode !== 'cab' || trip?.dir > 0;
}

function updateHud() {
  if (!started || !trip) return;
  const nextSt = track.stations[trip.next];
  const dist = Math.max(0, Math.round(togoDist()));
  $('nextStn').textContent = `${nextSt.code} ${nextSt.name}`;
  $('tripMeta').textContent = `${dist} m · ${trip.stopped ? 'STOPPED' : 'EN ROUTE'} · ${st.doorL > 0.1 ? 'Doors L Open' : st.doorR > 0.1 ? 'Doors R Open' : 'Doors Closed'} · ${st.inverter.toUpperCase()}`;
  $('tunnelTag').hidden = st.inTunnel < 0.15;
  $('kmh').textContent = String(Math.round(motion.v * 3.6));
  $('lim').textContent = `LIMIT ${Math.round(tbs.limitKmh)} · ${tbs.overspeed ? 'OVERSPEED!' : '1,500 V DC'}`;
  $('lim').style.color = tbs.overspeed ? '#ef4444' : '#22c55e';
  $('notchOut').textContent = NOTCHES[st.notch] || 'N';
  $('bAto').classList.toggle('active', tbs.atoActive);
  $('bAto').textContent = tbs.atoActive ? 'ATO Active' : 'ATO Start (B)';
  $('bMode').textContent = `Mode: ${tbs.mode.toUpperCase()} (M)`;
  $('bView').textContent = `View: ${VIEWS[view]} (V)`;

  const sw = switches.nextAhead(st.noseS, trip.dir, 600);
  if (sw) {
    $('switchBar').hidden = false;
    $('switchBar').textContent = `${sw.name} (${Math.round(sw.dist)} m) · ${sw.on ? 'DIVERGING' : 'MAIN'} · Press Q/E`;
  } else {
    $('switchBar').hidden = true;
  }
}

let lastT = performance.now();
function frame(now) {
  const dt = clamp((now - lastT) * 0.001, 0.001, 0.05);
  lastT = now;
  if (!ready) return;

  if (showroom?.on) {
    showroom.render(dt);
    return;
  }

  if (!started) {
    // Slow cinematic orbit above Cubao / Santolan on menu screen
    look.angle += dt * 0.08;
    const mid = track.at(track.stations[7].s, 0);
    cam.position.set(mid.p[0] + Math.sin(look.angle) * 58, mid.p[1] + 22, mid.p[2] + Math.cos(look.angle) * 58);
    cam.lookAt(mid.p[0], mid.p[1] + 2.5, mid.p[2]);
    sky.position.copy(cam.position);
    traffic.update(dt);
    fx.begin();
    renderer.render(world, cam);
    fx.end(S.bloom ? 0.2 : 0, S.bloom);
    return;
  }

  simulate(dt);
  updateCamerasAndTunnel(dt);

  const isCab = VIEWS[view] === 'cab';
  if (isCab) {
    cab.update({
      ...st,
      mode: tbs.mode,
      atoActive: tbs.atoActive,
      limitKmh: tbs.limitKmh,
      targetKmh: tbs.targetKmh,
      overspeed: tbs.overspeed,
      distToStop: togoDist(),
      kmh: motion.v * 3.6,
      effort: motion.effort,
      clock: weatherState.clock,
      doorsOpen: st.doorL > 0.1 || st.doorR > 0.1,
      nextName: track.stations[trip.next]?.name,
      nextMeta: `${track.stations[trip.next]?.code} · ${track.stations[trip.next]?.platformType.toUpperCase()}`,
      alarm: tbs.alarm,
      switchLabel: switches.nextAhead(st.noseS, trip.dir, 600)?.name || '',
    });
  }

  // Dual-scene render with windowArea() scissor-rect culling
  fx.begin();
  const area = isCab ? windowArea() : null;
  if (area) fx.clip(area);
  if (!area || (area[2] > 1 && area[3] > 1)) {
    renderer.render(world, cam);
  }
  fx.clip(null);

  if (isCab) {
    renderer.clearDepth();
    renderer.render(cab.scene, cabCam);
  }
  fx.end(S.bloom ? (0.18 + st.inTunnel * 0.22 + weatherState.night * 0.18) : 0, S.bloom);

  updateHud();
}

function saveShot() {
  const a = document.createElement('a');
  a.download = `lrt2-screenshot-${Date.now()}.png`;
  a.href = canvas.toDataURL('image/png');
  a.click();
}

function bindEvents() {
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight);
    fx.resize();
  });

  // Menu controls
  $('btnDrive').onclick = () => {
    S.mode = $('selMode').value;
    S.inverter = $('selInverter').value;
    S.time = Number($('selTime').value);
    S.rain = $('selRain').value;
    S.preset = $('selQuality').value;
    st.inverter = S.inverter;
    saveSettings(S);
    updateWeather();
    if (!audio) audio = makeAudio(S.vol);
    audio?.resume();
    startRoute($('selRoute').value);
    started = true;
    $('menu').hidden = true;
    $('hud').hidden = false;
  };

  $('btnShowroom').onclick = () => {
    $('menu').hidden = true;
    $('showroom').hidden = false;
    showroom.open();
  };
  $('btnCloseShowroom').onclick = () => {
    showroom.close();
    $('showroom').hidden = true;
    $('menu').hidden = false;
  };
  $('btnHelpMenu').onclick = () => $('help').showModal();
  $('bHelp').onclick = () => $('help').showModal();
  $('bMenu').onclick = () => {
    started = false;
    $('hud').hidden = true;
    $('menu').hidden = false;
  };

  // Wrap picker buttons in showroom
  const wb = $('wrapButtons');
  WRAPS.forEach((w, i) => {
    const b = document.createElement('button');
    b.textContent = w.name;
    if (i === 0) b.classList.add('active');
    b.onclick = () => {
      wb.querySelectorAll('button').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      st.wrap = w.id;
      showroom.setWrap(w.id);
      train.setWrap(w.id);
    };
    wb.appendChild(b);
  });

  // HUD buttons
  $('bView').onclick = () => { view = (view + 1) % VIEWS.length; };
  $('bMode').onclick = () => {
    const order = ['ato', 'atp', 'manual'];
    tbs.mode = order[(order.indexOf(tbs.mode) + 1) % order.length];
    if (tbs.mode !== 'ato') tbs.atoActive = false;
  };
  $('bTime').onclick = () => { S.time = (S.time + 1) % TIMES.length; updateWeather(); };
  $('bRain').onclick = () => {
    const order = ['off', 'light', 'heavy'];
    S.rain = order[(order.indexOf(S.rain) + 1) % order.length];
    updateWeather();
  };
  $('bPower').onclick = () => { st.notch = Math.min(12, st.notch + 1); tbs.atoActive = false; };
  $('bBrake').onclick = () => { st.notch = Math.max(0, st.notch - 1); tbs.atoActive = false; };
  $('bAto').onclick = () => {
    if (tbs.mode !== 'ato') tbs.mode = 'ato';
    if (st.doorL > 0.05 || st.doorR > 0.05) {
      showPaBanner('Close passenger doors before engaging ATO Start.');
      return;
    }
    tbs.atoActive = !tbs.atoActive;
  };
  $('bDoorL').onclick = () => setDoors('L', st.doorLTo < 0.5);
  $('bDoorR').onclick = () => setDoors('R', st.doorRTo < 0.5);
  $('bHorn').onclick = () => audio?.horn();
  $('bEb').onclick = () => { st.notch = 0; tbs.atoActive = false; audio?.alarm(); };

  // Pointer drag for orbiting / cab raycast clicking
  let dragging = false, px = 0, py = 0, moved = 0;
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  canvas.addEventListener('pointerdown', e => {
    dragging = true; px = e.clientX; py = e.clientY; moved = 0;
  });
  addEventListener('pointermove', e => {
    if (showroom?.on && dragging) {
      showroom.turn(e.clientX - px, e.clientY - py);
      px = e.clientX; py = e.clientY;
      return;
    }
    if (dragging) {
      const dx = e.clientX - px, dy = e.clientY - py;
      moved += Math.hypot(dx, dy);
      px = e.clientX; py = e.clientY;
      if (VIEWS[view] === 'outside') {
        look.angle -= dx * 0.006;
        look.pitch = clamp(look.pitch + dy * 0.004, -0.2, 0.7);
      } else {
        look.yaw = clamp(look.yaw - dx * 0.004, -1.2, 1.2);
        look.pitch = clamp(look.pitch - dy * 0.004, -0.7, 0.7);
      }
    } else if (started && VIEWS[view] === 'cab') {
      ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, cabCam);
      const hits = ray.intersectObjects(cab.hot, false);
      if (hits.length) {
        $('hoverTip').textContent = hits[0].object.userData.tip;
        $('hoverTip').hidden = false;
      } else {
        $('hoverTip').hidden = true;
      }
    }
  });
  addEventListener('pointerup', e => {
    if (dragging && moved < 6 && started && VIEWS[view] === 'cab') {
      ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
      ray.setFromCamera(ndc, cabCam);
      const hits = ray.intersectObjects(cab.hot, false);
      if (hits.length) {
        const ctl = hits[0].object.userData.ctl;
        if (ctl === 'ato') $('bAto').click();
        else if (ctl === 'mode') $('bMode').click();
        else if (ctl === 'doorL') $('bDoorL').click();
        else if (ctl === 'doorR') $('bDoorR').click();
        else if (ctl === 'eb') $('bEb').click();
        else if (ctl === 'reverser' && trip) { trip.dir = -trip.dir; st.dir = trip.dir; }
      }
    }
    dragging = false;
  });
  canvas.addEventListener('wheel', e => {
    if (showroom?.on) showroom.zoom(e.deltaY);
    else if (VIEWS[view] === 'outside') look.dist = clamp(look.dist + e.deltaY * 0.04, 14, 90);
  }, { passive: true });

  // Keyboard shortcuts
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    keys.add(k);
    if (!started) return;
    if (k === 'v') { view = (view + 1) % VIEWS.length; }
    else if (k === 'w' && view !== 4) { st.notch = Math.min(12, st.notch + 1); tbs.atoActive = false; }
    else if (k === 's' && view !== 4) { st.notch = Math.max(0, st.notch - 1); tbs.atoActive = false; }
    else if (k === ' ') { e.preventDefault(); $('bEb').click(); }
    else if (k === 'b') { $('bAto').click(); }
    else if (k === 'm') { $('bMode').click(); }
    else if (k === 'a' && view !== 4) { $('bDoorL').click(); }
    else if (k === 'd' && view !== 4) { $('bDoorR').click(); }
    else if (k === 'h') { audio?.horn(); }
    else if (k === 'k') { st.power = !st.power; }
    else if (k === 'p') { st.pantoTo = st.pantoTo > 0.5 ? 0 : 1; }
    else if (k === 'l') { st.headlights = !st.headlights; }
    else if (k === 'o') { st.wiper = (st.wiper + 1) % 3; }
    else if (k === 't') { $('bTime').click(); }
    else if (k === 'c') { view = view === 4 ? 0 : 4; }
    else if (k === 'x') { saveShot(); }
    else if (k === 'q' || k === 'e') {
      const sw = switches.nextAhead(st.noseS, trip.dir, 600);
      if (sw) switches.toggle(sw.id);
    }
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
}

async function boot() {
  try {
    m = makeMaterials();
    track = await loadTrack();
    pids = makePids(track.stations);
    routeMgr = makeRouteManager(track);
    tbs = makeTbs100();
    motion = makeMotion();
    ride = makeRide(4);
    pa = makePa(showPaBanner);

    viaducts = buildViaducts(world, track, m);
    switches = buildSwitches(world, track, m);
    depot = buildSantolanDepot(world, track, m);
    tunnel = buildTunnel(world, track, m);
    stnSys = buildStations(world, track, m);
    city = buildCity(world, track, m, { quality: S.city });
    buildLandmarks(world, track, m);

    train = buildTrain2000(m, pids, { fleetBase: 2001, dest: 'ANTIPOLO', includeInterior: true });
    world.add(train.root);

    cab = buildCab2000(m);
    showroom = makeShowroom(renderer, m, pids);
    rain = makeRain(world);
    traffic = makeTraffic(world, track, m);
    crowd = await makeCrowd(world, track);

    startRoute('tunnelRun');
    updateWeather();
    bindEvents();

    ready = true;
    $('loadStatus').textContent = `Ready · ${track.stations.length} stations loaded · ${crowd.count} commuters · Santolan Depot (24-train yard) · Press Drive LRT-2!`;
    renderer.setAnimationLoop(frame);

    // Expose automated QA handle under ?test
    if (qs.has('test')) {
      window.LRT2 = {
        get ready() { return ready; },
        get track() { return track; },
        get st() { return st; },
        get trip() { return trip; },
        get tbs() { return tbs; },
        get motion() { return motion; },
        get view() { return view; },
        setView(v) { view = v; },
        startRoute(key) { startRoute(key); started = true; $('menu').hidden = true; $('hud').hidden = false; },
        openShowroom() { $('menu').hidden = true; $('showroom').hidden = false; showroom.open(); },
        closeShowroom() { showroom.close(); $('showroom').hidden = true; },
        setWrap(id) { st.wrap = id; showroom.setWrap(id); train.setWrap(id); },
        setTime(i) { S.time = i; updateWeather(); },
        setRain(r) { S.rain = r; updateWeather(); },
        setFreePos(x, y, z, yaw, pitch) { freePos.set(x, y, z); look.yaw = yaw; look.pitch = pitch; view = 4; },
        jumpToStation(idx, offset = 0) {
          const s = track.stations[idx];
          st.noseS = s.s + (trip?.dir || 1) * (46.6 + offset);
          trip.current = idx;
          trip.next = clamp(idx + trip.dir, 0, track.stations.length - 1);
          trip.stopped = offset === 0;
          motion.reset();
          updateCamerasAndTunnel(0.016);
        },
        step(dt) { simulate(dt); updateCamerasAndTunnel(dt); },
        togoDist,
        platformSide: (idx, dir) => routeMgr.platformSide(idx, dir),
        frame: () => frame(performance.now()),
        crowdCount: crowd.count,
        setDoors,
      };
    }
  } catch (err) {
    console.error('LRT-2 Boot Error:', err);
    $('loadStatus').textContent = 'Boot error: ' + (err?.message || err);
  }
}

boot();
