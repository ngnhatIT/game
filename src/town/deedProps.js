import * as THREE from 'three';
import { ball, box, cyl, makeMaterial, mat, ring, robe, rock, surf, tube } from '../entities/models/kit.js';
import { ribs, rune, skull } from '../entities/models/parts.js';
import { fxMaterial } from '../fx/particles.js';
import { toCell } from '../world/dungeon.js';
import { canStand } from '../world/pathfinding.js';
import { build, solid } from './portal.js';
import { Relic } from './shrines.js';

const WOOD = mat(0x5a4028, 0, 0.92), PLANK = mat(0x7a5a38, 0, 0.9), DARKWOOD = mat(0x33241a, 0, 0.95), IRON = mat(0x6d7078, 0.9, 0.42), RUST = mat(0x7a4a30, 0.6, 0.7), BRASS = mat(0xb98a35, 0.9, 0.35);
const STONE = mat(0x7c7f88, 0, 0.9), DARK = mat(0x3c3d48, 0, 0.95), PALE = mat(0xaaa69c, 0, 0.88), LOAM = mat(0x3d2c1e, 0, 1), PIT = mat(0x070506, 0, 1), BONE = mat(0xd8caa4, 0, 0.65), LINEN = mat(0xb7a688, 0, 0.95), LEATHER = mat(0x6a3f22, 0, 0.8), ROPE = mat(0xa58c5c, 0, 0.95), PAPER = mat(0xd9cba6, 0, 0.9);
const LIT = mat(0x2a1a08, 0, 0.45, 1), SCAR = mat(0x18130c, 0, 0.6, 0.85), COIN = mat(0xc9a04a, 0.95, 0.3, 0.35), GLASS = mat(0x3a6a72, 0.1, 0.12, 0.75), WATER = mat(0x0c1c22, 0.3, 0.1, 0.55);
const FLAT = [Math.PI / 2, 0, 0], HALF = Math.PI / 2;
const hash = (i) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };

const slab = (k, w, d, m = DARK) => k.add(box(w, 0.12, d), m, [0, 0.06, 0], [0, 0, 0], 1, true);
const pebbles = (k, n, r, m = DARK) => { for (let i = 0; i < n; i++) { const a = i * 2.4, l = r * (0.85 + hash(i) * 0.3); k.add(rock(0.09 + hash(i + 9) * 0.1), m, [Math.sin(a) * l, 0.05, Math.cos(a) * l], [i, i * 2, 0], 1, true); } };
const candle = (k, x, y, z, h) => { k.add(cyl(0.055, 0.065, h, 8), BONE, [x, y + h / 2, z]); k.add(ball(0.038, 7, 5), LIT, [x, y + h + 0.05, z], [0, 0, 0], [1, 1.9, 1]); };
const chainOf = (k, x, z, y0, y1) => { for (let y = y0, i = 0; y < y1; y += 0.11, i++) k.add(ring(0.055, 0.016, 8), IRON, [x, y, z], [0, i % 2 ? HALF : 0, 0], [0.75, 1.15, 1]); };
const bellShape = (k, m, y, s) => {
  k.add(new THREE.LatheGeometry([[0.1, 0.94], [0.26, 0.9], [0.34, 0.72], [0.4, 0.42], [0.5, 0.16], [0.62, 0], [0.55, 0.02], [0.42, 0.2], [0.3, 0.66], [0, 0.82]].map((p) => new THREE.Vector2(...p)), 22), m, [0, y, 0], [0, 0, 0], s);
  k.add(ring(0.5 * s, 0.022 * s, 24), LIT, [0, y + 0.17 * s, 0], FLAT);
  k.add(ring(0.1 * s, 0.035 * s, 12), m, [0, y + 1.0 * s, 0]);
};

const lampShape = (k, y, s = 1, x = 0, z = 0) => {
  for (const [h, r] of [[0, 0.17], [0.36, 0.08]]) k.add(cyl(r * s, 0.18 * s, 0.08 * s, 6), IRON, [x, y + h * s, z], [0, 0, 0], 1, true);
  for (let i = 0; i < 6; i++) k.add(cyl(0.013 * s, 0.013 * s, 0.32 * s, 4), IRON, [x + Math.sin(i * 1.047) * 0.15 * s, y + 0.18 * s, z + Math.cos(i * 1.047) * 0.15 * s]);
  k.add(ball(0.1 * s, 10, 8), LIT, [x, y + 0.17 * s, z], [0, 0, 0], [1, 1.4, 1]);
  k.add(ring(0.1 * s, 0.014 * s, 14), IRON, [x, y + 0.5 * s, z]);
};
const sackShape = (k, x, y, z, a) => {
  k.add(ball(1, 14, 10), LINEN, [x, y + 0.29, z], [0, a, 0.08], [0.36, 0.33, 0.27], true);
  k.add(cyl(0.12, 0.08, 0.16, 9), LINEN, [x + 0.05, y + 0.64, z], [0, a, 0.2]); k.add(ring(0.085, 0.022, 10), ROPE, [x + 0.04, y + 0.58, z], [HALF, 0.2, 0]);
};

// Đất đầy dần: k từ 0 (huyệt trống) tới 1 (nấm mồ vun tròn).
const filled = (s) => (k) => {
  for (let i = 0; i < 9; i++) k.add(rock(0.46 * s), i % 4 ? LOAM : DARK, [(hash(i + 60) - 0.5) * 0.42 * s, 0.02 + hash(i + 30) * 0.1, (i / 8 - 0.5) * 1.5 * s], [i * 1.7, i * 2.3, i], [1.05, 0.72, 0.9], true); // từng cục đất chồng lên nhau, không tròn như cái khiên
  for (let i = 0; i < 12; i++) k.add(rock(0.1 + hash(i) * 0.07), i % 3 ? LOAM : DARK, [Math.sin(i * 2.4) * 0.5 * s, 0.1 + hash(i + 4) * 0.12, Math.cos(i * 2.4) * 0.9 * s], [i, i * 2, 0], 1, true);
};
const heapUp = (m, k) => { m.visible = k > 0.03; m.scale.set(0.6 + 0.4 * k, Math.max(0.02, k), 0.6 + 0.4 * k); };

const steps = (k) => {
  for (const [x, z, a] of [[-0.2, 0.62, 0.1], [0.22, 0.08, -0.05], [-0.18, -0.48, 0.12]]) { // sâu và cách nhau ngắn: người vác nặng
    k.add(ball(1, 14, 8), PIT, [x, 0.02, z], [0, a, 0], [0.15, 0.022, 0.23]);
    k.add(ball(1, 10, 6), PIT, [x, 0.02, z - 0.3], [0, a, 0], [0.11, 0.022, 0.12]);
    k.add(ring(0.2, 0.026, 18), LIT, [x, 0.03, z - 0.06], FLAT, [0.85, 1.55, 0.6]);
    for (let i = 0; i < 6; i++) { const t = i * 1.05; k.add(rock(0.06 + hash(i) * 0.03), LOAM, [x + Math.sin(t) * 0.24, 0.03, z - 0.08 + Math.cos(t) * 0.4], [i, i, 0], 1, true); }
  }
  k.add(box(0.05, 0.02, 1.7), LOAM, [0.62, 0.03, 0.1], [0, 0.04, 0], 1, true); // vệt góc quan tài kéo lê
};

/**
 * Hình của các vật trong bước. `make` dựng phần đứng yên, `move` phần cử động: `{make, at, pose(mesh, k, t)}` với k từ 0 (chưa dùng) tới 1 (đã dùng).
 * `bare`: vật nằm sát đất, bỏ quầng sáng kẻo che mất hình. `take`: dùng xong thì cầm đi, không còn ở đó. `lamp`: ngược với vật khác, dùng xong mới sáng.
 */
