import { clamp } from '../core/util.js';

// Verified LRTA 2000 Class heavy-rail physics constants
export const MASS = 160100;      // kg tare (4 cars, 160.1 t)
export const POWER = 1.92e6;     // W (16 x 120 kW 3-phase AC induction)
export const ACCEL = 1.3;        // m/s^2 max service acceleration
export const SERVICE = 1.3;      // m/s^2 max service deceleration
export const EMERGENCY = 1.5;    // m/s^2 emergency braking deceleration
export const MAX_KMH = 80;       // Design & service ceiling

export function makeMotion() {
  return {
    v: 0,           // m/s forward speed
    a: 0,           // m/s^2 current acceleration
    effort: 0,      // jerk-limited traction/brake accel
    load: 0,        // passenger mass in kg (up to 1628 * 60 = ~97.7 t or crush 172 t)
    slope: 0,       // averaged track grade dy/ds
    notch: 8,       // 0=EB, 1..7=B7..B1, 8=N, 9..12=P1..P4
    step(dt, { canPower = true, dir = 1, forceBrake = 0, eb = false } = {}) {
      const k = MASS / (MASS + this.load); // Lightness ratio (~1.0 empty, ~0.48 crush)
      let target = 0;

      if (eb || this.notch === 0) {
        target = -k * EMERGENCY;
      } else if (forceBrake > 0) {
        target = -k * Math.max(forceBrake, this.notch < 8 ? ((8 - this.notch) / 7) * SERVICE : 0);
      } else if (this.notch < 8) {
        target = -k * ((8 - this.notch) / 7) * SERVICE;
      } else if (this.notch > 8 && canPower && dir !== 0) {
        const frac = (this.notch - 8) / 4;
        const maxPull = Math.min(ACCEL, POWER / (MASS * Math.max(Math.abs(this.v), 0.6)));
        target = k * maxPull * frac;
      }

      // Jerk limiting ramp rate
      const rate = eb || this.notch === 0 ? 3.8 : (target < 0 ? 1.5 : 0.95);
      if (this.effort < target) this.effort = Math.min(target, this.effort + rate * dt);
      else if (this.effort > target) this.effort = Math.max(target, this.effort - rate * dt);

      // Davis-style rolling + aerodynamic drag
      const av = Math.abs(this.v);
      const drag = av > 0.01 ? (0.011 + 0.00038 * av + 0.000085 * av * av) * Math.sign(this.v || 1) : 0;
      const grade = -9.81 * this.slope * (dir || 1);

      // Apply forces
      if (this.effort < 0 && av < 0.03) {
        this.v = 0;
        this.a = 0;
      } else {
        let acc = this.effort + grade - drag;
        // Clamp grade rollback when parked with service brake applied
        if (av < 0.05 && this.notch <= 7 && Math.abs(grade) < Math.abs(this.effort)) {
          this.v = 0;
          this.a = 0;
        } else {
          const nextV = this.v + acc * dt;
          if (this.effort < 0 && nextV < 0 && this.v >= 0) {
            this.v = 0;
            this.a = 0;
          } else {
            this.v = clamp(nextV, 0, (MAX_KMH + 15) / 3.6);
            this.a = acc;
          }
        }
      }
      return this.v;
    },
    reset() {
      this.v = 0;
      this.a = 0;
      this.effort = 0;
      this.notch = 8;
    },
  };
}
