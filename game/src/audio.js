// Sound: wind over the canopy that rises with speed, and a variometer that
// beeps faster and higher the stronger the thermal lifts you — exactly how
// real glider pilots hear rising air before they feel it.
let ctx = null, windGain = null, windFilter = null, nextBeep = 0;

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {           // soft brown-ish noise = wind
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer; src.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass"; windFilter.frequency.value = 520; windFilter.Q.value = 0.6;
    windGain = ctx.createGain(); windGain.gain.value = 0.0;
    src.connect(windFilter).connect(windGain).connect(ctx.destination);
    src.start();
  } catch (e) { ctx = null; }
}

export function updateAudio(s, now) {
  if (!ctx) return;
  const wind = Math.min(0.22, Math.max(0.015, (s.speed - 30) / 420));
  windGain.gain.setTargetAtTime(s.state === "flying" ? wind : 0.004, ctx.currentTime, 0.15);
  windFilter.frequency.setTargetAtTime(340 + s.speed * 7, ctx.currentTime, 0.2);
  if (s.state === "flying" && s.vario > 0.25 && now >= nextBeep) {
    const osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 620 + s.vario * 130;
    g.gain.setValueAtTime(0.055, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.11);
    osc.connect(g).connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + 0.12);
    nextBeep = now + Math.max(0.16, 0.72 - s.vario * 0.11);
  }
}
