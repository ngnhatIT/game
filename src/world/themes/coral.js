import * as THREE from 'three';
import { makeRng } from '../../core/rng.js';
import { omens } from '../omens.js';
import { toCell, toWorld } from '../dungeon.js';
import { instanceProps, prop } from '../propModels.js';
import { SHAPE } from '../props.js';
import { tone } from '../townProps.js';
import { baked, branch, flakes, landmarkSite, limb, meadow } from '../wildProps.js';
import { SHORE_UV, coast, dice, fieldMap, item, lineRoute, offshore, routeOf, sea, veil } from './shore.js';

// Rừng Người Chờ: đêm phát quang trên bãi cát ướt. Người đợi đò lâu quá hóa san hô, đứng thành hàng dọc lối chính, ai cũng quay mặt về lối ra bến.
const SKIN = [0.95, 0.8, 0.84], REEF = [0.42, 0.37, 0.46], CASE = [0.42, 0.29, 0.21];
const HUES = [[[0.85, 0.36, 0.5], [0.95, 0.24, 0.46]], [[0.55, 0.4, 0.88], [0.45, 0.24, 0.98]], [[0.3, 0.72, 0.7], [0.1, 0.8, 0.68]]]; // thân, đầu nhánh phát sáng
const PEOPLE = 5, STAY = 0.14; // phần người còn đứng lại sau khi đò sang sông

/** Nhánh san hô chĩa lên, đầu nhánh sáng. */
function sprig(b, rng, extra, x, y, z, h, [body, tip]) {
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + rng.range(-0.3, 0.3), q = [x + Math.cos(a) * h * 0.4, y + h * 0.6, z + Math.sin(a) * h * 0.4];
    limb(b, [x, y, z], q, h * 0.07, body);
    for (const s of [-0.5, 0.5]) { const e = [q[0] + Math.cos(a + s) * h * 0.2, q[1] + h * 0.35, q[2] + Math.sin(a + s) * h * 0.2]; limb(b, q, e, h * 0.05, body); extra.glow.add(SHAPE.ball, e, [h * 0.06, h * 0.07, h * 0.06], tone(tip, 0.7), null, false); }
  }
}
/** Người hóa san hô, mặt về +Z. */
function figure(b, rng, extra, kind, x, z) {
  if (b.prop(`coral_person${kind}`, [x, 0, z], 0, rng.range(0.94, 1.06))) return;
  const h = [1.86, 1.72, 1.12, 1.55, 1.75][kind];
  b.add(SHAPE.cone, [x, h * 0.36, z], [h * 0.15, h * 0.72, h * 0.12], SKIN).add(SHAPE.ball, [x, h * 0.74, z], [h * 0.15, h * 0.07, h * 0.09], SKIN, null, false).add(SHAPE.ball, [x, h * 0.9, z + h * 0.03], [h * 0.065, h * 0.085, h * 0.07], SKIN, [0.3, 0, 0], false);
  sprig(b, rng, extra, x + h * 0.1, h * 0.76, z, h * 0.2, HUES[kind % 3]);
}
/** Một khúc hàng: hai ba người nối đuôi nhau, trước mặt là +Z của khung. */
function queue(b, rng, extra) {
  const n = rng.int(2, 3);
  for (let i = 0; i < n; i++) figure(b, rng, extra, rng.int(0, PEOPLE - 1), rng.range(-0.12, 0.12), n === 3 ? (i - 1) * 0.72 : (i - 0.5) * 0.9);
}
const loner = (b, rng, extra) => figure(b, rng, extra, rng.int(0, PEOPLE - 1), 0, 0);

