const rand = (a, b) => a + Math.random() * (b - a);
const MAX_PER_NAME = 5, MAX_VOICES = 36, RANGE = 42, LOOKAHEAD = 2.5;
const MINOR_VOICES = 24; // tiếng nhỏ của đồng đội chỉ được dùng tới đây, phần còn lại dành cho người chơi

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

// Dây gảy Karplus-Strong. Vòng trễ của Web Audio không ngắn hơn 128 mẫu nên phải dựng sẵn sóng.
export function pluckWave(sr, f, seconds) {
  const n = Math.floor(sr / f - 0.5), data = new Float32Array(seconds * sr);
  let low = 0, mean = 0, peak = 0;
  for (let i = 0; i <= n; i++) { low += (Math.random() * 2 - 1 - low) * 0.22; data[i] = low; mean += low / (n + 1); }
  for (let i = 0; i <= n; i++) data[i] -= mean;
  for (let i = n + 1; i < data.length; i++) data[i] = 0.4985 * (data[i - n] + data[i - n - 1]);
  for (const v of data) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < data.length; i++) data[i] *= Math.min(1, i / 60) / peak;
  return { data, freq: sr / (n + 0.5) };
}

// Củi nổ lách tách; tiếng ở cuối vòng tràn về đầu nên lặp không lộ mối nối.
function crackleBuffer(ctx, seconds) {
  const sr = ctx.sampleRate, buf = ctx.createBuffer(1, seconds * sr, sr), d = buf.getChannelData(0);
  for (let k = 0; k < seconds * 7; k++) {
    const at = Math.floor(Math.random() * d.length), len = rand(0.002, 0.012) * sr, amp = rand(0.1, 1) ** 2;
    for (let i = 0; i < len * 5; i++) d[(at + i) % d.length] += (Math.random() * 2 - 1) * amp * Math.exp(-i / len);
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
      this.out.connect(send).connect(engine.sfxSend);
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

  run(src, t, dur, offset = rand(0, 1.5)) {
    this.live++;
    this.add(src);
    src.onended = () => { if (--this.live === 0) this.free(); };
    src.start(t, src.buffer ? offset : undefined);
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

  pluck({ at = 0, f, gain, dur = 2.6 }) {
    const t = this.t + at, src = this.ctx.createBufferSource();
    const s = this.engine.strings.reduce((a, b) => (Math.abs(Math.log(b.freq / f)) < Math.abs(Math.log(a.freq / f)) ? b : a));
    src.buffer = s.buffer;
    src.playbackRate.value = f / s.freq;
    src.connect(this.env(gain, t, dur, 0.002, dur * 0.5)).connect(this.out);
    this.run(src, t, dur, 0);
  }

  flute({ at = 0, f, gain, dur }) {
    const vibrato = [rand(4.6, 5.2), 13], hold = dur * 0.55;
    this.tone({ at, f: f * 0.985, to: f, dur: 0.09, gain: gain * 0.5, attack: 0.03 });
    this.tone({ at: at + 0.03, f, dur, gain, attack: 0.09, hold, vibrato });
    this.tone({ at: at + 0.03, type: 'triangle', f: f * 2, dur: dur * 0.9, gain: gain * 0.16, attack: 0.13, hold: hold * 0.8, vibrato });
    this.noise({ at, f: f * 2, dur, q: 3, gain: gain * 0.4, attack: 0.05, hold });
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
// Thân của cú đánh nằm quanh 80-160 Hz để loa máy tính xách tay vẫn nghe ra lực.
const body = (v, gain, at = 0) => {
  v.tone({ at, type: 'triangle', f: 165, to: 78, dur: 0.16, gain, drive: true, lowpass: 420 });
  v.noise({ at, type: 'highpass', f: 2600, dur: 0.018, gain: gain * 0.5, attack: 0.002 });
};
const debris = (v, n, from, until, gain) => {
  for (let i = 0; i < n; i++) v.noise({ at: rand(from, until), dur: rand(0.02, 0.07), f: rand(500, 3200), q: 5, gain: gain * rand(0.4, 1) });
};

// tên: [âm lượng, độ vang, khoảng cách tối thiểu giữa hai lần (giây), hàm dựng]
export const SOUNDS = {
  // Ba nhịp combo: đỉnh tiếng gió rơi đúng lúc lưỡi hái chạm (windup trong combo.js).
  slash: [1.5, 0.15, 0.04, (v) => {
    const p = rand(0.94, 1.07);
    v.noise({ f: 600 * p, mid: 4200 * p, to: 900 * p, dur: 0.38, q: 1.3, gain: 0.75, attack: 0.15 });
    v.noise({ f: 230 * p, mid: 680, to: 170, dur: 0.38, q: 0.9, gain: 0.6, attack: 0.14 });
    v.metal(1900 * p, 0.3, 0.035, 0.15);
  }],
  slash2: [1.5, 0.15, 0.04, (v) => {
    const p = rand(0.94, 1.07);
    v.noise({ f: 1100 * p, mid: 6200 * p, to: 1500 * p, dur: 0.34, q: 1.6, gain: 0.7, attack: 0.13 });
    v.noise({ f: 380 * p, mid: 980, to: 260, dur: 0.34, q: 1, gain: 0.55, attack: 0.12 });
    v.metal(2350 * p, 0.35, 0.045, 0.13);
  }],
  slash3: [1.6, 0.25, 0.04, (v) => {
    const p = rand(0.95, 1.05);
    v.noise({ f: 170 * p, mid: 2300 * p, to: 260, dur: 0.72, q: 0.9, gain: 0.85, attack: 0.29 });
    v.noise({ type: 'lowpass', f: 160, mid: 620, to: 110, dur: 0.66, gain: 0.7, attack: 0.28 });
    v.tone({ type: 'sawtooth', f: 70, to: 128, dur: 0.38, gain: 0.22, attack: 0.28, lowpass: 420 });
    v.metal(1240 * p, 0.6, 0.06, 0.3);
  }],
  cleave: [1.4, 0.3, 0.06, (v) => {
    const p = rand(0.95, 1.05);
    for (const at of [0, 0.15]) v.noise({ at, f: 320 * p, mid: 3300 * p, to: 420, dur: 0.42, q: 1.1, gain: 0.65, attack: 0.16 });
    v.formant({ f: 110, to: 165, dur: 0.6, gain: 0.22, attack: 0.18, vowels: [420, 900, 2400], detunes: [-12, 12], vibrato: 14 });
    thump(v, 150, 46, 0.32, 0.7, 0.17);
    v.metal(980 * p, 0.7, 0.07, 0.17);
  }],
  hit: [1.5, 0.1, 0.03, (v) => {
    const p = rand(0.85, 1.18);
    thump(v, 170 * p, 48, 0.15, 0.8);
    v.noise({ type: 'lowpass', f: 3200 * p, to: 300, dur: 0.09, gain: 0.7 });
    v.noise({ at: 0.012, f: 850 * p, to: 420, dur: 0.1, q: 2.5, gain: 0.55 });
    body(v, 0.42);
  }],
  crit: [1.3, 0.25, 0.05, (v) => {
    const p = rand(0.92, 1.08);
    thump(v, 210 * p, 36, 0.34, 0.95);
    v.noise({ type: 'lowpass', f: 7000, to: 250, dur: 0.16, gain: 0.75 });
    v.noise({ at: 0.02, f: 1300 * p, to: 500, dur: 0.16, q: 2, gain: 0.5 });
    v.metal(720 * p, 0.65, 0.11);
    debris(v, 4, 0.04, 0.16, 0.35);
    body(v, 0.6);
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
    body(v, 0.7);
  }],
  bone: [0.9, 0.25, 0.06, (v) => {
    thump(v, 120, 38, 0.42, 0.9);
    body(v, 0.5);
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
  // Tiếng rơi theo bậc: cùng tiếng kim loại chạm đất, bậc càng cao càng nhiều nốt đi lên.
  dropMagic: [1.1, 0.35, 0.05, (v) => {
    thump(v, 150, 60, 0.12, 0.55);
    v.metal(rand(950, 1250), 0.3, 0.1, 0.02);
    [659.3, 987.8].forEach((f, i) => v.metal(f, 0.8, 0.12, 0.09 + i * 0.09, [1, 2.01, 3]));
  }],
  dropRare: [1.1, 0.5, 0.05, (v) => {
    thump(v, 140, 52, 0.18, 0.65);
    v.metal(rand(900, 1100), 0.35, 0.1, 0.02);
    [587.3, 880, 1174.7].forEach((f, i) => v.metal(f, 1.3, 0.15, 0.1 + i * 0.1, [1, 2.01, 3, 4.2]));
    v.noise({ at: 0.1, f: 1800, to: 6000, dur: 0.5, q: 1.5, gain: 0.12, attack: 0.25 });
  }],
  // Cồng trầm, rồi quãng năm mở trên giọng hợp xướng: không tiếng nào khác trong game có dáng này.
  dropLegendary: [1, 0.75, 0.1, (v) => {
    thump(v, 98, 32, 1.6, 0.9);
    v.metal(146.8, 3, 0.26, 0, [1, 1.48, 2.02, 2.74, 4.1]);
    v.noise({ type: 'lowpass', f: 3000, to: 120, dur: 0.5, gain: 0.45 });
    [587.3, 880, 1174.7, 1760].forEach((f, i) => v.metal(f, 2.2, 0.16, 0.28 + i * 0.13, [1, 2.01, 2.99]));
    for (const f of [293.7, 440]) v.formant({ at: 0.25, f, dur: 2.6, gain: 0.26, attack: 0.5, hold: 0.8, detunes: [-9, 0, 9] });
  }],
  // Thần Thoại: thêm một nhịp chờ, cồng thứ hai và hợp âm sáng lên quãng ba trưởng.
  dropMythic: [1, 0.8, 0.1, (v) => {
    [0, 0.7].forEach((at, i) => {
      thump(v, 110, 28, 1.8, 0.75 + i * 0.2, at);
      v.metal(i ? 146.8 : 110, 3, 0.24, at, [1, 1.48, 2.02, 2.74, 4.1]);
    });
    v.noise({ f: 300, to: 5000, dur: 0.72, q: 1.4, gain: 0.35, attack: 0.65 });
    [587.3, 740, 880, 1174.7, 1480, 1760].forEach((f, i) => v.metal(f, 2.4, 0.14, 0.75 + i * 0.1, [1, 2.01, 2.99]));
    for (const f of [146.8, 370, 440]) v.formant({ at: 0.7, f, dur: 3.1, gain: 0.24, attack: 0.4, hold: 1.2, detunes: [-9, 0, 9] });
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
    body(v, 0.6);
  }],
  // Chuông tu viện nứt: quãng ba thứ và một tiếng thở băng giá.
  toll: [1, 0.85, 0.2, (v) => {
    v.metal(196, 3, 0.3, 0, [1, 1.19, 2.02, 2.76, 4.1]);
    v.metal(98, 2.6, 0.24, 0.01, [1, 2, 3.02]);
    thump(v, 120, 48, 0.5, 0.6);
    v.noise({ at: 0.05, f: 2400, to: 700, dur: 0.9, q: 2, gain: 0.12, attack: 0.2 });
  }],
  // Tiếng than của Isolde: giọng nữ cao trượt xuống trên một bè trầm.
  dirge: [0.9, 0.85, 0.4, (v) => {
    v.formant({ f: 587, to: 392, dur: 2.4, gain: 0.4, attack: 0.3, hold: 0.7, vowels: [800, 1250, 2900], q: 7, detunes: [-11, 12], vibrato: 6 });
    v.formant({ at: 0.12, f: 466, to: 294, dur: 2.3, gain: 0.26, attack: 0.5, hold: 0.5, vowels: [420, 1900, 2700], detunes: [-9, 9], vibrato: 5 });
    v.noise({ f: 3200, mid: 1500, to: 500, dur: 2, q: 1.6, gain: 0.2, attack: 0.4 });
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
  bell: [0.9, 0.9, 1, (v) => { // chuông Đêm Huyết Nguyệt: vọng từ dưới đất nên có thêm một tiếng trầm
    v.metal(98, 5, 0.42, 0, [1, 1.19, 1.5, 2, 2.74, 4.1]);
    v.tone({ f: 49, to: 46, dur: 3.2, gain: 0.5, attack: 0.02 });
    thump(v, 120, 40, 0.4, 0.5);
  }],
  chime: [0.7, 0.6, 1, (v) => { // cái chuông nhỏ treo giữa thành: cao và ấm, tan chậm
    v.metal(523, 3.4, 0.34, 0, [1, 2, 2.76, 4.07]);
    v.tone({ f: 262, to: 261, dur: 2.4, gain: 0.16, attack: 0.01 });
  }],
  // Tụ lực: dâng tới đỉnh rồi tắt ngay trước lúc chiêu tung.
  charge: [0.9, 0.35, 0.1, (v) => { // đỉnh ở 0,45 giây
    v.noise({ f: 240, to: 2600, dur: 0.56, q: 2.4, gain: 0.55, attack: 0.44 });
    for (const [f, d] of [[73.4, -9], [77.8, 8]]) v.tone({ type: 'sawtooth', f, to: f * 2, detune: d, dur: 0.56, gain: 0.24, attack: 0.44, lowpass: 900 });
    v.tone({ f: 48, to: 96, dur: 0.54, gain: 0.5, attack: 0.42, vibrato: [18, 80] });
  }],
  novaCharge: [1.8, 0.35, 0.1, (v) => { // đỉnh ở 0,28 giây
    for (let i = 0; i < 7; i++) v.tone({ at: 0.27 * (1 - (1 - i / 7) ** 1.6), type: 'triangle', f: 380 + i * 95, to: 330 + i * 95, dur: 0.05, gain: 0.16 + i * 0.03 });
    v.noise({ f: 420, to: 3000, dur: 0.35, q: 3, gain: 0.55, attack: 0.28 });
    v.formant({ f: 92, to: 139, dur: 0.36, gain: 0.35, attack: 0.28, vowels: [330, 800, 2100], detunes: [-16, 14], vibrato: 12 });
  }],
  meteorFall: [0.9, 0.4, 0.1, (v) => { // chạm đất ở 0,7 giây
    v.noise({ f: 2600, to: 380, dur: 0.82, q: 1.4, gain: 0.6, attack: 0.65 });
    v.noise({ type: 'lowpass', f: 200, to: 1500, dur: 0.82, gain: 0.7, attack: 0.65 });
    v.tone({ type: 'sawtooth', f: 620, to: 92, dur: 0.8, gain: 0.26, attack: 0.6, lowpass: 1100, vibrato: [27, 70] });
    v.tone({ f: 52, to: 40, dur: 0.8, gain: 0.55, attack: 0.62 });
  }],
  launch: [1.4, 0.2, 0.06, (v) => {
    thump(v, 72, 190, 0.2, 0.6);
    v.noise({ f: 260, to: 2100, dur: 0.32, q: 1, gain: 0.6, attack: 0.1 });
    debris(v, 4, 0.02, 0.2, 0.35);
  }],
  lightning: [0.9, 0.3, 0.06, (v) => { // nổ đanh, rồi tiếng rít điện gãy khúc và ù rền
    v.noise({ type: 'highpass', f: 2600, to: 1200, dur: 0.07, gain: 0.7 });
    thump(v, 120, 42, 0.22, 0.6);
    for (let i = 0; i < 6; i++) v.noise({ at: 0.04 + i * 0.045 + rand(0, 0.025), f: rand(2200, 5200), dur: rand(0.02, 0.05), q: 3, gain: 0.5 * (1 - i / 8) });
    v.tone({ type: 'sawtooth', f: rand(95, 125), to: 60, dur: 0.3, gain: 0.12 });
  }],
  shatter: [0.9, 0.3, 0.06, (v) => {
    thump(v, 140, 52, 0.18, 0.6);
    v.noise({ type: 'highpass', f: 1800, to: 900, dur: 0.12, gain: 0.35 });
    for (let i = 0; i < 9; i++) {
      const at = 0.42 * (i / 9) ** 1.5 + rand(0, 0.03), f = rand(520, 1500);
      v.tone({ at, type: 'triangle', f, to: f * 0.75, dur: rand(0.03, 0.07), gain: 0.34 * (1 - i / 14) });
    }
    debris(v, 5, 0.05, 0.5, 0.35);
  }],
  shield: [0.8, 0.45, 0.15, (v) => {
    thump(v, 130, 70, 0.2, 0.5);
    v.metal(392, 1.1, 0.15, 0, [1, 1.5, 2.76, 4.1]);
    v.formant({ f: 98, to: 110, dur: 0.9, gain: 0.3, attack: 0.18, hold: 0.2, vowels: [430, 820, 2400], detunes: [-8, 9] });
    v.noise({ f: 700, to: 3600, dur: 0.5, q: 2, gain: 0.3, attack: 0.2 });
  }],
  portal: [0.85, 0.6, 0.3, (v) => {
    v.noise({ f: 180, mid: 1900, to: 320, dur: 1.5, q: 1.8, gain: 0.7, attack: 0.55 });
    v.tone({ f: 49, to: 73.4, dur: 1.4, gain: 0.55, attack: 0.5, vibrato: [7, 90] });
    v.formant({ at: 0.15, f: 146.8, to: 220, dur: 1.4, gain: 0.3, attack: 0.5, detunes: [-14, 0, 13], vibrato: 7 });
    thump(v, 110, 38, 0.5, 0.6, 0.58);
    v.metal(587.3, 1.4, 0.08, 0.6, [1, 1.5, 2.01]);
  }],
  buy: [0.8, 0.15, 0.08, (v) => {
    for (let i = 0; i < 4; i++) v.metal(rand(2200, 3100), rand(0.12, 0.22), 0.12, i * 0.05, [1, 1.51, 2.63]);
    thump(v, 135, 62, 0.13, 0.6, 0.2);
    v.noise({ at: 0.2, type: 'lowpass', f: 1300, to: 260, dur: 0.12, gain: 0.5 });
  }],
  // Búa rèn: cú cuối nặng nhất, rồi thép ngân.
  upgrade: [0.85, 0.35, 0.2, (v) => {
    [0, 0.26].forEach((at, i) => {
      thump(v, 170, 62, 0.14, 0.55 + i * 0.2, at);
      v.noise({ at, type: 'highpass', f: 3000, dur: 0.03, gain: 0.35 });
      v.metal(1080, 0.35 + i * 0.75, 0.15 + i * 0.04, at, [1, 1.58, 2.76, 4.3]);
    });
    v.metal(880, 1.1, 0.07, 0.36, [1, 1.5, 2]);
  }],
  upgradeMax: [0.85, 0.6, 0.4, (v) => {
    [0, 0.24, 0.5].forEach((at, i) => {
      thump(v, 170, 55, 0.18, 0.5 + i * 0.18, at);
      v.metal(1080, 0.35 + i * 0.4, 0.14 + i * 0.03, at, [1, 1.58, 2.76, 4.3]);
    });
    v.noise({ at: 0.5, type: 'lowpass', f: 4200, to: 160, dur: 0.6, gain: 0.5 });
    [293.7, 440, 587.3, 740].forEach((f, i) => v.metal(f, 2, 0.13, 0.56 + i * 0.08, [1, 2.01, 2.99]));
    v.formant({ at: 0.5, f: 146.8, dur: 1.9, gain: 0.28, attack: 0.3, hold: 0.4, detunes: [-9, 0, 9] });
  }],
  gamble: [1.6, 0.4, 0.3, (v) => { // xương gieo chậm dần, xong ở 0,85 giây
    for (let i = 0; i < 11; i++) {
      const at = 0.8 * (i / 11) ** 1.5, f = rand(620, 1350);
      v.tone({ at, type: 'triangle', f, to: f * 0.8, dur: 0.05, gain: 0.34 });
      v.noise({ at, f: f * 2.4, dur: 0.03, q: 4, gain: 0.45 });
    }
    v.formant({ f: 103.8, to: 146.8, dur: 1, gain: 0.26, attack: 0.75, vowels: [330, 800, 2100], detunes: [-18, 17], vibrato: 8 });
    v.noise({ f: 300, to: 2200, dur: 1, q: 3, gain: 0.28, attack: 0.8 });
  }],
  reveal: [0.8, 0.55, 0.2, (v) => {
    thump(v, 98, 48, 0.4, 0.55);
    [440, 587.3, 698.5].forEach((f, i) => v.metal(f, 1.2, 0.17, i * 0.07, [1, 2.01, 2.99]));
    v.noise({ f: 1200, to: 5200, dur: 0.5, q: 1.5, gain: 0.2, attack: 0.12 });
  }],
  potion: [1, 0.2, 0.2, (v) => {
    v.tone({ f: 260, to: 720, dur: 0.06, gain: 0.5 });
    v.noise({ f: 1500, dur: 0.03, q: 1.5, gain: 0.45 });
    for (let i = 0; i < 3; i++) v.tone({ at: 0.13 + i * 0.14, f: rand(190, 230), to: rand(420, 480), dur: 0.11, gain: 0.5, attack: 0.03 });
    v.formant({ at: 0.5, f: 146.8, to: 220, dur: 0.8, gain: 0.25, attack: 0.25, detunes: [-8, 8] });
    v.metal(880, 0.9, 0.05, 0.55, [1, 1.5, 2]);
  }],
  deny: [0.8, 0.05, 0.25, (v) => {
    for (const at of [0, 0.11]) {
      v.tone({ at, type: 'triangle', f: 147 - at * 200, to: 98, dur: 0.1, gain: 0.6, lowpass: 700 });
      v.noise({ at, type: 'lowpass', f: 700, to: 250, dur: 0.05, gain: 0.4 });
    }
  }],
  // Chiêu của cây kỹ năng.
  boneSpear: [1.3, 0.2, 0.05, (v) => { // phát dồn nên ngắn và ít lớp
    const p = rand(0.92, 1.1);
    v.noise({ f: 1500 * p, mid: 5200 * p, to: 900, dur: 0.3, q: 4, gain: 0.8, attack: 0.03 });
    v.tone({ type: 'triangle', f: 1500 * p, to: 420, dur: 0.24, gain: 0.14, attack: 0.02 });
    thump(v, 165, 60, 0.13, 0.55);
    for (let i = 0; i < 3; i++) {
      const at = 0.07 + i * 0.035 + rand(0, 0.012), f = rand(620, 1300);
      v.tone({ at, type: 'triangle', f, to: f * 0.7, dur: 0.045, gain: 0.34 });
      v.noise({ at, f: f * 2.6, dur: 0.03, q: 3, gain: 0.55 });
    }
  }],
  boneCage: [0.95, 0.3, 0.1, (v) => { // song xương mọc dồn, chốt lại ở 0,34 giây
    for (let i = 0; i < 10; i++) {
      const at = i * 0.032 + rand(0, 0.012), f = 420 + i * 70 + rand(-40, 40);
      v.tone({ at, type: 'triangle', f, to: f * 0.85, dur: 0.06, gain: 0.3 });
      v.noise({ at, f: f * 2.5, dur: 0.03, q: 5, gain: 0.5 });
    }
    thump(v, 140, 48, 0.3, 0.8, 0.34);
    body(v, 0.45, 0.34);
    for (const at of [0.34, 0.42]) v.tone({ at, type: 'triangle', f: 540, to: 390, dur: 0.12, gain: 0.4 });
    debris(v, 4, 0.45, 0.75, 0.3);
  }],
  spirit: [1.2, 0.6, 0.1, (v) => {
    const p = rand(0.94, 1.06);
    v.formant({ f: 233 * p, to: 139 * p, dur: 1.25, gain: 0.5, attack: 0.22, hold: 0.25, vowels: [420, 860, 2300], q: 9, detunes: [-15, 13], vibrato: 6 });
    v.formant({ at: 0.12, f: 247 * p, to: 131 * p, dur: 1.2, gain: 0.25, attack: 0.3, vowels: [700, 1150, 2700], q: 10, vibrato: 8 });
    v.noise({ f: 900, mid: 2200, to: 500, dur: 1.2, q: 5, gain: 0.4, attack: 0.25 });
  }],
  boneStorm: [0.65, 0.35, 0.3, (v) => { // dài 3,4 giây; chiêu dài hơn thì phát lại mỗi 2,5 giây
    v.noise({ type: 'lowpass', f: 170, mid: 620, to: 150, dur: 3.4, gain: 0.8, attack: 0.5, hold: 1.7 });
    v.tone({ f: 48, to: 56, dur: 3.3, gain: 0.45, attack: 0.5, hold: 1.7, vibrato: [5, 120] });
    for (let i = 0; i < 6; i++) v.noise({ at: i * 0.48, f: 380, mid: 1500, to: 340, dur: 0.75, q: 1.8, gain: 0.5, attack: 0.3 });
    for (let i = 0; i < 18; i++) {
      const at = 0.2 + i * 0.15 + rand(0, 0.1), f = rand(480, 1250);
      v.tone({ at, type: 'triangle', f, to: f * 0.8, dur: 0.05, gain: rand(0.12, 0.28) });
    }
    debris(v, 10, 0.2, 2.9, 0.4);
  }],
  corpseBlast: [1.1, 0.2, 0.06, (v) => { // phát dồn nên ngắn và ít lớp
    const p = rand(0.88, 1.12);
    thump(v, 125 * p, 32, 0.38, 1);
    body(v, 0.5);
    v.noise({ type: 'lowpass', f: 1900 * p, to: 130, dur: 0.3, gain: 0.9 });
    for (let i = 0; i < 3; i++) { // cao độ vọt lên nghe thành bọt nước
      const f = rand(170, 300);
      v.tone({ at: 0.04 + i * 0.06 + rand(0, 0.02), f, to: f * 2.4, dur: 0.07, gain: 0.32, attack: 0.015 });
    }
    v.noise({ at: 0.06, f: 700 * p, to: 260, dur: 0.32, q: 3, gain: 0.6, attack: 0.02 });
  }],
  tendrils: [1.2, 0.25, 0.1, (v) => {
    for (let i = 0; i < 5; i++) v.noise({ at: i * 0.13 + rand(0, 0.04), f: rand(260, 420), mid: rand(800, 1300), to: 240, dur: 0.3, q: 5, gain: 0.8, attack: 0.12 });
    v.tone({ type: 'sawtooth', f: 58, to: 92, dur: 0.85, gain: 0.3, attack: 0.4, lowpass: 380, vibrato: [13, 160] });
    for (let i = 0; i < 6; i++) { const f = rand(150, 260); v.tone({ at: 0.08 + i * 0.11, f, to: f * 1.8, dur: 0.07, gain: 0.25, attack: 0.02 }); }
    thump(v, 120, 45, 0.2, 0.6, 0.72);
  }],
  mist: [1.4, 0.5, 0.2, (v) => { // dài 2,5 giây, bằng thời gian chiêu gốc
    v.noise({ f: 700, mid: 1500, to: 500, dur: 2.5, q: 0.9, gain: 0.35, attack: 0.35, hold: 1.1 });
    for (let i = 0; i < 9; i++) v.noise({ at: 0.15 + i * 0.22 + rand(0, 0.08), f: rand(1700, 3600), to: rand(1500, 3000), dur: rand(0.12, 0.26), q: 6, gain: rand(0.4, 0.7), attack: 0.05 });
    v.formant({ f: 82, to: 73.4, dur: 2.3, gain: 0.25, attack: 0.5, hold: 0.8, vowels: [330, 800, 2100], detunes: [-13, 12], vibrato: 4 });
  }],
  bloodWave: [1, 0.4, 0.15, (v) => { // sóng dâng, đổ ở 0,3 giây rồi rút
    v.noise({ type: 'lowpass', f: 220, mid: 2100, to: 140, dur: 1.4, gain: 0.95, attack: 0.3, hold: 0.15 });
    v.noise({ f: 420, mid: 1300, to: 300, dur: 1.2, q: 1.2, gain: 0.55, attack: 0.32 });
    thump(v, 105, 30, 0.8, 0.95, 0.28);
    body(v, 0.45, 0.28);
    for (let i = 0; i < 7; i++) { const f = rand(180, 380); v.tone({ at: rand(0.4, 1.1), f, to: f * 2, dur: 0.07, gain: 0.2, attack: 0.02 }); }
  }],
  raise: [1.1, 0.25, 0.08, (v) => {
    for (let i = 0; i < 4; i++) v.noise({ at: i * 0.1 + rand(0, 0.03), type: 'lowpass', f: rand(700, 1100), to: 220, dur: 0.17, gain: 0.8, attack: 0.04 });
    thump(v, 62, 98, 0.45, 0.6);
    debris(v, 7, 0.05, 0.6, 0.45);
    for (let i = 0; i < 4; i++) { const f = 430 + i * 130; v.tone({ at: 0.4 + i * 0.05, type: 'triangle', f, to: f * 0.85, dur: 0.05, gain: 0.3 }); }
  }],
  golem: [1, 0.4, 0.1, (v) => { // hai bước nện, cú sau nặng hơn
    [0, 0.34].forEach((at, i) => {
      thump(v, 112, 27, 0.5 + i * 0.25, 0.75 + i * 0.25, at);
      body(v, 0.4 + i * 0.2, at);
      v.noise({ at, type: 'lowpass', f: 1500, to: 90, dur: 0.35, gain: 0.7 });
    });
    v.formant({ at: 0.36, f: 62, to: 41, dur: 0.9, gain: 0.4, attack: 0.12, vowels: [300, 620, 1300], q: 4, detunes: [-18, 16], vibrato: 15, drive: true });
    debris(v, 8, 0.38, 0.95, 0.35);
  }],
  curse: [1.1, 0.5, 0.1, (v) => { // dâng rồi tắt phụt ở 0,75 giây như băng tua ngược
    for (const [f, d] of [[73.4, -8], [77.8, 7], [103.8, 0]]) v.tone({ type: 'sawtooth', f: f * 1.5, to: f, detune: d, dur: 0.94, gain: 0.3, attack: 0.75, lowpass: 750 });
    v.formant({ f: 110, to: 73.4, dur: 0.94, gain: 0.45, attack: 0.75, vowels: [330, 700, 1900], detunes: [-14, 12], vibrato: 11 });
    v.noise({ f: 2400, to: 420, dur: 0.94, q: 2.5, gain: 0.4, attack: 0.75 });
    thump(v, 88, 34, 0.45, 0.7, 0.75);
  }],
  army: [0.9, 0.6, 0.4, (v) => { // đất nứt dần, đồng thanh gầm từ 0,7 giây
    v.noise({ type: 'lowpass', f: 130, mid: 700, to: 110, dur: 2.4, gain: 0.8, attack: 0.7, hold: 0.5 });
    for (let i = 0; i < 8; i++) {
      const at = 0.15 + i * 0.13 + rand(0, 0.05), f = rand(480, 1100);
      thump(v, 120, 48, 0.18, 0.4, at);
      v.tone({ at, type: 'triangle', f, to: f * 0.8, dur: 0.06, gain: 0.28 });
    }
    v.formant({ at: 0.45, f: 73.4, to: 110, dur: 2.2, gain: 0.6, attack: 0.5, hold: 0.7, vowels: [430, 820, 2400], q: 6, detunes: [-22, -7, 9, 24], vibrato: 7, drive: true });
    v.metal(98, 2, 0.13, 0.7);
    debris(v, 10, 0.2, 1.5, 0.35);
  }],
  // Hồi Hai: biển, muối và những người còn đợi.
  anchor: [1, 0.4, 0.15, (v) => { // dây xích chạy trước, neo nện xuống ở 0,3 giây
    for (let i = 0; i < 7; i++) v.metal(rand(900, 1500), 0.12, 0.1, i * 0.045 + rand(0, 0.012), [1, 1.47, 2.6]);
    thump(v, 120, 30, 0.6, 1, 0.3);
    body(v, 0.5, 0.3);
    v.metal(174, 1.5, 0.22, 0.3, [1, 1.63, 2.41, 3.9]);
    v.noise({ at: 0.32, type: 'lowpass', f: 1500, to: 140, dur: 0.5, gain: 0.6 });
  }],
  saltcrack: [1, 0.2, 0.06, (v) => { // giòn và khô hơn băng, không ngân
    for (let i = 0; i < 6; i++) { const f = rand(1700, 3600); v.noise({ at: i * 0.028 + rand(0, 0.015), f, to: f * 0.6, dur: 0.05, q: 2.5, gain: 0.7 }); }
    v.tone({ type: 'triangle', f: 760, to: 210, dur: 0.12, gain: 0.35 });
    thump(v, 150, 58, 0.16, 0.6, 0.03);
    v.noise({ at: 0.12, type: 'highpass', f: 3800, dur: 0.55, gain: 0.22, attack: 0.04 }); // hạt muối rơi rào rào
  }],
  chorus: [0.9, 0.85, 0.3, (v) => { // ba giọng nữ vào lệch nhau, không ai khớp hẳn với ai
    [[293.7, 0], [349.2, 0.18], [440, 0.4]].forEach(([f, at], i) => v.formant({ at, f, to: f * (i === 1 ? 0.944 : 1.06), dur: 2.1, gain: 0.24, attack: 0.5, hold: 0.5, vowels: [420, 1050, 2700], q: 9, detunes: [-9, 8], vibrato: 6 }));
    v.noise({ f: 1100, mid: 1900, to: 700, dur: 2, q: 5, gain: 0.16, attack: 0.6 });
  }],
  shipBell: [0.95, 0.8, 0.12, (v) => { // chuông đồng nhỏ, gõ đôi theo nhịp tàu
    for (const at of [0, 0.24]) {
      v.metal(698.5, 3, 0.26, at, [1, 2, 2.42, 3.01, 4.5]);
      v.noise({ at, type: 'highpass', f: 3200, dur: 0.02, gain: 0.35 });
    }
  }],
  shipHorn: [0.95, 0.9, 1, (v) => { // còi tàu trong sương
    for (const [f, d] of [[73.4, -7], [73.4, 8], [110, 0], [155.6, 4]]) v.tone({ type: 'sawtooth', f: f * 0.97, to: f, detune: d, dur: 2.8, gain: 0.26, attack: 0.35, hold: 1.4, lowpass: 480 });
    v.noise({ type: 'lowpass', f: 300, dur: 2.7, gain: 0.3, attack: 0.4, hold: 1.2 });
  }],
  hull: [0.95, 0.5, 0.3, (v) => { // thân tàu đi ngang: gỗ rên, nước vỡ hai bên mũi
    v.noise({ type: 'lowpass', f: 160, mid: 1300, to: 130, dur: 1.9, gain: 0.9, attack: 0.35, hold: 0.5 });
    v.noise({ f: 700, mid: 2300, to: 500, dur: 1.6, q: 1, gain: 0.4, attack: 0.3 });
    v.tone({ type: 'sawtooth', f: 52, to: 40, dur: 1.8, gain: 0.45, attack: 0.3, lowpass: 240, vibrato: [4, 130] });
    for (const at of [0.2, 0.75, 1.15]) v.tone({ at, type: 'sawtooth', f: rand(190, 260), to: rand(130, 170), dur: 0.35, gain: 0.13, attack: 0.1, lowpass: 900, vibrato: [23, 220] });
  }],
  surge: [0.95, 0.5, 0.2, (v) => { // sóng sông dâng rồi đổ ở 0,35 giây
    v.noise({ type: 'lowpass', f: 180, mid: 1700, to: 120, dur: 1.9, gain: 0.95, attack: 0.35, hold: 0.25 });
    v.noise({ at: 0.3, type: 'highpass', f: 2400, dur: 1.2, gain: 0.22, attack: 0.06 });
    thump(v, 84, 30, 0.8, 0.8, 0.35);
    for (let i = 0; i < 6; i++) { const f = rand(260, 520); v.tone({ at: rand(0.6, 1.5), f, to: f * 1.9, dur: 0.07, gain: 0.14, attack: 0.02 }); }
  }],
  splash: [1, 0.25, 0.08, (v) => {
    thump(v, 130, 52, 0.2, 0.55);
    v.noise({ type: 'lowpass', f: 2600, to: 380, dur: 0.42, gain: 0.7 });
    for (let i = 0; i < 4; i++) { const f = rand(420, 900); v.tone({ at: 0.08 + i * 0.07, f, to: f * 1.7, dur: 0.05, gain: 0.16, attack: 0.01 }); }
  }],
  poleKnock: [1, 0.7, 0.1, (v) => { // sào gõ mạn thuyền: một tiếng là một người
    for (const [f, g] of [[196, 0.7], [311, 0.35], [523, 0.16]]) v.tone({ type: 'triangle', f, to: f * 0.93, dur: 0.24, gain: g });
    v.noise({ f: 900, dur: 0.035, q: 1.6, gain: 0.7 });
    thump(v, 98, 58, 0.3, 0.6);
  }],
  coin: [1, 0.35, 0.05, (v) => {
    v.metal(1864.7, 0.9, 0.2, 0, [1, 1.52, 2.71]);
    v.metal(2489, 1.1, 0.16, 0.09, [1, 1.52, 2.71]);
  }],
  beacon: [1, 0.5, 0.2, (v) => { // dầu bén lửa rồi kính đèn ngân
    v.noise({ type: 'lowpass', f: 240, mid: 1900, to: 300, dur: 0.8, gain: 0.8, attack: 0.09 });
    thump(v, 92, 46, 0.35, 0.6, 0.05);
    [587.3, 880, 1174.7].forEach((f, i) => v.metal(f, 1.8, 0.09, 0.14 + i * 0.09, [1, 2.01, 2.99]));
  }],
};

const LOOT = ['drop', 'dropMagic', 'dropRare', 'dropLegendary', 'dropMythic'];

// Âm nhạc: hợp âm theo Hz, gốc Rê thứ với quãng nửa cung và tam cung cho cảm giác bất an.
const PADS = [[146.8, 155.6, 220], [130.8, 185, 196], [116.5, 164.8, 233.1], [146.8, 207.7, 220]];
// Sắc thái từng vùng khi đi lại: `shift` nửa cung so với Rê, `lead` nhạc cụ điểm xuyết, `gap` giây giữa hai lần.
// `air` mức gió, mưa, lửa, sóng (bỏ trống là 0) của tiếng nền; `spot` tiếng lẻ của vùng.
// `bed` mức âm trì: hầm mộ dày nhất, ngoài trời lùi lại cho nhạc riêng của vùng nổi lên.
const CRYPT = { bed: 1, shift: 0, tone: 520, spread: 8, lead: 'bell', gap: [6, 15], air: [0.25, 0, 0], spot: 'drip' };
export const MOODS = {
  town: { ...CRYPT, air: [0.12, 0, 0.55], spot: null },
  wild: { bed: 0.3, shift: 3, tone: 720, spread: 6, lead: 'flute', gap: [9, 17], air: [0.6, 0, 0], spot: 'owl' },
  swamp: { bed: 0.45, shift: -2, tone: 400, spread: 17, lead: 'moan', gap: [8, 16], air: [0.2, 0.55, 0], spot: 'frog' },
  ash: { bed: 0.45, shift: -4, tone: 460, spread: 11, lead: 'horn', gap: [10, 18], air: [0.5, 0, 0.7], spot: 'ember' },
  abbey: { bed: 0.3, shift: 1, tone: 600, spread: 7, lead: 'choir', gap: [9, 16], air: [0.8, 0, 0], spot: 'toll' },
  frost: { bed: 0.35, shift: 5, tone: 860, spread: 9, lead: 'weep', gap: [9, 16], air: [1, 0, 0], spot: 'icecrack' },
  den: { ...CRYPT, shift: -5, tone: 380, air: [0.35, 0, 0] },
  sunken: { bed: 0.7, shift: -2, tone: 340, spread: 15, lead: 'choir', gap: [11, 19], air: [0.08, 0.12, 0, 0.35], spot: 'drip' },
  foundry: { bed: 0.75, shift: -4, tone: 480, spread: 12, lead: 'horn', gap: [11, 19], air: [0.2, 0, 1], spot: 'anvil' },
  ossuary: { bed: 0.85, shift: 1, tone: 440, spread: 6, lead: 'nuns', gap: [10, 18], air: [0.3, 0, 0], spot: 'knuckle' },
  icehall: { bed: 0.55, shift: 5, tone: 700, spread: 13, lead: 'weep', gap: [8, 15], air: [1.3, 0, 0], spot: 'icecrack' },
  salt: { bed: 0.2, shift: 2, tone: 980, spread: 4, lead: 'glass', gap: [11, 20], air: [0.85, 0, 0], spot: 'saltpop' },
  harbor: { bed: 0.35, shift: -3, tone: 540, spread: 12, lead: 'shanty', gap: [10, 18], air: [0.45, 0.2, 0, 1], spot: 'buoy' },
  coral: { bed: 0.4, shift: -1, tone: 620, spread: 19, lead: 'sirens', gap: [9, 17], air: [0.15, 0, 0, 0.7], spot: 'bubble' },
  mill: { bed: 0.3, shift: 0, tone: 660, spread: 10, lead: 'zither', gap: [9, 17], air: [0.8, 0, 0], spot: 'timber' }, // gió qua lúa, cối cọt kẹt
  wreck: { bed: 0.8, shift: -3, tone: 360, spread: 16, lead: 'musicbox', gap: [12, 21], air: [0.1, 0.1, 0, 0.5], spot: 'timber' },
  ferry: { bed: 0.6, shift: -5, tone: 420, spread: 5, lead: 'zither', gap: [9, 16], air: [0.2, 0, 0, 0.45], spot: 'knock' },
  mine: { bed: 0.65, shift: -2, tone: 520, spread: 8, lead: 'horn', gap: [13, 22], air: [0.3, 0.05, 0, 0], spot: 'cart' },
  bridal: { bed: 0.5, shift: 3, tone: 660, spread: 14, lead: 'musicbox', gap: [10, 18], air: [0.05, 0.05, 0, 0.4], spot: 'snip' },
};
const LEADS = {
  bell(v, r) {
    const f = BELLS[(Math.random() * BELLS.length) | 0] * r;
    v.metal(f, 4.5, 0.13, 0, [1, 2.0, 2.76, 5.4]);
    if (Math.random() < 0.35) v.metal(f * 1.06, 4, 0.07, rand(0.5, 1), [1, 2.76]);
  },
  flute(v, r) { // câu ngắn đi xuống, như gọi nhau qua đồi
    const from = (Math.random() * 3) | 0;
    [440, 392, 349.2, 293.7, 261.6].slice(from, from + 3).forEach((f, i) => v.flute({ at: i * 0.7, f: f * r, gain: 0.13, dur: i === 2 ? 2 : 0.8 }));
  },
  moan(v, r) {
    v.tone({ f: 293.7 * r, to: 277.2 * r, dur: 3.5, gain: 0.12, attack: 1.2, vibrato: [3.2, 45] });
    v.tone({ at: 1.2, f: 440 * r, to: 415.3 * r, dur: 3, gain: 0.07, attack: 1, vibrato: [2.7, 60] });
  },
  horn(v, r) {
    for (const [f, d] of [[73.4, -6], [110, 7], [77.8, 0]]) v.tone({ at: d ? 0 : 1.6, type: 'sawtooth', f: f * r, detune: d, dur: 3.4, gain: 0.17, attack: 1.1, hold: 0.6, lowpass: 520 });
  },
  choir(v, r) {
    const chord = [[146.8, 220], [130.8, 196], [174.6, 261.6]][(Math.random() * 3) | 0];
    for (const f of chord) v.formant({ f: f * r, dur: 4.5, gain: 0.17, attack: 1.3, hold: 1.2, vowels: [430, 820, 2400], detunes: [-8, 0, 9] });
  },
  weep(v, r) { // giọng nữ khóc trượt xuống trên tiếng thủy tinh ngân
    const f = [440, 392, 349.2][(Math.random() * 3) | 0] * r;
    [1, 0.89, 0.75].forEach((k, i) => v.formant({ at: i * 1.1, f: f * k, to: f * k * 0.9, dur: i === 2 ? 3 : 1.3, gain: 0.1, attack: 0.3, vowels: [420, 1050, 2700], q: 9, detunes: [-6, 7], vibrato: 7 }));
    for (const [k, at] of [[2, 0], [3, 0.7], [2.67, 1.9]]) v.metal(f * k, 3.5, 0.035, at, [1, 2.01, 3.9]);
  },
  nuns(v, r) { // một câu kinh, người xướng rồi cả dãy đáp
    [293.7, 311.1, 293.7, 261.6].forEach((f, i) => v.formant({ at: i * 0.75, f: f * r, dur: i === 3 ? 2 : 0.95, gain: 0.1, attack: 0.18, vowels: [360, 900, 2500], q: 8, detunes: [-4, 5] }));
    for (const f of [146.8, 220]) v.formant({ at: 3.4, f: f * r, dur: 3.2, gain: 0.12, attack: 0.9, hold: 0.8, detunes: [-10, 0, 11] });
  },
  glass(v, r) { // vài nốt cao thưa và trong, chừa nhiều khoảng lặng
    const from = (Math.random() * 3) | 0;
    [587.3, 440, 659.3, 523.3, 392].slice(from, from + 3).forEach((f, i) => v.metal(f * r, 4.2, 0.07, i * 1.3, [1, 2.0, 4.1]));
    v.tone({ at: 0.6, f: 146.8 * r, dur: 4.5, gain: 0.07, attack: 1.8 });
  },
  shanty(v, r) { // điệu hò kéo neo thổi bằng sáo, chậm hơn nhịp thật
    const turn = Math.random() < 0.5 ? [220, 293.7, 293.7, 349.2, 293.7] : [349.2, 329.6, 293.7, 261.6, 293.7];
    turn.forEach((f, i) => v.flute({ at: [0, 0.5, 1.25, 1.75, 2.5][i], f: f * r, gain: 0.12, dur: i === 4 ? 2 : i % 2 ? 0.75 : 0.5 }));
    v.tone({ type: 'sawtooth', f: 73.4 * r, dur: 4.6, gain: 0.09, attack: 1, lowpass: 420 });
  },
  sirens(v, r) { // hai giọng quấn nhau, giọng sau luôn lệch nửa cung
    [440, 466.2, 392].forEach((f, i) => v.formant({ at: i * 1.2, f: f * r, to: f * r * (i === 2 ? 0.89 : 1), dur: i === 2 ? 3 : 1.5, gain: 0.1, attack: 0.4, vowels: [420, 1050, 2700], q: 9, detunes: [-7, 6], vibrato: 5 }));
    v.formant({ at: 0.9, f: 311.1 * r, to: 293.7 * r, dur: 4, gain: 0.08, attack: 1.2, vowels: [380, 950, 2600], q: 9, vibrato: 4 });
  },
  musicbox(v, r) { // hộp nhạc của một đứa trẻ trên tàu, dây cót sắp hết nên chậm dần
    [880, 1046.5, 1174.7, 1046.5, 880, 698.5].forEach((f, i) => v.metal(f * r, 1.6, 0.06, 0.34 * i + 0.055 * i * i, [1, 3.02, 5.1]));
  },
  zither(v, r) { // ba dây gảy rồi một dây trầm, như người ngồi đợi khách
    const from = Math.random() < 0.5 ? [293.7, 349.2, 440] : [440, 392, 293.7];
    from.forEach((f, i) => v.pluck({ at: i * 0.7, f: f * r, gain: 0.3 }));
    v.pluck({ at: 2.6, f: 110 * r, gain: 0.42 });
  },
};
const SPOTS = { // mỗi hàm một tiếng lẻ, phát thưa và nhỏ
  drip: (v) => { for (let i = 0; i < 1 + Math.random() * 2; i++) v.tone({ at: i * rand(0.25, 0.6), f: rand(900, 1500), to: rand(1900, 2600), dur: 0.06, gain: 0.16 }); },
  owl: (v) => { for (const at of [0, 0.42, 0.66]) v.tone({ at, f: 370, to: 340, dur: at ? 0.2 : 0.34, gain: 0.1, attack: 0.06 }); },
  frog: (v) => { const f = rand(95, 150); for (let i = 0; i < 3; i++) v.tone({ at: i * 0.24, type: 'sawtooth', f, to: f * 1.25, dur: 0.17, gain: 0.16, attack: 0.03, lowpass: 700, vibrato: [32, 500] }); },
  ember: (v) => { v.noise({ type: 'lowpass', f: 500, to: 120, dur: 0.9, gain: 0.3, attack: 0.1 }); debris(v, 7, 0, 0.8, 0.14); },
  icecrack: (v) => { // hồ băng nứt: tiếng rít tụt cao độ rồi dội ầm
    const f = rand(1300, 2100);
    v.tone({ f, to: f * 0.09, dur: 0.42, gain: 0.13, attack: 0.004 });
    v.tone({ at: 0.09, f: f * 0.7, to: 70, dur: 0.6, gain: 0.1 });
    v.noise({ type: 'lowpass', f: 420, to: 70, dur: 1.3, gain: 0.3, attack: 0.02 });
  },
  toll: (v) => v.metal(110, 5, 0.12, 0, [1, 1.19, 1.5, 2, 2.74]),
  anvil: (v) => { for (const at of [0, 0.7, 1.4]) v.metal(620, 1, 0.05, at + rand(0, 0.04), [1, 1.58, 2.76, 4.3]); },
  knuckle: (v) => { for (let i = 0; i < 5; i++) v.tone({ at: i * rand(0.07, 0.13), type: 'triangle', f: rand(520, 1100), to: 420, dur: 0.05, gain: 0.12 }); },
  cart: (v) => { for (let i = 0; i < 7; i++) { const at = i * 0.27, k = 1 - Math.abs(i - 3) / 5; for (const d of [0, 0.07]) v.metal(300, 0.12, 0.05 * k, at + d, [1, 2.4]); v.noise({ at, f: 190, dur: 0.24, q: 1, gain: 0.3 * k }); } }, // goòng lăn qua mối ray rồi xa dần
  snip: (v) => { for (const at of [0, 0.42, 0.8]) { v.noise({ at, f: 5200, dur: 0.05, q: 4, gain: 0.16 }); v.metal(2300, 0.09, 0.02, at + 0.06, [1, 1.7]); } }, // kéo cắt vải
  saltpop: (v) => { for (let i = 0; i < 4; i++) v.noise({ at: i * rand(0.05, 0.2), f: rand(2200, 4200), dur: 0.035, q: 3, gain: 0.3 }); },
  buoy: (v) => { for (const at of [0, 1.1, 1.75]) v.metal(233.1, 3.4, 0.07, at + rand(0, 0.12), [1, 1.19, 2.4, 3.1]); }, // chuông phao gõ theo sóng, không đều
  bubble: (v) => { for (let i = 0; i < 6; i++) { const f = rand(240, 620); v.tone({ at: i * rand(0.08, 0.2), f, to: f * 2.1, dur: 0.08, gain: 0.12, attack: 0.02 }); } },
  timber: (v) => { for (const at of [0, 0.5]) v.tone({ at, type: 'sawtooth', f: rand(140, 190), to: rand(90, 120), dur: 0.6, gain: 0.1, attack: 0.2, lowpass: 700, vibrato: [19, 260] }); },
  knock: (v) => { v.tone({ type: 'triangle', f: 196, to: 180, dur: 0.22, gain: 0.2 }); v.noise({ f: 900, dur: 0.03, gain: 0.2 }); },
};
const BELLS = [293.7, 311.1, 440, 415.3, 587.3, 622.3];
const CHOIR = [[73.4, 146.8, 174.6], [77.8, 155.6, 185], [69.3, 138.6, 164.8], [73.4, 146.8, 207.7]];
const VICTORY = [[146.8, 220, 293.7, 349.2], [116.5, 174.6, 293.7, 349.2], [174.6, 261.6, 349.2, 440], [146.8, 220, 293.7, 370]];
const DRUMS = [ // cường độ từng nốt móc kép
  [1, 0, 0, 0.4, 0, 0, 0.75, 0, 0.9, 0, 0, 0.45, 0.6, 0, 0.5, 0.35],
  [1, 0, 0.35, 0.4, 0, 0, 0.75, 0, 0.9, 0, 0.4, 0, 0.8, 0.5, 0.7, 0.8],
];

// Nhịp và độ dày trống theo cường độ 0..1; càng căng thì càng nhiều nốt yếu lọt vào.
export const bpm = (k) => 60 + 50 * k;
export function drumAt(step, k) {
  const hit = DRUMS[(step >> 4) % 4 === 3 ? 1 : 0][step % 16];
  return hit > 0.95 * (1 - k) ? hit : !hit && k > 0.85 ? 0.22 : 0;
}

// Nhạc thành: đàn gảy rải Rê thứ nhịp 6/8 và câu sáo tám ô, theo số nốt MIDI.
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
const EIGHTH = 0.4;
const LUTE = [
  [38, 45, 50, 53, 57, 53], [34, 46, 50, 53, 58, 53], [41, 48, 53, 57, 60, 57], [36, 48, 52, 55, 60, 55],
  [43, 50, 55, 58, 62, 58], [38, 45, 50, 53, 57, 62], [33, 45, 52, 57, 61, 57], [38, 45, 50, 57, 62, 57],
];
const MELODY = [ // [phách, nốt, độ dài] theo móc đơn
  [[0, 69, 4], [4, 74, 2]], [[0, 74, 3], [3, 72, 1], [4, 70, 2]], [[0, 72, 5]], [[0, 67, 3], [3, 69, 1], [4, 70, 1], [5, 72, 1]],
  [[0, 70, 4], [4, 67, 2]], [[0, 69, 6]], [[0, 64, 2], [2, 69, 2], [4, 73, 2]], [[0, 74, 5]],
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
    this.lastVol = {};
    this.intensity = this.heat = 0;
    this.vol = { master: 1, music: 1, sfx: 1 };
    this.region = 'crypt1';
    this.tunes = new Set(); // tiếng nhạc đang vang hoặc đã lên lịch
  }

  /** Độ căng của trận đánh 0..1; gọi mỗi khung hình được, việc làm mượt nằm trong tick(). */
  setIntensity(k) { this.intensity = Math.min(1, Math.max(0, +k || 0)); }

  /** Phải gọi trong một thao tác của người dùng; gọi lại nhiều lần vẫn an toàn. */
  unlock() {
    if (this.ctx) { this.ctx.resume(); return; }
    const ctx = (this.ctx = new AudioContext());
    ctx.resume();
    const gain = (value, dest) => { const g = ctx.createGain(); g.gain.value = value; g.connect(dest); return g; };
    this.master = gain(0, ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 6; comp.attack.value = 0.003; comp.release.value = 0.2;
    // Compressor để lọt đỉnh trong vài mili giây đầu; bo mềm phần vượt 0.8 thay cho vỡ tiếng.
    const soft = ctx.createWaveShaper();
    soft.curve = Float32Array.from({ length: 2049 }, (_, i) => {
      const x = i / 512 - 2, a = Math.abs(x);
      return a < 0.8 ? x : Math.sign(x) * (0.8 + 0.3 * Math.tanh((a - 0.8) / 0.3));
    });
    comp.connect(gain(0.5, soft)); // đường cong phủ khoảng ±2
    soft.connect(this.master);
    this.sfx = gain(0, comp);
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = impulse(ctx, 2.8);
    this.reverb.connect(gain(0.5, comp));
    // Vang của nhạc và hiệu ứng có cửa riêng: kéo thanh về 0 thì đuôi vang cũng tắt.
    this.sfxSend = gain(0, this.reverb);
    this.musicSend = gain(0, this.reverb);
    this.white = noiseBuffer(ctx, 3);
    this.strings = [73.42, 146.83, 293.66].map((f) => {
      const { data, freq } = pluckWave(ctx.sampleRate, f, 4), buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buffer.getChannelData(0).set(data);
      return { buffer, freq };
    });
    this.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh((i / 128 - 1) * 3.5));

    this.music = gain(0, comp);
    this.level(0);
    this.bus = {};
    // Vang của nhạc lấy sau bus để nhỏ dần cùng bus khi đổi nhạc.
    for (const [m, wet] of [['explore', 0.26], ['boss', 0.13], ['victory', 0.24], ['town', 0.3]]) {
      this.bus[m] = gain(m === this.mode ? 1 : 0, this.music);
      this.bus[m].connect(gain(wet, this.musicSend));
    }
    this.bed = gain(this.bedLevel(), this.music);
    this.startBed();
    this.resetMusic();
    this.tick();
    setInterval(() => this.tick(), 400);
  }

  toggleMute() {
    this.muted = !this.muted;
    this.level();
    return this.muted;
  }

  /** Mỗi mức 0..1; 1 là mức hòa âm gốc, cao hơn sẽ đẩy bộ nén vào chỗ vỡ tiếng. Gọi trước unlock() cũng được. */
  setVolume(vol) {
    Object.assign(this.vol, vol);
    this.level();
  }

  level(glide = 0.03) {
    if (!this.ctx) return;
    const { master, music, sfx } = this.vol;
    for (const [node, v] of [[this.master, this.muted ? 0 : 0.85 * master], [this.music, 0.26 * music], [this.musicSend, music], [this.sfx, 0.8 * sfx], [this.sfxSend, sfx]]) {
      if (glide) node.gain.setTargetAtTime(v, this.ctx.currentTime, glide);
      else node.gain.value = v;
    }
  }

  get mood() { return MOODS[this.region] ?? CRYPT; }

  /** Vùng đang đứng: đổi màu nhạc đi lại và tiếng nền. Vùng lạ dùng sắc thái hầm mộ. */
  setRegion(id) {
    if (id === this.region) return;
    this.region = id;
    if (!this.ctx) return;
    this.setAir(1.2);
    this.bed.gain.setTargetAtTime(this.bedLevel(), this.ctx.currentTime, 0.8);
    for (const o of this.drones) o.detune.setTargetAtTime(this.mood.shift * 100, this.ctx.currentTime, 0.8); // âm trì cùng giọng với vùng
    // Hợp âm vùng cũ còn ngân tới 10 giây và khác giọng: cho lặng đi trước khi vùng mới cất tiếng.
    for (const v of this.tunes) v.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.7);
    if (this.mode === 'explore') this.resetMusic();
  }

  setAir(glide) { this.air.forEach((g, i) => g.gain.setTargetAtTime(this.mood.air[i] ?? 0, this.ctx.currentTime, glide)); }

  setListener(x, z) { this.lx = x; this.lz = z; }

  play(name, { x, z, volume = 1, item } = {}) {
    // Đồ rơi truyền chính nó vào đây, nên bậc quyết định tiếng.
    const grand = item?.rarity >= 3;
    if (item && (name === 'drop' || name === 'legendary')) name = LOOT[item.rarity] ?? name;
    if (!this.ctx || this.muted || !Object.hasOwn(SOUNDS, name)) return;
    const [level, wet, gap, build] = SOUNDS[name], now = this.ctx.currentTime;
    if ((this.count[name] ?? 0) >= MAX_PER_NAME || (!grand && this.voices >= (volume < 0.5 ? MINOR_VOICES : MAX_VOICES))) return; // Huyền Thoại không bao giờ bị trận đông nuốt mất
    let pan = 0, att = 1;
    if (x != null && z != null) {
      const dx = x - this.lx, dz = z - this.lz, dist = Math.hypot(dx, dz);
      if (dist > RANGE) return;
      att = (1 / (1 + (dist / 11) ** 2)) * (1 - dist / RANGE);
      pan = Math.max(-0.85, Math.min(0.85, ((dx - dz) * Math.SQRT1_2) / 15)); // phải màn hình = (1,-1)/√2
    }
    // Tiếng to hơn vẫn được chen vào, nếu không đòn của bot sẽ nuốt mất đòn của người chơi.
    if (now - (this.lastAt[name] ?? -1) < gap && volume * att <= this.lastVol[name]) return;
    this.lastAt[name] = now;
    this.lastVol[name] = volume * att;
    // Đánh đông thì tiếng lặp lại nhỏ dần theo số tiếng đang vang, tổng mức gần như không đổi.
    const crowd = gap < 0.1 ? 1 / Math.sqrt(1 + this.voices / 12) : 1;
    this.count[name] = (this.count[name] ?? 0) + 1;
    this.voices++;
    const panner = this.ctx.createStereoPanner();
    panner.pan.value = pan;
    panner.connect(this.sfx);
    // Càng xa thì tiếng vang giảm chậm hơn tiếng trực tiếp.
    const v = new Voice(this, panner, wet * (2 - att), now + 0.005);
    v.add(panner);
    v.out.gain.value = level * volume * att * crowd;
    v.onfree = () => { this.voices--; this.count[name]--; };
    build(v);
  }

  // Âm trì và gió hầm làm hỏng cảm giác ấm của thành nên chỉ để lại chút gió.
  bedLevel() { return this.mode === 'town' ? 0.12 : this.mood.bed; }

  setMusic(mode) {
    if (mode === this.mode) return;
    this.mode = mode;
    if (!this.ctx) return;
    for (const m in this.bus) this.bus[m].gain.setTargetAtTime(m === mode ? 1 : 0, this.ctx.currentTime, m === mode ? 0.6 : 0.9);
    this.bed.gain.setTargetAtTime(this.bedLevel(), this.ctx.currentTime, 0.8);
    this.resetMusic();
  }

  resetMusic() {
    this.nextPad = this.nextStep = this.ctx.currentTime + 0.1;
    this.nextBell = this.nextPad + (this.mode === 'victory' ? 0.3 : 5);
    this.bar = this.step = 0;
    this.nextSpot = this.ctx.currentTime + rand(5, 10);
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
    this.drones = [[36.7, 'sawtooth'], [36.95, 'sawtooth'], [55.1, 'sawtooth'], [73.4, 'sine']].map(([f, type]) => {
      const o = ctx.createOscillator();
      o.type = type; o.frequency.value = f; o.detune.value = this.mood.shift * 100;
      o.connect(drone);
      o.start();
      return o;
    });
    drone.connect(level).connect(this.bed);
    for (const [f, q, amp, rate, pan] of [[420, 3.5, 0.13, 0.061, -0.5], [760, 6, 0.08, 0.097, 0.55]]) {
      const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
      src.buffer = this.white; src.loop = true;
      flt.type = 'bandpass'; flt.frequency.value = f; flt.Q.value = q;
      g.gain.value = amp; p.pan.value = pan;
      lfo(rate, f * 0.45, flt.frequency);
      lfo(rate * 1.7, amp * 0.7, g.gain);
      src.connect(flt).connect(g).connect(p).connect(this.bed);
      src.start();
    }
    // Tiếng nền theo vùng: gió, mưa, lửa, sóng chạy sẵn, chỉ đổi mức nên đổi vùng không phải dựng node. Thuộc phần hiệu ứng.
    this.air = [0, 1, 2, 3].map((i) => { const g = ctx.createGain(); g.gain.value = this.mood.air[i] ?? 0; g.connect(this.sfx); return g; });
    const [wind, rain, fire, surf] = this.air;
    for (const [out, buffer, type, f, amp, rate] of [
      [wind, this.white, 'bandpass', 340, 0.16, 0.083], [wind, this.white, 'bandpass', 900, 0.05, 0.13],
      [rain, this.white, 'highpass', 2600, 0.035, 0.05], [rain, crackleBuffer(ctx, 7), 'highpass', 1500, 0.22, 0.09],
      [fire, this.white, 'lowpass', 260, 0.16, 0.31], [fire, crackleBuffer(ctx, 11), 'bandpass', 2300, 0.26, 0.31],
      [surf, this.white, 'lowpass', 420, 0.17, 0.11], [surf, this.white, 'bandpass', 1500, 0.045, 0.11], // hai lớp cùng nhịp để sóng vỗ thành từng đợt
    ]) {
      const src = ctx.createBufferSource(), flt = ctx.createBiquadFilter(), g = ctx.createGain();
      src.buffer = buffer; src.loop = true;
      flt.type = type; flt.frequency.value = f; flt.Q.value = 0.7;
      g.gain.value = amp;
      lfo(rate, amp * (out === wind ? 0.7 : out === surf ? 0.85 : 0.3), g.gain);
      if (out === wind) lfo(rate * 0.6, f * 0.4, flt.frequency);
      src.connect(flt).connect(g).connect(out);
      src.start();
    }
  }

  // Lên lịch trước vài giây nên không phụ thuộc độ chính xác của setInterval.
  tick() {
    const now = this.ctx.currentTime, until = now + LOOKAHEAD, bus = this.bus[this.mode];
    if (this.ctx.state === 'suspended') return;
    const voice = (t) => {
      const v = new Voice(this, bus, 0, t);
      v.onfree = () => this.tunes.delete(v);
      this.tunes.add(v);
      return v;
    };
    // Tab ngủ lâu thì bỏ phần đã lỡ, không dồn hàng loạt nốt vào một lúc.
    if (this.nextPad < now) this.nextPad = now + 0.05;
    if (this.nextBell < now) this.nextBell = now + 0.05;
    if (this.nextStep < now) this.nextStep = now + 0.05;

    const { shift, tone, spread, lead, gap, spot } = this.mood, r = 2 ** (shift / 12);
    if (this.nextSpot < now + LOOKAHEAD) {
      if (spot) SPOTS[spot](new Voice(this, this.sfx, 0.5, Math.max(now, this.nextSpot)));
      this.nextSpot = Math.max(now, this.nextSpot) + rand(7, 18);
    }
    if (this.mode === 'explore') {
      while (this.nextPad < until) {
        const v = voice(this.nextPad), chord = PADS[this.bar++ % PADS.length];
        chord.forEach((f, i) => {
          for (const d of [-spread, spread - 1]) v.tone({ at: i * 1.1, type: 'sawtooth', f: (f * r) / (i ? 1 : 2), detune: d, dur: 10, gain: 0.075, attack: 4, hold: 1.5, lowpass: tone });
        });
        this.nextPad += rand(9, 12);
      }
      while (this.nextBell < until) {
        LEADS[lead](voice(this.nextBell), r);
        this.nextBell += rand(...gap);
      }
    } else if (this.mode === 'town') this.town(until, voice);
    else if (this.mode === 'victory') {
      while (this.nextPad < until) {
        const v = voice(this.nextPad), chord = VICTORY[this.bar++ % VICTORY.length];
        chord.forEach((f, i) => {
          v.formant({ f: f / 2, dur: 7.5, gain: 0.15, attack: 1.6, hold: 2.4, detunes: [-7, 8] });
          v.metal(f * 2, 3, 0.06, 0.35 + i * 0.42, [1, 2, 3.01]);
        });
        this.nextPad += 6;
      }
    }
    this.war(now, voice, r);
  }

  // Trống trận: hầm thường chỉ có khi giao tranh, boss thì luôn có và dồn dập thêm.
  war(now, voice, r) {
    // Vào trận nhanh, lắng xuống chậm để nhạc không giật theo từng con quái.
    this.heat += (this.intensity - this.heat) * (this.intensity > this.heat ? 0.5 : 0.1);
    const boss = this.mode === 'boss', k = boss ? 0.65 + 0.35 * this.heat : this.mode === 'explore' ? this.heat : 0;
    if (k < 0.08) { this.step = 0; this.nextStep = now + 0.05; return; }
    // Chỉ lên lịch trước 1,2 giây, xa hơn thì trống phản ứng trễ so với trận đánh.
    while (this.nextStep < now + 1.2) {
      const { step } = this, beat = 60 / bpm(k) / 4, v = voice(this.nextStep), hit = drumAt(step, k) * (0.55 + 0.45 * k), low = step % 8 === 0;
      const chord = CHOIR[boss ? (step >> 5) % CHOIR.length : 0].map((f) => f * r);
      if (boss && step % 32 === 0) {
        const len = beat * 32;
        for (const f of chord) v.formant({ f, dur: len + 1.2, gain: 0.24, attack: 0.9, hold: len * 0.5, vowels: step & 32 ? [430, 820, 2400] : [640, 1080, 2500], q: 7, detunes: [-11, 0, 12] });
      }
      if (step % 2 === 0 && k > 0.35) v.tone({ type: 'sawtooth', f: chord[0] / (step % 16 === 14 ? 0.944 : 1), dur: beat * 1.8, gain: 0.4 * k, attack: 0.012, lowpass: 260 + 180 * k });
      if (hit) {
        v.tone({ f: low ? 104 : 150, to: low ? 41 : 66, dur: low ? 0.5 : 0.28, gain: 0.95 * hit });
        v.noise({ type: 'lowpass', f: low ? 900 : 1700, to: 160, dur: 0.13, gain: 0.5 * hit });
        if (boss && step % 32 === 0) v.metal(98, 2.6, 0.13);
      }
      if (!v.live) v.free();
      this.step++;
      this.nextStep += beat;
    }
  }

  // Vòng 24 ô: có sáo, rồi đàn đỡ giai điệu, rồi chỉ còn đàn rải để nghe lâu không mệt.
  town(until, voice) {
    while (this.nextPad < until) {
      const v = voice(this.nextPad), i = this.bar % 8, part = (this.bar++ >> 3) % 3;
      LUTE[i].forEach((n, k) => v.pluck({ at: k * EIGHTH + rand(0, 0.018), f: hz(n), gain: (k ? 0.3 : 0.5) * rand(0.8, 1.05) }));
      for (const [at, n, len] of MELODY[i]) {
        if (part === 0) v.flute({ at: at * EIGHTH, f: hz(n), gain: 0.17, dur: len * EIGHTH + 0.12 });
        else if (part === 1) v.pluck({ at: at * EIGHTH + 0.01, f: hz(n), gain: 0.42 });
      }
      for (const d of [-6, 6]) v.tone({ type: 'sawtooth', f: hz(LUTE[i][0]) * 2, detune: d, dur: EIGHTH * 6 + 1, gain: 0.05, attack: 0.9, hold: 0.8, lowpass: 420 });
      this.nextPad += EIGHTH * 6;
    }
    while (this.nextBell < until) {
      const v = voice(this.nextBell), n = 3 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const at = i * 0.62 + rand(0, 0.03), gain = rand(0.6, 1);
        v.metal(1130, 0.5, 0.085 * gain, at, [1, 1.58, 2.76]);
        v.tone({ at, f: 190, to: 95, dur: 0.09, gain: 0.12 * gain });
      }
      this.nextBell += rand(8, 17);
    }
  }
}
