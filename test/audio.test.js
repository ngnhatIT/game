import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { AudioEngine, MOODS, SOUNDS, bpm, drumAt, pluckWave } from '../src/audio/audio.js';

// AudioContext giả, bắt đúng các lỗi mà trình duyệt sẽ ném trong lúc chơi.
function fakeAudio() {
  const sources = new Set(), started = [], ctx = { currentTime: 0, sampleRate: 48000, state: 'running', destination: {}, resume() {} };
  const finite = (...v) => v.forEach((x) => assert.ok(Number.isFinite(x), `tham số không hợp lệ: ${v}`));
  const param = () => ({
    value: 0,
    setValueAtTime(v, t) { finite(v, t); this.value = v; }, linearRampToValueAtTime: finite, setTargetAtTime(v, t, c) { finite(v, t, c); this.value = v; },
    exponentialRampToValueAtTime(v, t) { finite(v, t); assert.ok(v > 0, 'ramp mũ về số không dương'); },
  });
  const node = (kind) => {
    const n = { kind, outs: [], connect(to) { assert.ok(to, 'nối vào undefined'); this.outs.push(to); return to; }, disconnect() { this.outs = []; } };
    for (const p of ['gain', 'frequency', 'detune', 'Q', 'pan', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release']) n[p] = param();
    n.start = (t = ctx.currentTime) => { finite(t); n.from = t; started.push(n); };
    n.stop = (t) => { finite(t); n.until = t; sources.add(n); };
    return n;
  };
  for (const k of ['Gain', 'BiquadFilter', 'Oscillator', 'BufferSource', 'StereoPanner', 'WaveShaper', 'Convolver', 'DynamicsCompressor']) ctx[`create${k}`] = () => node(k);
  ctx.createBuffer = (ch, len, rate) => { const d = Array.from({ length: ch }, () => new Float32Array(len)); return { duration: len / rate, getChannelData: (i) => d[i] }; };
  ctx.advance = (t) => { ctx.currentTime += t; for (const s of sources) if (s.until <= ctx.currentTime) { sources.delete(s); s.onended?.(); } };
  return { ctx, started };
}

function engine() {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setInterval'] });
  const fake = fakeAudio();
  globalThis.AudioContext = function () { return fake.ctx; };
  const a = new AudioEngine();
  a.unlock();
  return { a, ...fake };
}
const reaches = (n, target) => n === target || (n.outs ?? []).some((o) => reaches(o, target));
const playFor = (e, seconds) => { for (let t = 0; t < seconds; t += 0.4) { e.a.tick(); e.ctx.advance(0.4); } };

test('đủ mọi tên tiếng trong hợp đồng', () => {
  const names = ('slash hit crit hurt explosion bone drain dash shoot cast gold drop legendary equip meteor roar slam telegraph death step ui levelgate ' +
    'slash2 slash3 cleave charge novaCharge meteorFall portal buy upgrade upgradeMax gamble reveal potion shield shatter launch deny ' +
    'boneSpear boneCage spirit boneStorm corpseBlast tendrils mist bloodWave raise golem curse army ' +
    'anchor saltcrack chorus shipBell shipHorn hull surge splash poleKnock coin beacon').split(' ');
  assert.deepEqual(names.filter((n) => !Object.hasOwn(SOUNDS, n)), []);
});

test('trước unlock và với tên lạ thì play bỏ qua an toàn', () => {
  const before = new AudioEngine();
  before.play('slash'); before.setMusic('town'); before.setIntensity(0.5);
  const { a } = engine();
  for (const n of ['không-có', 'constructor', 'toString', undefined]) a.play(n);
  assert.equal(a.voices, 0);
});

test('mỗi tiếng dựng được, rồi trả lại toàn bộ chỗ', () => {
  const e = engine();
  for (const n in SOUNDS) {
    e.a.play(n, { x: 3, z: 1 });
    assert.equal(e.a.voices, 1, n);
    e.ctx.advance(6);
    assert.equal(e.a.voices, 0, n);
  }
});

test('tiếng chiêu dài đúng tầm', () => {
  const want = { boneSpear: [0.2, 0.5], boneCage: [0.5, 1], spirit: [0.8, 1.6], boneStorm: [3, 4], corpseBlast: [0.3, 0.5], tendrils: [0.7, 1.2],
    mist: [2.2, 3], bloodWave: [1, 1.8], raise: [0.4, 0.9], golem: [0.8, 1.6], curse: [0.8, 1.5], army: [2, 3.2] };
  for (const [n, [min, max]] of Object.entries(want)) {
    const e = engine(), from = e.started.length;
    e.a.play(n);
    const len = Math.max(...e.started.slice(from).map((s) => s.until));
    assert.ok(len >= min && len <= max, `${n}: ${len.toFixed(2)} giây`);
  }
});

test('thương và nổ xác tung liên tục không mất tiếng; nổ cùng lúc chỉ vang một tiếng', () => {
  for (const [n, every] of [['boneSpear', 0.3], ['corpseBlast', 0.2]]) {
    const e = engine();
    for (let i = 0; i < 20; i++) {
      const before = e.a.voices;
      e.a.play(n);
      e.a.play(n);
      assert.equal(e.a.voices, before + 1, `${n} lần ${i}`);
      e.ctx.advance(every);
    }
    e.ctx.advance(1);
    assert.equal(e.a.voices, 0, n);
  }
});

test('đông người: tiếng phụ nhường chỗ, đòn của người chơi không bị tiếng nhỏ vừa phát che mất', () => {
  const { a } = engine();
  a.play('hit', { volume: 0.35 });
  a.play('hit', { volume: 0.35 });
  assert.equal(a.voices, 1);
  a.play('hit');
  assert.equal(a.voices, 2);
  a.voices = 30;
  a.play('shoot', { volume: 0.4 });
  assert.equal(a.voices, 30);
  a.play('crit');
  assert.equal(a.voices, 31);
});

test('nhịp nhanh dần và trống dày dần theo cường độ', () => {
  const count = (k) => Array.from({ length: 64 }, (_, i) => drumAt(i, k)).filter(Boolean).length;
  for (let k = 0.1; k <= 1; k += 0.1) {
    assert.ok(bpm(k) > bpm(k - 0.1));
    assert.ok(count(k) >= count(k - 0.1));
  }
  assert.ok(count(0.1) > 0 && count(1) > count(0.1) * 2);
});

test('setIntensity kẹp 0..1; hầm yên tĩnh không có trống, giao tranh thì có, rồi lắng lại', () => {
  const e = engine();
  for (const [k, want] of [[NaN, 0], [-1, 0], [2, 1], [undefined, 0]]) { e.a.setIntensity(k); assert.equal(e.a.intensity, want); }
  playFor(e, 8);
  assert.equal(e.a.step, 0);
  e.a.setIntensity(1);
  playFor(e, 8);
  assert.ok(e.a.step > 30);
  e.a.setIntensity(0);
  playFor(e, 30);
  assert.equal(e.a.step, 0);
});

test('nhạc thành có nhạc riêng trên bus town và hạ nền u ám', () => {
  const e = engine(), bed = e.a.bed.gain;
  const loud = bed.value;
  e.a.setMusic('town');
  assert.ok(bed.value < loud * 0.3);
  const from = e.started.length;
  playFor(e, 60);
  const notes = e.started.slice(from);
  assert.ok(notes.filter((n) => n.kind === 'BufferSource' && n.buffer !== e.a.white).length > 60, 'thiếu đàn gảy');
  assert.equal(e.a.bus.town.gain.value, 1);
  e.a.setMusic('explore');
  assert.equal(bed.value, loud);
});

test('nốt nhạc thành thật sự đi vào bus town', () => {
  const e = engine();
  e.a.setMusic('town');
  const from = e.started.length;
  e.a.tick();
  const notes = e.started.slice(from).filter((n) => n.kind === 'BufferSource');
  assert.ok(notes.length && notes.every((n) => reaches(n, e.a.bus.town)));
});

test('dây gảy đúng cao độ và tắt dần', () => {
  const sr = 48000;
  for (const f of [73.42, 146.83, 293.66]) {
    const { data, freq } = pluckWave(sr, f, 2);
    assert.ok(Math.abs(freq / f - 1) < 0.01);
    // Tự tương quan quanh chu kỳ mong đợi.
    let best = 0, lag = 0;
    for (let l = Math.floor(sr / f * 0.9); l < sr / f * 1.1; l++) {
      let s = 0;
      for (let i = 2000; i < 12000; i++) s += data[i] * data[i + l];
      if (s > best) { best = s; lag = l; }
    }
    assert.ok(Math.abs(sr / lag / freq - 1) < 0.01, `${f}: ${sr / lag}`);
    const rms = (a, b) => Math.sqrt(data.slice(a, b).reduce((s, v) => s + v * v, 0) / (b - a));
    // Dây kích bằng nhiễu ngẫu nhiên nên nốt trầm nhất dao động tới 0,56.
    assert.ok(rms(sr * 1.5, sr * 1.9) < rms(0, sr * 0.2) * 0.7);
  }
});

test('kéo thanh nào về 0 thì phần đó tắt hẳn, kể cả đuôi vang; đặt trước unlock cũng giữ', () => {
  const live = (n, dead, seen = new Set()) => n === dead.destination || (!dead.has(n) && !seen.has(n) && Boolean(seen.add(n)) && (n.outs ?? []).some((o) => live(o, dead, seen)));
  for (const [key, mode] of [['sfx', 'explore'], ['music', 'boss'], ['master', 'explore']]) {
    const e = engine();
    e.a.setMusic(mode);
    e.a.setVolume({ [key]: 0 });
    const silent = Object.assign(new Set([e.a.master, e.a.music, e.a.musicSend, e.a.sfx, e.a.sfxSend].filter((n) => n.gain.value === 0)), { destination: e.ctx.destination });
    const from = e.started.length;
    if (key !== 'music') e.a.play('explosion');
    else { e.a.setIntensity(1); e.a.nextSpot = 99; e.a.tick(); }
    const made = e.started.slice(from);
    assert.ok(made.length && made.every((n) => !live(n, silent)), key);
  }
  mock.timers.reset();
  mock.timers.enable({ apis: ['setInterval'] });
  globalThis.AudioContext = function () { return fakeAudio().ctx; };
  const early = new AudioEngine();
  early.setVolume({ music: 0.5 });
  early.unlock();
  assert.equal(early.music.gain.value, 0.13);
});

test('đồ rơi phát tiếng theo bậc; Huyền Thoại vẫn vang khi đã hết chỗ', () => {
  const { a } = engine(), heard = [];
  for (const [rarity, name] of ['drop', 'dropMagic', 'dropRare', 'dropLegendary', 'dropMythic'].entries()) {
    a.play(rarity >= 3 ? 'legendary' : 'drop', { x: 0, z: 0, item: { rarity } });
    heard.push(a.count[name]);
  }
  assert.deepEqual(heard, [1, 1, 1, 1, 1]);
  a.voices = 99;
  a.play('drop', { item: { rarity: 1 } });
  assert.equal(a.voices, 99);
  a.lastAt = {};
  a.play('legendary', { item: { rarity: 3 } });
  assert.equal(a.voices, 100);
});

test('mọi vùng có nhạc và nền chạy được; đổi vùng làm lặng hợp âm cũ, vùng lạ không hỏng', async () => {
  const { REGIONS } = await import('../src/world/regions.js');
  for (const id of [...Object.keys(REGIONS), 'vung-la']) {
    const e = engine();
    playFor(e, 2);
    const old = [...e.a.tunes];
    e.a.setRegion(id);
    if (id !== 'crypt1') assert.ok(old.length && old.every((v) => v.out.gain.value === 0), id);
    playFor(e, 45);
    assert.ok(e.a.tunes.size < 12, `${id}: tiếng nhạc dồn lại ${e.a.tunes.size}`);
  }
  // Tầng hầm mộ và khe nứt cố ý dùng sắc thái hầm mộ chung.
  assert.deepEqual(Object.keys(REGIONS).filter((id) => !MOODS[id] && !/^(crypt|rift)/.test(id)), []);
});

test('tiếng sóng chỉ có ở vùng nước và tắt khi lên bờ', () => {
  const { a } = engine(), surf = a.air[3].gain;
  assert.equal(surf.value, 0);
  a.setRegion('harbor');
  assert.equal(surf.value, 1);
  a.setRegion('salt');
  assert.equal(surf.value, 0);
});