const tree = (hue) => (b, rng, extra) => { for (let i = 0; i < 3; i++) { const a = i * 2.1; branch(b, rng, [0, 0, 0], [Math.cos(a) * 0.35, 0.9, Math.sin(a) * 0.35], 0.8, 0.12, 2, HUES[hue][0]); } sprig(b, rng, extra, 0, 1, 0, 1.1, HUES[hue]); };
const fan = (b, rng) => { for (let i = 0; i < 9; i++) { const a = -1 + i * 0.25; limb(b, [0, 0, 0], [Math.sin(a) * 0.95, 0.5 + Math.cos(a) * 1.4, 0], 0.035, HUES[1][0]); } };
const brain = (b, rng, extra) => { b.add(SHAPE.ball, [0, 0.35, 0], [0.8, 0.65, 0.75], HUES[2][0]); sprig(b, rng, extra, 0.7, 0, 0.3, 0.4, HUES[2]); };
const tubes = (b, rng, extra) => { for (let i = 0; i < 6; i++) { const a = i * 2.4, r = 0.2 * Math.sqrt(i), h = rng.range(0.8, 1.6); b.add(SHAPE.bowl, [Math.cos(a) * r, h / 2, Math.sin(a) * r], [0.16, h, 0.16], HUES[0][0]); extra.glow.add(SHAPE.cyl, [Math.cos(a) * r, h, Math.sin(a) * r], [0.12, 0.02, 0.12], tone(HUES[0][1], 0.6), null, false); } };
function arch(b, rng, extra) {
  for (const [x, y, z, r] of [[-1.2, 0.5, 0, 0.8], [-0.7, 1.3, -0.2, 0.6], [0.1, 1.6, -0.3, 0.55], [0.8, 1.2, -0.1, 0.6], [1.2, 0.4, 0.1, 0.75]]) b.add(rng.pick(SHAPE.rocks), [x, y, z], [r, r * 0.8, r], REEF, [0, x, 0]);
  for (let i = 0; i < 3; i++) sprig(b, rng, extra, -1 + i, 1.2, 0, 0.7, HUES[i]);
}
const clam = (b, rng, extra) => { for (const s of [-1, 1]) b.add(SHAPE.ball, [0, 0.35 + s * 0.12, -0.15], [0.8, 0.12, 0.6], SKIN, [s * -0.35, 0, 0], false); extra.glow.add(SHAPE.ball, [0, 0.44, 0.05], [0.22, 0.22, 0.22], [0.45, 1.3, 1.15], null, false); };
const luggage = (b, rng, extra) => { for (const [x, y, z, w, h, d] of [[-0.3, 0.26, -0.2, 0.95, 0.5, 0.55], [-0.25, 0.63, -0.2, 0.6, 0.24, 0.36], [0.55, 0.22, 0, 0.24, 0.45, 0.5], [0.05, 0.1, 0.5, 0.5, 0.2, 0.34]]) b.add(SHAPE.box, [x, y, z], [w, h, d], tone(CASE, rng.range(0.8, 1.2)), [0, rng.range(-0.2, 0.2), 0]); sprig(b, rng, extra, -0.5, 0.5, -0.2, 0.35, HUES[2]); };

/** Vật mốc: người mẹ khổng lồ bế con, giơ đèn, gạc san hô trên đầu. */
function mother(b, rng, extra) {
  if (b.prop('coral_mother0', [0, -0.15, 0], 0, 2.05)) return;
  b.add(SHAPE.cone, [0, 1.75, 0], [1.35, 3.7, 1.1], SKIN, null, false).add(SHAPE.ball, [0, 3.8, 0], [0.85, 0.4, 0.5], SKIN, null, false).add(SHAPE.ball, [0, 4.6, 0.25], [0.36, 0.46, 0.4], SKIN, [0.35, 0, 0], false).add(SHAPE.ball, [-0.3, 3.25, 0.8], [0.52, 0.34, 0.34], SKIN, null, false);
  limb(b, [0.7, 3.8, 0], [1.45, 4.9, 0.5], 0.19, SKIN);
  extra.glow.add(SHAPE.ball, [1.45, 5.2, 0.5], [0.28, 0.32, 0.28], [0.45, 1.3, 1.15], null, false);
  for (let i = 0; i < 3; i++) sprig(b, rng, extra, -0.25 + i * 0.25, 4.95, 0, 1.2, HUES[i]);
}

