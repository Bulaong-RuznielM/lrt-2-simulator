import * as THREE from 'three';
import { clamp, lerp } from '../core/util.js';

export const TIMES = [
  { name: 'Day', el: 44, az: 125, sun: 0xfff7ed, si: 2.35, amb: 0xdbeafe, ai: 0.85, zen: 0x2563eb, hor: 0xbae6fd, fog: 0xbdd7ee, fd: 0.00042, exp: 1.0, night: 0.0, clock: '10:30' },
  { name: 'Sunset', el: 9, az: 262, sun: 0xfb923c, si: 2.1, amb: 0xfed7aa, ai: 0.62, zen: 0x3b0764, hor: 0xf97316, fog: 0xd8a39e, fd: 0.00062, exp: 1.04, night: 0.35, clock: '17:45' },
  { name: 'Night', el: -18, az: 280, sun: 0x93c5fd, si: 0.42, amb: 0x1e293b, ai: 0.55, zen: 0x020617, hor: 0x1e1b4b, fog: 0x0f172a, fd: 0.00075, exp: 1.25, night: 1.0, clock: '20:30' },
  { name: 'Sunrise', el: 12, az: 96, sun: 0xfde68a, si: 1.95, amb: 0xe0e7ff, ai: 0.72, zen: 0x3730a3, hor: 0xfbbf24, fog: 0xd6c7e2, fd: 0.00055, exp: 1.02, night: 0.18, clock: '06:15' },
];

export function buildSky(world) {
  const skyGeo = new THREE.SphereGeometry(6800, 32, 20);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZen: { value: new THREE.Color(0x2563eb) },
      uHor: { value: new THREE.Color(0xbae6fd) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3).normalize() },
      uSunCol: { value: new THREE.Color(0xfff7ed) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = vec4(p.xy, p.w * 0.999999, p.w);
      }`,
    fragmentShader: `
      uniform vec3 uZen;
      uniform vec3 uHor;
      uniform vec3 uSunDir;
      uniform vec3 uSunCol;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHor, uZen, pow(h, 0.55));
        float sunAmt = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
        col += uSunCol * pow(sunAmt, 12.0) * 0.25;
        col += uSunCol * pow(sunAmt, 240.0) * 1.4;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(skyGeo, skyMat);
  sky.name = 'sky-dome';
  world.add(sky);
  return { sky, skyMat };
}

export function applyWeather(timeIdx, rainLevel, { sun, amb, fog, skyMat, bldgMat }) {
  const t = TIMES[clamp(timeIdx, 0, TIMES.length - 1)];
  const r = rainLevel === 'heavy' ? 1.0 : (rainLevel === 'light' ? 0.45 : 0.0);
  const el = (t.el * Math.PI) / 180;
  const az = (t.az * Math.PI) / 180;
  const sunDir = new THREE.Vector3(
    Math.cos(el) * Math.sin(az),
    Math.sin(el),
    -Math.cos(el) * Math.cos(az)
  ).normalize();

  const grey = new THREE.Color(0x64748b);
  const zen = new THREE.Color(t.zen).lerp(grey, r * 0.65);
  const hor = new THREE.Color(t.hor).lerp(grey, r * 0.72);
  const fc = new THREE.Color(t.fog).lerp(grey, r * 0.72);

  skyMat.uniforms.uZen.value.copy(zen);
  skyMat.uniforms.uHor.value.copy(hor);
  skyMat.uniforms.uSunDir.value.copy(sunDir);
  skyMat.uniforms.uSunCol.value.setHex(t.sun);

  const sunI = t.si * (1 - r * 0.78);
  const ambI = t.ai + r * 0.28;
  sun.color.setHex(t.sun);
  sun.intensity = sunI;
  amb.color.setHex(t.amb);
  amb.intensity = ambI;
  fog.color.copy(fc);
  fog.density = t.fd + r * 0.0011;
  if (bldgMat) bldgMat.emissiveIntensity = Math.max(t.night * 0.9, r * 0.35);

  return { sunDir, baseSunI: sunI, baseAmbI: ambI, baseFogColor: fc.clone(), baseFogDensity: fog.density, rainAmount: r, night: t.night, clock: t.clock, exp: t.exp };
}
