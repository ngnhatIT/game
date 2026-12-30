import { Builder, DECOR, sarcophagus, EMBER, IRON, SHAPE, SOCKET } from '../props.js';
import { ROPE, SPIRE, sheet, sub, tone } from '../townProps.js';
import { LEAF, WILD, baked, meadow, braid, branch, flakes, fungus, headstone, limb, plume, pose, roots, skullOn } from '../wildProps.js';

const VIOLET = 0x9a48ff;
const LEAVES = [[0.62, 0.3, 0.1], [0.5, 0.36, 0.14], [0.36, 0.2, 0.12]];

const leaves = (b, rng) => flakes(b, rng, rng.int(14, 26), 1.25, [0.05, 0.11], LEAVES);
/** Dương xỉ: tàu lá xòe quanh gốc, võng xuống. */
const fern = (b, rng) => {
  for (let n = rng.int(6, 9), i = 0; i < n; i++) {
    const a = (i / n) * 6.28 + rng.range(-0.25, 0.25), len = rng.range(0.5, 0.85), color = tone([0.34, 0.62, 0.3], rng.range(0.7, 1.25));
    for (let k = 1; k < 5; k++) { const t = k / 5, y = 0.34 * Math.sin(t * 2.6) + 0.03; b.add(LEAF, [Math.cos(a) * len * t, y, Math.sin(a) * len * t], [len * 0.16, 1, 0.15 * (1.1 - t)], color, [0, -a, 0.75 - t * 1.6], false); }
  }
};
const BARK = [0.62, 0.55, 0.52], MOSS = [0.42, 0.55, 0.26], SHROUD = [0.3, 0.28, 0.24];

/** Quạ đậu, mặt quay ngẫu nhiên. */
function crow(b, rng, x, y, z) {
  const a = rng.range(0, 6.28), c = Math.cos(a), s = Math.sin(a), INK = [0.07, 0.07, 0.1];
  b.add(SHAPE.ball, [x, y + 0.13, z], [0.1, 0.12, 0.1], INK, null, false).add(SHAPE.ball, [x + c * 0.12, y + 0.25, z + s * 0.12], [0.07, 0.07, 0.07], INK, null, false);
  limb(b, [x + c * 0.17, y + 0.25, z + s * 0.17], [x + c * 0.29, y + 0.22, z + s * 0.29], 0.025, [0.3, 0.26, 0.16]);
  limb(b, [x, y + 0.14, z], [x - c * 0.3, y + 0.02, z - s * 0.3], 0.065, INK);
}

/** Dây treo từ (x, y, z) xuống `len`: người quấn vải liệm, hoặc chỉ còn thòng lọng. */
function hanged(b, rng, extra, x, y, z, len, body) {
  b.add(SHAPE.stick, [x, y - len / 2, z], [0.022, len, 0.022], ROPE, null, false);
  const top = y - len;
  if (!body) { b.add(SHAPE.rib, [x, top - 0.16, z], [0.15, 0.17, 0.3], ROPE, [0, rng.range(0, 3), 1.8], false).add(SHAPE.rib, [x, top - 0.16, z], [0.15, 0.17, 0.3], ROPE, [0, rng.range(0, 3), -1.4], false); return; }
  b.add(SHAPE.ball, [x + 0.05, top - 0.1, z + 0.05], [0.13, 0.17, 0.14], SHROUD, [0.3, 0, 0.4], false).add(SHAPE.cone, [x, top - 0.55, z], [0.24, 0.62, 0.19], SHROUD, null, false).add(SHAPE.stick, [x, top - 0.36, z], [0.225, 0.05, 0.185], ROPE, null, false);
  sheet(extra.cloth, 9, 3, (u, v) => { const a = u * 6.2832, r = 0.24 - v * 0.05 + 0.03 * Math.sin(a * 3); return [x + Math.cos(a) * r, top - 0.84 - v * (0.72 + 0.16 * Math.sin(a * 4)), z + Math.sin(a) * r * 0.8, v * 0.35, [0.16 - v * 0.05, 0.145 - v * 0.05, 0.12 - v * 0.04]]; });
}

