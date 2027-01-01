/**
 * LRT-2 Procedural Web Audio Engine:
 *  - Dual IGBT-VVVF traction inverter synthesis:
 *      * 'toshiba' (2003 original): iconic stepped async->multi-pulse melodic whine
 *      * 'woojin'  (2021+ rehab):   cleaner high-frequency linear carrier whine
 *  - Real-time viaduct <-> Katipunan concrete tunnel ConvolverNode reverb morphing
 *  - Rolling steel roar, Carrier AC hum, dual-tone horn, door chime/warning, ATP alarm
 */
function makeImpulse(ctx, seconds = 1.4, decay = 2.6) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return buf;
}

export function makeAudio(vol = 0.8) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  const ctx = new Ctx();
  const master = ctx.createGain();
  master.gain.value = vol;
  master.connect(ctx.destination);

  // Dry bus + concrete tunnel wet ConvolverNode
  const dry = ctx.createGain();
  dry.gain.value = 0.88;
  dry.connect(master);

  const convolver = ctx.createConvolver();
  convolver.buffer = makeImpulse(ctx, 1.45, 2.2);
  const wet = ctx.createGain();
  wet.gain.value = 0.08;
  convolver.connect(wet);
  wet.connect(master);

  const bus = ctx.createGain();
  bus.connect(dry);
  bus.connect(convolver);

  // Dual oscillators for IGBT-VVVF harmonic traction synth
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const vvvfGain = ctx.createGain();
  const vvvfFilter = ctx.createBiquadFilter();
  vvvfFilter.type = 'bandpass';
  vvvfFilter.frequency.value = 680;
  vvvfFilter.Q.value = 1.8;
  osc1.type = 'triangle';
  osc2.type = 'sine';
  vvvfGain.gain.value = 0;
  osc1.connect(vvvfFilter);
  osc2.connect(vvvfFilter);
  vvvfFilter.connect(vvvfGain);
  vvvfGain.connect(bus);
  osc1.start();
  osc2.start();

  // Rolling noise bed (filtered pink/white noise)
  const noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const rollSrc = ctx.createBufferSource();
  rollSrc.buffer = noiseBuf;
  rollSrc.loop = true;
  const rollFilter = ctx.createBiquadFilter();
  rollFilter.type = 'lowpass';
  rollFilter.frequency.value = 260;
  const rollGain = ctx.createGain();
  rollGain.gain.value = 0;
  rollSrc.connect(rollFilter);
  rollFilter.connect(rollGain);
  rollGain.connect(bus);
  rollSrc.start();

  function playTone(freq, dur = 0.25, gainVal = 0.14, type = 'sine', delay = 0) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gainVal, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(bus);
    o.start(t);
    o.stop(t + dur + 0.04);
  }

  function update({ kmh = 0, effort = 0, inverter = 'toshiba', inTunnel = 0, muted = false }) {
    if (ctx.state === 'suspended') return;
    const t = ctx.currentTime;
    master.gain.setTargetAtTime(muted ? 0 : vol, t, 0.08);

    // Acoustic morphing: dry viaduct -> booming Katipunan concrete box
    dry.gain.setTargetAtTime(0.9 - inTunnel * 0.25, t, 0.18);
    wet.gain.setTargetAtTime(0.08 + inTunnel * 0.52, t, 0.18);

    const activeEffort = Math.min(1, Math.abs(effort) / 0.8);
    if (inverter === 'woojin') {
      // Smoother high-frequency carrier whine (Woojin 2021+ upgrade)
      const f = 540 + kmh * 11.5;
      osc1.type = 'sine';
      osc1.frequency.setTargetAtTime(f, t, 0.05);
      osc2.frequency.setTargetAtTime(f * 1.5, t, 0.05);
      vvvfFilter.frequency.setTargetAtTime(Math.min(2600, f * 1.1), t, 0.06);
      vvvfGain.gain.setTargetAtTime(activeEffort * (kmh > 0.5 ? 0.065 : 0.01), t, 0.08);
    } else {
      // Toshiba 2003 iconic stepped async -> multi-pulse synchronous melodic whine
      let f = 220;
      if (kmh < 14) f = 310 + kmh * 22;
      else if (kmh < 28) f = 380 + (kmh - 14) * 28;
      else if (kmh < 45) f = 490 + (kmh - 28) * 19;
      else f = 620 + (kmh - 45) * 9.5;
      osc1.type = 'triangle';
      osc1.frequency.setTargetAtTime(f, t, 0.04);
      osc2.frequency.setTargetAtTime(f * 1.25, t, 0.04);
      vvvfFilter.frequency.setTargetAtTime(Math.min(2200, f * 1.2), t, 0.05);
      vvvfGain.gain.setTargetAtTime(activeEffort * (kmh > 0.5 ? 0.095 : 0.015), t, 0.08);
    }

    // Rolling steel roar + tunnel low-mid boost
    const speedNorm = Math.min(1, kmh / 80);
    rollFilter.frequency.setTargetAtTime(180 + speedNorm * 680 + inTunnel * 220, t, 0.1);
    rollGain.gain.setTargetAtTime(speedNorm * (0.14 + inTunnel * 0.14), t, 0.1);
  }

  return {
    resume: () => ctx.resume().catch(() => {}),
    suspend: () => ctx.suspend().catch(() => {}),
    setVolume: v => { vol = v; },
    update,
    horn() {
      // Dual-tone LRTA 2000 class air horn
      playTone(311, 0.65, 0.16, 'sawtooth', 0);
      playTone(392, 0.65, 0.14, 'sawtooth', 0);
    },
    chime() {
      // Pleasant 3-note LRT-2 station announcement chime
      playTone(587.3, 0.35, 0.12, 'sine', 0.0);
      playTone(739.9, 0.35, 0.12, 'sine', 0.18);
      playTone(880.0, 0.55, 0.14, 'sine', 0.36);
    },
    doorOpen() {
      playTone(660, 0.28, 0.1, 'sine', 0);
      playTone(880, 0.42, 0.11, 'sine', 0.16);
    },
    doorClose() {
      for (let i = 0; i < 3; i++) playTone(1040, 0.16, 0.09, 'square', i * 0.34);
    },
    alarm() {
      playTone(980, 0.18, 0.08, 'square', 0);
    },
  };
}
