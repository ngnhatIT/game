// Hoạt ảnh bằng pose: mỗi pose là một mảng số, nội suy theo khung khóa rồi ghi vào khớp.
// Trục: rx/re âm = đưa tay ra trước; tz... ty âm = xoay người sang phải (lấy đà).
// wp = độ nghiêng vũ khí so với thân (0 = dựng đứng, PI/2 = chĩa thẳng ra trước).
const CH = ['y', 'z', 'pitch', 'roll', 'yaw', 'tx', 'ty', 'tz', 'hx', 'hy', 'hz',
  'rx', 'ry', 'rz', 're', 'lx', 'ly', 'lz', 'le', 'wp', 'wy', 'wz', 'll', 'lr'];
const I = Object.fromEntries(CH.map((c, i) => [c, i]));
const N = CH.length;

const EASE = {
  io: (x) => x * x * (3 - 2 * x),
  out: (x) => 1 - (1 - x) ** 3,
  in: (x) => x * x * x,
};

const makePose = (base, over) => {
  const p = new Float32Array(N);
  if (base) p.set(base);
  for (const k in over) p[I[k]] = over[k];
  return p;
};

// Khung khóa: [t, ease, {kênh}]; kênh không ghi lấy từ thế đứng.
const track = (stance, keys) => keys.map(([t, ease, over]) => ({ t, ease: EASE[ease], pose: makePose(stance, over) }));

function sample(keys, t, out) {
  let i = 1;
  while (i < keys.length - 1 && t > keys[i].t) i++;
  const a = keys[i - 1], b = keys[i];
  const k = b.ease(Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t))));
  for (let c = 0; c < N; c++) out[c] = a.pose[c] + (b.pose[c] - a.pose[c]) * k;
}

