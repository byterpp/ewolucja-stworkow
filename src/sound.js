// All sounds are made on the spot from noise and simple waves.
let ctx, out, crowd, on = true;
export const sound = {
  get on() { return on; },
  set on(v) { on = v; if (out) out.gain.setTargetAtTime(v ? 0.5 : 0, ctx.currentTime, 0.05); },
  wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = new Audio(); out = ctx.createGain(); out.gain.value = on ? 0.5 : 0; out.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    crowd = ctx.createGain(); crowd.gain.value = 0; const s = ctx.createBufferSource(), low = ctx.createBiquadFilter(); s.buffer = this.noise; s.loop = true; low.type = 'bandpass'; low.frequency.value = 620; low.Q.value = 0.5; s.connect(low).connect(crowd).connect(out); s.start();
  },
  burst(freq, q, loud, long, type = 'lowpass') {
    if (!ctx) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime;
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + long); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 2, long + 0.05);
  },
  tone(freq, to, loud, long, type = 'sine') {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.001, t + long); o.connect(g).connect(out); o.start(t); o.stop(t + long + 0.05);
  },
  hit(pain) { const k = Math.min(1, pain / 26); this.burst(900 + 1600 * k, 0.8, 0.35 + 0.6 * k, 0.09 + 0.06 * k); this.tone(150, 48, 0.3 + 0.6 * k, 0.14 + 0.1 * k); },
  block() { this.burst(1500, 1.2, 0.22, 0.06, 'bandpass'); },
  thud() { this.tone(95, 34, 0.9, 0.35); this.burst(260, 0.6, 0.7, 0.3); },
  bell(n = 1) { for (let i = 0; i < n; i++) setTimeout(() => { for (const [f, l] of [[820, 0.22], [1370, 0.12], [2210, 0.06]]) this.tone(f, f * 0.995, l, 1.3); }, i * 260); },
  start() { this.burst(2400, 0.4, 0.5, 0.22, 'highpass'); this.tone(420, 90, 0.35, 0.12, 'square'); },
  cheer(level) { if (crowd) crowd.gain.setTargetAtTime(level, ctx.currentTime, 0.35); },
};
