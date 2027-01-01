import { clamp } from '../core/util.js';

/**
 * Siemens TBS100 Fixed-Block ATC Subsystem:
 *  - Mode 'manual': Advisory only (full player control, warns on overspeed/red)
 *  - Mode 'atp':    Protected manual (enforces braking curve & red-signal EB trip)
 *  - Mode 'ato':    Authentic GoA 2 Semi-Automatic Train Operation (STO)
 */
export function makeTbs100() {
  return {
    mode: 'ato',         // 'manual' | 'atp' | 'ato'
    atoActive: false,    // Engaged by pressing ATO Start (B) once doors closed
    limitKmh: 80,        // Current civil/block limit
    targetKmh: 0,        // Upcoming target speed
    distToStop: 0,       // Distance to next platform stopping mark (m)
    atpTrip: false,
    overspeed: false,
    alarm: '',

    update({ dt, kmh, distToStop, nextStation, doorsClosed, powerOn, pantoReady, redAhead, curveAhead = 0 }) {
      void dt;
      // Compute line speed limit: 80 km/h normal, 55 near stations, 45 inside tight curve/tunnel approach
      let limit = 80;
      if (Math.abs(distToStop) < 260) limit = 60;
      if (Math.abs(distToStop) < 90) limit = 40;
      if (curveAhead > 0.04) limit = Math.min(limit, 55);
      if (redAhead) limit = 0;

      // Dynamic ATP braking curve (comfortable 0.92 m/s^2 target curve)
      const d = Math.max(0, distToStop);
      const curveLimitKmh = Math.sqrt(2 * 0.95 * d) * 3.6;
      const targetKmh = redAhead ? 0 : Math.min(limit, Math.max(0, curveLimitKmh));

      this.limitKmh = limit;
      this.targetKmh = targetKmh;
      this.distToStop = distToStop;
      this.overspeed = kmh > limit + 3;
      this.atpTrip = false;
      this.alarm = '';

      let forceBrake = 0;
      let autoNotch = null;

      if (this.mode === 'atp') {
        if (redAhead && d < 25) {
          forceBrake = 1.5;
          this.atpTrip = true;
          this.alarm = 'ATP TRIP: RED SIGNAL';
        } else if (kmh > limit + 5) {
          forceBrake = 1.3;
          this.atpTrip = true;
          this.alarm = 'ATP OVERSPEED BRAKE';
        } else if (this.overspeed) {
          this.alarm = 'OVERSPEED';
        }
      } else if (this.mode === 'ato') {
        if (!powerOn || !pantoReady || !doorsClosed) {
          this.atoActive = false;
          this.alarm = !doorsClosed ? 'CLOSE DOORS FOR ATO' : (!pantoReady ? 'RAISE PANTOGRAPH' : 'POWER OFF');
          forceBrake = doorsClosed ? 0 : 0.9;
        } else if (this.atoActive) {
          // Smooth GoA 2 speed & precision-stop controller (calibrated for loaded 160t+ heavy rail)
          if (d <= 0.45) {
            autoNotch = 1; // Firm hold right on the stopping mark
            forceBrake = 1.35;
            if (kmh < 0.25) this.atoActive = false;
          } else {
            // Safe loaded deceleration curve (~0.58 m/s^2) so train never overshoots
            const desiredKmh = Math.min(
              limit,
              d < 460 ? Math.max(4.5, Math.sqrt(2 * 0.56 * Math.max(0, d - 0.35)) * 3.6) : 78
            );
            const err = desiredKmh - kmh;
            if (err > 10) autoNotch = 12;      // P4
            else if (err > 5) autoNotch = 11;  // P3
            else if (err > 2) autoNotch = 10;  // P2
            else if (err > 0.35) autoNotch = 9;// P1
            else if (err > -0.8) autoNotch = 8;// N (coast)
            else if (err > -2.5) autoNotch = 6;// B2
            else if (err > -5.0) autoNotch = 4;// B4
            else autoNotch = 1;                // B7 strong service brake
          }
          // Precision capture in final 16 m
          if (d < 16 && d > 0.45) {
            const safeKmh = Math.max(3.2, Math.sqrt(2 * 0.6 * d) * 3.6);
            if (kmh > safeKmh + 0.3) {
              const needed = (kmh / 3.6) ** 2 / Math.max(0.25, 2 * d);
              forceBrake = clamp(needed, 0.25, 1.45);
              autoNotch = forceBrake > 0.7 ? 1 : 4;
            } else if (kmh < 2.8) {
              forceBrake = 0;
              autoNotch = 9;
            }
          }
        }
      } else {
        if (this.overspeed) this.alarm = 'OVERSPEED WARNING';
        if (redAhead && d < 50) this.alarm = 'RED SIGNAL AHEAD';
      }

      void nextStation;
      return { forceBrake, autoNotch, atpTrip: this.atpTrip };
    },
  };
}