// Mỗi phong cách: thế đứng + đòn đánh (chạm ở t=0.45) + phép + thế xoay.
const S = {};
S.scythe = {
  stance: { rx: -0.45, re: -0.85, rz: -0.22, wp: 0.12, wz: 0.12, wy: 0.9, lx: 0.1, le: -0.5, lz: 0.22, tx: 0.06 },
  attack: [
    [0.26, 'out', { ty: -1.25, tx: 0.05, hy: 0.8, rx: -1.0, re: -0.35, rz: -0.7, lx: -1.2, le: -0.9, ly: 0.5, wp: 1.35, wy: 1.57, y: -0.07, ll: -0.25, lr: 0.3 }],
    [0.45, 'in', { ty: 0.25, tx: 0.28, hy: -0.1, rx: -1.35, re: -0.15, rz: -0.25, lx: -1.0, le: -0.7, wp: 1.62, wy: 1.57, y: -0.12, ll: 0.3, lr: -0.4 }],
    [0.62, 'out', { ty: 1.15, tx: 0.2, hy: -0.7, rx: -1.3, re: -0.3, rz: 0.1, lx: 0.3, lz: 0.7, le: -0.5, wp: 1.6, wy: 1.57, y: -0.1, ll: 0.3, lr: -0.35 }],
  ],
  cast: [
    [0.25, 'out', { tx: 0.35, hx: 0.3, rx: -0.7, re: -1.5, wp: 0.3, lx: -0.6, le: -2, lz: 0.1, y: -0.12 }],
    [0.45, 'in', { tx: -0.22, hx: -0.35, rx: -2.1, re: -0.5, rz: -0.35, wp: -0.05, lx: -2.3, le: -0.2, lz: 0.5, y: 0.06 }],
    [0.7, 'io', { tx: -0.16, hx: -0.25, rx: -1.9, re: -0.5, rz: -0.35, wp: 0, lx: -2.1, le: -0.3, lz: 0.5, y: 0.02 }],
  ],
  spin: { tx: 0.15, rx: -1.15, re: -0.1, rz: -0.9, wp: 1.6, wy: 1.57, lx: -0.6, lz: 1.2, le: -0.3, y: -0.08 },
};
S.axe = {
  stance: { rx: -0.4, re: -1.0, rz: -0.4, wp: 0.5, wz: 0.25, wy: 1, lx: 0.1, le: -0.6, lz: 0.45, tx: 0.12, ll: -0.12, lr: 0.12 },
  attack: [
    [0.28, 'out', { ty: -0.55, tx: -0.35, hx: 0.2, rx: -2.7, re: -0.9, rz: -0.3, wp: -1.0, lx: -2.5, le: -0.9, lz: -0.1, y: 0.05, ll: -0.4, lr: 0.35 }],
    [0.45, 'in', { ty: 0.35, tx: 0.65, hx: -0.3, rx: -1.15, re: -0.15, rz: 0.1, wp: 1.4, lx: -1.1, le: -0.3, y: -0.16, ll: 0.35, lr: -0.6 }],
    [0.62, 'out', { ty: 0.55, tx: 0.72, hx: -0.35, rx: -0.75, re: -0.1, rz: 0.15, wp: 1.5, lx: -0.7, le: -0.3, y: -0.18, ll: 0.35, lr: -0.6 }],
  ],
  cast: [
    [0.25, 'out', { tx: 0.3, rx: 0.3, re: -1.6, lx: 0.3, le: -1.6, y: -0.12 }],
    [0.45, 'in', { tx: -0.3, hx: -0.5, rx: -0.9, rz: -1.4, re: -0.8, lx: -0.9, lz: 1.4, le: -0.8, wp: 0.2, y: 0.03 }],
    [0.7, 'io', { tx: -0.25, hx: -0.45, rx: -0.8, rz: -1.3, re: -0.8, lx: -0.8, lz: 1.3, le: -0.8, wp: 0.2 }],
  ],
  spin: { tx: 0.25, rx: -1.0, re: -0.05, rz: -1.1, wp: 1.6, wy: 1.57, lx: -0.5, lz: 1.3, le: -0.2, y: -0.12, ll: -0.3, lr: 0.3 },
};
S.staff = {
  stance: { rx: -0.55, re: -0.9, rz: -0.2, wp: 0.06, lx: -0.35, le: -1.1, lz: 0.25, ly: -0.3 },
  attack: [
    [0.28, 'out', { ty: -0.7, tx: -0.12, hy: 0.5, rx: -0.5, re: -1.7, rz: -0.5, wp: -0.35, lx: -1.4, le: -0.2, y: 0 }],
    [0.45, 'in', { ty: 0.45, tx: 0.28, hy: -0.3, rx: -1.5, re: -0.1, wp: 1.05, lx: 0.4, lz: 0.6, le: -0.4, y: -0.06 }],
    [0.62, 'out', { ty: 0.5, tx: 0.25, hy: -0.3, rx: -1.45, re: -0.15, wp: 0.95, lx: 0.4, lz: 0.6, le: -0.4, y: -0.05 }],
  ],
  cast: S.scythe.cast,
  spin: { rx: -1.3, re: -0.2, rz: -0.8, wp: 1.3, lx: -1.3, lz: 0.9, le: -0.2 },
};
S.sword = {
  stance: { rx: -0.3, re: -1.0, rz: -0.25, wp: 0.45, wz: 0.15, lx: -0.55, le: -1.0, lz: 0.2, ly: -0.5, ty: -0.1, ll: -0.12, lr: 0.12 },
  attack: [
    [0.27, 'out', { ty: -0.95, tx: -0.12, hy: 0.6, rx: -2.3, re: -1.0, rz: -0.6, wp: -0.7, lx: -0.9, le: -1.2, y: 0.02, ll: -0.35, lr: 0.3 }],
    [0.45, 'in', { ty: 0.4, tx: 0.35, hy: -0.2, rx: -1.3, re: -0.1, rz: 0.1, wp: 1.45, wy: 0.7, lx: -0.2, le: -1.2, lz: 0.5, y: -0.1, ll: 0.35, lr: -0.5 }],
    [0.62, 'out', { ty: 0.9, tx: 0.35, hy: -0.5, rx: -0.8, re: -0.2, rz: 0.4, wp: 1.9, wy: 0.9, lx: 0.2, le: -1.0, lz: 0.6, y: -0.1, ll: 0.35, lr: -0.45 }],
  ],
  cast: [
    [0.25, 'out', { tx: 0.25, hx: 0.3, rx: -1.0, re: -1.4, wp: 0, lx: -1.0, le: -1.4, y: -0.12 }],
    [0.45, 'in', { tx: -0.15, hx: -0.4, rx: -2.8, re: -0.2, rz: -0.1, wp: 0, lx: -0.8, lz: 0.9, le: -0.6, y: 0.04 }],
    [0.7, 'io', { tx: -0.12, hx: -0.35, rx: -2.7, re: -0.2, rz: -0.1, wp: 0, lx: -0.7, lz: 0.9, le: -0.6 }],
  ],
  spin: { ...S.axe.spin },
};
S.claw = {
  stance: { tx: 0.75, hx: -0.6, rx: -0.95, re: -0.6, rz: -0.35, lx: -0.8, le: -0.7, lz: 0.35, y: -0.1, ll: -0.1, lr: 0.15 },
  attack: [
    [0.28, 'out', { tx: 0.3, ty: -0.7, hx: -0.5, hy: 0.5, rx: -2.6, re: -0.8, rz: -0.7, lx: -1.2, le: -1.0, lz: 0.6, y: -0.16, z: -0.12, ll: -0.4, lr: 0.35 }],
    [0.45, 'in', { tx: 1.0, ty: 0.55, hx: -0.8, rx: -1.5, re: -0.1, rz: 0.3, lx: -0.5, le: -0.6, lz: 0.6, y: -0.18, z: 0.28, ll: 0.4, lr: -0.6 }],
    [0.6, 'out', { tx: 1.05, ty: 0.8, hx: -0.8, rx: -0.9, re: -0.2, rz: 0.5, lx: -0.3, le: -0.6, lz: 0.7, y: -0.18, z: 0.3, ll: 0.4, lr: -0.6 }],
  ],
  cast: [
    [0.25, 'out', { tx: 1.0, y: -0.2, rx: -0.5, lx: -0.5 }],
    [0.45, 'in', { tx: 0.1, hx: -0.8, rx: -0.6, rz: -1.2, lx: -0.6, lz: 1.2 }],
    [0.7, 'io', { tx: 0.15, hx: -0.8, rx: -0.6, rz: -1.1, lx: -0.6, lz: 1.1 }],
  ],
  spin: { tx: 0.5, rx: -1.2, rz: -1.2, lx: -1.2, lz: 1.2, re: -0.1, le: -0.1, y: -0.15 },
};
S.caster = {
  stance: { rx: -0.85, re: -1.05, rz: -0.3, ry: -0.25, lx: -0.85, le: -1.05, lz: 0.3, ly: 0.25, tx: 0.1, hx: 0.12, wp: 0 },
  attack: [
    [0.28, 'out', { tx: -0.2, ty: -0.3, rx: -0.5, re: -2.1, rz: -0.6, lx: -0.5, le: -2.1, lz: 0.6, y: 0.08, wp: 0 }],
    [0.45, 'in', { tx: 0.35, ty: 0.15, rx: -1.6, re: -0.1, rz: -0.05, lx: -1.6, le: -0.1, lz: 0.05, y: -0.05, wp: 0 }],
    [0.65, 'out', { tx: 0.3, ty: 0.1, rx: -1.5, re: -0.2, rz: -0.1, lx: -1.5, le: -0.2, lz: 0.1, y: -0.03, wp: 0 }],
  ],
  cast: S.scythe.cast,
  spin: { rx: -1.4, rz: -1.2, re: -0.2, lx: -1.4, lz: 1.2, le: -0.2, y: 0.1 },
};
S.great = {
  stance: { rx: -0.35, re: -0.75, rz: -0.35, wp: 0.85, wz: 0.2, lx: 0.05, le: -0.6, lz: 0.4, tx: 0.1, hx: 0.05, ll: -0.14, lr: 0.14 },
  attack: [
    [0.3, 'out', { ty: -0.6, tx: -0.3, hx: 0.2, hy: 0.4, rx: -2.75, re: -0.7, rz: -0.25, wp: -0.9, lx: -2.6, le: -0.7, lz: -0.05, y: 0.06, ll: -0.4, lr: 0.35 }],
    [0.45, 'in', { ty: 0.25, tx: 0.6, hx: -0.35, rx: -1.2, re: -0.1, rz: 0.05, wp: 1.38, lx: -1.15, le: -0.2, lz: -0.05, y: -0.17, ll: 0.4, lr: -0.6 }],
    [0.66, 'out', { ty: 0.3, tx: 0.68, hx: -0.4, rx: -1.05, re: -0.1, rz: 0.05, wp: 1.42, lx: -1.0, le: -0.2, lz: -0.05, y: -0.19, ll: 0.4, lr: -0.6 }],
  ],
  cast: [
    [0.25, 'out', { tx: 0.45, hx: 0.3, rx: -0.4, re: -1.5, rz: -0.2, wp: 0.4, lx: -0.6, le: -1.9, y: -0.16 }],
    [0.45, 'in', { tx: -0.32, hx: -0.55, rx: -1.0, rz: -1.35, re: -0.5, wp: 0, lx: -1.0, lz: 1.35, le: -0.5, y: 0.03 }],
    [0.75, 'io', { tx: -0.28, hx: -0.5, rx: -0.9, rz: -1.3, re: -0.5, wp: 0, lx: -0.9, lz: 1.3, le: -0.5, y: 0.02 }],
  ],
  spin: S.axe.spin,
};