/** Một bên cổng: gốc cổ thụ chết ngả vào nhau thành vòm, rễ ôm đất, đèn treo ở nhánh. */
function rootGate(b, rng, extra, { side: s }) {
  const c = tone(BARK, 0.95), k = s < 0 ? 0.95 : 0.88;
  braid(b, [[s * 0.9, -0.2, -0.2, 1.05], [s * 0.55, 1.5, 0, 0.78], [s * 0.35, 3.1, 0.1, 0.62], [-s * 0.55, 4.7 * k, 0, 0.44], [-s * 2.5, 5.6 * k, 0.05, 0.2]], c, { strands: 4, twist: 4 });
  braid(b, [[s * 1.3, 0, 0.5, 0.5], [s * 1.35, 1.7, 0.45, 0.34], [s * 0.9, 3.3, 0.35, 0.2], [s * 1.5, 4.9 * k, 0.2, 0.09]], tone(c, 0.85), { strands: 2, twist: 7 });
  // Rễ bò: chỉ trong ô chắn, chừa lòng cổng.
  for (const [x, z, r] of [[1.75, 1.0, 0.24], [0.7, 1.05, 0.26], [-0.45, 0.95, 0.22], [1.7, -0.8, 0.26]]) braid(b, [[s * 0.8, 1.0, 0, r * 1.5], [s * (0.8 + x) / 2, 0.45, z * 0.6, r * 1.2], [s * x, 0.02, z, r * 0.6]], c, { strands: 2, twist: 3, steps: 3 });
  for (const [x, y, d] of [[0.4, 3.5, [s * 0.7, 0.55, 0.3]], [-0.4, 4.5, [s * 0.2, 0.9, 0.2]], [-1.3, 5.2, [-s * 0.4, 0.8, 0.3]], [0.8, 2.4, [s * 0.8, 0.4, 0.4]]]) branch(b, rng, [s * x, y * k, 0.1], d, 0.95, 0.13, 2, c);
  b.add(SHAPE.ball, [s * 0.6, 2.35, 0.35], [0.7, 0.2, 0.45], MOSS, null, false).add(SHAPE.ball, [s * 1.2, 0.8, 0.55], [0.6, 0.22, 0.4], MOSS, null, false);
  // Mặt gỗ há miệng nhìn ra bãi.
  for (const e of [-1, 1]) b.add(SHAPE.ball, [s * 0.45 + e * 0.27, 2.02, 0.7], [0.13, 0.17, 0.08], SOCKET, [0, 0, e * 0.5], false);
  b.add(SHAPE.ball, [s * 0.45, 1.5, 0.76], [0.2, 0.32, 0.08], SOCKET, null, false);
  // Lồng đèn khớp với đuốc cổng khai trong wild.js: (-s·0,35; 2,5; 1,35).
  limb(b, [s * 0.35, 3.2, 0.3], [-s * 0.35, 3.45, 1.35], 0.08, c);
  b.add(SHAPE.stick, [-s * 0.35, 3.15, 1.35], [0.015, 0.5, 0.015], ROPE, null, false).add(SPIRE, [-s * 0.35, 2.92, 1.35], [0.22, 0.2, 0.22], IRON, null, false).add(SHAPE.bowl, [-s * 0.35, 2.4, 1.35], [0.2, 0.1, 0.2], IRON, null, false);
  for (let i = 0; i < 4; i++) b.add(SHAPE.stick, [-s * 0.35 + Math.cos(i * 1.571) * 0.17, 2.64, 1.35 + Math.sin(i * 1.571) * 0.17], [0.014, 0.42, 0.014], IRON, null, false);
  b.add(SHAPE.ball, [-s * 0.35, 2.48, 1.35], [0.09, 0.06, 0.09], EMBER, null, false);
  hanged(b, rng, extra, -s * 1.7, 5.25 * k, 0.45, 0.45, false);
  sub(b, extra, s * 0.4, 1.25, 0, () => fungus(b, rng, extra));
  sub(b, extra, s * 1.6, 0.9, 0, () => DECOR.bones(b, rng));
  if (s < 0) crow(b, rng, 1.6, 5.5, 0.1);
}

/** Lối đi phụ: hai rễ cong khép vòng quanh miệng cổng. */
function rootRing(b, rng) {
  const c = tone(BARK, 0.95);
  for (const s of [-1, 1]) {
    braid(b, [[s * 2.1, -0.1, 0.1, 0.42], [s * 1.95, 1.3, 0, 0.32], [s * 1.8, 2.9, 0, 0.25], [s * 1.05, 4.15, 0, 0.18], [-s * 0.5, 4.6, 0.05, 0.07]], c, { strands: 3, twist: 6 });
    for (const [y, d] of [[2.6, 0.7], [3.6, 0.4]]) branch(b, rng, [s * 1.7, y, 0], [s * 0.8, d, 0.15], 0.5, 0.07, 1, c);
    sub(b, { cloth: b, glow: b }, s * 2.1, 0.1, 0, () => roots(b, rng, 5, 0.75, c));
  }
}