/** Trụ cổng: thân san hô vặn vào nhau, hai bên chìa nhánh gần chạm. */
function coralGate(b, rng, extra, { side: s }) {
  const k = s < 0 ? 1 : 0.62;
  for (const [x, z, h, r, hue] of [[0.35, 0, 6.2, 0.42, 0], [0.95, -0.4, 5, 0.34, 1], [0.7, 0.6, 3.7, 0.3, 2], [1.45, 0.2, 2.8, 0.26, 0]]) {
    let p = [s * x, -0.1, z];
    for (let i = 1; i <= 6; i++) {
      const t = i / 6, q = [s * (x + 0.25 * Math.sin(t * 5 + x * 3) - 1.0 * t ** 3), h * k * t, z * (1 - 0.4 * t) + 0.12 * Math.cos(t * 6 + x)];
      limb(b, p, q, r * (1.2 - t * 0.75), tone(HUES[hue][0], rng.range(0.75, 1.05)), i === 1);
      if (t > 0.5) sprig(b, rng, extra, ...q, 0.55 * (1.3 - t * 0.5), HUES[hue]);
      p = q;
    }
  }
  b.add(SHAPE.ball, [s * 0.8, 0, 0.1], [1.5, 0.5, 1.4], REEF, null, false);
  // Chùm sáng khớp với đuốc cổng khai trong wild.js.
  limb(b, [s * 0.3, 2.0, 0.3], [-s * 0.35, 2.35, 1.35], 0.09, HUES[2][0]);
  extra.glow.add(SHAPE.ball, [-s * 0.35, 2.5, 1.35], [0.2, 0.22, 0.2], [0.4, 1.2, 1.05], null, false);
}
function coralRing(b, rng, extra) {
  for (const s of [-1, 1]) {
    let p = [s * 2.15, -0.1, 0];
    for (let i = 1; i <= 7; i++) { const t = i / 7, q = [s * (2.15 + 0.4 * Math.sin(t * 3) - 1.5 * t ** 4), 4.9 * t, 0.1 * Math.sin(t * 7)]; limb(b, p, q, 0.3 - t * 0.16, tone(HUES[s < 0 ? 0 : 1][0], rng.range(0.8, 1.05)), i === 1); p = q; }
    sprig(b, rng, extra, s * 2.5, 2.4, 0, 0.7, HUES[2]);
    sprig(b, rng, extra, s * 1.0, 4.85, 0, 0.8, HUES[s < 0 ? 0 : 1]);
  }
}

const scatter = {
  shells(b, rng) { flakes(b, rng, rng.int(4, 9), 0.8, [0.05, 0.11], [SKIN, [0.7, 0.62, 0.72]]); },
  twigs(b, rng) { for (let i = rng.int(3, 6); i > 0; i--) { const x = rng.range(-0.5, 0.5), z = rng.range(-0.5, 0.5), a = rng.range(0, 6); limb(b, [x, 0.03, z], [x + Math.cos(a) * 0.3, 0.05, z + Math.sin(a) * 0.3], 0.03, tone(HUES[i % 3][0], 0.7)); } },
  star(b, rng) { const k = rng.range(0.14, 0.24); for (let i = 0; i < 5; i++) limb(b, [0, 0.03, 0], [Math.cos(i * 1.257) * k, 0.02, Math.sin(i * 1.257) * k], 0.035, [0.7, 0.45, 0.5]); },
  shoe(b) { b.add(SHAPE.ball, [0, 0.06, 0.04], [0.07, 0.06, 0.15], CASE, null, false).add(SHAPE.cyl, [0, 0.12, -0.05], [0.06, 0.1, 0.06], CASE, null, false); },
  steps(b) { for (let i = 0; i < 4; i++) b.add(SHAPE.ball, [i % 2 ? 0.13 : -0.13, 0, -0.6 + i * 0.4], [0.07, 0.012, 0.14], [0.2, 0.19, 0.24], null, false); },
};

/** Hàng người men theo lối chính; người lẻ rải trong bãi cũng ngoảnh về lối ra bến. */
function finish(d) {
  d.route = routeOf(d);
  lineRoute(d, 'queue', 3.5, (p) => ({ yaw: Math.atan2(p.nz, -p.nx) }), true); // nối đuôi nhau theo chiều đường, mặt về phía bến
  const to = d.exits[1] ?? d.start, x = toWorld(to.x ?? to.cx), z = toWorld(to.z ?? to.cz);
  for (const o of d.obstacles) if (o.kind === 'loner') o.yaw = Math.atan2(x - toWorld(o.x), z - toWorld(o.z));
}

/** Đò đã sang sông: phần lớn người chờ đi mất, ô họ đứng thành đất trống. */
export function thin(scene, d) {
  const gone = (x, z) => dice(toCell(x), toCell(z)) > STAY, m = new THREE.Matrix4(), none = new THREE.Matrix4().makeScale(0, 0, 0);
  scene.traverse((o) => {
    if (!o.isInstancedMesh || !o.name.startsWith('coral_person')) return;
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); if (gone(m.elements[12], m.elements[14])) o.setMatrixAt(i, none); }
    o.instanceMatrix.needsUpdate = true;
  });
  const left = d.obstacles.filter((o) => ['queue', 'loner'].includes(o.kind) && gone(toWorld(o.x), toWorld(o.z)));
  for (const o of left) d.cells[o.z * d.size + o.x] = 1;
  d.obstacles = d.obstacles.filter((o) => !left.includes(o));
}

