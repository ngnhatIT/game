const rand = (a, b) => a + Math.random() * (b - a);
const MAX_PER_NAME = 5, MAX_VOICES = 36, RANGE = 42, LOOKAHEAD = 2.5;

function noiseBuffer(ctx, seconds) {
  const buf = ctx.createBuffer(1, seconds * ctx.sampleRate, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

// Đáp ứng xung của hầm đá: vài phản xạ sớm rồi đuôi vang tối dần.
function impulse(ctx, seconds) {
  const sr = ctx.sampleRate, buf = ctx.createBuffer(2, seconds * sr, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      low += (Math.random() * 2 - 1 - low) * (0.55 * (1 - t) ** 2 + 0.05);
      d[i] = low * (1 - t) ** 3.2 * Math.min(1, i / (0.008 * sr));
    }
    for (let k = 0; k < 7; k++) d[Math.floor(rand(0.011, 0.09) * sr)] += rand(-0.5, 0.5);
  }
  return buf;
}

// Một tiếng = nhiều lớp nguồn; mọi node được ghi lại để tháo hết khi nguồn cuối dừng.
class Voice {
  constructor(engine, dest, wet, t) {
    this.engine = engine;
    this.ctx = engine.ctx;
    this.t = t;
    this.nodes = [];
    this.live = 0;
    this.out = this.add(this.ctx.createGain());
    this.out.connect(dest);
    if (wet) {
      const send = this.add(this.ctx.createGain());
      send.gain.value = wet;
      this.out.connect(send).connect(engine.reverb);
    }
  }

  add(node) { this.nodes.push(node); return node; }

  // Bao biên độ luôn bắt đầu và kết thúc ở 0 để không lách tách.
  env(gain, t, dur, attack, hold = 0) {
    const g = this.add(this.ctx.createGain()), a = Math.max(0.002, Math.min(attack, dur * 0.8));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + a);
    if (hold) g.gain.setValueAtTime(gain, t + a + hold);
    g.gain.exponentialRampToValueAtTime(gain * 0.001, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.01);
    return g;
  }

  run(src, t, dur) {
    this.live++;
    this.add(src);
    src.onended = () => { if (--this.live === 0) this.free(); };
    src.start(t, src.buffer ? rand(0, 1.5) : undefined);
    src.stop(t + dur + 0.02);
  }

  free() {
    for (const n of this.nodes) n.disconnect();
    this.nodes.length = 0;
    this.onfree?.();
  }

  sweep(param, from, to, t, dur) {
    param.setValueAtTime(from, t);
    if (to !== from) param.exponentialRampToValueAtTime(to, t + dur);
  }

  noise({ at = 0, dur, gain, type = 'bandpass', f, to = f, mid, q = 1, attack = 0.003, hold }) {
    const t = this.t + at, src = this.ctx.createBufferSource(), flt = this.add(this.ctx.createBiquadFilter());
    src.buffer = this.engine.white;
    src.loop = true;
    flt.type = type;
    flt.Q.value = q;
    if (mid) { this.sweep(flt.frequency, f, mid, t, dur * 0.4); flt.frequency.exponentialRampToValueAtTime(to, t + dur); }
    else this.sweep(flt.frequency, f, to, t, dur);
    src.connect(flt).connect(this.env(gain, t, dur, attack, hold)).connect(this.out);
    this.run(src, t, dur);
  }

  tone({ at = 0, dur, gain, type = 'sine', f, to = f, attack = 0.003, hold, detune = 0, lowpass, vibrato, drive }) {
    const t = this.t + at, osc = this.ctx.createOscillator();
    osc.type = type;
    osc.detune.value = detune;
    this.sweep(osc.frequency, f, to, t, dur);
    if (vibrato) {
      const lfo = this.ctx.createOscillator(), depth = this.add(this.ctx.createGain());
      lfo.frequency.value = vibrato[0];
      depth.gain.value = vibrato[1];
      lfo.connect(depth).connect(osc.detune);
      this.run(lfo, t, dur);
    }
    let node = osc;
    if (drive) { const w = this.add(this.ctx.createWaveShaper()); w.curve = this.engine.curve; node = node.connect(w); }
    if (lowpass) { const l = this.add(this.ctx.createBiquadFilter()); l.frequency.value = lowpass; node = node.connect(l); }
    node.connect(this.env(gain, t, dur, attack, hold)).connect(this.out);
    this.run(osc, t, dur);
  }

  // Họa âm lệch của kim loại: tần số không phải bội số nguyên.
  metal(f, dur, gain, at = 0, ratios = [1, 2.76, 5.4, 8.93]) {
    ratios.forEach((r, i) => {
      if (f * r < 16000) this.tone({ at, f: f * r * rand(0.995, 1.005), dur: dur / (1 + i * 0.55), gain: gain / (1 + i * 0.8) });
    });
  }

  // Giọng người/quái: nguồn răng cưa qua các dải cộng hưởng nguyên âm.
  formant({ at = 0, dur, gain, f, to = f, attack = 0.05, hold, vowels = [600, 1040, 2250], q = 8, detunes = [0], vibrato = 5, drive }) {
    const t = this.t + at, env = this.env(gain, t, dur, attack, hold);
    env.connect(this.out);
    const mix = this.add(this.ctx.createGain());
    mix.gain.value = 1 / detunes.length;
    let head = mix;
    if (drive) { head = this.add(this.ctx.createWaveShaper()); head.curve = this.engine.curve; mix.connect(head); }
    vowels.forEach((freq, i) => {
      const b = this.add(this.ctx.createBiquadFilter()), g = this.add(this.ctx.createGain());
      b.type = 'bandpass'; b.frequency.value = freq; b.Q.value = q;
      g.gain.value = 2.4 / (1 + i * 0.9);
      head.connect(b).connect(g).connect(env);
    });
    const lfo = this.ctx.createOscillator(), depth = this.add(this.ctx.createGain());
    lfo.frequency.value = vibrato;
    depth.gain.value = 14;
    lfo.connect(depth);
    this.run(lfo, t, dur);
    for (const d of detunes) {
      const o = this.ctx.createOscillator();
      o.type = 'sawtooth';
      o.detune.value = d;
      depth.connect(o.detune);
      this.sweep(o.frequency, f, to, t, dur);
      o.connect(mix);
      this.run(o, t, dur);
    }
  }
}

