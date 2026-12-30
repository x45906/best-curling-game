export function createSoundEngine() {
  let ctx = null;
  let master = null;
  let muted = false;
  let noiseBuffer = null;
  let brush = null;

  function getNoiseBuffer() {
    if (!ctx) return null;
    if (noiseBuffer) return noiseBuffer;
    const length = Math.floor(ctx.sampleRate);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
    return noiseBuffer;
  }

  function unlock() {
    try {
      if (!ctx) {
        const AudioCtor =
          window.AudioContext || window.webkitAudioContext;
        if (!AudioCtor) return;
        ctx = new AudioCtor();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.65;
        master.connect(ctx.destination);
        noiseBuffer = null;
      }
      if (ctx.state === "suspended") {
        const resumed = ctx.resume();
        if (resumed && typeof resumed.catch === "function") {
          resumed.catch(() => {});
        }
      }
    } catch {}
  }

  function throwWhoosh() {
    try {
      if (!ctx || !master) return;
      const noise = getNoiseBuffer();
      if (!noise) return;
      const source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.Q.value = 1.1;
      const filterFreq = filter.frequency;
      const now = ctx.currentTime;
      filterFreq.setValueAtTime(420, now);
      filterFreq.exponentialRampToValueAtTime(1300, now + 0.28);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.18, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(now);
      source.stop(now + 0.4);
    } catch {}
  }

  function collision(strength) {
    try {
      if (!ctx || !master) return;
      const s = Math.max(0, Number(strength) || 0);
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      const freq = 180 + Math.min(700, s * 1.2);
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(110, now + 0.08);
      const gain = ctx.createGain();
      const amp = Math.min(0.4, 0.04 + Math.sqrt(s) / 90);
      gain.gain.setValueAtTime(amp, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now);
      osc.stop(now + 0.13);
    } catch {}
  }

  function sweepStart() {
    try {
      if (!ctx || !master || brush) return;
      const noise = getNoiseBuffer();
      if (!noise) return;
      const source = ctx.createBufferSource();
      source.buffer = noise;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1750;
      filter.Q.value = 0.9;
      const gain = ctx.createGain();
      const now = ctx.currentTime;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.11, now + 0.08);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(now);
      brush = { source, filter, gain };
    } catch {}
  }

  function sweepStop() {
    try {
      if (!brush || !ctx) return;
      const { source, gain } = brush;
      brush = null;
      const now = ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value || 0.1), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      } catch {}
      try {
        source.stop(now + 0.16);
      } catch {}
    } catch {}
  }

  function scoreChime() {
    try {
      if (!ctx || !master) return;
      const notes = [659.25, 987.77];
      const now = ctx.currentTime;
      notes.forEach((freq, index) => {
        const start = now + index * 0.11;
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, start);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
        osc.connect(gain);
        gain.connect(master);
        osc.start(start);
        osc.stop(start + 0.55);
      });
    } catch {}
  }

  function setMuted(m) {
    muted = Boolean(m);
    try {
      if (master) master.gain.value = muted ? 0 : 0.65;
    } catch {}
  }

  return {
    unlock,
    throwWhoosh,
    collision,
    sweepStart,
    sweepStop,
    scoreChime,
    setMuted,
  };
}