S.boss = { ...S.great, stance: { ...S.great.stance, rx: -0.55, re: -0.8, rz: -0.5, wp: 0.35, wy: -0.9, wz: 0.35, le: -0.8 } };

const STUN = { tx: 0.42, hx: 0.5, rx: 0.05, re: -0.35, rz: -0.25, lx: 0.05, le: -0.35, lz: 0.25, wp: 1.3, y: -0.08 };
// Khuỵu gối rồi đổ sấp; boss quá to nên gục tại chỗ.
const DEATH = [
  [0.14, 'out', { tx: -0.35, hx: -0.5, rx: -0.6, rz: -0.9, lx: -0.6, lz: 0.9, wp: 0.4, y: 0.02 }],
  [0.42, 'in', { tx: 0.35, hx: 0.5, rx: 0.2, re: -0.3, lx: 0.2, le: -0.3, wp: 1.5, y: -0.42, ll: 0.9, lr: 0.8 }],
  [0.52, 'out', { tx: 0.3, hx: 0.4, rx: 0.1, re: -0.3, lx: 0.1, le: -0.3, wp: 1.5, y: -0.42, ll: 0.9, lr: 0.8, pitch: 0.12 }],
  [0.8, 'in', { tx: 0.05, hx: -0.15, hy: 0.6, rx: -2.4, rz: -0.6, re: -0.5, lx: -0.4, lz: 0.9, le: -0.3, wp: 3.1, y: 0.14, ll: 0.1, lr: -0.08, pitch: 1.5 }],
  [1, 'out', { tx: 0.05, hx: -0.12, hy: 0.7, rx: -2.4, rz: -0.6, re: -0.5, lx: -0.4, lz: 0.9, le: -0.3, wp: 3.1, y: 0.12, ll: 0.1, lr: -0.08, pitch: 1.52 }],
];
const SLUMP = [
  [0.12, 'out', { tx: -0.4, hx: -0.7, rx: -0.8, rz: -1.2, lx: -0.8, lz: 1.2, wp: 0.3 }],
  [0.38, 'in', { tx: 0.4, hx: 0.3, rx: -0.2, re: -0.4, lx: -0.2, le: -0.4, wp: 1.4, y: -0.5, ll: 1, lr: 0.9 }],
  [0.6, 'io', { tx: 0.8, hx: 0.7, hz: 0.2, rx: -0.9, re: -0.2, lx: -0.9, le: -0.2, wp: 2.2, y: -0.58, ll: 1.1, lr: 1, roll: 0.05 }],
  [1, 'in', { tx: 1, hx: 0.9, hz: 0.3, rx: -1.0, re: -0.1, lx: -1.1, le: -0.1, wp: 2.5, y: -0.75, ll: 1.2, lr: 1.1, roll: 0.1 }],
];
const RISE = [
  [0, 'io', { y: -2.05, tx: 0.7, hx: 0.5, rx: -2.8, lx: -2.8, re: -0.2, le: -0.2, wp: 0 }],
  [0.35, 'out', { y: -1.25, tx: 0.5, hx: 0.2, rx: -2.6, lx: -2.3, re: -0.4, le: -0.5, rz: -0.5, lz: 0.5, wp: 0 }],
  [0.75, 'io', { y: -0.15, tx: 0.55, hx: 0.3, rx: -0.6, lx: -0.6, rz: -0.6, lz: 0.6 }],
];

