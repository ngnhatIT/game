// Chi tiết dùng lại giữa các nhân vật. s = -1 bên phải, +1 bên trái.
import { mat, ball, box, cyl, tube } from './kit.js';

const SOCKET = mat(0x050406, 0, 1);

export function skull(k, m, glow, [x, y, z], r, { jaw = true, horns = 0 } = {}) {
  const at = (g, mm, px, py, pz, rot, sc, flat) => k.add(g, mm, [x + px * r, y + py * r, z + pz * r], rot, sc.map((v) => v * r), flat);
  at(ball(1, 12, 9), m, 0, 0.12, -0.05, [0, 0, 0], [0.86, 0.9, 1.05]);
  at(cyl(0.62, 0.4, 1, 7), m, 0, -0.62, 0.42, [0.1, 0, 0], [1, 0.62, 0.85], true);
  if (jaw) at(cyl(0.5, 0.3, 1, 6), m, 0, -1.12, 0.34, [0.28, 0, 0], [1, 0.3, 1.05], true);
  at(cyl(0.02, 0.15, 0.3, 3), SOCKET, 0, -0.42, 0.86, [0.2, 0, 0], [1, 1, 0.5]);
  for (let i = -2; i < 3; i++) at(box(1, 1, 1), m, i * 0.15, -0.95, 0.72 - Math.abs(i) * 0.06, [0, 0, 0], [0.11, 0.24, 0.1]);
  for (const s of [-1, 1]) {
    at(ball(1, 9, 7), SOCKET, s * 0.36, -0.06, 0.74, [0, 0, s * 0.35], [0.31, 0.25, 0.27]);
    at(ball(1, 7, 5), glow, s * 0.35, -0.08, 0.97, [0, 0, 0], [0.13, 0.12, 0.08]);
    // Gò mày xếch và gò má
    at(tube([[s * 0.08, 0.04, 0.98], [s * 0.42, 0.24, 0.9], [s * 0.8, 0.12, 0.5]], [0.05, 0.1, 0.06]), m, 0, 0, 0, [0, 0, 0], [1, 1, 1]);
    at(tube([[s * 0.2, -0.36, 0.88], [s * 0.6, -0.34, 0.72], [s * 0.82, -0.1, 0.2]], [0.06, 0.11, 0.06]), m, 0, 0, 0, [0, 0, 0], [1, 1, 1]);
    if (horns) k.add(tube([[0.6, 0.5, 0], [1.3, 0.9, -0.1], [1.5, 1.7, 0.2]], [0.22, 0.17, 0.01]), m, [x, y, z], [0, 0, 0], [s * r * horns, r * horns, r * horns]);
  }
}

// Lồng ngực: các cặp sườn ôm từ xương ức ra lưng; open > 0 bẻ hở giữa ngực.
export function ribs(k, m, { n = 5, y0 = 0.12, y1 = 0.44, w = 0.2, d = 0.19, r = 0.017, open = 0 } = {}) {
  if (!open) k.add(tube([[0, y0 - 0.02, d], [0, (y0 + y1) / 2, d + 0.025], [0, y1 + 0.03, d - 0.01]], [r * 0.9, r * 1.5, r * 1.8]), m);
  for (let i = 0; i < n; i++) {
    const v = i / (n - 1), y = y0 + (y1 - y0) * v, q = 0.8 + 0.25 * Math.sin(v * 2.6);
    const pts = [[open * (1 - 0.4 * Math.sin(v * 3)), y - open * 0.5, d + 0.01], [w * 0.62 * q, y - 0.025, d * 0.92], [w * 1.06 * q, y + 0.02, d * 0.2], [w * 0.85 * q, y + 0.06, -d * 0.65], [0, y + 0.07, -d * 0.95]];
    for (const s of [-1, 1]) k.add(tube(pts, [r, r * 1.15, r, r * 0.8, r * 0.6], 6, 10), m, [0, 0, 0], [0, 0, 0], [s, 1, 1]);
  }
}

export function spike(k, m, from, mid, to, r, s = 1) {
  k.add(tube([from, mid, to], [r, r * 0.65, 0.002], 6, 6), m, [0, 0, 0], [0, 0, 0], [s, 1, 1]);
}

export function boot(k, m, s, x, { y = 0, size = 1, sole = m } = {}) {
  k.add(ball(1, 10, 7), m, [s * x, y + 0.05 * size, 0.06 * size], [0, 0, 0], [0.065 * size, 0.06 * size, 0.14 * size]);
  k.add(box(0.12, 0.03, 0.27), sole, [s * x, y + 0.015, 0.06 * size], [0, 0, 0], size, true);
}

export function fist(k, m, y, r = 0.05) {
  k.add(ball(1, 9, 7), m, [0, y, 0], [0, 0, 0], [r * 0.85, r * 1.15, r]);
  for (let i = 0; i < 4; i++) {
    k.add(tube([[0, 0.25, 0.8], [0, -0.35, 1.25], [0, -0.95, 0.75]], [0.27, 0.27, 0.2], 5, 4), m, [(i - 1.5) * r * 0.42, y, 0], [0, 0, 0], r);
  }
}

// Chữ rune: vài nét thanh phát sáng ghép ngẫu nhiên theo hạt giống.
export function rune(k, m, [x, y, z], h, seed, ry = 0) {
  const w = h * 0.13;
  k.add(box(w, h, 0.012), m, [x, y, z], [0, ry, 0]);
  const c = Math.cos(ry), sn = -Math.sin(ry);
  for (let i = 0; i < 2; i++) {
    const a = ((seed * (i + 1) * 7) % 5) / 5, d = (seed + i) % 2 ? 1 : -1, o = d * h * 0.17;
    k.add(box(w, h * 0.5, 0.012), m, [x + o * c, y + h * (a - 0.35), z + o * sn], [0, ry, d * 0.9]);
  }
}

export function belt(k, leather, metal, y, rx, rz, h = 0.07) {
  k.add(cyl(1, 1.03, h, 20), leather, [0, y, 0], [0, 0, 0], [rx, 1, rz]);
  k.add(box(0.11, h * 1.3, 0.03), metal, [0, y, rz + 0.005], [0, 0, 0], 1, true);
  for (const s of [-1, 1]) k.add(box(0.07, h * 1.7, 0.08), leather, [s * rx * 0.8, y - 0.03, rz * 0.62], [0, s * 0.7, 0], 1, true);
}