export const DEED_PROPS = {
  coinheap: {
    color: 0xffcf5a, take: true, halo: 0.6,
    make(k) {
      pebbles(k, 5, 0.75, PALE);
      for (let i = 0; i < 46; i++) { const a = i * 2.4, l = Math.sqrt(i / 46) * 0.62; k.add(cyl(0.1, 0.1, 0.028, 10), i % 7 ? COIN : LIT, [Math.sin(a) * l, 0.04 + (0.62 - l) * 0.45 + hash(i) * 0.03, Math.cos(a) * l], [(hash(i + 3) - 0.5) * 1.1, 0, (hash(i + 5) - 0.5) * 1.1]); }
      for (const [x, z, n] of [[0.5, 0.36, 5], [-0.56, 0.2, 7]]) for (let i = 0; i < n; i++) k.add(cyl(0.1, 0.1, 0.028, 10), COIN, [x + hash(i) * 0.03, 0.03 + i * 0.034, z + hash(i + 2) * 0.03]);
    },
  },
  lens: {
    color: 0x8fe8ff, take: true, halo: 0.95,
    make(k) {
      k.add(box(1.1, 0.34, 0.8), PLANK, [0, 0.17, 0], [0, 0.1, 0], 1, true);
      for (const x of [-0.42, 0.42]) k.add(box(0.1, 0.38, 0.86), DARKWOOD, [x, 0.19, 0], [0, 0.1, 0], 1, true);
      for (let i = 0; i < 9; i++) k.add(tube([[-0.4 + i * 0.1, 0.32, -0.2], [-0.35 + i * 0.09, 0.42, 0], [-0.42 + i * 0.11, 0.33, 0.3]], [0.018, 0.022, 0.01], 5), ROPE); // rơm lót
      k.add(ball(1, 26, 16), GLASS, [0, 0.86, 0], [-0.3, 0, 0], [0.42, 0.42, 0.13]);
      for (const r of [0.44, 0.3, 0.17]) k.add(ring(r, r > 0.4 ? 0.045 : 0.014, 28), r > 0.4 ? BRASS : LIT, [0, 0.86, r > 0.4 ? 0 : 0.1], [-0.3, 0, 0]);
      for (const s of [-1, 1]) k.add(cyl(0.03, 0.04, 0.5, 6), BRASS, [s * 0.4, 0.55, 0.05], [0, 0, s * 0.12]);
    },
  },
  beacon: {
    color: 0xffd98a, lamp: true, halo: 4.1, wide: 0.9,
    make(k) {
      pebbles(k, 9, 1.25, PALE);
      for (const [r0, r1, y, h, m] of [[1.02, 1.14, 0.2, 0.4, DARK], [0.78, 0.98, 1.1, 1.4, PALE], [0.64, 0.78, 2.4, 1.2, PALE]]) k.add(cyl(r0, r1, h, 10), m, [0, y, 0], [0, 0, 0], 1, true);
      for (const y of [0.95, 1.75, 2.45]) k.add(cyl(0.84 - y * 0.05, 0.86 - y * 0.05, 0.16, 10), mat(0x7a3326, 0, 0.9), [0, y, 0], [0, 0, 0], 1, true);
      k.add(box(0.5, 0.95, 0.14), DARKWOOD, [0, 0.7, 0.94], [0.06, 0, 0], 1, true);
      k.add(cyl(1.0, 0.86, 0.14, 10), IRON, [0, 3.07, 0], [0, 0, 0], 1, true);
      for (let i = 0; i < 10; i++) { const a = i * 0.628; k.add(cyl(0.02, 0.02, 0.42, 5), IRON, [Math.sin(a) * 0.92, 3.3, Math.cos(a) * 0.92]); }
      k.add(ring(0.92, 0.025, 24), IRON, [0, 3.5, 0], FLAT);
      for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.5; k.add(cyl(0.03, 0.03, 0.95, 5), IRON, [Math.sin(a) * 0.5, 3.62, Math.cos(a) * 0.5]); }
      k.add(cyl(0.05, 0.72, 0.5, 10), mat(0x7a3326, 0.2, 0.7), [0, 4.32, 0], [0, 0, 0], 1, true);
      k.add(ball(0.08), BRASS, [0, 4.62, 0]);
    },
    move: {
      at: [0, 3.6, 0],
      make(k) { k.add(ball(0.24, 14, 10), LIT, [0, 0, 0], [0, 0, 0], [1, 1.3, 1]); for (const s of [-1, 1]) k.add(cyl(0.2, 0.26, 0.08, 14), GLASS, [0, 0, s * 0.3], FLAT); },
      pose(m, k, t) { m.rotation.y = t * 0.7 * k; },
    },
  },
  ledger: {
    color: 0xffdf9a, halo: 1.25, take: false,
    make(k) {
      k.add(cyl(0.34, 0.44, 0.14, 8), DARKWOOD, [0, 0.07, 0], [0, 0, 0], 1, true);
      k.add(cyl(0.08, 0.11, 0.8, 8), WOOD, [0, 0.52, 0], [0, 0, 0], 1, true);
      k.add(box(0.95, 0.07, 0.7), PLANK, [0, 0.98, 0], [0.42, 0, 0], 1, true);
      for (const s of [-1, 1]) {
        k.add(surf(8, 4, (u, v) => [s * (0.02 + u * 0.4), Math.sin(u * Math.PI) * 0.07 + 0.03, (v - 0.5) * 0.56], true), PAPER, [0, 1.02, 0], [0.42, 0, 0]);
        for (let i = 0; i < 6; i++) k.add(box(0.28, 0.006, 0.018), i % 3 ? DARK : LIT, [s * 0.22, 1.12 - (i - 2.5) * 0.034, (i - 2.5) * 0.077 + 0.03], [0.42, 0, 0]);
      }
      k.add(box(0.06, 0.03, 0.6), mat(0x8a2f2a, 0, 0.8), [0, 1.05, 0.03], [0.42, 0, 0]);
      candle(k, 0.55, 0, 0.35, 0.3); candle(k, -0.56, 0, 0.2, 0.2);
    },
  },
  bunk: {
    color: 0xb9d4ff, halo: 1,
    make(k) {
      for (const [x, z] of [[-0.95, -0.45], [0.95, -0.45], [-0.95, 0.45], [0.95, 0.45]]) k.add(box(0.11, 1.7, 0.11), DARKWOOD, [x, 0.85, z], [0, 0, 0], 1, true);
      for (const [y, m, seed] of [[0.36, LINEN, 1], [1.2, mat(0x5a6a78, 0, 0.95), 2]]) {
        k.add(box(1.9, 0.09, 0.92), PLANK, [0, y, 0], [0, 0, 0], 1, true);
        k.add(surf(16, 8, (u, v) => { const x = u * 2 - 1, z = v * 2 - 1; return [x * 0.86 - 0.05, 0.1 + 0.07 * Math.sin(x * 5 + seed) * Math.cos(z * 3) * (1 - z * z) + 0.05 * (1 - x ** 4), z * 0.45, 0.1]; }, true), m, [0, y, 0]);
        k.add(ball(1, 12, 8), PAPER, [-0.72, y + 0.14, 0], [0, 0, 0], [0.2, 0.1, 0.32]);
      }
      for (let i = 0; i < 5; i++) k.add(box(0.012, 0.2, 0.03), LIT, [0.965, 0.72, -0.24 + i * 0.09], [i === 4 ? 0.9 : 0, 0, 0]); // vạch đếm ngày
    },
  },
  shoe: {
    color: 0xffc890, take: true, halo: 0.8,
    make(k) {
      for (const [x, z, s, r] of [[-0.45, -0.1, 0.5, 0.3], [0.48, 0.06, 0.55, 1.1], [0.1, -0.52, 0.46, 2]]) k.add(rock(s), STONE, [x, 0.2, z], [r, r * 2, 0], [1, 0.8, 1], true);
      k.add(box(0.2, 0.04, 0.56), PIT, [0.02, 0.06, 0.2], [0, 0.35, 0]);
      const RED = mat(0xa3402e, 0, 0.55);
      k.add(ball(1, 14, 10), RED, [0.07, 0.4, 0.28], [0, 0.35, 0], [0.13, 0.1, 0.2]);
      k.add(cyl(0.1, 0.12, 0.17, 12), RED, [0, 0.45, 0.08], [0.1, 0.35, 0]);
      k.add(box(0.2, 0.035, 0.5), LEATHER, [0.045, 0.31, 0.2], [0, 0.35, 0]);
      k.add(ring(0.105, 0.02, 14), LIT, [0, 0.54, 0.07], [HALF + 0.1, 0, 0]);
      k.add(tube([[0.07, 0.52, 0.2], [0.16, 0.5, 0.28], [0.2, 0.36, 0.36]], [0.013, 0.013, 0.008], 5), ROPE);
      k.add(rock(0.16), DARK, [0.02, 0.2, 0.2], [1, 1, 0], [1.4, 0.7, 1.6], true);
    },
  },
  cage: {
    color: 0xffa060, halo: 1.2,
    make(k) {
      k.add(cyl(0.85, 0.92, 0.12, 12), RUST, [0, 0.1, 0], [0, 0, 0], 1, true);
      for (let i = 0; i < 14; i++) { const a = i * 0.449; if (i === 0 || i === 1 || i === 13) continue; k.add(tube([[Math.sin(a) * 0.8, 0.14, Math.cos(a) * 0.8], [Math.sin(a) * 0.8, 1.45, Math.cos(a) * 0.8], [Math.sin(a) * 0.5, 1.95, Math.cos(a) * 0.5], [0, 2.12, 0]], [0.034, 0.034, 0.03, 0.028], 6), IRON); }
      for (const y of [0.5, 1.45]) k.add(ring(0.81, 0.036, 28, Math.PI * 2 - 1.35), RUST, [0, y, 0], [HALF, 0, -HALF + 0.675 + Math.PI]);
      k.add(ring(0.13, 0.035, 12), IRON, [0, 2.24, 0]);
      chainOf(k, 0.62, 0.62, 0.2, 0.5);
      k.add(surf(8, 5, (u, v) => [(u - 0.5) * 0.7, 0.19 + Math.sin(u * 9) * 0.02, (v - 0.5) * 0.6 - 0.1], true), LINEN);
      k.add(cyl(0.12, 0.09, 0.08, 10), DARKWOOD, [0.3, 0.21, 0.1]);
    },
    move: {
      at: [-0.52, 0.14, 0.6],
      make(k) {
        for (let i = 0; i < 4; i++) k.add(cyl(0.03, 0.03, 1.32, 6), IRON, [0.06 + i * 0.31, 0.66, Math.sin((i / 3) * Math.PI) * 0.18]);
        for (const y of [0.1, 0.7, 1.28]) k.add(tube([[0.03, y, 0], [0.52, y, 0.2], [1.02, y, 0]], [0.034, 0.034, 0.034], 6), RUST);
        k.add(box(0.2, 0.24, 0.09), BRASS, [0.96, 0.7, 0.08], [0, 0, 0], 1, true);
        k.add(ball(0.045), LIT, [0.96, 0.7, 0.14]);
      },
      pose(m, k) { m.rotation.y = -2 * k; },
    },
  },
  bell: {
    color: 0xa8d0ff, halo: 1.5,
    make(k) {
      pebbles(k, 5, 1);
      for (const s of [-1, 1]) {
        k.add(tube([[s * 1.0, 0, 0.32], [s * 0.86, 2.2, 0]], [0.09, 0.075], 6, 4), WOOD, [0, 0, 0], [0, 0, 0], 1, true);
        k.add(tube([[s * 1.0, 0, -0.32], [s * 0.86, 2.2, 0]], [0.09, 0.075], 6, 4), WOOD, [0, 0, 0], [0, 0, 0], 1, true);
        k.add(box(0.1, 0.1, 0.62), DARKWOOD, [s * 0.95, 0.75, 0], [0, 0, 0], 1, true);
      }
      k.add(box(2.1, 0.17, 0.2), DARKWOOD, [0, 2.24, 0], [0, 0, 0.02], 1, true);
    },
    move: {
      at: [0, 2.14, 0],
      make(k) { bellShape(k, BRASS, -1.35, 1.2); k.add(cyl(0.028, 0.028, 0.9, 6), IRON, [0, -0.95, 0]); k.add(ball(0.12), IRON, [0, -1.42, 0]); },
      pose(m, k, t) { m.rotation.z = Math.sin(t * 2.1) * 0.16 * (1 - k); }, // buộc lưỡi rồi thì đứng im
    },
  },
  openGrave: {
    color: 0x8fd8c0, halo: 1.1,
    make(k) {
      k.add(box(0.95, 0.03, 1.7), PIT, [0, 0.05, 0.15]);
      for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2; k.add(rock(0.17 + hash(i) * 0.12), i % 4 ? LOAM : STONE, [Math.sin(a) * 0.68, 0.08, 0.15 + Math.cos(a) * 1.04], [i, i * 3, 0], [1.2, 0.75, 1.1], true); }
      for (let i = 0; i < 9; i++) k.add(rock(0.24 + hash(i + 40) * 0.16), LOAM, [1.05 + hash(i) * 0.4, 0.12 + (i % 3) * 0.12, -0.5 + i * 0.16], [i, i * 2, 1], [1, 0.8, 1], true);
      k.add(box(0.8, 1.05, 0.17), PALE, [0, 0.52, -1.05], [-0.1, 0, 0], 1, true);
      k.add(cyl(0.4, 0.4, 0.17, 16), PALE, [0, 1.04, -1.1], [HALF - 0.1, 0, 0], 1, true);
      for (let i = 0; i < 3; i++) k.add(box(0.46 - i * 0.1, 0.05, 0.02), LIT, [0, 0.95 - i * 0.17, -0.985 + i * 0.017], [-0.1, 0, 0]);
      k.add(tube([[-0.95, 0.04, 0.9], [-0.62, 0.5, 0.45], [-0.45, 0.95, 0.12]], [0.03, 0.03, 0.026], 6), WOOD);
      k.add(box(0.22, 0.32, 0.035), IRON, [-1.02, 0.12, 1.02], [1.1, 0.5, 0], 1, true);
    },
  },
  namedGrave: { // huyệt trống có bia; gọi đúng tên thì đất tự đầy lại
    color: 0x9ff0dc, halo: 1.1,
    make(k) {
      k.add(box(1.0, 0.03, 1.9), PIT, [0, 0.05, 0.2]);
      for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; k.add(rock(0.16 + hash(i) * 0.1), i % 5 ? LOAM : STONE, [Math.sin(a) * 0.72, 0.07, 0.2 + Math.cos(a) * 1.14], [i, i * 3, 0], [1.2, 0.7, 1.1], true); }
      k.add(box(1.0, 1.25, 0.2), PALE, [0, 0.62, -1.15], [-0.08, 0, 0], 1, true);
      k.add(cyl(0.5, 0.5, 0.2, 18), PALE, [0, 1.24, -1.2], [HALF - 0.08, 0, 0], 1, true);
      for (let i = 0; i < 4; i++) k.add(box(0.6 - (i % 2) * 0.16, 0.055, 0.02), LIT, [0, 1.22 - i * 0.19, -1.09 + i * 0.015], [-0.08, 0, 0]);
    },
    move: { at: [0, 0, 0.2], make: filled(1), pose: heapUp },
  },
  smallGrave: { // huyệt trẻ con, bia trơn, cái xẻng dựng cạnh
    color: 0x9a7f58, halo: 0.6,
    make(k) {
      k.add(box(0.72, 0.03, 1.25), PIT, [0, 0.05, 0.1]);
      for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; k.add(rock(0.13 + hash(i) * 0.08), i % 5 ? LOAM : STONE, [Math.sin(a) * 0.55, 0.06, 0.1 + Math.cos(a) * 0.8], [i, i * 3, 0], [1.2, 0.7, 1.1], true); }
      for (let i = 0; i < 9; i++) k.add(rock(0.2 + hash(i + 40) * 0.13), LOAM, [1.0 + hash(i) * 0.35, 0.1 + (i % 3) * 0.1, -0.4 + i * 0.12], [i, i * 2, 1], [1, 0.8, 1], true);
      k.add(box(0.62, 0.7, 0.14), PALE, [0, 0.34, -0.82], [-0.08, 0, 0.03], 1, true);
      k.add(cyl(0.31, 0.31, 0.14, 16), PALE, [0, 0.68, -0.85], [HALF - 0.08, 0, 0], 1, true);
      k.add(tube([[-0.85, 0.3, -0.5], [-0.8, 0.95, -0.55], [-0.75, 1.55, -0.62]], [0.035, 0.035, 0.03], 6), WOOD); // xẻng cắm đứng
      k.add(box(0.27, 0.36, 0.04), IRON, [-0.87, 0.2, -0.49], [-0.1, 0.2, 0.05], 1, true);
      k.add(box(0.28, 0.05, 0.05), WOOD, [-0.75, 1.56, -0.62], [0, 0.2, 0], 1, true);
    },
    move: { at: [0, 0, 0.1], make: filled(0.68), pose: heapUp },
  },
  hatch: { // cửa ngăn nước của tàu: nắp tròn mở hé, quay tay lái thì sập kín
    color: 0x7fd8ff, halo: 1.2,
    make(k) {
      for (const s of [-1, 1]) k.add(box(0.26, 2.2, 0.3), RUST, [s * 0.95, 1.1, -0.1], [0, 0, 0], 1, true);
      k.add(box(2.16, 0.26, 0.3), RUST, [0, 2.2, -0.1], [0, 0, 0], 1, true);
      k.add(box(2.1, 0.16, 0.5), IRON, [0, 0.08, 0], [0, 0, 0], 1, true);
      k.add(box(1.66, 1.9, 0.06), PIT, [0, 1.1, -0.2]);
      for (let i = 0; i < 12; i++) k.add(ball(0.045, 7, 5), IRON, [(i % 2 ? 1 : -1) * 0.95, 0.25 + Math.floor(i / 2) * 0.35, 0.07]);
      for (let i = 0; i < 7; i++) k.add(ball(1, 10, 6), WATER, [Math.sin(i * 2.4) * 0.8, 0.03, 0.55 + hash(i) * 0.7], [0, i, 0], [0.4 + hash(i + 2) * 0.3, 0.03, 0.3]);
    },
    move: {
      at: [-0.82, 1.1, 0.02],
      make(k) {
        k.add(box(1.64, 1.86, 0.1), IRON, [0.82, 0, 0], [0, 0, 0], 1, true);
        for (const y of [-0.7, 0.7]) k.add(box(1.5, 0.12, 0.05), RUST, [0.82, y, 0.07], [0, 0, 0], 1, true);
        k.add(ring(0.42, 0.05, 24), LIT, [0.82, 0, 0.18]);
        for (const a of [0, 1.05, 2.1]) k.add(box(0.8, 0.06, 0.05), BRASS, [0.82, 0, 0.16], [0, 0, a], 1, true);
      },
      pose(m, k) { m.rotation.y = -1.15 * (1 - k); },
    },
    spray: true,
  },
  footprint: { color: 0xc7b8ff, halo: 0.4, bare: true, size: 1.35, make: steps },
  snowprint: { color: 0xc7b8ff, halo: 0.4, bare: true, size: 1.35, snow: true, make: steps }, // trên một vạt tuyết còn sót
  shavings: { // vụn gỗ thông và một mảnh ván hòm gãy
    color: 0xe8c890, halo: 0.4, bare: true,
    make(k) {
      const PINE = mat(0xd9b47a, 0, 0.85), CUT = mat(0xf0d6a0, 0, 0.8);
      k.add(box(0.34, 0.05, 1.5), PINE, [0.1, 0.05, -0.1], [0, 0.5, 0.04], 1, true);
      k.add(box(0.3, 0.05, 0.7), PINE, [-0.5, 0.07, 0.5], [0.05, -0.7, 0], 1, true);
      for (let i = 0; i < 34; i++) { const a = i * 2.4, l = 0.2 + Math.sqrt(i / 34) * 1.5; k.add(ring(0.07 + hash(i) * 0.05, 0.016, 9), i % 3 ? CUT : PINE, [Math.sin(a) * l, 0.06, Math.cos(a) * l], [hash(i + 2) * 3, hash(i + 4) * 6, 0], [1, 1, 2.4]); }
    },
  },
  lantern: {
    color: 0xffb45a, lamp: true, halo: 1.45,
    make(k) {
      pebbles(k, 4, 0.5);
      k.add(cyl(0.06, 0.09, 1.9, 7), WOOD, [0, 0.95, 0], [0, 0, 0.04], 1, true);
      k.add(tube([[-0.03, 1.85, 0], [0.2, 2.02, 0], [0.42, 1.9, 0]], [0.04, 0.034, 0.024], 6), WOOD);
      chainOf(k, 0.42, 0, 1.72, 1.86);
      for (const y of [1.3, 1.66]) k.add(cyl(y > 1.5 ? 0.08 : 0.17, 0.18, 0.08, 6), IRON, [0.42, y, 0], [0, 0, 0], 1, true);
      for (let i = 0; i < 6; i++) k.add(cyl(0.013, 0.013, 0.32, 4), IRON, [0.42 + Math.sin(i * 1.047) * 0.15, 1.47, Math.cos(i * 1.047) * 0.15]);
      k.add(ball(0.1, 10, 8), LIT, [0.42, 1.46, 0], [0, 0, 0], [1, 1.4, 1]);
    },
  },
  crate: {
    color: 0xffc070, halo: 0.8,
    make(k) {
      for (const [x, y, z, s, a] of [[0, 0.42, 0, 0.84, 0.15], [0.86, 0.3, 0.24, 0.6, -0.3], [0.1, 1.08, -0.04, 0.5, 0.6]]) {
        const put = (dx, dy, dz, g, m) => k.add(g, m, [x + dx * Math.cos(a) + dz * Math.sin(a), y + dy, z - dx * Math.sin(a) + dz * Math.cos(a)], [0, a, 0], 1, true);
        put(0, 0, 0, box(s * 0.94, s * 0.94, s * 0.94), PLANK);
        for (const i of [-1, 1]) for (const j of [-1, 1]) { put(i * s * 0.45, 0, j * s * 0.45, box(0.1, s, 0.1), DARKWOOD); put(0, i * s * 0.45, j * s * 0.45, box(s, 0.1, 0.1), DARKWOOD); put(i * s * 0.45, j * s * 0.45, 0, box(0.1, 0.1, s), DARKWOOD); }
      }
      k.add(ring(0.13, 0.025, 14), LIT, [0.03, 0.5, 0.5], [0, 0.15, 0]);
      k.add(tube([[-0.5, 0.86, 0.1], [0, 0.89, 0.45], [0.1, 0.4, 0.51], [0.02, 0.05, 0.5]], [0.024, 0.024, 0.024, 0.02], 6), ROPE);
    },
  },
  altar: {
    color: 0xffa0b0, halo: 1.6,
    make(k) {
      slab(k, 2.2, 1.4); slab(k, 1.8, 1.05, STONE);
      k.add(box(1.4, 0.72, 0.68), STONE, [0, 0.48, 0], [0, 0, 0], 1, true);
      k.add(box(1.7, 0.14, 0.9), PALE, [0, 0.91, 0], [0, 0, 0], 1, true);
      k.add(surf(10, 8, (u, v) => { const z = v * 1.35 - 0.45; return [(u - 0.5) * 0.62, z > 0.46 ? 0.985 - (z - 0.46) * 1 : 0.985, Math.min(z, 0.47) + 0.005, z > 0.46 ? 0.3 : 0]; }, true), mat(0x7a2430, 0, 0.9));
      for (const [x, z, h] of [[-0.66, 0.2, 0.36], [-0.54, -0.18, 0.22], [0.64, 0.12, 0.3], [0.5, -0.22, 0.42], [0.7, -0.14, 0.16]]) candle(k, x, 0.98, z, h);
      k.add(cyl(0.2, 0.1, 0.16, 14), BRASS, [0, 1.08, 0]); k.add(cyl(0.17, 0.17, 0.02, 14), LIT, [0, 1.16, 0]);
      for (let i = -1; i < 2; i++) rune(k, SCAR, [i * 0.42, 0.5, 0.35], 0.3, i * 3 + 5);
    },
  },
  statue: {
    color: 0xbfd0ff, halo: 1.9,
    make(k) { // người đàn bà trùm khăn, hai tay bưng cái bát
      slab(k, 1.3, 1.3); k.add(box(1, 0.42, 1), STONE, [0, 0.32, 0], [0, 0, 0], 1, true);
      k.add(robe([[1.35, 0.13, 0.12], [1.12, 0.3, 0.2], [0.8, 0.25, 0.22], [0.3, 0.34, 0.31], [0, 0.42, 0.4]], { depth: 0.12, tatter: 0, folds: 9, sway: 0, rows: 12 }), PALE, [0, 0.53, 0]);
      k.add(ball(1, 14, 12), PALE, [0, 2.05, 0.03], [0.25, 0, 0], [0.16, 0.2, 0.18]);
      k.add(robe([[0.27, 0.04, 0.05], [0.18, 0.18, 0.19], [0, 0.21, 0.22], [-0.28, 0.33, 0.24]], { gap: 1.5, depth: 0.06, tatter: 0, sway: 0 }), PALE, [0, 2.0, 0]);
      for (const s of [-1, 1]) k.add(tube([[s * 0.28, 1.6, 0.02], [s * 0.32, 1.3, 0.2], [s * 0.1, 1.36, 0.42]], [0.09, 0.08, 0.05], 8), PALE);
      k.add(cyl(0.19, 0.1, 0.12, 14), STONE, [0, 1.42, 0.45]); k.add(cyl(0.16, 0.16, 0.02, 14), LIT, [0, 1.48, 0.45]);
      pebbles(k, 5, 0.85);
    },
  },
  well: {
    color: 0x7fd0e8, halo: 0.9,
    make(k) {
      for (let y = 0; y < 3; y++) for (let i = 0; i < 12; i++) { const a = (i + (y % 2) * 0.5) * 0.5236; k.add(box(0.46, 0.25, 0.28), i % 3 ? STONE : DARK, [Math.sin(a) * 0.82, 0.13 + y * 0.25, Math.cos(a) * 0.82], [0, a, 0], [1, 1, 0.9 + hash(i + y * 12) * 0.25], true); }
      k.add(cyl(0.7, 0.7, 0.03, 20), WATER, [0, 0.42, 0]); k.add(ring(0.4, 0.015, 22), LIT, [0.06, 0.44, 0], FLAT);
      for (const s of [-1, 1]) k.add(cyl(0.06, 0.07, 1.75, 6), WOOD, [s * 0.86, 0.95, 0], [0, 0, 0], 1, true);
      k.add(cyl(0.08, 0.08, 1.8, 8), DARKWOOD, [0, 1.62, 0], [0, 0, HALF]); for (let i = 0; i < 6; i++) k.add(ring(0.095, 0.018, 10), ROPE, [-0.12 + i * 0.045, 1.62, 0], [0, HALF, 0]);
      k.add(cyl(0.012, 0.012, 0.6, 5), ROPE, [0.02, 1.28, 0.08]); k.add(cyl(0.17, 0.13, 0.26, 10), PLANK, [0.02, 0.88, 0.08], [0, 0, 0.1], 1, true);
    },
  },
  chest: {
    color: 0xffc04a, halo: 0.9,
    make(k) {
      k.add(box(1.25, 0.5, 0.74), PLANK, [0, 0.29, 0], [0, 0, 0], 1, true);
      for (const x of [-0.48, 0, 0.48]) k.add(box(0.1, 0.54, 0.8), IRON, [x, 0.29, 0], [0, 0, 0], 1, true);
      k.add(box(1.14, 0.02, 0.62), PIT, [0, 0.55, 0]); k.add(ring(0.09, 0.022, 10), IRON, [0.67, 0.34, 0], [0, HALF, 0]); k.add(ring(0.09, 0.022, 10), IRON, [-0.67, 0.34, 0], [0, HALF, 0]);
      k.add(ball(1, 10, 7), LINEN, [-0.22, 0.52, 0.04], [0, 0, 0], [0.24, 0.09, 0.2]); k.add(cyl(0.05, 0.05, 0.3, 8), PAPER, [0.24, 0.57, 0.05], [0, 0.5, HALF]);
    },
    move: {
      at: [0, 0.55, -0.37],
      make(k) {
        const arch = (r, w, m, x) => k.add(new THREE.CylinderGeometry(r, r, w, 14, 1, false, 0, Math.PI), m, [x, 0, 0.37], [0, 0, HALF], [0.62, 1, 1]);
        arch(0.37, 1.25, PLANK, 0); for (const x of [-0.48, 0, 0.48]) arch(0.4, 0.1, IRON, x);
        k.add(box(1.24, 0.03, 0.73), DARKWOOD, [0, 0.0, 0.37]); k.add(box(0.2, 0.2, 0.06), BRASS, [0, -0.05, 0.77], [0, 0, 0], 1, true); k.add(ball(0.035), LIT, [0, -0.05, 0.81]);
      },
      pose(m, k) { m.rotation.x = -1.85 * k; },
    },
  },
  bones: {
    color: 0xe8dcb0, halo: 0.6,
    make(k) {
      ribs(k, BONE, { n: 5, y0: 0, y1: 0.52, w: 0.3, d: 0.26, r: 0.028 });
      k.add(tube([[0, 0.05, -0.2], [0, 0.3, -0.26], [0, 0.6, -0.2]], [0.05, 0.05, 0.04], 6), BONE);
      skull(k, BONE, LIT, [0.5, 0.2, 0.34], 0.21);
      for (const [x, z, a, l] of [[-0.55, 0.3, 0.5, 0.7], [0.2, 0.62, 1.7, 0.62], [-0.3, 0.72, -0.7, 0.5], [0.72, -0.24, 0.2, 0.6]]) {
        k.add(cyl(0.035, 0.035, l, 7), BONE, [x, 0.06, z], [HALF, 0, a]);
        for (const s of [-1, 1]) k.add(ball(0.062, 8, 6), BONE, [x + Math.sin(-a) * l * 0.5 * s, 0.06, z + Math.cos(a) * l * 0.5 * s]);
      }
      pebbles(k, 6, 0.9, LOAM);
    },
  },
  herb: {
    color: 0x9fe87a, take: true, halo: 0.7,
    make(k) {
      const LEAF = mat(0x4f8a3e, 0, 0.75), STEM = mat(0x3c5a2c, 0, 0.9);
      pebbles(k, 5, 0.42, LOAM);
      for (let i = 0; i < 11; i++) {
        const a = i * 2.4, l = 0.2 + (i % 4) * 0.08, h = 0.42 + (i % 3) * 0.16, x = Math.sin(a) * l, z = Math.cos(a) * l;
        k.add(tube([[x * 0.2, 0, z * 0.2], [x * 0.6, h * 0.6, z * 0.6], [x, h, z]], [0.022, 0.017, 0.01], 5), STEM);
        for (const t of [0.45, 0.72]) k.add(ball(1, 8, 5), LEAF, [x * t * 1.25, h * t, z * t * 1.25], [0.3, a, 0.35], [0.06, 0.02, 0.15]);
        if (i % 2) { k.add(ball(0.05, 8, 6), LIT, [x, h + 0.03, z]); for (let p = 0; p < 5; p++) k.add(ball(1, 6, 4), PAPER, [x + Math.sin(p * 1.257) * 0.07, h + 0.02, z + Math.cos(p * 1.257) * 0.07], [0, p * 1.257, 0], [0.025, 0.014, 0.05]); }
      }
    },
  },
  wreckage: {
    color: 0x9fd8e8, halo: 0.9,
    make(k) {
      k.add(tube([[-1.35, 0.08, 0.2], [0, 0.16, -0.05], [1.35, 0.42, -0.2]], [0.13, 0.15, 0.09], 7), DARKWOOD);
      for (let i = 0; i < 5; i++) { const x = -0.95 + i * 0.48; k.add(tube([[x, 0.12, 0], [x + 0.06, 0.4, 0.6], [x + 0.14, 1.05 - Math.abs(i - 2) * 0.16, 0.78]], [0.075, 0.065, 0.035], 6), WOOD); if (i % 2) k.add(tube([[x, 0.12, 0], [x, 0.32, -0.55], [x + 0.08, 0.72, -0.7]], [0.075, 0.06, 0.03], 6), WOOD); }
      for (const [x, y, z, a, b] of [[-0.2, 0.42, 0.62, 0.06, 0.9], [0.1, 0.72, 0.74, -0.05, 1.15]]) k.add(box(2, 0.22, 0.05), PLANK, [x, y, z], [HALF - b, 0, a], 1, true);
      k.add(box(1.2, 0.06, 0.22), PLANK, [0.6, 0.06, -0.75], [0, 0.5, 0], 1, true); k.add(box(0.9, 0.06, 0.2), PLANK, [-0.95, 0.05, -0.5], [0, -0.7, 0], 1, true);
      k.add(surf(10, 8, (u, v) => [(u - 0.5) * 1.1 - 0.5, 0.1 + 0.12 * Math.sin(u * 7) * Math.sin(v * 5), (v - 0.5) * 0.7 - 0.25, 0.1], true), LINEN);
      k.add(ring(0.2, 0.05, 16), ROPE, [0.85, 0.1, 0.3], FLAT); k.add(ball(0.07), LIT, [0.02, 0.26, 0.05]);
    },
  },
  mooring: { // cọc bến to, dây căng ra phía nước; chùng thì võng xuống đất
    color: 0x9fe8dc, halo: 1.5,
    make(k) {
      pebbles(k, 7, 0.62);
      k.add(cyl(0.2, 0.27, 1.5, 9), DARKWOOD, [0, 0.75, 0], [0.04, 0, -0.05], 1, true);
      k.add(cyl(0.27, 0.23, 0.14, 9), IRON, [0, 1.5, 0], [0.04, 0, -0.05], 1, true);
      k.add(cyl(0.06, 0.06, 0.9, 7), IRON, [0, 1.12, 0], [HALF, 0, 0]);
      for (let i = 0; i < 4; i++) k.add(ring(0.27, 0.055, 16), ROPE, [0, 0.72 + i * 0.1, 0], [HALF + (i % 2 ? 0.08 : -0.08), 0, 0]);
      k.add(ring(0.34, 0.05, 18), ROPE, [0.5, 0.07, 0.42], FLAT); k.add(ring(0.26, 0.05, 16), ROPE, [0.52, 0.15, 0.4], FLAT);
      k.add(ball(0.07), LIT, [0, 1.6, 0]);
    },
    move: {
      at: [0, 0.9, 0],
      make(k) { k.add(tube([[0, 0, 0.2], [0, 0.55, 1.6], [0, 0.72, 3.2], [0, 0.55, 4.8], [0, 0, 6.4]], [0.05, 0.05, 0.05, 0.05, 0.05], 6), ROPE); k.add(ball(0.1), LIT, [0, 0.72, 3.2]); }, // cong lên trong hình, `pose` lật xuống thành võng
      pose(m, k, t) { m.scale.y = -0.06 - (1 - k) * 1.1; m.rotation.x = 0.1 + (k > 0.05 ? Math.sin(t * 9) * 0.008 * k : 0); },
    },
  },
  grave: { // mộ có người chăm: đất vun gọn, bia gỗ khắc tên, một ngọn nến
    color: 0xffd9a0, halo: 0.9,
    make(k) {
      k.add(ball(1, 18, 10), LOAM, [0, -0.06, 0.25], [0, 0, 0], [0.6, 0.24, 1.1], true);
      for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; k.add(rock(0.1 + hash(i) * 0.05), i % 3 ? PALE : STONE, [Math.sin(a) * 0.7, 0.05, 0.25 + Math.cos(a) * 1.15], [i, i * 2, 0], 1, true); }
      k.add(box(0.62, 0.95, 0.1), PLANK, [0, 0.56, -0.98], [-0.08, 0, 0.03], 1, true);
      k.add(box(0.76, 0.1, 0.16), DARKWOOD, [-0.03, 1.05, -1.02], [-0.08, 0, 0.03], 1, true);
      for (const [y, w] of [[0.88, 0.4], [0.72, 0.28], [0.58, 0.34]]) k.add(box(w, 0.045, 0.02), LIT, [0, y, -0.94 + (0.88 - y) * 0.08], [-0.08, 0, 0.03]);
      candle(k, 0.34, 0.12, -0.55, 0.22); candle(k, -0.3, 0.12, -0.45, 0.14);
      for (let i = 0; i < 5; i++) k.add(tube([[0.05 + i * 0.03, 0.19, 0.1], [0.1 + i * 0.05, 0.25, 0.35], [0.02 + i * 0.07, 0.19, 0.6]], [0.012, 0.014, 0.006], 4), ROPE); // nhánh cỏ khô
    },
  },
  bowls: { // bàn thấp xếp bát ngay hàng
    color: 0xffd9a0, halo: 0.9,
    make(k) {
      k.add(box(2.3, 0.1, 1.15), PLANK, [0, 0.52, 0], [0, 0, 0], 1, true);
      k.add(box(2.36, 0.02, 0.6), LINEN, [0, 0.58, 0]);
      for (const x of [-0.95, 0.95]) for (const z of [-0.42, 0.42]) k.add(box(0.1, 0.5, 0.1), DARKWOOD, [x, 0.25, z], [0, 0, 0], 1, true);
      for (let i = 0; i < 14; i++) { const x = -0.95 + (i % 5) * 0.4, z = -0.36 + Math.floor(i / 5) * 0.34; k.add(cyl(0.13, 0.07, 0.1, 12), i % 4 ? BONE : STONE, [x, 0.63, z]); k.add(cyl(0.105, 0.105, 0.012, 12), PAPER, [x, 0.68, z]); }
      k.add(cyl(0.2, 0.11, 0.15, 14), WOOD, [0.72, 0.65, 0.34]);
      candle(k, 1.02, 0.57, -0.4, 0.24); candle(k, -1.05, 0.57, 0.44, 0.16);
    },
  },
  stakes: {
    color: 0xc8e0a0, halo: 1,
    make(k) {
      for (let i = 0; i < 9; i++) {
        const x = -1.6 + i * 0.4, z = Math.sin(i * 0.8) * 0.35, h = 1.05 + hash(i) * 0.35, lean = (hash(i + 4) - 0.5) * 0.2;
        k.add(cyl(0.045, 0.07, h, 7), i % 3 ? WOOD : PLANK, [x, h / 2, z], [lean, 0, lean], 1, true);
        k.add(ball(1, 8, 5), LOAM, [x, 0.02, z], [0, 0, 0], [0.17, 0.08, 0.17]);
        k.add(ring(0.065, 0.02, 9), i === 4 ? LIT : LINEN, [x, h * 0.78, z], FLAT);
      }
      k.add(tube([[-1.6, 0.85, 0], [-0.8, 0.7, 0.3], [0, 0.82, 0.1], [0.8, 0.68, -0.25], [1.6, 0.86, 0]], [0.014, 0.014, 0.014, 0.014, 0.014], 5), ROPE);
    },
  },
  scare: { // bù nhìn mặc áo thợ gặt: cọc chữ thập, bao tải nhồi rơm, nón rộng vành
    color: 0xffd98a, halo: 1.2,
    make(k) {
      const COAT = mat(0x5f5a4c, 0, 0.95), STRAW = mat(0xc79a4c, 0, 0.95);
      pebbles(k, 6, 0.4, LOAM);
      k.add(cyl(0.05, 0.07, 2, 7), WOOD, [0, 1, 0], [0, 0, 0.05], 1, true);
      k.add(cyl(0.04, 0.05, 1.7, 7), WOOD, [0, 1.42, 0], [0, 0, HALF + 0.09], 1, true);
      k.add(cyl(0.24, 0.42, 0.95, 9), COAT, [0, 1.08, 0], [0, 0, 0.05], [1, 1, 0.6], true);
      for (const s of [-1, 1]) {
        k.add(cyl(0.1, 0.17, 0.62, 8), COAT, [s * 0.44, 1.4 - s * 0.03, 0], [0, 0, HALF * s + 0.1], [1, 1, 0.8], true);
        for (let i = 0; i < 5; i++) k.add(cyl(0.008, 0.016, 0.3, 4), STRAW, [s * 0.86, 1.38 + (i - 2) * 0.025, (i % 3 - 1) * 0.05], [0, 0, HALF * s + (i - 2) * 0.16]);
      }
      for (let i = 0; i < 9; i++) k.add(cyl(0.012, 0.02, 0.3, 4), STRAW, [Math.sin(i * 0.7) * 0.36, 0.52, Math.cos(i * 0.7) * 0.22], [hash(i) - 0.5, 0, hash(i + 5) - 0.5]);
      k.add(ball(0.21, 12, 9), LINEN, [0, 1.8, 0.02], [0, 0, 0.12], [1, 1.12, 0.95], true);
      for (const s of [-1, 1]) k.add(ball(0.025, 6, 4), PIT, [s * 0.08, 1.83, 0.21]);
      k.add(cyl(0.16, 0.2, 0.2, 10), STRAW, [0, 2.06, 0], [0, 0, 0.12], 1, true);
      k.add(cyl(0.44, 0.47, 0.035, 14), STRAW, [0, 1.97, 0], [0, 0, 0.12], 1, true);
      k.add(box(0.16, 0.12, 0.02), LIT, [0.12, 1.22, 0.26], [-0.1, 0, 0.05]); // mảnh vải thêu tên trên ngực
    },
  },
  saltman: { // người hóa muối đang khom lưng kéo thừng
    color: 0xffe2d8, halo: 1.3,
    make(k) {
      const SALT = mat(0xe6dcd6, 0, 0.8), CRUST = mat(0xc9b4ae, 0, 0.95);
      for (let i = 0; i < 12; i++) k.add(rock(0.14 + hash(i) * 0.16), i % 2 ? SALT : CRUST, [Math.sin(i * 2.4) * (0.35 + hash(i + 3) * 0.4), 0.05, Math.cos(i * 2.4) * (0.35 + hash(i + 7) * 0.45)], [i, i * 2, 0], [1, 0.7, 1], true);
      k.add(tube([[-0.16, 0, -0.55], [-0.15, 0.48, -0.16], [-0.12, 0.9, -0.12]], [0.1, 0.12, 0.15], 8), SALT, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(tube([[0.16, 0, 0.34], [0.17, 0.5, 0.3], [0.12, 0.9, -0.1]], [0.1, 0.12, 0.15], 8), SALT, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(tube([[0, 0.82, -0.14], [0, 1.15, 0.12], [0, 1.48, 0.42]], [0.24, 0.29, 0.22], 10), SALT, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(ball(1, 14, 11), SALT, [0, 1.6, 0.62], [0.5, 0, 0], [0.15, 0.19, 0.17], true);
      k.add(cyl(0.12, 0.29, 0.13, 12), CRUST, [0, 1.75, 0.6], [0.5, 0, 0]);
      for (const s of [-1, 1]) k.add(tube([[s * 0.27, 1.42, 0.36], [s * 0.34, 1.12, 0.5], [s * 0.1, 1.22, 0.72]], [0.09, 0.08, 0.06], 8), SALT, [0, 0, 0], [0, 0, 0], 1, true);
      k.add(tube([[0.06, 1.18, 0.76], [0.2, 1.52, 0.3], [0.05, 1.1, -0.35], [0, 0.35, -1.2], [0.05, 0.05, -1.7]], [0.03, 0.035, 0.035, 0.03, 0.03], 6), ROPE);
      k.add(ball(0.045), LIT, [0.1, 1.22, 0.74]);
    },
  },
  handlamp: { // đèn xách tay đặt trên tảng đá, chờ người cầm đi
    color: 0xffb45a, halo: 0.9,
    make(k) { k.add(rock(0.42), STONE, [0, 0.16, 0], [0.4, 0.8, 0], [1.2, 0.8, 1.1], true); pebbles(k, 5, 0.6); lampShape(k, 0.52, 1.25); },
  },
  sack: {
    color: 0xffe0a8, halo: 0.8,
    make(k) { sackShape(k, 0, 0, 0, 0.1); sackShape(k, 0.55, 0, 0.3, 1.2); sackShape(k, 0.2, 0.52, 0.12, 2.2); k.add(ball(0.05), LIT, [0.2, 1.2, 0.12]); },
  },
  valve: { // bánh cống: trụ đá, vô lăng sắt quay theo mức mở
    color: 0x7fd8e8, halo: 1.3,
    make(k) {
      slab(k, 1.5, 1.2); k.add(box(0.95, 0.5, 0.62), STONE, [0, 0.37, -0.1], [0, 0, 0], 1, true);
      k.add(box(0.6, 0.8, 0.4), DARK, [0, 0.95, -0.14], [0, 0, 0], 1, true);
      for (const s of [-1, 1]) { k.add(cyl(0.12, 0.12, 1.5, 10), RUST, [s * 0.62, 0.75, -0.3], [0, 0, 0], 1, true); k.add(ring(0.14, 0.04, 14), IRON, [s * 0.62, 0.5, -0.3], FLAT); k.add(ring(0.14, 0.04, 14), IRON, [s * 0.62, 1.2, -0.3], FLAT); }
      k.add(tube([[-0.62, 1.5, -0.3], [0, 1.62, -0.3], [0.62, 1.5, -0.3]], [0.12, 0.12, 0.12], 8), RUST);
    },
    move: {
      at: [0, 1.05, 0.12],
      make(k) { k.add(ring(0.52, 0.055, 26), BRASS, [0, 0, 0.12]); for (let i = 0; i < 3; i++) k.add(cyl(0.03, 0.03, 1.0, 6), IRON, [0, 0, 0.12], [0, 0, i * 1.047]); k.add(ball(0.11), IRON, [0, 0, 0.14]); k.add(cyl(0.06, 0.06, 0.3, 8), IRON, [0, 0, 0], FLAT); k.add(ball(0.06), LIT, [0, 0.52, 0.14]); },
      pose(m, k) { m.rotation.z = -k * 7.5; },
    },
  },
  forge: { // lò đỏ, giữa miệng lò là cái khuôn ngực đang nung
    color: 0xff7a2a, halo: 1.5,
    make(k) {
      const HOT = mat(0x2a0d04, 0, 0.5, 1);
      for (let i = 0; i < 11; i++) { const a = 0.6 + i * 0.5; k.add(box(0.62, 0.7, 0.42), i % 3 ? DARK : STONE, [Math.sin(a) * 1.15, 0.35, Math.cos(a) * 1.15], [0, a, 0], [1, 0.9 + hash(i) * 0.35, 1], true); }
      k.add(cyl(0.98, 1.05, 0.12, 18), PIT, [0, 0.3, 0]);
      for (let i = 0; i < 20; i++) { const a = i * 2.4, l = Math.sqrt(i / 20) * 0.88; k.add(rock(0.12 + hash(i) * 0.07), i % 3 ? HOT : LIT, [Math.sin(a) * l, 0.38, Math.cos(a) * l], [i, i * 2, 0]); }
      k.add(surf(10, 10, (u, v) => { const x = u * 2 - 1, y = v * 2 - 1; return [x * 0.52 * (1 - Math.max(0, -y) * 0.28), 0.62 + y * 0.42, 0.24 * Math.sqrt(Math.max(0, 1 - x * x)) - 0.1, 0.05]; }, true), IRON, [0, 0.35, -0.1], [-0.25, 0, 0]);
      for (const y of [0.85, 1.02, 1.18]) k.add(box(0.5, 0.035, 0.03), LIT, [0, y, 0.12 - (y - 0.85) * 0.25], [-0.25, 0, 0]);
      k.add(box(0.5, 1.7, 0.5), DARK, [-0.95, 0.85, -0.95], [0, 0.78, 0], 1, true); k.add(cyl(0.16, 0.26, 0.8, 8), RUST, [-0.95, 2.0, -0.95], [0, 0, 0], 1, true);
    },
  },
  stall: { // sạp dựng vội: vải dầu căng trên bốn cọc, hàng bày trên hai cái hòm úp
    color: 0xffb86a, halo: 1.7,
    make(k) {
      const CLOTH = mat(0x6a3a34, 0, 0.95), PATCH = mat(0x4a5648, 0, 0.95);
      for (const [x, z, h] of [[-1.1, -0.6, 2.1], [1.1, -0.6, 2.1], [-1.1, 0.7, 1.65], [1.1, 0.7, 1.65]]) k.add(cyl(0.045, 0.06, h, 6), WOOD, [x, h / 2, z], [0, 0, x * 0.03], 1, true);
      k.add(surf(14, 8, (u, v) => [(u - 0.5) * 2.6, 2.12 - v * 0.48 - 0.16 * Math.sin(u * Math.PI) * (0.4 + 0.6 * Math.sin(v * Math.PI)), -0.72 + v * 1.62], true), CLOTH);
      k.add(box(0.5, 0.02, 0.42), PATCH, [-0.45, 1.79, 0.1], [0.3, 0.2, 0]);
      for (const s of [-1, 1]) k.add(box(0.95, 0.62, 0.7), PLANK, [s * 0.5, 0.31, 0.1], [0, s * 0.06, 0], 1, true);
      k.add(box(2.2, 0.03, 0.85), LINEN, [0, 0.65, 0.12]);
      for (let i = 0; i < 4; i++) { k.add(cyl(0.07, 0.09, 0.2, 9), mat(0x7a1a16, 0.1, 0.25), [-0.85 + i * 0.2, 0.77, 0.05 + (i % 2) * 0.2]); k.add(cyl(0.03, 0.03, 0.08, 7), BONE, [-0.85 + i * 0.2, 0.9, 0.05 + (i % 2) * 0.2]); }
      for (let i = 0; i < 7; i++) k.add(ring(0.055, 0.018, 12), i % 3 ? COIN : LIT, [0.2 + (i % 4) * 0.17, 0.69, 0.05 + Math.floor(i / 4) * 0.2], FLAT);
      k.add(ball(1, 10, 7), LEATHER, [0.85, 0.74, 0.3], [0, 0, 0], [0.16, 0.12, 0.13]);
      lampShape(k, 1.32, 1, 0.9, 0.75);
    },
  },
  nameplate: {
    color: 0xd8e8ff, halo: 1.1,
    make(k) {
      pebbles(k, 6, 0.6, PALE);
      for (const s of [-1, 1]) k.add(cyl(0.05, 0.065, 1.35, 7), WOOD, [s * 0.62, 0.62, 0], [0, 0, s * 0.03], 1, true);
      k.add(box(1.5, 0.58, 0.08), PLANK, [0, 1.02, 0.05], [-0.12, 0, 0.02], 1, true);
      k.add(box(1.6, 0.07, 0.12), DARKWOOD, [0, 1.33, 0.03], [-0.12, 0, 0.02], 1, true); k.add(box(1.6, 0.07, 0.12), DARKWOOD, [0, 0.72, 0.08], [-0.12, 0, 0.02], 1, true);
      for (const [y, w] of [[1.14, 1], [0.93, 0.72]]) for (let x = -w / 2, i = 0; x < w / 2; i++) { const l = 0.07 + hash(i + y * 10) * 0.13; k.add(box(l, 0.055, 0.02), LIT, [x + l / 2, y, 0.1 + (1.02 - y) * 0.12], [-0.12, 0, 0]); x += l + 0.045; }
      k.add(tube([[-0.62, 1.3, 0.05], [-0.7, 1.05, 0.12], [-0.6, 0.86, 0.14]], [0.02, 0.02, 0.012], 5), ROPE);
    },
  },
};

const shapes = new Map(); // mỗi hình chỉ dựng một lần cho cả phiên
const shape = (name, part, make) => { const id = `${name}:${part}`; if (!shapes.has(id)) shapes.set(id, build(make)); return shapes.get(id); };
const SNOWFIELD = new THREE.PlaneGeometry(6, 6).rotateX(-HALF);
const RING = new THREE.RingGeometry(1.32, 1.5, 56).rotateX(-HALF);
const BEAM = new THREE.CylinderGeometry(0.16, 2.6, 15, 18, 1, true).translate(0, -7.5, 0).rotateX(-HALF); // từ ngọn đèn đi về +Z

class DeedProp extends Relic {
  constructor(game, record, thing) {
    const id = Object.hasOwn(DEED_PROPS, thing.prop) ? thing.prop : 'crate', def = DEED_PROPS[id];
    super(game, record.group, { x: toCell(thing.x), z: toCell(thing.z) }, def.color, { kind: 'deed', name: thing.name, use: () => this.thing.use() });
    Object.assign(this, { def, thing, k: 0 });
    this.body = solid(shape(id, 'body', def.make), this.mat, this.root);
    if (def.size) this.body.scale.setScalar(def.size);
    if (def.snow) {
      const snow = new THREE.Mesh(SNOWFIELD, fxMaterial({ uSeed: { value: thing.x * 1.7 + thing.z } }, 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
        'uniform float uSeed; varying vec2 vP; void main(){ float n = fbm(vP*1.5+uSeed), m = fbm(vP*6.+uSeed*2.), a = smoothstep(1., .72, length(vP*vec2(.52,.42))+(n-.5)*1.1+(m-.5)*.3)*(.72+.28*m); vec3 c = mix(vec3(.13,.17,.24), vec3(.36,.42,.52), smoothstep(.25,.7,m*.6+n*.4)); gl_FragColor = vec4(c*a, a); }'));
      snow.position.y = 0.015; // dưới hố chân, trên mặt đất
      this.root.add(snow);
    }
    if (def.move) {
      this.part = solid(shape(id, 'part', def.move.make), this.mat, this.root);
      this.part.position.set(...def.move.at);
    }
    this.halo.position.y = Math.max(1.3, def.halo); // thấp hơn thì mép quầng cắm xuống đất, hiện thành vạch ngang
    this.uRing = { uK: { value: 0 }, uColor: { value: new THREE.Color(def.color) } };
    this.ring = new THREE.Mesh(RING, fxMaterial(this.uRing, 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      'uniform float uK; uniform vec3 uColor; varying vec2 vP; void main(){ float a = atan(vP.x, vP.y)/6.2832+.5; gl_FragColor = vec4(uColor*(step(a, uK)*1.5+.16), .3); }'));
    this.ring.position.y = 0.06;
    this.ring.visible = false;
    this.root.add(this.ring);
    if (id === 'beacon') {
      this.uBeam = { uPower: { value: 0 }, uColor: { value: new THREE.Color(def.color) } };
      this.beam = new THREE.Mesh(BEAM, fxMaterial(this.uBeam, 'varying float vL; varying vec3 vN, vV; void main(){ vL = position.z/15.; vec4 p = modelViewMatrix*vec4(position, 1.); vN = normalMatrix*normal; vV = -p.xyz; gl_Position = projectionMatrix*p; }',
        'uniform float uPower; uniform vec3 uColor; varying float vL; varying vec3 vN, vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uColor*uPower*f*f*pow(1.-clamp(vL, 0., 1.), 1.6)*.55, 0.); }'));
      this.beam.position.set(0, def.move.at[1], 0);
      this.root.add(this.beam);
    }
    if (thing.rope && id === 'mooring') { // dây chĩa ra chỗ không đi được gần nhất, tức là mặt nước
      const { map } = record, off = (a) => { let l = 1; while (l < 12 && canStand(map, thing.x + Math.sin(a) * l, thing.z + Math.cos(a) * l, 0.2)) l++; return l; };
      const ways = Array.from({ length: 16 }, (_, i) => (i / 16) * Math.PI * 2);
      this.part.rotation.order = 'YXZ';
      this.part.rotation.y = ways.reduce((a, b) => (off(b) < off(a) ? b : a)) - this.root.rotation.y;
    }
    this.snap = true;
  }

  get used() { return !['on', 'wait'].includes(this.thing.state); } // 'wait': chưa tới lượt, còn tối
  get active() { const { job, i, state, say } = this.thing; return state === 'on' ? this.game.deeds.ready(job, i) : Boolean(say) && !this.game.deeds.held; }

  update(dt, near) {
    this.target.name = this.thing.name;
    this.target.verb = this.thing.verb?.();
    const { def, thing: { job, i, state }, game: { deeds, player: p, running } } = this, { held } = deeds, holding = state === 'on' && job?.run.hold?.i === i, guarding = held?.prop && held.job === job && state === 'on';
    const tight = this.thing.rope?.(), goal = tight ?? this.thing.fill?.() ?? Number(this.used || Boolean(def.lamp && guarding));
    this.k = this.snap ? goal : this.k + (goal - this.k) * (1 - Math.exp(-dt * 5));
    this.snap = false;
    this.glow(dt, def.lamp && this.thing.fill ? this.k > 0.5 : def.lamp ? !['on', 'wait'].includes(state) || guarding || this.active : state === 'on' || Boolean(this.thing.say) || (state === 'kept' && this.thing.prop === 'forge'), holding || guarding || near === this.target);
    this.aura.scale.multiplyScalar(def.wide ?? 0.62); // vật nhỏ: vòng sáng chỉ được viền quanh, không được át hình
    if (def.bare) this.aura.visible = false; // vòng phép trên đất phủ đúng lên dấu
    this.halo.scale.setScalar(def.wide ? 1 : 0.6);
    this.halo.visible &&= !def.bare && !(def.take && this.used) && !this.thing.say && !this.game.ui.hasModal; // vật nằm sát đất, vật để đọc lại, hay đang xem cảnh: có quầng thì hình và chữ chìm mất
    if (def.spray && this.k < 0.6 && running && Math.hypot(p.x - this.target.x, p.z - this.target.z) < 26 && Math.random() < dt * 40) this.game.particles.emit({ x: this.target.x, y: 0.9, z: this.target.z + 0.3, count: 3, color: 0x9fe4f0, color2: 0x123844, radius: 0.35, spread: 0.45, dir: [0.4, 0.5, 1], speed: 5, gravity: 10, drag: 0.6, size: 0.2, life: 0.7 });
    this.root.visible = !(def.take && this.used && this.k > 0.97);
    if (def.take) this.body.scale.setScalar(1 - this.k * 0.98);
    def.move?.pose(this.part, this.k, this.time);
    this.ring.visible = holding || (tight !== undefined && held?.ropes !== undefined);
    const hold = holding ? job.run.hold : null; // đúng nhịp thì vòng vàng rực, đất động thì vòng đỏ
    if (hold && tight === undefined) this.uRing.uColor.value.set(hold.open ? 0xffc23a : hold.noise > 0.65 ? 0xff5a3c : def.color).multiplyScalar(hold.open ? 2.6 : hold.beat ? 0.6 : 1);
    this.ring.scale.setScalar(hold?.beat ? 1 + (1 - hold.k) * 0.9 : 1); // vòng rộng khép dần vào vật, vàng lên là lúc bấm
    if (tight !== undefined) this.uRing.uColor.value.set(!holding && tight < 0.35 ? 0xff5a3c : def.color);
    if (this.ring.visible) this.uRing.uK.value = holding ? job.run.hold.k : tight;
    if (this.beam) {
      this.beam.rotation.y = this.time * 0.7;
      this.beam.rotation.x = 0.13;
      this.uBeam.uPower.value = this.k;
      this.beam.visible = this.k > 0.02 && (!running || Math.hypot(p.x - this.target.x, p.z - this.target.z) < 40);
    }
  }
}

// Vật đang mang trên người: đèn lơ lửng bên vai với quầng sáng dưới chân, bao trên lưng, thuyền trượt sau lưng.
const POOL = new THREE.PlaneGeometry(12, 12).rotateX(-HALF);
const CARRIED = { lamp: (k) => { k.add(tube([[0, -1.5, -0.1], [0, 0.6, -0.12], [0, 1.02, 0.1], [0, 1.0, 0.4]], [0.045, 0.04, 0.035, 0.03], 6), WOOD); lampShape(k, -0.02, 1.7, 0, 0.42); }, sack: (k) => sackShape(k, 0, 0, 0, 0), boat: (k) => { DEED_PROPS.wreckage.make(k); k.add(tube([[-0.9, 0.5, 0], [-1.7, 0.62, 0], [-2.5, 1.1, 0]], [0.035, 0.035, 0.035], 6), ROPE); } };
class Burden {
  constructor(game, group, held) {
    Object.assign(this, { game, held, time: 0, k: 1 });
    this.root = new THREE.Group();
    group.add(this.root);
    this.mat = makeMaterial(0xffb45a);
    this.body = solid(shape(held.bear, 'carried', CARRIED[held.bear]), this.mat, this.root);
    if (held.bear !== 'lamp') return;
    this.u = { uTime: { value: 0 }, uK: { value: 1 } }; // quầng đèn trên đất: sáng ấm, mép run theo ngọn lửa, đèn tắt thì tối hẳn
    this.glow = new THREE.Mesh(POOL, fxMaterial(this.u, 'varying vec2 vP; void main(){ vP = position.xz/6.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      'uniform float uTime, uK; varying vec2 vP; void main(){ float r = length(vP)*(1.+.05*sin(uTime*11.)+.12*(fbm(vP*4.+uTime*.6)-.5)), l = pow(max(0., 1.-r), 1.7); gl_FragColor = vec4(vec3(1., .56, .2)*l*.85*uK, 0.); }'));
    this.glow.position.y = 0.09;
    this.root.add(this.glow);
  }

  update(dt) {
    const { held: h, game: { player: p }, body, root } = this, { u } = this.mat.userData;
    this.time += dt;
    this.k += ((h.out ? h.hp / 250 : 1) - this.k) * (1 - Math.exp(-dt * 9));
    u.uTime.value = this.time;
    u.uGlow.value = this.k * (0.92 + Math.sin(this.time * 13) * 0.08);
    root.visible = !h.down;
    if (h.bear === 'boat') { root.position.set(h.tail.x, 0, h.tail.z); root.rotation.y = h.tail.yaw + HALF; return; }
    root.position.set(p.x, 0, p.z);
    if (this.glow) { this.u.uTime.value = this.time; this.u.uK.value = this.k; body.position.set(Math.sin(p.yaw + 1.2) * 0.7, 1.5 + Math.sin(this.time * 2.4) * 0.04, Math.cos(p.yaw + 1.2) * 0.7); body.rotation.set(0.12, p.yaw, Math.sin(this.time * 3.1) * 0.05, 'YXZ'); }
    else { body.position.set(-Math.sin(p.yaw) * 0.42, 1.05, -Math.cos(p.yaw) * 0.42); body.rotation.set(0.35, p.yaw, 0, 'YXZ'); }
  }

  drop() { this.root.removeFromParent(); this.mat.dispose(); this.glow?.material.dispose(); }
}

// Giọt sáp hay nét phấn trên đất: chấm đã qua thì mờ, chấm kế thì to và rực, lệch nét thì ngả đỏ.
const DOT = new THREE.PlaneGeometry(1.5, 1.5).rotateX(-HALF);
class Trace {
  constructor(group, held) {
    const { pts } = held.trace;
    this.held = held;
    this.u = { uAt: { value: -1 }, uTime: { value: 0 }, uBad: { value: 0 }, uGain: { value: held.job.steps[held.job.at].path ? 1.25 : 1.5 }, uColor: { value: new THREE.Color(held.job.steps[held.job.at].path ? 0xffc46a : 0xffd8e4) } };
    this.geo = DOT.clone();
    this.geo.setAttribute('aI', new THREE.InstancedBufferAttribute(Float32Array.from(pts, (_, i) => i), 1));
    this.mesh = new THREE.InstancedMesh(this.geo, fxMaterial(this.u, 'attribute float aI; varying vec2 vP; varying float vI; void main(){ vP = position.xz/.75; vI = aI; gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position, 1.); }',
      'uniform float uAt, uTime, uBad, uGain; uniform vec3 uColor; varying vec2 vP; varying float vI; void main(){ float d = vI-uAt, next = smoothstep(1.5, .5, abs(d-1.)), n = fbm(vP*3.+vI*5.7), r = length(vP)+(n-.5)*.35; float core = smoothstep(.3+next*.16, .1, r), rim = next*smoothstep(.12, .0, abs(length(vP)-.55-.2*sin(uTime*5.)*.5)); float p = (d < .5 ? .28 : .75+next*1.1)*core+rim*.8+exp(-r*r*5.)*.18; vec3 c = mix(uColor, vec3(1., .25, .12), uBad); gl_FragColor = vec4(c*p*uGain, core*.5); }'), pts.length);
    const m = new THREE.Matrix4();
    pts.forEach((p, i) => this.mesh.setMatrixAt(i, m.makeTranslation(p.x, 0.07, p.z)));
    this.mesh.frustumCulled = false;
    group.add(this.mesh);
  }

  update(dt) { const { uAt, uTime, uBad } = this.u; uAt.value = this.held.trace.at; uTime.value += dt; uBad.value = Math.min(1, this.held.sink); }
  drop() { this.mesh.removeFromParent(); this.mesh.material.dispose(); this.geo.dispose(); this.mesh.dispose(); }
}

// Nước dâng quanh ba cọc buộc đò: đò càng vào gần thì nước càng cao và càng rộng.
const TIDE = 26, SHEET = new THREE.PlaneGeometry(TIDE * 2, TIDE * 2).rotateX(-HALF);
class Tide {
  constructor({ group }) {
    this.u = { uTime: { value: 0 }, uRise: { value: 0 } };
    this.mesh = new THREE.Mesh(SHEET, fxMaterial(this.u, 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', `uniform float uTime, uRise; varying vec2 vP;
      void main(){
        float r = length(vP), n = fbm(vP*.35+vec2(uTime*.12, -uTime*.2)), m = fbm(vP*1.1-vec2(uTime*.25, uTime*.1)), front = ${TIDE}.*(1.-uRise);
        float wet = smoothstep(front-2., front+2., r+(n-.5)*9.)*smoothstep(${TIDE}., ${TIDE - 7}., r), crest = exp(-abs(r+(n-.5)*9.-front)*1.1);
        vec3 col = vec3(.02,.1,.12)*(.5+n)+vec3(.4,.72,.7)*(pow(1.-abs(m*2.-1.), 9.)*.17+crest*.24);
        gl_FragColor = vec4(col*wet, .5*wet);
      }`));
    this.mesh.renderOrder = 1;
    group.add(this.mesh);
  }

  update(dt, held) {
    const on = held?.ropes, { uRise, uTime } = this.u;
    uTime.value += dt;
    uRise.value += ((on ? (held.drain ? 0.95 - held.pull * 0.6 : 0.35 + held.pull * 0.6) : 0) - uRise.value) * (1 - Math.exp(-dt * 0.9));
    this.mesh.visible = uRise.value > 0.02;
    if (on) this.mesh.position.set(held.x, 0, held.z);
    this.mesh.position.y = 0.05 + uRise.value * 0.22;
  }
}

/** Vật của các bước ở vùng đang dựng. Có mặt thứ nào do `game.deeds.things()` quyết, xếp lại khi `deeds.rev` đổi. */
export class DeedProps {
  constructor(game, record) { Object.assign(this, { game, record, list: new Map(), rev: -1 }); }

  get targets() { const out = []; for (const o of this.list.values()) if (o.active) out.push(o.target); return out; }

  update(dt, near) {
    const { game: g, list } = this, { deeds } = g;
    if (!deeds) return;
    if (this.rev !== deeds.rev && g.zones.current === this.record) {
      const first = this.rev < 0, now = deeds.things(), ids = new Set(now.map((o) => o.id));
      this.rev = deeds.rev;
      for (const [id, o] of list) if (!ids.has(id)) { o.root.removeFromParent(); o.mat.dispose(); list.delete(id); }
      for (const thing of now) {
        const o = list.get(thing.id);
        if (!o) { const made = new DeedProp(g, this.record, thing); list.set(thing.id, made); continue; }
        if (!first && o.thing.state === 'on' && thing.state === 'spent' && !o.def.bare) o.burst(); // chớp sáng phủ đúng lúc lời kể đang tả vật
        o.thing = thing;
      }
    }
    for (const o of list.values()) o.update(dt, near);
    const h = g.zones.current === this.record ? deeds.held : null;
    if (this.aid && this.aid.held !== h) { this.aid.drop(); this.aid = null; }
    if (h?.bear) this.aid ??= new Burden(g, this.record.group, h);
    if (h?.trace) this.aid ??= new Trace(this.record.group, h);
    this.aid?.update(dt);
    if (deeds.held?.ropes) this.tide ??= new Tide(this.record);
    this.tide?.update(dt, deeds.held);
  }
}