const SAND = (d) => /* glsl */`
  float far = texture2D(uShore, ${SHORE_UV(d)}).r;
  vec4 broad = texture2D(uNoise, p * 0.021), fine = texture2D(uNoise, p * 0.19);
  // Vệt nước rút: cát sẫm bóng, sinh vật phù du sáng lên theo từng đợt sóng.
  float tide = far + 1.6 + 0.8 * sin(uTime * 0.45 + broad.r * 10.0) + (fine.r - 0.5) * 1.6, film = smoothstep(0.0, 0.9, tide), edge = smoothstep(0.4, 0.0, abs(tide - 0.2));
  color = vec3(0.012, 0.05, 0.06) * film + vec3(0.03, 0.34, 0.31) * edge * smoothstep(0.4, 0.65, fine.g); cover = film * 0.45;
  float speck = step(0.994, fract(sin(dot(floor(p * 14.0), vec2(12.9898, 78.233))) * 43758.5)) * smoothstep(0.5, 0.68, broad.g), beat = pow(0.5 + 0.5 * sin(uTime * 0.9 + p.x * 3.0 + p.y * 5.0), 3.0);
  color += mix(vec3(0.05, 0.5, 0.45), vec3(0.4, 0.2, 0.65), step(0.5, broad.b)) * speck * beat;
  // Cát sáng lên quanh bước chân người chơi.
  float near = length(p - uFocus.xz), ripple = pow(0.5 + 0.5 * sin(near * 5.0 - uTime * 4.0), 3.0);
  color += vec3(0.02, 0.2, 0.18) * smoothstep(2.6, 0.5, near) * (0.35 + 0.65 * ripple) * smoothstep(0.35, 0.6, fine.b);`;

const KELP = [0.12, 0.3, 0.3], PLUM = [0.32, 0.18, 0.36], ROSE = [0.42, 0.2, 0.3], calm = { rimChance: 0, rim: () => {} };