const thump = (v, f, to, dur, gain, at) => v.tone({ at, f, to, dur, gain });
const debris = (v, n, from, until, gain) => {
  for (let i = 0; i < n; i++) v.noise({ at: rand(from, until), dur: rand(0.02, 0.07), f: rand(500, 3200), q: 5, gain: gain * rand(0.4, 1) });
};

// tên: [âm lượng, độ vang, khoảng cách tối thiểu giữa hai lần (giây), hàm dựng]
const SOUNDS = {
  slash: [1.5, 0.15, 0.04, (v) => {
    const p = rand(0.88, 1.14);
    v.noise({ f: 700 * p, mid: 4600 * p, to: 900 * p, dur: 0.24, q: 1.3, gain: 0.75, attack: 0.05 });
    v.noise({ f: 260 * p, mid: 700, to: 180, dur: 0.26, q: 0.9, gain: 0.6, attack: 0.06 });
    v.metal(1900 * p, 0.3, 0.035, 0.05);
  }],
  hit: [1.5, 0.1, 0.03, (v) => {
    const p = rand(0.85, 1.18);
    thump(v, 170 * p, 48, 0.15, 0.8);
    v.noise({ type: 'lowpass', f: 3200 * p, to: 300, dur: 0.09, gain: 0.7 });
    v.noise({ at: 0.012, f: 850 * p, to: 420, dur: 0.1, q: 2.5, gain: 0.55 });
  }],
  crit: [1.3, 0.25, 0.05, (v) => {
    const p = rand(0.92, 1.08);
    thump(v, 210 * p, 36, 0.34, 0.95);
    v.noise({ type: 'lowpass', f: 7000, to: 250, dur: 0.16, gain: 0.75 });
    v.noise({ at: 0.02, f: 1300 * p, to: 500, dur: 0.16, q: 2, gain: 0.5 });
    v.metal(720 * p, 0.65, 0.11);
    debris(v, 4, 0.04, 0.16, 0.35);
  }],
  hurt: [1.2, 0.15, 0.12, (v) => {
    thump(v, 130, 42, 0.2, 0.75);
    v.noise({ type: 'lowpass', f: 1800, to: 250, dur: 0.12, gain: 0.5 });
    v.formant({ at: 0.02, f: rand(150, 172), to: 92, dur: 0.32, gain: 0.6, attack: 0.02, vowels: [560, 950, 2300], q: 6, drive: true });
  }],
  explosion: [1, 0.45, 0.08, (v) => {
    thump(v, 115, 26, 0.95, 1);
    v.noise({ type: 'lowpass', f: 5200, to: 90, dur: 1.25, gain: 0.95 });
    v.noise({ at: 0.03, f: 380, to: 110, dur: 0.7, q: 0.8, gain: 0.7 });
    debris(v, 12, 0.12, 0.95, 0.3);
  }],
  bone: [0.9, 0.25, 0.06, (v) => {
    thump(v, 95, 40, 0.28, 0.6);
    for (let i = 0; i < 9; i++) {
      const at = i * 0.028 + rand(0, 0.018), f = rand(480, 1250);
      v.tone({ at, type: 'triangle', f, to: f * 0.8, dur: rand(0.03, 0.08), gain: 0.32 });
      v.noise({ at, f: f * 2.6, dur: 0.035, q: 4, gain: 0.55 });
    }
    v.noise({ f: 300, to: 1500, dur: 0.3, q: 1.4, gain: 0.35, attack: 0.12 });
  }],
  drain: [0.7, 0.35, 0.1, (v) => {
    v.noise({ f: 260, to: 1300, dur: 0.7, q: 3, gain: 0.7, attack: 0.4 });
    v.formant({ f: 98, to: 147, dur: 0.75, gain: 0.35, attack: 0.3, vowels: [330, 800, 2100], detunes: [-14, 12], vibrato: 9 });
    v.tone({ f: 62, to: 88, dur: 0.7, gain: 0.45, attack: 0.25, vibrato: [11, 60] });
  }],
  dash: [1.2, 0.2, 0.05, (v) => {
    v.noise({ f: 300, mid: 2400, to: 240, dur: 0.34, q: 0.9, gain: 0.85, attack: 0.07 });
    v.noise({ type: 'lowpass', f: 420, to: 120, dur: 0.24, gain: 0.5, attack: 0.03 });
  }],
  shoot: [1.2, 0.25, 0.05, (v) => {
    const p = rand(0.9, 1.1);
    v.tone({ type: 'triangle', f: 620 * p, to: 150, dur: 0.26, gain: 0.35, vibrato: [34, 180] });
    v.noise({ f: 2600 * p, to: 500, dur: 0.22, q: 1.6, gain: 0.6, attack: 0.012 });
    thump(v, 140, 60, 0.12, 0.4);
  }],
  cast: [0.7, 0.45, 0.06, (v) => {
    for (const [f, d] of [[146.8, -7], [155.6, 6], [220, 0]]) v.tone({ type: 'sawtooth', f, to: f * 1.5, detune: d, dur: 0.5, gain: 0.16, attack: 0.2, lowpass: 1400 });
    v.noise({ f: 500, to: 3400, dur: 0.46, q: 2.2, gain: 0.45, attack: 0.26 });
  }],
  gold: [0.9, 0.2, 0.05, (v) => {
    for (let i = 0; i < 5; i++) v.metal(rand(2100, 3300), rand(0.1, 0.24), 0.13, i * 0.042 + rand(0, 0.02), [1, 1.51, 2.63]);
    v.noise({ f: 5200, dur: 0.05, q: 2, gain: 0.2 });
  }],
  drop: [1.1, 0.25, 0.05, (v) => {
    thump(v, 150, 60, 0.12, 0.6);
    v.noise({ type: 'lowpass', f: 1500, to: 300, dur: 0.08, gain: 0.5 });
    v.metal(rand(950, 1250), 0.35, 0.12, 0.02);
    v.metal(rand(1300, 1700), 0.2, 0.07, 0.11);
  }],
  legendary: [0.85, 0.7, 0.3, (v) => {
    thump(v, 73, 36, 1.4, 0.7);
    [293.7, 440, 587.3, 698.5].forEach((f, i) => v.metal(f, 2.2, 0.17, i * 0.09, [1, 2.01, 2.99, 4.21]));
    v.formant({ f: 146.8, dur: 2.3, gain: 0.3, attack: 0.5, detunes: [-9, 0, 9] });
    v.noise({ f: 900, to: 6000, dur: 0.8, q: 1.5, gain: 0.16, attack: 0.5 });
  }],
  equip: [0.7, 0.12, 0.05, (v) => {
    v.noise({ f: 700, to: 1500, dur: 0.14, q: 1.2, gain: 0.55, attack: 0.05 });
    v.metal(610, 0.28, 0.17, 0.11);
    v.noise({ at: 0.11, f: 2400, dur: 0.04, q: 2, gain: 0.5 });
    thump(v, 120, 55, 0.12, 0.6, 0.11);
  }],
  meteor: [0.75, 0.45, 0.2, (v) => {
    v.noise({ type: 'lowpass', f: 180, to: 2300, dur: 1.15, gain: 0.75, attack: 0.9 });
    v.tone({ type: 'sawtooth', f: 330, to: 62, dur: 1.15, gain: 0.3, attack: 0.7, lowpass: 700, vibrato: [23, 90] });
    v.tone({ f: 44, dur: 1.1, gain: 0.6, attack: 0.7 });
  }],
  roar: [1, 0.6, 0.4, (v) => {
    v.formant({ f: 88, to: 44, dur: 1.9, gain: 0.75, attack: 0.16, hold: 0.6, vowels: [380, 760, 1500], q: 3.5, detunes: [-28, 0, 31], vibrato: 19, drive: true });
    v.formant({ at: 0.05, f: 131, to: 58, dur: 1.5, gain: 0.35, attack: 0.2, hold: 0.3, vowels: [620, 1250, 2700], q: 4, detunes: [-20, 24], vibrato: 27, drive: true });
    v.noise({ f: 520, mid: 1100, to: 260, dur: 1.8, q: 0.8, gain: 0.55, attack: 0.2 });
    thump(v, 52, 30, 1.6, 0.6);
  }],
  slam: [1, 0.45, 0.1, (v) => {
    thump(v, 135, 27, 0.75, 1);
    v.noise({ type: 'lowpass', f: 2600, to: 90, dur: 0.5, gain: 0.95 });
    v.metal(168, 0.5, 0.12);
    debris(v, 9, 0.07, 0.5, 0.35);
  }],
  telegraph: [0.65, 0.4, 0.12, (v) => {
    v.tone({ type: 'sawtooth', f: 73.4, to: 98, dur: 0.75, gain: 0.35, attack: 0.5, lowpass: 600 });
    v.tone({ type: 'sawtooth', f: 103.8, to: 139, dur: 0.75, gain: 0.3, attack: 0.5, lowpass: 700 });
    v.noise({ f: 300, to: 1000, dur: 0.7, q: 4, gain: 0.35, attack: 0.5 });
  }],
  death: [0.8, 0.35, 0.05, (v) => {
    const p = rand(0.8, 1.15);
    v.formant({ f: 135 * p, to: 48, dur: 0.75, gain: 0.6, attack: 0.03, vowels: [520, 880, 2100], q: 5, detunes: [-12, 15], vibrato: 13, drive: true });
    v.noise({ at: 0.03, f: 900, to: 220, dur: 0.6, q: 1.2, gain: 0.4 });
    thump(v, 85, 38, 0.25, 0.6, 0.34);
    debris(v, 4, 0.34, 0.6, 0.3);
  }],
  step: [0.6, 0.12, 0.09, (v) => {
    thump(v, rand(75, 100), 45, 0.07, 0.5);
    v.noise({ f: rand(500, 900), to: 300, dur: 0.06, q: 1, gain: 0.45 });
  }],
  ui: [1, 0.08, 0.03, (v) => {
    v.metal(480, 0.09, 0.2);
    v.noise({ f: 1700, dur: 0.03, q: 1.5, gain: 0.5 });
  }],
  levelgate: [0.9, 0.6, 0.4, (v) => {
    for (let i = 0; i < 9; i++) v.noise({ at: i * 0.12, f: rand(240, 420), dur: 0.13, q: 5, gain: 0.8, attack: 0.02 });
    v.tone({ type: 'sawtooth', f: 58, to: 47, dur: 1.15, gain: 0.3, attack: 0.15, hold: 0.7, lowpass: 420, vibrato: [17, 120] });
    v.metal(132, 1.5, 0.26, 1.12);
    thump(v, 92, 30, 0.7, 0.95, 1.12);
    v.noise({ at: 1.12, type: 'lowpass', f: 2200, to: 120, dur: 0.4, gain: 0.7 });
  }],
};