/** Cây Treo Cổ: gốc cổ thụ vặn mình ngoài mép vách, cành đại đeo đầy dây treo vươn ra trên bãi. */
function hangingTree(b, rng, extra) {
  const c = tone(BARK, 0.9);
  braid(b, [[-0.4, -0.4, -0.6, 2.5], [-0.2, 1.1, -0.5, 1.7], [0.35, 2.7, -0.2, 1.35], [0.1, 4.3, 0, 1.1], [-0.5, 5.6, -0.3, 0.6]], c, { strands: 6, twist: 3 });
  const boughs = [
    [[0.1, 3.7, 0, 0.8], [2.2, 4.7, 1.0, 0.6], [4.4, 4.5, 2.2, 0.4], [6.4, 5.1, 2.6, 0.14]],
    [[0, 3.9, 0, 0.8], [-2.2, 4.9, 1.2, 0.58], [-4.5, 4.6, 2.0, 0.38], [-6.6, 5.4, 2.3, 0.12]],
    [[0, 4.2, 0, 0.6], [0.5, 5.0, 2.2, 0.42], [-0.4, 4.9, 4.2, 0.26], [-0.2, 5.4, 5.9, 0.09]],
    [[-0.3, 4.9, -0.2, 0.55], [1.6, 6.3, -0.8, 0.34], [3.6, 6.9, -0.6, 0.12]],
    [[-0.4, 5.0, -0.2, 0.55], [-2.4, 6.4, -1.0, 0.32], [-4.3, 6.8, -1.2, 0.12]],
  ];
  for (const path of boughs) {
    braid(b, path, c, { strands: 2, twist: 4 });
    for (const [x, y, z, r] of path.slice(1)) for (let i = 0; i < 2; i++) branch(b, rng, [x, y, z], [rng.range(-0.7, 0.7), rng.range(0.25, 0.8), rng.range(-0.5, 0.8)], rng.range(0.7, 1.15), Math.max(0.07, r * 0.4), 2, c);
  }
  for (let i = 0; i < 11; i++) { const a = i * 0.571 + 0.1, r = rng.range(3.0, 4.4); braid(b, [[Math.cos(a) * 1.0, 1.2, Math.sin(a) * 1.0 - 0.5, 0.75], [Math.cos(a) * r * 0.6, 0.42, Math.sin(a) * r * 0.6 - 0.4, 0.42], [Math.cos(a + 0.2) * r, -0.12, Math.sin(a + 0.2) * r - 0.2, 0.16]], c, { strands: 2, twist: 3, steps: 3 }); }
  for (const [x, y, z, len, body] of [[2.5, 4.6, 1.2, 1.3, 1], [4.3, 4.4, 2.15, 0.9, 1], [5.6, 4.8, 2.5, 1.5, 0], [-2.4, 4.7, 1.3, 1.0, 1], [-3.7, 4.65, 1.75, 1.7, 0], [-5.3, 4.8, 2.1, 1.0, 1], [0.3, 4.85, 2.8, 0.75, 1], [-0.35, 4.9, 4.3, 1.1, 0]]) hanged(b, rng, extra, x, y, z, len, body);
  for (const [x, y, z] of [[3.4, 4.85, 1.7], [-3.1, 5.0, 1.55], [-4.9, 5.0, 2.1], [0.1, 5.2, 3.3], [1.4, 4.75, 0.7]]) crow(b, rng, x, y, z);
  // Hốc gốc: bàn tế nhỏ sáng nến, sọ xếp quanh.
  b.add(SHAPE.ball, [0.15, 1.0, 1.05], [0.62, 0.95, 0.4], SOCKET, [-0.2, 0, 0], false);
  extra.glow.add(SHAPE.ball, [0.15, 0.7, 1.18], [0.42, 0.5, 0.3], [0.32, 0.1, 0.02], null, false);
  sub(b, extra, 0.2, 1.9, 0, () => DECOR.candles(b, rng, extra.flames));
  sub(b, extra, -0.9, 2.1, 0, () => DECOR.candles(b, rng, extra.flames));
  for (let i = 0; i < 7; i++) skullOn(b, rng, extra, -1.6 + i * 0.55, 0.02 + (i % 2) * 0.03, 2.5 + 0.4 * Math.sin(i * 2.1));
  for (const [x, z, k] of [[-3.3, 2.0, 1.1], [3.1, 2.3, 1.2], [2.0, 3.4, 0.9], [-2.2, 3.4, 1]]) sub(b, extra, x, z, rng.range(-0.3, 0.3), () => headstone(b, rng, 0, 0, k));
  for (const [x, z] of [[-1.5, 1.2], [1.9, 1.1], [3.0, 0.4]]) sub(b, extra, x, z, 0, () => fungus(b, rng, extra, 9));
  for (const [x, y, z] of [[-0.5, 3.0, 0.7], [0.9, 1.7, 0.6], [-1.5, 0.75, 0.5]]) b.add(SHAPE.ball, [x, y, z], [0.7, 0.28, 0.5], MOSS, null, false);
}