export default {
  ground: 'soil',
  shelf: true,
  path: [0.86, 0.8, 0.94],
  mist: [0.09, 0.12, 0.2, 0.7],
  sea: [[0.012, 0.03, 0.05], [0.04, 0.09, 0.13]],
  shaft: [0.24, 0.62, 0.72],
  mood: { fog: 0x0e1430, density: 0.0095, sky: 0x8a96dc, ground: 0x3c3a56, ambient: 0.9, moon: 0xb6c2ff, moonPower: 2.0, lamp: 210 },
  props: {
    queue: { top: 2.6 }, loner: { top: 2.6 }, rose: { top: 5, slim: true }, violet: { top: 5, slim: true }, teal: { top: 5, slim: true }, fan: { top: 2.7, slim: true }, brain: { top: 1.3 }, tubes: { top: 2.1 },
    arch: { w: 2, h: 2, top: 2.9 }, luggage: { top: 1.3 }, clam: { top: 1.2, lights: [[0, 0.55, 0.15, 1.35, { flame: false, color: 0x4fe6cc }]] },
  },
  gate: { post: coralGate, ring: coralRing, light: { flame: false, color: 0x4fe6cc } },
  landmark: { r: 3.4, high: 7.5, draw: mother, lights: [[1.45, 5.2, 0.55, 1.1, { flame: false, color: 0x4fe6cc }], [0, 1.0, 2.6, 0.9, { flame: false, color: 0xc06cff }]] },
  make: {
    queue, loner, rose: baked(tree(0), ['coral_tree0'], { spin: 3.14, k: [0.85, 1.1] }), violet: baked(tree(1), ['coral_tree1'], { spin: 3.14, k: [0.85, 1.15] }), teal: baked(tree(2), ['coral_tree2'], { spin: 3.14, k: [0.85, 1.08] }),
    fan: baked(fan, ['coral_fan0', 'coral_fan1'], { spin: 0.9 }), brain: baked(brain, ['coral_brain0'], { spin: 3.14 }), tubes: baked(tubes, ['coral_tube0'], { spin: 3.14 }), arch: baked(arch, ['coral_arch0'], { spin: 0.1, k: [1, 1] }),
    luggage: baked(luggage, ['coral_bag0'], { spin: 0.4 }), clam: baked(clam, ['coral_clam0'], { spin: 0.3, k: [1, 1] }),
  },
  moss: [0.09, 0.13, 0.17, 0.7],
  pebble: 'coral_pebble',
  scatter,
  finish,
  dress(scene, d, uniforms, extra) {
    const shore = coast(d), map = fieldMap(shore.F, shore.S), site = landmarkSite(d), rng = makeRng(d.start.cx * 31 + d.start.cz), to = d.exits[1] ?? d.exits[0], clear = (o) => !site || Math.hypot(o.x - site.x, o.z - site.z) > 6;
    const water = sea(d, uniforms, map, { y: -0.7, shallow: [0.03, 0.1, 0.13], deep: [0.012, 0.025, 0.07], low: [0.1, 0.3, 0.36], high: [0.12, 0.09, 0.28], foam: [0.1, 0.62, 0.56], haze: [0.02, 0.03, 0.085], swell: 0.55, mirror: 0.6, glow: 0.5 });
    scene.add(water, veil(d, uniforms, { uShore: { value: map }, uMask: { value: null }, uLamp: { value: new THREE.Vector2() }, uLit: omens.lit, uFate: omens.fate, uCalm: omens.calm }, SAND(d)));
    // Người đứng ngâm chân ngoài nước, và san hô mọc giữa phá.
    instanceProps(scene, [
      ...offshore(d, shore, rng, 56, 1.6, 6, 1.5).filter(clear).map((o) => item(`coral_person${rng.int(0, PEOPLE - 1)}`, o.x, -0.85, o.z, Math.atan2(toWorld(to.x) - o.x, toWorld(to.z) - o.z), rng.range(0.92, 1.08))),
      ...offshore(d, shore, rng, 46, 4, 19, 4.5).filter(clear).map((o) => item(rng.pick(['coral_tree0', 'coral_tree1', 'coral_tree2', 'coral_arch0', 'coral_tube0', 'coral_fan0']), o.x, -0.95, o.z, rng.range(0, 6.28), rng.range(1, 1.7))),
    ], uniforms);
    meadow(scene, d, uniforms);
    if (!prop('coral_person0')) return; // hình vẽ tay gộp chung lưới, không tách từng người ra được
    let waiting = true;
    water.onBeforeRender = () => { if (waiting && omens.fate.value > 0.5) { waiting = false; thin(scene, d); } };
  },
  biomes: {
    first: {
      names: ['Hàng Thứ Nhất', 'Vườn Quạt Biển', 'Vòm Hồng', 'Lối Vai Kề Vai'], label: '#f2a7c0',
      big: ['arch'], fire: 'clam', edge: ['loner', 'rose', 'fan', 'loner', 'rose'], stray: ['rose', 'rose', 'loner', 'loner', 'fan', 'tubes', 'brain'], density: 0.1,
      soil: [1.02, 0.86, 1.0], cliff: [0.62, 0.5, 0.66], straw: ROSE,
      lush: 0.3, plants: [['mat', ROSE], ['fern', PLUM], ['tuft', ROSE]],
      litter: 0.28, small: ['shells', 'shells', 'twigs', 'star', 'steps'], ...calm,
    },
    baggage: {
      names: ['Bãi Hành Lý', 'Chỗ Để Đèn', 'Khúc Không Ai Chen', 'Gốc Va Li'], label: '#c3adf5',
      big: ['arch'], fire: 'clam', edge: ['luggage', 'loner', 'violet', 'luggage'], stray: ['violet', 'violet', 'loner', 'loner', 'luggage', 'luggage', 'brain'], density: 0.095,
      soil: [0.88, 0.84, 1.1], cliff: [0.5, 0.46, 0.7], straw: PLUM,
      lush: 0.26, plants: [['fern', PLUM], ['mat', KELP], ['thorn', PLUM]],
      litter: 0.3, small: ['shells', 'shoe', 'steps', 'steps', 'twigs'], ...calm,
    },
    reef: {
      names: ['Rừng Ngọc Lam', 'Ao Trai Thức', 'Ống Sáo Biển', 'Dốc Bào Tử'], label: '#86e4d6',
      big: ['arch'], fire: 'clam', edge: ['teal', 'tubes', 'brain', 'teal', 'loner'], stray: ['teal', 'teal', 'teal', 'tubes', 'brain', 'loner', 'loner', 'fan'], density: 0.11,
      soil: [0.76, 0.96, 1.05], cliff: [0.42, 0.56, 0.64], straw: KELP,
      lush: 0.36, plants: [['tall', KELP, 0.9], ['fern', KELP], ['mat', KELP]],
      litter: 0.28, small: ['shells', 'twigs', 'star', 'star', 'steps'], ...calm,
    },
  },
};
