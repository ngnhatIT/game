import { tone } from '../townProps.js';
import { LEAF, deadTree, flakes, headstone, plume } from '../wildProps.js';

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

// Chủ đề gốc: rừng chết, nghĩa địa, trại tà giáo. Các chủ đề khác theo đúng khuôn này (hợp đồng ở docs/superpowers/plans/2026-12-24-the-gioi-ban-do.md).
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
  make: {}, // hàm vẽ vật cản riêng của chủ đề: kind -> (b, rng, extra, o)
  scatter: { leaves, fern, plume: (b, rng) => plume(b, rng, [0.6, 0.62, 0.42], [1.05, 1, 0.8]) }, // hàm vẽ vật nhỏ riêng: kind -> (b, rng, extra)
  // Đúng ba miền, xếp từ gần cổng ra xa.
  biomes: {
    forest: {
      names: ['Gốc Treo Cổ', 'Trảng Nấm Ma', 'Khe Rễ Đen', 'Hố Quạ Đói'], label: '#a9c28a',
      // vật mốc ở góc xa camera, lửa, vật nhỏ quanh mép bãi, vật rải ngoài bãi
      big: ['crag'], fire: 'campfire', edge: ['deadTree', 'stump', 'deadTree', 'log', 'deadTree'], stray: ['deadTree', 'deadTree', 'deadTree', 'stump', 'log', 'boulder', 'crag'], density: 0.2,
      soil: [0.5, 0.56, 0.36], cliff: [0.62, 0.68, 0.56], straw: [0.5, 0.62, 0.26],
      litter: 0.56, small: ['tuft', 'tuft', 'fern', 'fern', 'plume', 'leaves', 'leaves', 'leaves', 'fungus', 'roots', 'rubble'],
      rimChance: 0.5, rim: (b, rng) => deadTree(b, rng, null, { size: rng.range(0.8, 1.35) }),
    },
    graves: {
      names: ['Gò Vô Danh', 'Lăng Tử Tước', 'Dốc Nến Tàn', 'Mộ Mười Ba'], label: '#b9bccb',
      big: ['mausoleum'], fire: 'brazier', edge: ['tomb', 'tomb', 'tomb', 'fence', 'sarcophagus'], stray: ['tomb', 'tomb', 'tomb', 'fence', 'deadTree', 'boulder', 'ruin'], density: 0.13,
      soil: [0.66, 0.68, 0.74], cliff: [0.82, 0.86, 0.95], straw: [0.62, 0.66, 0.6],
      litter: 0.46, small: ['tuft', 'plume', 'plume', 'plume', 'leaves', 'leaves', 'rubble', 'bones', 'stone', 'candles'],
      rimChance: 0.3, rim: (b, rng) => { if (rng.chance(0.5)) headstone(b, rng, 0, 0, 1.5); else deadTree(b, rng, null, { size: rng.range(0.8, 1.35) }); },
    },
    cult: {
      names: ['Trại Cờ Máu', 'Vòng Tế Tro', 'Giàn Thiêu Tím', 'Đàn Khải Huyết'], label: '#d79a8a',
      big: ['redTent', 'redTent'], fire: 'witchfire', edge: ['stake', 'stake', 'boulder'], stray: ['stake', 'stake', 'boulder', 'deadTree', 'ruin', 'redTent'], density: 0.08,
      soil: [0.74, 0.4, 0.33], cliff: [0.78, 0.6, 0.58], straw: [0.5, 0.36, 0.24], sigil: true,
      litter: 0.32, small: ['rubble', 'bones', 'bones', 'skeleton', 'tuft', 'tuft', 'leaves', 'leaves', 'ash', 'ash'],
      rimChance: 0.3, rim: (b, rng) => deadTree(b, rng, null, { size: rng.range(0.8, 1.35) }),
    },
  },
};