// Chủ đề gốc: rừng chết, nghĩa địa, trại tà giáo. Các chủ đề khác theo đúng khuôn này (hợp đồng ở docs/superpowers/plans/2026-12-24-the-gioi-ban-do.md).
const deadTree = baked(WILD.deadTree, ['wild_tree0', 'wild_tree1', 'wild_tree2'], { spin: 3.14, k: [0.88, 1.06] });
const STRAW = [0.55, 0.5, 0.3], GREEN = [0.26, 0.36, 0.16], RUST = [0.42, 0.22, 0.11];

export default {
  ground: 'soil', // 'soil' đất nện, 'stone' nền đá lát
  path: [1.5, 1.24, 0.92], // màu đường mòn
  mist: [0.085, 0.115, 0.16, 0.6], // sương sát đất: màu, độ đậm
  sea: [[0.012, 0.02, 0.034], [0.06, 0.088, 0.13]], // biển sương dưới vách: tối, sáng
  mood: null, // null: dùng MOODS.wild; nếu có thì đủ mọi khóa của MOODS.wild
  // `top`, `slim`, `lights`: cùng nghĩa với ITEMS của thành.
  props: {
    deadTree: { top: 6, slim: true },
    stump: { top: 0.9 }, log: { w: 2, top: 1 }, boulder: { top: 1.5 }, crag: { w: 2, h: 2, top: 2.2 },
    tomb: { top: 1.4 }, fence: { w: 2, top: 1.1 }, mausoleum: { w: 2, h: 2, top: 2.45 }, ruin: { w: 2, top: 2 },
    redTent: { w: 2, h: 2, top: 2.45 }, stake: { top: 2.8, slim: true }, sarcophagus: { top: 1.4 },
    campfire: { top: 0.5, lights: [[0, 0.22, 0, 1.4]] },
    brazier: { top: 1.3 }, // flameSources tự nhận ra lò than
    witchfire: { top: 1.5, lights: [[0, 1.2, 0, 1.6, { color: VIOLET, witch: true }]] },
  },
  // Khung cổng: `post` vẽ mỗi trụ cổng vào (o.side -1|1, gốc ở tâm trụ 4x2, lòng cổng về phía -side), `ring` khung mảnh quanh các lối khác, `light` đè lên đuốc cổng.
  gate: { post: rootGate, ring: rootRing },
  // Vật mốc lớn ngoài mép đất: bán kính hõm vách, chiều cao, đèn [phải, cao, trước, cỡ, thêm]; draw theo hệ trục z về phía camera, x sang phải màn hình.
  landmark: { r: 4.4, high: 7, draw: (b, rng, extra) => pose(b, extra, [0, 0, 1.1], [0, 0, 0], 0.82, () => hangingTree(b, rng, extra)), lights: [[0.2, 0.7, 2.9, 1.1, { flame: false }]] },
  make: {
    deadTree, stump: baked(WILD.stump, ['wild_stump0'], { spin: 3.14 }), log: baked(WILD.log, ['wild_log0']),
    boulder: baked(WILD.boulder, ['wild_rock0', 'wild_rock1', 'wild_rock2'], { spin: 3.14 }), crag: baked(WILD.crag, ['wild_crag0', 'wild_crag1']),
    tomb: baked(WILD.tomb, ['wild_grave0', 'wild_grave1', 'wild_grave2', 'wild_grave3', 'wild_grave0'], { spin: 0.3, plus: (b, rng, extra) => { if (rng.chance(0.4)) sub(b, extra, rng.range(-0.5, 0.5), 0.95, 0, () => DECOR.candles(b, rng, extra.flames)); } }),
    fence: baked(WILD.fence, ['wild_fence0', 'wild_fence1'], { spin: 0.06 }), ruin: baked(WILD.ruin, ['wild_ruin0'], { spin: 0.05 }), sarcophagus: baked(sarcophagus, ['wild_coffin0'], { spin: 0.3 }),
    mausoleum: baked(WILD.mausoleum, ['wild_tomb0'], { spin: 0, k: [1, 1], plus: (b, rng, extra) => { for (const s of [-1, 1]) sub(b, extra, s * 1.62, 1.72, 0, () => DECOR.candles(b, rng, extra.flames)); } }),
    redTent: baked(WILD.redTent, ['wild_tent0'], { spin: 0.15, k: [1, 1] }), stake: baked(WILD.stake, ['wild_scare0', 'wild_scare1', 'wild_scare1'], { spin: 0.5, plus: (b, rng, extra) => sub(b, extra, 0.2, 0.7, 0, () => DECOR.bones(b, rng)) }),
  }, // hàm vẽ vật cản riêng của chủ đề: kind -> (b, rng, extra, o)
  scatter: { leaves, fern, plume: (b, rng) => plume(b, rng, [0.6, 0.62, 0.42], [1.05, 1, 0.8]) }, // hàm vẽ vật nhỏ riêng: kind -> (b, rng, extra)
  moss: [0.1, 0.13, 0.035, 0.75], // rêu trên mặt ngửa của vách: màu, độ phủ
  pebble: 'wild_pebble', // đá vụn men mép vách: tên đạo cụ, chưa có số
  dress: meadow,
  // Đúng ba miền, xếp từ gần cổng ra xa.
  biomes: {
    forest: {
      names: ['Gốc Treo Cổ', 'Trảng Nấm Ma', 'Khe Rễ Đen', 'Hố Quạ Đói'], label: '#a9c28a',
      // vật mốc ở góc xa camera, lửa, vật nhỏ quanh mép bãi, vật rải ngoài bãi
      big: ['crag'], fire: 'campfire', edge: ['deadTree', 'stump', 'deadTree', 'log', 'deadTree'], stray: ['deadTree', 'deadTree', 'deadTree', 'stump', 'log', 'boulder', 'crag'], density: 0.2,
      soil: [0.5, 0.56, 0.36], cliff: [0.62, 0.68, 0.56], straw: [0.5, 0.62, 0.26],
      lush: 0.62, plants: [['fern', GREEN], ['tuft', [0.34, 0.4, 0.19]], ['bush', RUST], ['tall', STRAW]],
      litter: 0.36, small: ['leaves', 'leaves', 'leaves', 'leaves', 'fungus', 'roots', 'rubble'],
      rimChance: 0.5, rim: (b, rng) => deadTree(b, rng, null, { size: rng.range(0.8, 1.35) }),
    },
    graves: {
      names: ['Gò Vô Danh', 'Lăng Tử Tước', 'Dốc Nến Tàn', 'Mộ Mười Ba'], label: '#b9bccb',
      big: ['mausoleum'], fire: 'brazier', edge: ['tomb', 'tomb', 'tomb', 'fence', 'sarcophagus'], stray: ['tomb', 'tomb', 'tomb', 'fence', 'deadTree', 'boulder', 'ruin'], density: 0.13,
      soil: [0.66, 0.68, 0.74], cliff: [0.82, 0.86, 0.95], straw: [0.62, 0.66, 0.6],
      lush: 0.5, plants: [['tall', STRAW], ['tuft', [0.42, 0.43, 0.3]], ['thorn', [0.24, 0.19, 0.17]], ['tuft', STRAW]],
      litter: 0.32, small: ['leaves', 'leaves', 'rubble', 'bones', 'stone', 'candles'],
      rimChance: 0.3, rim: (b, rng, steep) => { if (rng.chance(0.5)) headstone(steep ? new Builder() : b, rng, 0, 0, 1.5); /* bia không đứng được trên sườn dốc */ else deadTree(b, rng, null, { size: rng.range(0.8, 1.35) }); },
    },
    cult: {
      names: ['Trại Cờ Máu', 'Vòng Tế Tro', 'Giàn Thiêu Tím', 'Đàn Khải Huyết'], label: '#d79a8a',
      big: ['redTent', 'redTent'], fire: 'witchfire', edge: ['stake', 'stake', 'boulder'], stray: ['stake', 'stake', 'boulder', 'deadTree', 'ruin', 'redTent'], density: 0.08,
      soil: [0.74, 0.4, 0.33], cliff: [0.78, 0.6, 0.58], straw: [0.5, 0.36, 0.24], sigil: true,
      lush: 0.34, plants: [['thorn', [0.22, 0.12, 0.1]], ['tuft', [0.42, 0.3, 0.19]], ['tall', [0.46, 0.33, 0.2]]],
      litter: 0.24, small: ['rubble', 'bones', 'bones', 'skeleton', 'leaves', 'leaves', 'ash', 'ash'],
      rimChance: 0.3, rim: (b, rng) => deadTree(b, rng, null, { size: rng.range(0.8, 1.35) }),
    },
  },
};