// Âm nhạc: hợp âm theo Hz, gốc Rê thứ với quãng nửa cung và tam cung cho cảm giác bất an.
const PADS = [[146.8, 155.6, 220], [130.8, 185, 196], [116.5, 164.8, 233.1], [146.8, 207.7, 220]];
const BELLS = [293.7, 311.1, 440, 415.3, 587.3, 622.3];
const CHOIR = [[73.4, 146.8, 174.6], [77.8, 155.6, 185], [69.3, 138.6, 164.8], [73.4, 146.8, 207.7]];
const VICTORY = [[146.8, 220, 293.7, 349.2], [116.5, 174.6, 293.7, 349.2], [174.6, 261.6, 349.2, 440], [146.8, 220, 293.7, 370]];
const STEP = 60 / 92 / 4;
const DRUMS = [ // cường độ từng nốt móc kép
  [1, 0, 0, 0.4, 0, 0, 0.75, 0, 0.9, 0, 0, 0.45, 0.6, 0, 0.5, 0.35],
  [1, 0, 0.35, 0.4, 0, 0, 0.75, 0, 0.9, 0, 0.4, 0, 0.8, 0.5, 0.7, 0.8],
];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.mode = 'explore';
    this.lx = this.lz = 0;
    this.voices = 0;
    this.count = {};
    this.lastAt = {};
  }

  /** Phải gọi trong một thao tác của người dùng; gọi lại nhiều lần vẫn an toàn. */
  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = (this.ctx = new AudioContext());
    ctx.resume();
    const gain = (value, dest) => { const g = ctx.createGain(); g.gain.value = value; g.connect(dest); return g; };
    this.master = gain(this.muted ? 0 : 0.85, ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
    comp.connect(this.master);
    this.sfx = gain(0.8, comp);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulse(ctx, 2.8);
    this.reverb.connect(gain(0.5, comp));
    this.white = noiseBuffer(ctx, 3);
    this.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 3.5));

    this.music = gain(0.26, comp);
    this.bus = {};
    // Vang của nhạc lấy sau bus để nhỏ dần cùng bus khi đổi nhạc.
    for (const [m, wet] of [['explore', 0.26], ['boss', 0.13], ['victory', 0.24], ['town', 0.3]]) {
      this.bus[m] = gain(m === this.mode ? 1 : 0, this.music);
      this.bus[m].connect(gain(wet, this.reverb));
    }
    this.startBed();
    this.resetMusic();
    this.tick();
    setInterval(() => this.tick(), 400);
  }

  toggleMute() {
    this.muted = !this.muted;
    this.master?.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.03);
    return this.muted;
  }

  setListener(x, z) { this.lx = x; this.lz = z; }

  play(name, { x, z, volume = 1 } = {}) {
    const def = SOUNDS[name];
    if (!this.ctx || !def || this.muted) return;
    const [level, wet, gap, build] = def, now = this.ctx.currentTime;
    if (now - (this.lastAt[name] ?? -1) < gap || (this.count[name] ?? 0) >= MAX_PER_NAME || this.voices >= MAX_VOICES) return;
    let pan = 0, att = 1;
    if (x != null && z != null) {
      const dx = x - this.lx, dz = z - this.lz, dist = Math.hypot(dx, dz);
      if (dist > RANGE) return;
      att = (1 / (1 + (dist / 11) ** 2)) * (1 - dist / RANGE);
      pan = Math.max(-0.85, Math.min(0.85, ((dx - dz) * Math.SQRT1_2) / 15)); // phải màn hình = (1,-1)/√2
    }
    this.lastAt[name] = now;
    this.count[name] = (this.count[name] ?? 0) + 1;
    this.voices++;
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.sfx);
    // Càng xa thì tiếng vang giảm chậm hơn tiếng trực tiếp.
    const v = new Voice(this, panner, wet * (2 - att), now + 0.005);
    v.add(panner);
    v.out.gain.value = level * volume * att;
    v.onfree = () => { this.voices--; this.count[name]--; };
    build(v);
  }

  setMusic(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    if (!this.ctx) return;
    for (const m in this.bus) this.bus[m].gain.setTargetAtTime(m === mode ? 1 : 0, this.ctx.currentTime, m === mode ? 0.6 : 0.9);
    this.resetMusic();
  }

  resetMusic() {
    this.nextPad = this.nextStep = this.ctx.currentTime + 0.1;
    this.nextBell = this.nextPad + (this.mode === 'victory' ? 0.3 : 5);
    this.bar = this.step = 0;
  }

  // Nền liên tục (âm trì và gió) sống suốt phiên, chỉ dựng đúng một lần.
  startBed() {
    const { ctx } = this;
    const lfo = (rate, depth, param) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = rate; g.gain.value = depth;
      o.connect(g).connect(param);
      o.start();
    };
    const drone = ctx.createBiquadFilter(), level = ctx.createGain();
    drone.frequency.value = 250; drone.Q.value = 2;
    level.gain.value = 0.17;
    lfo(0.043, 90, drone.frequency);
    lfo(0.071, 0.05, level.gain);
    for (const [f, type] of [[36.7, 'sawtooth'], [36.95, 'sawtooth'], [55.1, 'sawtooth'], [73.4, 'sine']]) {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = f;
      o.connect(drone);
      o.start();
    }
    drone.connect(level).connect(this.music);
    for (const [f, q, amp, rate, pan] of [[420, 3.5, 0.13, 0.061, -0.5], [760, 6, 0.08, 0.097, 0.55]]) {
      const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
      src.buffer = this.white; src.loop = true;
      flt.type = 'bandpass'; flt.frequency.value = f; flt.Q.value = q;
      g.gain.value = amp; p.pan.value = pan;
      lfo(rate, f * 0.45, flt.frequency);
      lfo(rate * 1.7, amp * 0.7, g.gain);
      src.connect(flt).connect(g).connect(p).connect(this.music);
      src.start();
    }
  }

  // Lên lịch trước vài giây nên không phụ thuộc độ chính xác của setInterval.
  tick() {
    const now = this.ctx.currentTime, until = now + LOOKAHEAD, bus = this.bus[this.mode];
    if (this.ctx.state === 'suspended') return;
    const voice = (t) => new Voice(this, bus, 0, t);
    // Tab ngủ lâu thì bỏ phần đã lỡ, không dồn hàng loạt nốt vào một lúc.
    if (this.nextPad < now) this.nextPad = now + 0.05;
    if (this.nextBell < now) this.nextBell = now + 0.05;
    if (this.nextStep < now) this.nextStep = now + 0.05;

    if (this.mode === 'explore') {
      while (this.nextPad < until) {
        const v = voice(this.nextPad), chord = PADS[this.bar++ % PADS.length];
        chord.forEach((f, i) => {
          for (const d of [-8, 7]) v.tone({ at: i * 1.1, type: 'sawtooth', f: f / (i ? 1 : 2), detune: d, dur: 10, gain: 0.075, attack: 4, hold: 1.5, lowpass: 520 });
        });
        this.nextPad += rand(9, 12);
      }
      while (this.nextBell < until) {
        const v = voice(this.nextBell), f = BELLS[(Math.random() * BELLS.length) | 0];
        v.metal(f, 4.5, 0.13, 0, [1, 2.0, 2.76, 5.4]);
        if (Math.random() < 0.35) v.metal(f * 1.06, 4, 0.07, rand(0.5, 1), [1, 2.76]);
        this.nextBell += rand(6, 15);
      }
    } else if (this.mode === 'boss') {
      while (this.nextPad < until) {
        const v = voice(this.nextPad), chord = CHOIR[this.bar++ % CHOIR.length], len = STEP * 32;
        for (const f of chord) v.formant({ f, dur: len + 1.2, gain: 0.24, attack: 0.9, hold: len * 0.5, vowels: this.bar % 2 ? [640, 1080, 2500] : [430, 820, 2400], q: 7, detunes: [-11, 0, 12] });
        for (let i = 0; i < 16; i++) v.tone({ at: i * STEP * 2, type: 'sawtooth', f: chord[0] / (i % 8 === 7 ? 0.944 : 1), dur: STEP * 1.8, gain: 0.26, attack: 0.012, lowpass: 380 });
        this.nextPad += len;
      }
      while (this.nextStep < until) {
        const hit = DRUMS[(this.step >> 4) % 4 === 3 ? 1 : 0][this.step % 16];
        if (hit) {
          const v = voice(this.nextStep), low = this.step % 8 === 0;
          v.tone({ f: low ? 104 : 150, to: low ? 41 : 66, dur: low ? 0.5 : 0.28, gain: 0.95 * hit });
          v.noise({ type: 'lowpass', f: low ? 900 : 1700, to: 160, dur: 0.13, gain: 0.5 * hit });
          if (this.step % 32 === 0) v.metal(98, 2.6, 0.13);
        }
        this.step++;
        this.nextStep += STEP;
      }
    } else {
      while (this.nextPad < until) {
        const v = voice(this.nextPad), chord = VICTORY[this.bar++ % VICTORY.length];
        chord.forEach((f, i) => {
          v.formant({ f: f / 2, dur: 7.5, gain: 0.15, attack: 1.6, hold: 2.4, detunes: [-7, 8] });
          v.metal(f * 2, 3, 0.06, 0.35 + i * 0.42, [1, 2, 3.01]);
        });
        this.nextPad += 6;
      }
    }
  }
}