const cache = {};
function compile(style) {
  if (cache[style]) return cache[style];
  const src = S[style], st = makePose(null, src.stance);
  const full = (keys) => track(st, [[0, 'io', {}], ...keys, [1, 'io', {}]]);
  return (cache[style] = {
    stance: st,
    attack: full(src.attack),
    cast: full(src.cast),
    spin: makePose(st, src.spin),
    stun: makePose(st, STUN),
    dead: track(st, [[0, 'io', {}], ...(style === 'boss' ? SLUMP : DEATH)]),
    spawn: track(st, [...RISE, [1, 'io', {}]]),
  });
}

export class Animator {
  constructor(style, joints, heavy) {
    this.clips = compile(style);
    this.j = joints;
    this.heavy = heavy;
    this.cur = new Float32Array(N);
    this.tgt = new Float32Array(N);
    this.reset();
  }

  reset() {
    this.cur.set(this.clips.stance);
    this.phase = 0;
    this.move = 0;
    this.snap = true;
    this.state = 'idle';
    this.apply(0);
  }

  update(dt, anim, time) {
    const { clips, cur, tgt } = this;
    const { state, t = 0, speed = 1 } = anim;
    if (state !== this.state) {
      this.snap ||= state === 'spawn' || this.state === 'dead';
      this.state = state;
    }
    let rate = 30, spin = 0, moving = 0;
    switch (state) {
      case 'attack': sample(clips.attack, t, tgt); break;
      case 'cast': sample(clips.cast, t, tgt); break;
      case 'dead': sample(clips.dead, t, tgt); break;
      case 'spawn': sample(clips.spawn, t, tgt); break;
      case 'spin': tgt.set(clips.spin); rate = 16; spin = t * Math.PI * (this.heavy ? 6 : 4); break;
      case 'stun':
        tgt.set(clips.stun); rate = 10;
        tgt[I.tz] += Math.sin(time * 3.2) * 0.16;
        tgt[I.hy] += Math.sin(time * 3.2 + 1) * 0.35;
        break;
      case 'walk': tgt.set(clips.stance); rate = 14; moving = 1; break;
      default: tgt.set(clips.stance); rate = 9;
    }
    this.move += (moving - this.move) * (1 - Math.exp(-dt * 10));
    if (moving) this.phase += dt * speed * (this.heavy ? 5.5 : 9.5);
    const m = this.move, s = Math.sin(this.phase), c = Math.cos(this.phase);
    if (m > 0.01) {
      tgt[I.y] += (Math.abs(c) * 0.055 - 0.03) * m;
      tgt[I.tx] += 0.16 * m;
      tgt[I.hx] -= 0.1 * m;
      tgt[I.ty] += s * 0.14 * m;
      tgt[I.hy] -= s * 0.12 * m;
      tgt[I.tz] += c * 0.05 * m;
      tgt[I.rx] += s * 0.28 * m;
      tgt[I.lx] -= s * 0.5 * m;
      tgt[I.wp] += s * 0.1 * m;
      tgt[I.ll] = tgt[I.ll] * (1 - m) + s * -0.62 * m;
      tgt[I.lr] = tgt[I.lr] * (1 - m) + s * 0.62 * m;
    }
    if (state === 'idle' || state === 'walk') {
      const b = Math.sin(time * (this.heavy ? 1.1 : 1.7));
      tgt[I.tx] += b * 0.028; tgt[I.y] += b * 0.007;
      tgt[I.rz] -= b * 0.03; tgt[I.lz] += b * 0.03;
      tgt[I.hy] += Math.sin(time * 0.53) * 0.13;
    }
    const k = this.snap ? 1 : 1 - Math.exp(-dt * rate);
    this.snap = false;
    for (let i = 0; i < N; i++) cur[i] += (tgt[i] - cur[i]) * k;
    this.apply(spin);
  }

  apply(spin) {
    const p = this.cur, j = this.j;
    j.root.position.set(0, p[I.y], p[I.z]);
    j.root.rotation.set(p[I.pitch], p[I.yaw] + spin, p[I.roll]);
    j.torso.rotation.set(p[I.tx], p[I.ty], p[I.tz]);
    j.head.rotation.set(p[I.hx], p[I.hy], p[I.hz]);
    j.armR.rotation.set(p[I.rx], p[I.ry], p[I.rz]);
    j.foreR.rotation.x = p[I.re];
    j.armL.rotation.set(p[I.lx], p[I.ly], p[I.lz]);
    j.foreL.rotation.x = p[I.le];
    j.weapon.rotation.set(p[I.wp] - p[I.rx] - p[I.re], p[I.wy], p[I.wz]);
    if (j.legL) { j.legL.rotation.x = p[I.ll]; j.legR.rotation.x = p[I.lr]; }
  }
}
