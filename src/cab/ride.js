import { clamp, smoothstep } from '../core/util.js';

function spring(hz, damp) {
  let x = 0, v = 0;
  const w = Math.PI * 2 * hz;
  return {
    get x() { return x; },
    step(target, dt) {
      const n = Math.max(1, Math.ceil(dt * 180));
      const h = dt / n;
      for (let i = 0; i < n; i++) {
        v += (w * w * (target - x) - 2 * damp * w * v) * h;
        x += v * h;
      }
      return x;
    },
    kick(dv) { v += dv; },
    reset() { x = 0; v = 0; },
  };
}

/**
 * 4-car bolsterless bogie diaphragm air-spring suspension model.
 * Smoother lateral stability and softer vertical heave than articulated LRVs.
 */
export function makeRide(count = 4) {
  const cars = Array.from({ length: count }, () => ({
    y: spring(1.05, 0.22),
    x: spring(0.82, 0.26),
    pitch: spring(0.88, 0.3),
    roll: spring(0.68, 0.28),
  }));
  const head = {
    pitch: spring(1.25, 0.52),
    roll: spring(0.95, 0.55),
    z: spring(1.1, 0.55),
  };

  const out = cars.map(() => ({ y: 0, x: 0, pitch: 0, roll: 0 }));

  function step(dt, s, v, a, bank) {
    const k = smoothstep(0.5, 16, v);
    const fast = smoothstep(14, 24, v);
    for (let i = 0; i < count; i++) {
      const q = s - i * 23.3;
      const heave = (Math.sin(q * 0.27 + i) * 0.011 + Math.sin(q * 0.71) * 0.004 * fast) * k;
      const sway = (Math.sin(q * 0.19 + i * 1.4) * 0.012) * k;
      const pitchT = clamp(-a * 0.0024, -0.009, 0.009);
      const rollT = clamp(bank * 0.25 + sway * 0.4, -0.018, 0.018);

      out[i].y = cars[i].y.step(heave, dt);
      out[i].x = cars[i].x.step(sway, dt);
      out[i].pitch = cars[i].pitch.step(pitchT, dt);
      out[i].roll = cars[i].roll.step(rollT, dt);
    }
    head.pitch.step(clamp(-a * 0.009, -0.032, 0.024), dt);
    head.roll.step(clamp(bank * 0.35 + Math.sin(s * 0.21) * 0.004 * k, -0.03, 0.03), dt);
    head.z.step(clamp(a * 0.018, -0.055, 0.045), dt);
    return out;
  }

  function bump(k = 0.03) {
    cars.forEach(c => c.y.kick(-k * 1.2));
  }

  function reset() {
    cars.forEach(c => { c.y.reset(); c.x.reset(); c.pitch.reset(); c.roll.reset(); });
    head.pitch.reset(); head.roll.reset(); head.z.reset();
  }

  return { step, bump, reset, out, head };
}
