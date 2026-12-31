// Tấm hải đồ: nét mực và màu loang vẽ bằng SVG, sinh thành chuỗi rồi nạp như ảnh nên mở ra rồi thì không tốn gì mỗi khung hình.
// Tranh nhỏ của mỗi vùng vẽ quanh (0,0) là chân giữa, cao chừng 100, sáng từ góc trên bên trái nên gạch bóng nằm bên phải.
import { REGIONS } from '../world/regions.js';

export const W = 1240, H = 900;
const INK = '#2b1a10', PAPER = '#cfae78', SEA = '#8f9f86';

/**
 * Chỗ của từng vùng: chân tranh (x, y), nửa bề ngang `r` và chiều cao `h` của tranh, `s` tỉ lệ vẽ.
 * `side`: nhãn nằm bên phải tranh thay vì ở dưới. `name`: tên gọn cho nhãn khi tên đầy đủ quá dài.
 */
export const PLACES = {
  town: { x: 640, y: 630, r: 86, h: 118 },
  crypt1: { x: 640, y: 722, r: 66, h: 50, side: true, name: 'Hầm Mộ, tầng 1' },
  crypt2: { x: 640, y: 784, r: 66, h: 50, side: true, name: 'Hầm Mộ, tầng 2' },
  crypt3: { x: 640, y: 846, r: 66, h: 50, side: true, name: 'Hầm Mộ, tầng 3' },
  rift: { x: 866, y: 642, r: 44, h: 96 },
  wild: { x: 425, y: 672, r: 84, h: 88 },
  den: { x: 330, y: 806, r: 50, h: 62, s: 0.9 },
  swamp: { x: 205, y: 590, r: 82, h: 92 },
  sunken: { x: 150, y: 742, r: 50, h: 76, s: 0.9 },
  ash: { x: 322, y: 430, r: 84, h: 100 },
  foundry: { x: 121, y: 402, r: 50, h: 76, s: 0.9 },
  abbey: { x: 525, y: 462, r: 80, h: 102 },
  ossuary: { x: 700, y: 462, r: 46, h: 66, s: 0.9 },
  frost: { x: 838, y: 398, r: 88, h: 124 },
  icehall: { x: 985, y: 440, r: 48, h: 66, s: 0.9 },
  salt: { x: 938, y: 196, r: 88, h: 104 },
  harbor: { x: 588, y: 206, r: 86, h: 100 },
  wreck: { x: 767, y: 112, r: 50, h: 58, s: 0.9 },
  coral: { x: 400, y: 200, r: 80, h: 96 },
  ferry: { x: 190, y: 196, r: 78, h: 96 },
  mill: { x: 396, y: 552, r: 52, h: 84, s: 0.9 },
  mine: { x: 1080, y: 132, r: 46, h: 64, s: 0.9, name: 'Mỏ Số Bốn' },
  bridal: { x: 290, y: 98, r: 46, h: 58, s: 0.9, side: true },
};
/** Khung chữ của nhãn trên hải đồ, để test canh không nhãn nào đè nhau. Chữ 19 đơn vị, bề ngang ước từ số chữ. */
export function labelBox(id) {
  const p = PLACES[id], w = (p.name ?? REGIONS[id].name).length * 8.8 + 26, h = 26;
  return p.side ? { x: p.x + p.r + 4, y: p.y - p.h / 2 - h / 2, w, h } : { x: p.x - w / 2, y: p.y + 4, w, h };
}
export const pictureBox = (id) => { const p = PLACES[id]; return { x: p.x - p.r, y: p.y - p.h, w: p.r * 2, h: p.h }; };

const noise = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const n1 = (v) => Math.round(v * 10) / 10;
const g = (attrs, ...inner) => `<g ${attrs}>${inner.flat(9).join('')}</g>`;
const at = (x, y, s, ...inner) => g(`transform="translate(${n1(x)} ${n1(y)}) scale(${Array.isArray(s) ? s.join(' ') : s})"`, inner);
const ink = (d, w = 1.5, c = INK, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const fill = (d, c = INK, more = '') => `<path d="${d}" fill="${c}" ${more}/>`;
/** Hình đặc có viền: nền màu giấy để che thứ nằm sau. */
const solid = (d, c = '#d9bd8b', w = 1.6) => `<path d="${d}" fill="${c}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const wash = (x, y, rx, ry, c, o = 0.5, how = 'loang') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}" filter="url(#${how})"/>`;
const ball = (x, y, r, c = INK, more = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="${c}" ${more}/>`;
const many = (n, f) => Array.from({ length: n }, (_, i) => f(i));
/** Gạch bóng: `n` nét chéo trải đều từ (x0,y0) tới (x1,y1), mỗi nét dài (dx,dy). */
const hatch = (x0, y0, x1, y1, n, dx, dy, w = 0.9) => ink(many(n, (i) => { const t = n > 1 ? i / (n - 1) : 0; return `M${n1(x0 + (x1 - x0) * t)} ${n1(y0 + (y1 - y0) * t)}l${dx} ${dy}`; }).join(''), w, INK, 'opacity=".75"');
/** Đường cong mềm đi qua mọi điểm. */
function curve(pts, close = false) {
  const n = pts.length, p = (i) => (close ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  let d = `M${pts[0].join(' ')}`;
  for (let i = 0; i < n - (close ? 0 : 1); i++) {
    const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    d += `C${n1(b[0] + (c[0] - a[0]) / 6)} ${n1(b[1] + (c[1] - a[1]) / 6)} ${n1(c[0] - (e[0] - b[0]) / 6)} ${n1(c[1] - (e[1] - b[1]) / 6)} ${c.join(' ')}`;
  }
  return d + (close ? 'Z' : '');
}

const peak = (x, y, w, h, { snow = false, tone = '#c9ab78', seed = 3 } = {}) => {
  const r = noise(seed * 97 + 11), j = () => (r() - 0.5) * w * 0.07;
  const L = [[-0.5, 0], [-0.33, 0.33], [-0.24, 0.4], [-0.1, 0.82], [0, 1], [0.09, 0.78], [0.2, 0.52], [0.29, 0.42], [0.5, 0]].map(([a, b], i) => [n1(x + a * w + (i % 8 ? j() : 0)), n1(y - b * h)]);
  const top = L[4], ridge = `M${top.join(' ')}L${n1(x + w * 0.05)} ${n1(y - h * 0.7)}L${n1(x - w * 0.03)} ${n1(y - h * 0.5)}L${n1(x + w * 0.05)} ${n1(y - h * 0.26)}L${n1(x - w * 0.01)} ${n1(y - h * 0.06)}`;
  return [solid(`M${L.map((q) => q.join(' ')).join('L')}`, tone),
    snow ? fill(`M${L.slice(2, 7).map((q) => q.join(' ')).join('L')}L${n1(x + w * 0.1)} ${n1(y - h * 0.46)}L${n1(x + w * 0.02)} ${n1(y - h * 0.62)}L${n1(x - w * 0.06)} ${n1(y - h * 0.48)}Z`, '#eef0ea', 'opacity=".9"') : '',
    ink(ridge, 1.2), many(7, (i) => { const t = (i + 1) / 8; return ink(`M${n1(x + w * 0.46 * t)} ${n1(y - h * (1 - t) * (0.98 - 0.12 * Math.sin(t * 3)))}l${n1(-w * 0.1)} ${n1(h * 0.2 * (1 - t * 0.55))}`, 0.95); })];
};
const hump = (x, y, w, h) => [solid(`M${x - w / 2} ${y}C${x - w * 0.3} ${y - h * 1.1} ${x + w * 0.2} ${y - h * 1.25} ${x + w / 2} ${y}`, 'none', 1.3), hatch(x + w * 0.18, y - h * 0.72, x + w * 0.42, y - h * 0.18, 4, -w * 0.05, h * 0.3)];
const bare = (x, y, s, w = 2.4) => at(x, y, s, ink('M0 0C-2 -14 2 -22 -1 -36M-1 -20C-9 -26 -14 -28 -18 -38M-12 -30L-22 -31M0 -26C8 -32 12 -36 14 -46M9 -34L19 -36M-1 -36C-4 -42 -7 -46 -7 -53M-1 -36C3 -42 4 -48 8 -55', w / s * 0.62), ink('M0 0C-2 -14 2 -22 -1 -32', w / s));
const pine = (x, y, s) => at(x, y, s, solid('M0 -34L5 -24H2L8 -14H4L11 -3H-11L-4 -14H-8L-2 -24H-5Z', '#8f9b78', 1.4 / s), ink('M0 -3V3', 2 / s), hatch(3, -20, 6, -6, 3, -3, 4, 0.8 / s));
const oak = (x, y, s) => at(x, y, s, ink('M0 0V-9', 2.4 / s), solid('M-10 -9C-16 -12 -13 -20 -8 -20C-8 -28 4 -29 6 -23C13 -24 15 -14 10 -9Z', '#a59a62', 1.3 / s), hatch(4, -20, 10, -13, 3, -3, 5, 0.8 / s));
const tomb = (x, y, s = 1, tilt = 0) => `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${s})">${solid('M-6 0V-13A6 6 0 0 1 6 -13V0Z', '#c6b38e', 1.5)}${hatch(3, -13, 3, -4, 3, 2, 2)}</g>`;
const cross = (x, y, s = 1, tilt = 0) => `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${s})">${ink('M0 0V-20M-7 -14H7', 2.6)}</g>`;
const house = (x, y, w, h, roof = '#8a5f42') => [solid(`M${x} ${y}V${y - h}H${x + w}V${y}Z`, '#d8c096', 1.4), solid(`M${x - 2} ${y - h}L${x + w / 2} ${y - h - w * 0.62}L${x + w + 2} ${y - h}Z`, roof, 1.4), hatch(x + w * 0.6, y - h * 0.86, x + w * 0.6, y - 2, 3, w * 0.34, -1)];
const tower = (x, y, w, h, spire = 0, c = '#d0b688') => [solid(`M${x - w / 2} ${y}V${y - h}H${x + w / 2}V${y}Z`, c), spire ? solid(`M${x - w / 2 - 2} ${y - h}L${x} ${y - h - spire}L${x + w / 2 + 2} ${y - h}Z`, '#6d5644') : solid(`M${x - w / 2 - 2} ${y - h}V${y - h - 6}H${x - w / 6}V${y - h - 2.5}H${x + w / 6}V${y - h - 6}H${x + w / 2 + 2}V${y - h}Z`, c), hatch(x + w * 0.12, y - h + 4, x + w * 0.12, y - 4, Math.max(3, (h / 6) | 0), w * 0.34, 2.2), fill(`M${x - w * 0.16} ${y - h * 0.62}v-6a2 2 0 0 1 4 0v6Z`)];
const smoke = (x, y, s = 1, o = 0.8) => at(x, y, s, ink('M0 0C-5 -6 5 -10 1 -17C-4 -24 8 -26 6 -34C4 -42 14 -42 15 -50M4 -4C1 -10 10 -13 7 -20C4 -26 13 -28 13 -35', 1.5 / s, INK, `opacity="${o}"`));
const ripple = (x, y, w = 14) => ink(`M${x} ${y}q${w / 4} -3 ${w / 2} 0t${w / 2} 0`, 1.1);
const skull = (x, y, s = 1) => at(x, y, s, solid('M-6 -2C-9 -12 9 -12 6 -2L4 -1V3H-4V-1Z', '#e4d6b4', 1.2 / s), ball(-2.6, -4, 1.6), ball(2.6, -4, 1.6), ink('M-1.4 3V0.6M1.4 3V0.6', 0.8 / s));
const mast = (x, y, h, sail = false) => [ink(`M${x} ${y}V${y - h}M${x - h * 0.22} ${y - h * 0.72}H${x + h * 0.22}M${x - h * 0.15} ${y - h * 0.9}H${x + h * 0.15}`, 1.7), ink(`M${x} ${y - h}L${x - h * 0.3} ${y}M${x} ${y - h}L${x + h * 0.3} ${y}`, 0.7), sail ? solid(`M${x - h * 0.2} ${y - h * 0.7}H${x + h * 0.2}C${x + h * 0.14} ${y - h * 0.5} ${x + h * 0.2} ${y - h * 0.4} ${x + h * 0.17} ${y - h * 0.3}L${x + h * 0.04} ${y - h * 0.4}L${x - h * 0.06} ${y - h * 0.28}L${x - h * 0.18} ${y - h * 0.36}Z`, '#dccaa2', 1.2) : ''];

/** Khoang hầm cắt dọc: đất gạch quanh, vòm tối bên trong. */
const vault = (inner) => [fill('M-64 -1C-68 -20 -66 -44 -58 -50H58C67 -44 68 -18 63 0Z', '#5b4029'), solid('M-56 -5V-26C-56 -40 -44 -45 0 -45C44 -45 56 -40 56 -26V-5Z', '#1d120c', 1.8), many(9, (i) => ink(`M${-50 + i * 12.5} ${-46 - (i % 2)}l3 -5`, 1, '#2b1a10')), ink('M-56 -5H56', 1.4, '#8a6a45'), inner];
const BONE = '#dcc596';

/** Cối xay gió nhìn chếch: tháp loe chân, mũ chóp, bốn cánh có khung vải. `turn`: góc cánh. */
const windmill = (x, y, s, turn) => at(x, y, s, solid('M-11 0L-7 -40H7L11 0Z', '#d6c39a', 1.5 / s), hatch(3, -37, 6, -4, 8, 4, 2, 0.9 / s), fill('M-3 0V-8A3 3 0 0 1 3 -8V0Z'), solid('M-9 -40L0 -54L9 -40Z', '#7d5338', 1.4 / s),
  `<g transform="translate(-1 -43) rotate(${turn})">${many(4, (i) => `<g transform="rotate(${i * 90})">${solid('M1 -6H8V-31H1Z', '#e6d3a6', 1.1 / s)}${ink('M0 0V-33M1 -14H8M1 -22H8', 1.2 / s)}</g>`).join('')}</g>`, ball(-1, -43, 2));
const PICTURES = {
  mill: () => { const r = noise(61); return [wash(0, -12, 58, 26, '#c69a3c', 0.75), hump(-14, -14, 74, 20), hump(26, -10, 60, 16),
    windmill(-22, -20, 0.62, 12), windmill(12, -14, 1.05, 31),
    many(26, (i) => { const x = -54 + (i % 13) * 9 + r() * 4, y = (i < 13 ? -5 : 5) + r() * 4; return ink(`M${n1(x)} ${n1(y)}v-9m0 2l-2.5 -3m2.5 3l2.5 -3`, 1.1, '#6d4a16'); }),
    solid('M-50 0C-50 -14 -30 -14 -30 0Z', '#d2a955', 1.4), hatch(-40, -9, -34, -3, 3, 4, 3), // đụn rơm
    ink('M42 6V-16M34 -11H50', 2.2), ball(42, -19, 3.2, '#d2a955'), ink('M37 -22H47', 1.8)]; }, // bù nhìn
  town: () => [wash(0, -30, 88, 34, '#a9773f', 0.45),
    tower(-22, -30, 14, 54, 26), house(-60, -28, 22, 14), house(34, -30, 24, 18, '#7a5a44'), house(4, -34, 20, 20), house(-46, -22, 24, 14, '#75503a'), house(20, -20, 20, 14), house(52, -22, 18, 11),
    tower(6, -30, 11, 34, 16), smoke(47, -56, 0.72),
    // tường thành trước, cổng giữa
    solid(`M-84 0C-86 -10 -84 -20 -82 -27${many(17, (i) => `h5v${i % 2 ? 5 : -5}`).join('')}h5L84 0C40 9 -40 9 -84 0Z`, '#cbb083', 1.8),
    ink('M-80 -14C-40 -8 40 -8 80 -14M-60 -10V-3M-44 -19V-10M-30 -8V2M30 -8V2M44 -19V-10M62 -10V-3', 0.9), hatch(48, -20, 78, -20, 8, -3, 12),
    tower(-80, 1, 17, 38), tower(80, 1, 17, 38), tower(-17, 6, 13, 36), tower(17, 6, 13, 36),
    fill('M-9 7V-12A9 9 0 0 1 9 -12V7Z'), ink('M-5 6V-17M0 6V-20M5 6V-17M-9 -4H9M-9 -11H9', 0.8, '#b08a58'), ink('M-17 -38V-52L-5 -48L-17 -44', 1.2)],
  crypt1: () => vault([many(4, (i) => { const x = -42 + i * 19; return [ink(`M${x} -14v-14h13v14Z`, 1, '#8a6a45'), ink(`M${x + 2} -16h9`, 2.4, BONE), ball(x + 3, -19, 1.8, BONE)]; }), ink('M36 -44V-38H42V-32H48V-26H54M36 -5V-12', 1.4, '#a88456'), ball(42, -14, 2.2, '#ffc46a'), ball(42, -14, 7, '#ffb050', 'opacity=".28"')]),
  crypt2: () => vault([many(3, (i) => { const x = -36 + i * 36; return [ink(`M${x - 4} -5V-40M${x + 4} -5V-40M${x - 7} -5H${x + 7}M${x - 7} -39H${x + 7}`, 1.3, '#a88456'), at(x, -23, 0.62, skull(0, 0))]; }), ink('M-24 -43c3 4 -3 6 0 10s-3 6 0 10M-14 -44c3 4 -3 6 0 10M14 -44c3 4 -3 6 0 10s-3 5 0 8M24 -43c3 4 -3 6 0 10', 1.4, '#8f7a5c'), at(18, -5, 0.8, skull(0, -3))]),
  crypt3: () => vault([ball(0, -20, 24, '#c25a1e', 'opacity=".4"'), fill('M-13 -5V-34L-9 -42L-6 -34H6L9 -42L13 -34V-5Z', '#6b4a2c'), fill('M-8 -5C-9 -16 -8 -24 -4 -27C-6 -34 6 -34 4 -27C8 -24 9 -16 8 -5Z', '#120a06'), ink('M-5 -31L-6 -37L-2 -33L0 -38L2 -33L6 -37L5 -31Z', 1, '#e8b45a'), ink('M-19 -5H19M-24 -2H24', 1.4, '#a88456'), many(4, (i) => { const x = [-46, -32, 32, 46][i]; return [ink(`M${x} -5V-13`, 1.6, BONE), ball(x, -16, 2, '#ffc46a')]; })]),
  rift: () => [wash(0, -46, 46, 52, '#6d3fae', 0.75), fill('M4 -94L-9 -66L2 -56L-13 -30L-3 -24L-9 2L14 -30L5 -38L17 -62L6 -68Z', '#1a0b2c'), ink('M4 -94L-9 -66L2 -56L-13 -30L-3 -24L-9 2L14 -30L5 -38L17 -62L6 -68Z', 2, '#c79bff'), fill('M3 -74L0 -62L8 -58L-2 -34L4 -30L-3 -12L7 -32L1 -38L10 -58L4 -64Z', '#e9d4ff', 'opacity=".85"'),
    ink('M17 -62L30 -68M-9 -66L-24 -74M14 -30L28 -26M-13 -30L-27 -24M-3 -24L-16 -8M6 -68L18 -84', 1.4, '#3c1c63'), many(7, (i) => solid(`M${[-34, 28, -28, 34, -20, 24, 36][i]} ${[-46, -46, -62, -8, -90, -92, -58][i]}l5 -4 5 3 -2 6 -6 1Z`, '#7d6a8c', 1.1))],
  wild: () => [wash(0, -14, 86, 30, '#7f7a45', 0.5), hump(-46, -14, 70, 24), hump(28, -18, 90, 26), hump(-2, 0, 80, 18), bare(-52, -14, 1.15, 2.8), bare(56, -8, 1.3, 3), bare(8, -30, 0.8, 2.2),
    tomb(-26, -2, 1.05, -6), cross(-10, 2, 1.05, 5), tomb(8, 0, 0.9, 7), cross(24, -4, 0.9, -8), tomb(38, 5, 0.85, -4), ink('M-76 6l5 -14M-68 7l1 -15M-60 7l4 -14M-78 -1L-56 -2', 2), ink('M20 -66q4 -5 7 0q4 -5 7 0M36 -76q3 -4 5 0q3 -4 5 0', 1.4)],
  den: () => [wash(0, -20, 54, 28, '#6b5a3c', 0.6), solid('M-54 2C-50 -22 -40 -34 -28 -40L-18 -56L-2 -52L10 -62L24 -48L38 -36L54 2Z', '#b2946a'), hatch(22, -46, 48, -8, 8, -7, 12), ink('M-28 -40L-22 -28M10 -62L6 -52L14 -44', 1.1), fill('M-24 3C-26 -22 -12 -36 2 -34C18 -32 26 -16 23 3Z', '#150d08'), many(3, (i) => { const x = [-11, 4, 14][i], y = [-13, -20, -9][i]; return [ball(x - 2.4, y, 1.7, '#ffb24a'), ball(x + 2.4, y, 1.7, '#ffb24a')]; }), solid('M-18 -26l4 9 4 -12M-2 -34l4 11 4 -10M14 -27l2 8 4 -4', '#b2946a', 1.1), at(-38, 4, 0.8, skull(0, 0)), ink('M30 4l12 -3M32 -1l9 5', 2, '#e4d6b4')],
  swamp: () => [wash(0, -14, 88, 32, '#5f7340', 0.7), wash(10, 2, 60, 12, '#3e5a4a', 0.55), bare(-60, -6, 1.45, 3.4), bare(62, -4, 1.35, 3.2), bare(-30, -22, 0.95, 2.4),
    ink('M-78 -56v13M-70 -48v11M-49 -66v15M-42 -60v10M78 -52v12M52 -60v14M44 -50v10', 1.1, '#55652f'),
    // chòi trên cọc
    ink('M4 2V-26M34 2V-26M14 4V-22M26 4V-22', 1.9), solid('M0 -24H38V-42H0Z', '#b79a68'), solid('M-6 -40L18 -64L45 -40Z', '#7b6c3e'), hatch(24, -58, 40, -43, 6, -5, 9), fill('M14 -24V-36H23V-24Z'), ball(8, -33, 2.4, '#ffd06a'), ink('M-1 -22H40', 1.4),
    many(6, (i) => ripple(-74 + i * 25, 2 + (i % 2) * 5, 18)), ink('M-20 4v-16M-16 5v-12M-24 5v-11M48 6v-15M52 6v-11', 1.4), many(3, (i) => ball([-20, -16, 48][i], [-14, -9, -11][i], 1.9, '#5a3a20'))],
  sunken: () => [wash(0, -8, 56, 24, '#456e62', 0.75), `<g transform="rotate(-9)">${[solid('M-6 4V-46L4 -82L14 -46V4Z', '#a9a583'), ink('M4 -82V-92M0 -88H8', 1.8), fill('M0 -30V-38A4 4 0 0 1 8 -38V-30Z'), hatch(8, -46, 8, -6, 7, 5, 3), solid('M14 6L16 -20L46 -26L54 0Z', '#8f8a68'), hatch(24, -20, 48, -20, 7, -3, 14), ink('M16 -20L46 -26', 2)].flat(9).join('')}</g>`,
    fill('M-52 2C-30 -4 30 -3 56 2L52 12H-46Z', '#5f7c69', 'opacity=".92"'), many(5, (i) => ripple(-46 + i * 19, 1 + (i % 2) * 6, 16)), ball(-28, -3, 2, '#ffd06a'), ball(-20, 3, 1.6, '#ffd06a')],
  ash: () => [wash(0, -22, 88, 38, '#5a463c', 0.6), wash(0, -58, 34, 26, '#c4652a', 0.6), smoke(-4, -78, 0.78, 0.85), smoke(8, -78, 0.6, 0.7),
    solid('M-84 2C-70 -16 -62 -36 -46 -46L-30 -72L-14 -80L2 -74L18 -79L34 -68L48 -42C64 -32 74 -14 84 2Z', '#9c8264', 1.8), fill('M-18 -76C-8 -70 8 -70 20 -77L10 -66L-8 -66Z', '#e07a2c'), hatch(30, -66, 74, -8, 13, -9, 13), ink('M-46 -46L-38 -30L-46 -14M-14 -80L-20 -58', 1.2),
    ink('M2 -68L-4 -52L6 -42L-6 -26L2 -14L-8 2M6 -42L22 -34L20 -20M-6 -26L-24 -20L-28 -8', 3.2, '#d8691f'), ink('M2 -68L-4 -52L6 -42L-6 -26L2 -14L-8 2M6 -42L22 -34L20 -20M-6 -26L-24 -20L-28 -8', 1, '#ffd98a'),
    ink('M-66 6V-8l-4 -5M-66 -5l4 -5M60 7V-6l4 -5M-52 8v-9l3 -4M48 8V0', 2.2)],
  foundry: () => [wash(0, -20, 54, 28, '#7a4a30', 0.6), smoke(-24, -62, 0.6), smoke(-4, -70, 0.6), tower(-24, 0, 11, 58), tower(-4, 0, 11, 66), solid('M-46 2V-26H44V2Z', '#a98660'), solid('M-46 -26L-31 -40V-26L-16 -40V-26L-1 -40V-26L14 -40V-26L29 -40V-26L44 -40V-26Z', '#6d5240', 1.4), hatch(20, -22, 40, -22, 7, -3, 18), fill('M-12 2V-12A9 9 0 0 1 6 -12V2Z', '#e5842e'), fill('M-7 2V-9A5 5 0 0 1 2 -9V2Z', '#ffdc8a'), ink('M-3 2C2 6 22 3 30 8', 3.4, '#e5842e'), many(3, (i) => ink(`M${-38 + i * 10} -16v7h5v-7Z`, 1))],
  abbey: () => [wash(0, -28, 84, 38, '#6e7687', 0.55),
    // mặt tiền gãy
    solid('M-40 2V-66L-26 -92L-14 -72L-8 -76V-60L2 -52L8 -58V2Z', '#b9ad92', 1.8), ink('M-30 -58a9 9 0 1 0 18 0a9 9 0 1 0 -18 0M-21 -67V-49M-30 -58H-12M-27 -64L-15 -52M-27 -52L-15 -64', 1.2), fill('M-27 2V-22A7 9 0 0 1 -13 -22V2Z'), hatch(-4, -52, 0, -4, 9, 7, 3), ink('M-40 -36H8', 1),
    solid('M-62 2V-46L-54 -60L-46 -46V2Z', '#b9ad92'), hatch(-55, -42, -55, -6, 6, 8, 2),
    // hàng vòm trơ
    solid('M8 2V-44H14V-22A10 14 0 0 1 34 -22V2H40V-22A10 14 0 0 1 60 -22V2H67V-30L60 -34L52 -43L44 -38L34 -47L24 -42L16 -48L8 -44Z', '#b9ad92'), hatch(62, -24, 62, -4, 4, 4, 2),
    at(26, 5, 0.9, solid('M-11 0C-8 -4 -8 -10 -6 -15C-3 -20 3 -20 6 -15C8 -10 8 -4 11 0Z', '#94742f', 1.6), ink('M-9 -4H9', 1)), ink('M70 6l8 -3M-74 5l7 -2M46 7l6 -2', 2), ink('M-32 -102q4 -5 7 0q4 -5 7 0M22 -72q3 -4 6 0q3 -4 6 0', 1.4)],
  ossuary: () => [wash(0, -20, 48, 28, '#8a8068', 0.6), solid('M-44 2V-36C-44 -74 44 -74 44 -36V2Z', '#bcae8d', 1.8), fill('M-32 2V-32C-32 -60 32 -60 32 -32V2Z', '#1c130d'), ink('M-38 -44l-7 -5M-24 -60l-4 -7M0 -65v-7M24 -60l4 -7M38 -44l7 -5', 1.2), [[-21, 0], [-7, 0], [7, 0], [21, 0], [-14, -12], [0, -12], [14, -12], [-7, -24], [7, -24], [0, -36]].map(([x, y]) => at(x, y - 3, 1, skull(0, 0))), ink('M-40 2V-14M40 2V-14', 3, '#e4d6b4'), ball(-40, -18, 2.4, '#ffd06a'), ball(40, -18, 2.4, '#ffd06a')],
  frost: () => [wash(0, -40, 90, 52, '#9fc0c8', 0.75), peak(-48, -6, 78, 94, { snow: true, tone: '#b4b6a4', seed: 5 }), peak(46, -8, 88, 116, { snow: true, tone: '#b4b6a4', seed: 8 }), peak(-6, -26, 42, 54, { snow: true, tone: '#bcbcaa', seed: 2 }),
    fill('M-14 4C-6 -10 8 -16 2 -26C-2 -32 4 -36 4 -40L8 -36C12 -28 18 -20 16 -10C14 -2 20 2 24 4Z', '#eef0ea', 'opacity=".9"'), ink('M-14 4C-6 -10 8 -16 2 -26M24 4C18 0 14 -4 16 -10C18 -20 12 -28 8 -34', 1.1),
    house(-32, 2, 17, 14, '#5e6a74'), ink('M-23.5 -23V-32M-27 -28.500H-20', 1.7), ball(-23.5, -6, 2.2, '#ffd06a'), pine(-64, 4, 0.95), pine(-52, 8, 0.8), pine(48, 6, 1), pine(62, 3, 0.85), pine(36, 9, 0.7), ink('M-70 -96q8 5 16 0t16 0M20 -128q7 4 14 0t12 0', 1.1, INK, 'opacity=".55"')],
  icehall: () => [wash(0, -24, 50, 30, '#8fbccb', 0.85), solid('M-48 2L-42 -24L-28 -34L-20 -56L-4 -48L8 -64L22 -50L34 -40L40 -20L48 2Z', '#c4d3d0'), hatch(20, -50, 42, -10, 8, -6, 10), fill('M-26 2L-22 -26L-4 -38L16 -30L26 2Z', '#1d3340'), solid('M-21 -26l3 14 4 -17 3 20 5 -24 4 21 4 -20 3 14 4 -10 3 8', '#dfeceb', 1.1), solid('M-16 2l3 -11 4 11ZM8 2l4 -15 5 15Z', '#b8dbe4', 1.2), at(-1, 1, 0.62, ink('M0 0V-18M-5 -12L0 -16L5 -12M-3 0L0 -8L3 0', 2.4, '#9fd2e2'), ball(0, -22, 4, '#9fd2e2'))],
  salt: () => [wash(0, -12, 92, 30, '#e8c9bd', 0.95), ink('M-84 -4l14 -6 13 5 -2 9M-57 -5l12 -7 14 6 -1 9M-31 -6l11 -6 15 5 0 9M50 -10l12 -4 13 6 -2 9M62 -14l-2 -7M-45 -12l1 -7M-20 -12l3 -6M75 -8l9 -3M6 6l12 -6 14 6', 1, INK, 'opacity=".7"'),
    // xác thuyền nghiêng trên cạn
    `<g transform="translate(-26 -4) rotate(-13)">${[mast(4, -18, 62, true), solid('M-46 -20C-40 -2 -24 4 0 4C24 4 40 -4 48 -26L36 -20H-34Z', '#a47c52', 1.8), ink('M-42 -13C-10 -8 24 -9 44 -18M-36 -5C-10 0 20 -1 38 -10', 1), hatch(14, -16, 40, -20, 7, -3, 15), fill('M-14 -10l8 -1 1 8 -8 1Z')].flat(9).join('')}</g>`,
    // hải đăng
    solid('M46 -2L51 -66H69L74 -2Z', '#dccbab', 1.8), fill('M50 -52H70L71 -40H49ZM48 -26H72L73 -14H47Z', '#8b5a48', 'opacity=".85"'), hatch(64, -62, 68, -8, 11, 5, 2), solid('M47 -66H73V-70H47Z', '#8d7350'), solid('M53 -70V-82H67V-70Z', '#f4dda0'), solid('M50 -82L60 -93L70 -82Z', '#6d5644'), ink('M50 -78L26 -86M50 -74L24 -72M70 -78L88 -85', 1.2, '#b8862e'), ink('M40 4C54 0 72 0 84 4', 1.2)],
  harbor: () => [wash(0, -8, 90, 30, '#37606c', 0.7), house(-80, -18, 26, 20, '#5e5046'), house(-56, -16, 22, 16, '#6d5644'), house(-36, -20, 18, 14),
    mast(16, -10, 78, true), mast(42, -12, 66), solid('M-6 -16C0 -2 10 0 28 0C46 0 58 -4 64 -20L54 -15H4Z', '#8f6a45', 1.7), hatch(34, -12, 54, -14, 6, -3, 11),
    // cầu tàu
    solid('M-84 -16L-4 -6L44 14L36 18L-10 0L-84 -9Z', '#b8935f', 1.5), ink('M-70 -14l-1 7M-56 -12l-1 7M-42 -10l-1 6M-28 -8l-2 6M-14 -6l-3 6M0 -4l-5 7M14 2l-6 6M28 8l-6 5', 1), ink('M-72 -8V6M-50 -5V9M-28 -2V12M-6 3V16M18 13V21M38 18V24', 2.2),
    // chuông nổi
    at(72, 2, 0.95, ink('M0 -30V-36M-9 -8L-5 -30H5L9 -8', 1.8), solid('M-6 -12C-4 -16 -4 -22 0 -24C4 -22 4 -16 6 -12Z', '#94742f', 1.3), solid('M-13 -8H13L9 0H-9Z', '#7a4f3a', 1.5)), many(5, (i) => ripple(-20 + i * 21, 8 + (i % 2) * 6, 17)), ink('M-60 -62q4 -5 8 0q4 -5 8 0', 1.4)],
  wreck: () => [wash(0, -12, 54, 24, '#4a6060', 0.7), `<g transform="rotate(9)">${[solid('M-50 -28C-44 -4 -20 4 4 2C28 0 42 -8 50 -24L38 -20L34 -28L20 -18L12 -26L-2 -17L-12 -26L-24 -19L-34 -30Z', '#7f5d3e', 1.8), ink('M-34 -30C-36 -40 -32 -46 -28 -50M-12 -26C-14 -38 -10 -46 -5 -52M12 -26C11 -38 16 -44 20 -48M34 -28C34 -36 38 -40 42 -42', 2.6), ink('M-44 -16C-16 -8 20 -9 46 -17M-34 -7C-10 -2 16 -3 36 -9', 1), hatch(10, -14, 40, -18, 7, -3, 13), fill('M-22 -12l12 2 -2 9 -11 -4Z')].flat(9).join('')}</g>`, ink('M-20 -44L10 -66M-12 -58L4 -52', 2.2), many(4, (i) => ripple(-44 + i * 24, 5 + (i % 2) * 5, 17))],
  coral: () => { const r = noise(77), C = ['#b56f7c', '#7f6590', '#62948c'];
    // san hô mọc thành dáng người xếp hàng, quay mặt sang trái ra bến
    const being = (x, y, s, c) => at(x, y, [-s, s], solid('M-7 0C-4 -8 -5 -14 -4 -20C-8 -27 -7 -34 -3 -37C-7 -41 -6 -49 0 -49C6 -49 7 -42 3 -37C8 -33 8 -26 5 -20C5 -12 5 -7 8 0C5 -2 3 1 0 -1C-3 1 -5 -2 -7 0Z', c, 1.5 / s), ink('M-3 -47L-8 -58M-6 -53L-13 -56M-8 -58L-7 -65M0 -49V-66M0 -58L5 -63M3 -47L10 -57M7 -53L14 -53M5 -30L14 -36L15 -43M12 -35L19 -34M-5 -28L-12 -20', 1.9 / s, c), ink('M-3 -47L-8 -58M0 -49V-66M3 -47L10 -57M5 -30L14 -36', 0.7 / s), hatch(1, -32, 2, -5, 5, 4, 3, 0.8 / s));
    return [wash(0, -20, 88, 36, '#7a4f86', 0.6), wash(-30, -6, 40, 16, '#3f8f8c', 0.5), many(9, (i) => being(-64 + i * 16.5, -26 - (i % 2) * 3, 0.56 + r() * 0.1, C[(i + 1) % 3])), many(8, (i) => being(-66 + i * 19, -10 - (i % 3) * 2, 0.74 + r() * 0.12, C[(i + 2) % 3])), many(7, (i) => being(-62 + i * 21.5, 4 + (i % 2) * 3, 0.9 + r() * 0.14, C[i % 3])), many(9, (i) => ball(-76 + i * 19, 7 + (i % 3) * 2, 1.6, C[i % 3]))]; },
  ferry: () => [wash(0, -6, 82, 26, '#1d2530', 0.92), fill('M-78 -4C-50 -18 40 -20 78 -6C64 8 -56 12 -78 -4Z', '#141a22', 'opacity=".9"'), peak(-54, -14, 50, 58, { tone: '#6f665a', seed: 4 }), peak(58, -14, 44, 46, { tone: '#6f665a', seed: 9 }),
    many(5, (i) => { const x = -30 + i * 16, y = -17 - Math.sin((i / 4) * 3) * 3; return [ink(`M${x} ${y}V${y - 15}`, 1.5), ball(x, y - 18, 8, '#ffc46a', 'opacity=".35"'), solid(`M${x - 3} ${y - 22}h6v7h-6Z`, '#ffdf9a', 1.1)]; }),
    // con đò, người chống sào, một chỗ trống
    solid('M-30 -4C-22 7 20 7 32 -6L22 -3H-20Z', '#a07a50', 1.7), at(14, -3, 0.62, solid('M-9 0C-11 -20 -9 -36 -3 -42C-7 -52 7 -54 6 -43C12 -36 12 -18 10 0Z', '#2b211a', 2)), ink('M27 -56L16 12', 2), ink('M-18 -4V-11H-6V-4M-18 -11V-18', 1.6), ink('M-60 0h18M36 4h20M-40 8h14M10 11h22', 1, '#7e8b96')],
  // giá trục trên miệng mỏ, đường ray chạy ra, goòng đầy muối
  mine: () => [wash(0, -14, 52, 26, '#e3b9ab', 0.95), solid('M-48 3C-46 -14 -36 -24 -22 -26C-10 -34 8 -34 18 -26C34 -24 46 -12 48 3Z', '#ecd6ca', 1.7), hatch(24, -22, 40, -6, 5, -4, 9),
    solid('M-16 3V-10C-16 -22 12 -22 12 -10V3Z', '#8a6440', 1.5), fill('M-11 3V-9C-11 -17 7 -17 7 -9V3Z', '#1c130d'),
    ink('M-22 -25L-6 -60M18 -25L2 -60M-17 -36H13M-13 -46H9M-22 -25L9 -46M18 -25L-13 -46', 2), `<circle cx="-2" cy="-61" r="8.5" fill="#caa46a" stroke="${INK}" stroke-width="1.8"/>`, ink('M-10.5 -61H6.5M-2 -69.5V-52.5M-8 -67L4 -55M-8 -55L4 -67', 0.9), ink('M-2 -53V-22', 1),
    ink('M-6 3L-20 12M2 3L-8 13M-7 5H1M-11 8H-3M-16 11H-7', 1.3), at(28, 6, 1, ball(-7, 0, 3), ball(7, 0, 3), solid('M-13 -4L-11 -15H11L13 -4Z', '#7a5a3e', 1.5), solid('M-10 -15C-8 -23 -2 -20 0 -24C4 -20 9 -22 10 -15Z', '#f7ebe2', 1.1)), ball(-20, -8, 2.4, '#ffd06a'), ink('M-20 -10V-15H-15', 1.1)],
  // căn nhà vỏ sò, khăn dài phủ từ mái ra tận bến, kim chỉ dựng bên cửa
  bridal: () => [wash(0, -14, 52, 28, '#a85a68', 0.6), solid('M-34 2V-26C-34 -50 -14 -56 0 -58C14 -56 34 -50 34 -26V2Z', '#cdb2a6', 1.8), ink('M0 -58V-34M0 -58C-10 -50 -14 -42 -15 -33M0 -58C10 -50 14 -42 15 -33M0 -58C-20 -50 -27 -40 -28 -30M0 -58C20 -50 27 -40 28 -30', 1), ink('M-35 -29C-28 -35 -22 -34 -15 -31C-8 -36 8 -36 15 -31C22 -34 28 -35 35 -29', 1.6),
    fill('M-9 2V-14C-9 -26 9 -26 9 -14V2Z', '#1c130d'), solid('M-3 -8C-10 -12 -8 -22 0 -23C8 -22 10 -12 3 -8C6 -2 20 4 34 8C16 12 -16 12 -30 8C-16 4 -6 -2 -3 -8Z', '#f3ece2', 1.3), ink('M-1 -7C-4 0 -12 5 -20 8M1 -7C4 0 12 5 22 8M0 -6V10', 0.8), ball(-22, -14, 3, '#ffd9a0'), ball(22, -14, 3, '#ffd9a0'),
    ink('M44 4L38 -40', 2.4), ink('M44 4L38 -40', 0.8, '#efe0bd'), ink('M38.5 -36C30 -46 46 -52 40 -44C34 -34 52 -30 45 -18C42 -12 50 -8 47 0', 1.4, '#a3283c'), ink('M-34 -26L-43 -36L-41 -46M-43 -36L-50 -39M-36 -14L-46 -20M34 -28L41 -34', 2.4, '#a8505e'), ink('M-40 7q4 -3 8 0M-28 11q4 -3 8 0', 1)],
};

const COAST = [[70, 335], [160, 300], [262, 316], [372, 288], [470, 304], [560, 282], [655, 298], [745, 274], [900, 268], [1000, 300], [1066, 356], [1040, 418], [1072, 476], [1016, 536], [1024, 606], [972, 664], [990, 742], [936, 802], [946, 872], [760, 884], [520, 876], [300, 888], [110, 872], [92, 800], [58, 724], [84, 640], [52, 560], [80, 480], [56, 400]];
const BED = [[70, 335], [48, 240], [66, 140], [44, 50], [200, 34], [420, 46], [640, 34], [860, 46], [1010, 34], [1108, 66], [1086, 140], [1124, 214], [1084, 290], [1066, 356], [900, 330], [560, 340], [260, 360]];
/** Đường nối hai vùng, hơi võng để ra nét tay; hầm phụ và cầu thang nối thẳng. */
export function routes() {
  const out = [];
  for (const id in REGIONS) for (const to of REGIONS[id].links) if (Object.keys(REGIONS).indexOf(id) < Object.keys(REGIONS).indexOf(to)) out.push([id, to]);
  return out;
}
const mid = (id) => { const p = PLACES[id]; return [p.x, p.y - p.h * 0.28]; };
const TUNNEL = 'M172 712C250 706 330 730 420 726C500 722 532 690 534 620C536 556 548 512 604 505C640 500 640 462 660 444'; // đường ngầm Nhà Thờ Chìm sang Hầm Cốt, luồn dưới các vùng
/** Mọi đường ngầm: hai đầu và nét vẽ. */
const TUNNELS = [
  ['sunken', 'ossuary', TUNNEL],
  ['foundry', 'icehall', 'M121 436C118 494 190 512 300 506C400 500 470 498 560 500C690 504 780 508 870 498C940 490 968 482 985 474'], // ống gió lò đúc, vòng dưới Tu Viện
  ['mine', 'bridal', 'M1054 92C1040 52 960 42 860 44C740 46 620 40 520 42C430 44 372 44 322 60'], // lối đào của bà thợ may, men mép biển phía bắc
];
const dug = ([a, b]) => REGIONS[a].side && REGIONS[b].side && REGIONS[a].links[0] !== b && REGIONS[b].links[0] !== a;
function road([a, b]) {
  const [x0, y0] = mid(a), [x1, y1] = mid(b), dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy), k = a.startsWith('crypt') || b.startsWith('crypt') ? 0 : l * 0.09 * (x0 < x1 ? 1 : -1);
  return `M${n1(x0)} ${n1(y0)}C${n1(x0 + dx * 0.3 - (dy / l) * k)} ${n1(y0 + dy * 0.3 + (dx / l) * k)} ${n1(x0 + dx * 0.7 + (dy / l) * k)} ${n1(y0 + dy * 0.7 - (dx / l) * k)} ${n1(x1)} ${n1(y1)}`;
}

const rose = (x, y, r) => at(x, y, 1, many(2, (k) => many(4, (i) => { const a = i * 90 + (k ? 0 : 45), l = k ? r : r * 0.62; return `<g transform="rotate(${a})">${solid(`M0 ${-l}L${r * 0.13} ${-r * 0.13}L0 0Z`, INK, 1)}${solid(`M0 ${-l}L${-r * 0.13} ${-r * 0.13}L0 0Z`, '#d8bd8c', 1)}</g>`; })),
  `<circle r="${r * 0.72}" fill="none" stroke="${INK}" stroke-width="1"/><circle r="${r * 0.78}" fill="none" stroke="${INK}" stroke-width=".7"/>`, ball(0, 0, 4, '#a8762f'), ink(`M-6 ${-r - 6}V${-r - 20}L6 ${-r - 6}V${-r - 20}`, 1.8), many(32, (i) => `<path d="M0 ${-r * 0.78}V${-r * (i % 4 ? 0.82 : 0.88)}" stroke="${INK}" transform="rotate(${i * 11.25})"/>`));
const serpent = (x, y, s) => at(x, y, s,
  wash(0, 6, 90, 18, '#4f7068', 0.5),
  // ba khúc lưng nhô khỏi nước, đuôi bên phải
  [[34, 26, 34], [84, 20, 24]].map(([cx, w, h]) => [solid(`M${cx - w} 2C${cx - w} ${-h * 1.5} ${cx + w} ${-h * 1.5} ${cx + w} 2H${cx + w - 13}C${cx + w - 13} ${-h * 0.75} ${cx - w + 13} ${-h * 0.75} ${cx - w + 13} 2Z`, '#7f9474', 1.7), many(5, (i) => { const t = (i + 0.5) / 5, a = Math.PI * (1 - t), rx = w - 1; return solid(`M${n1(cx + Math.cos(a) * rx - 3)} ${n1(-Math.sin(a) * h * 1.1)}l${n1(Math.cos(a) * 9)} ${n1(-Math.sin(a) * 9 - 3)}l4 ${n1(8)}Z`, '#5d7258', 1); }), hatch(cx + w * 0.3, -h * 0.98, cx + w * 0.86, -h * 0.3, 5, -6, 7)]),
  solid('M112 4C112 -14 124 -20 132 -32L138 -20L150 -22C142 -12 128 -8 124 4Z', '#7f9474', 1.6),
  // cổ và đầu
  solid('M-46 4C-52 -18 -50 -40 -36 -54C-30 -62 -34 -70 -42 -70L-62 -62L-72 -66L-60 -74L-74 -76C-66 -88 -44 -92 -30 -84C-14 -74 -16 -56 -24 -44C-32 -30 -30 -12 -28 4Z', '#7f9474', 1.8),
  ball(-42, -78, 2.6), solid('M-32 -85L-24 -98L-22 -80ZM-20 -74L-6 -82L-14 -64ZM-22 -56L-8 -58L-20 -44Z', '#5d7258', 1.2), ink('M-64 -64l3 5 3 -6 3 5 3 -6', 1), ink('M-46 -50C-42 -46 -38 -46 -34 -48M-49 -38C-44 -34 -38 -34 -33 -36M-49 -26C-44 -22 -38 -22 -32 -24M-47 -14C-42 -10 -36 -10 -31 -12', 1),
  ripple(-70, 6, 22), ripple(-32, 9, 22), ripple(4, 7, 20), ripple(50, 9, 20), ripple(104, 8, 26));
const carcass = (x, y, s) => at(x, y, s, ink('M-62 -4C-40 -16 10 -18 58 0', 3.4, '#efe0bd'), ink('M-62 -4C-40 -16 10 -18 58 0', 1), many(8, (i) => { const px = -38 + i * 10, py = -13 + Math.abs(i - 3) * 0.7; return [ink(`M${px} ${py}C${px - 9} ${py - 14} ${px - 4} ${py - 26 + i * 1.4} ${px + 5} ${py - 28 + i * 1.8}`, 2.6, '#efe0bd'), ink(`M${px} ${py}C${px - 9} ${py - 14} ${px - 4} ${py - 26 + i * 1.4} ${px + 5} ${py - 28 + i * 1.8}`, 0.9)]; }), solid('M-62 -14C-78 -18 -92 -6 -96 2C-84 4 -70 4 -58 0Z', '#efe0bd', 1.5), ball(-76, -6, 3), ink('M-94 2l5 -4 4 4 5 -4 4 4 5 -4', 1), solid('M56 0L74 -12L70 0L76 8Z', '#efe0bd', 1.3));
const cartouche = (x, y) => at(x, y, 1, wash(0, 0, 118, 40, '#b98e55', 0.55),
  solid('M-122 -14L-100 -10V30L-122 26L-112 6Z', '#a57c49', 1.5), solid('M122 -14L100 -10V30L122 26L112 6Z', '#a57c49', 1.5),
  solid('M-106 -30C-50 -40 50 -40 106 -30V24C50 14 -50 14 -106 24Z', '#dcc293', 2), ink('M-100 -25C-50 -34 50 -34 100 -25M-100 18C-50 9 50 9 100 18', 0.9),
  `<g text-anchor="middle" font-family="Baskerville, Cambria, 'Times New Roman', serif" fill="${INK}"><text y="-3" font-size="29">Hải đồ Valdrak</text></g>`);

/** Cây, đồi, núi rải cho đất khỏi trống, né tranh, nhãn và đường đi. */
function scatter() {
  const r = noise(4242), out = [], boxes = Object.keys(PLACES).flatMap((id) => [pictureBox(id), labelBox(id)]);
  const free = (x, y, m) => boxes.every((b) => x < b.x - m || x > b.x + b.w + m || y < b.y - 4 || y > b.y + b.h + m * 1.3) && !out.some((o) => Math.hypot(o.x - x, (o.y - y) * 1.4) < m * 1.5);
  const put = (x, y, m, draw) => { if (free(x, y, m)) out.push({ x, y, draw }); };
  for (let i = 0; i < 30; i++) put(92 + i * 31 + r() * 14, 306 + r() * 26, 19, (x, y) => peak(x, y, 52 + r() * 22, 40 + r() * 26, { snow: x > 560, tone: '#bfa273', seed: i + 1 })); // dãy núi ngăn hai hồi
  for (let i = 0; i < 520; i++) {
    const x = 90 + r() * 880, y = 345 + r() * 520;
    const east = x > 700 && y > 440, k = r();
    put(x, y, east ? 17 : 15, x < 330 && y > 480 ? (a, b) => (k < 0.6 ? ink(`M${a} ${b}v-9M${a + 4} ${b}v-7M${a - 4} ${b}v-6`, 1.2, '#4c5a2c') : bare(a, b, 0.5, 1.6)) : y < 440 && x < 420 ? (a, b) => (k < 0.5 ? ink(`M${a} ${b}v-8l-3 -4M${a} ${b - 5}l3 -4`, 1.6) : hump(a, b, 26, 10)) : (a, b) => (k < 0.55 ? oak(a, b, 0.85) : k < 0.75 ? hump(a, b, 30, 11) : pine(a, b, 0.6)));
  }
  return g('opacity=".9"', ...out.sort((a, b) => a.y - b.y).map((o) => o.draw(n1(o.x), n1(o.y))));
}

const DEFS = `<filter id="loang" x="-30%" y="-40%" width="160%" height="180%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="3" seed="4"/><feDisplacementMap in="SourceGraphic" scale="26" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="3.2"/></filter>
<filter id="vung" x="-50%" y="-60%" width="200%" height="220%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="4" seed="6"/><feDisplacementMap in="SourceGraphic" scale="90" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="13"/></filter>
<filter id="tay" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="9"/><feDisplacementMap in="SourceGraphic" scale="2.6" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="bo" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".022" numOctaves="4" seed="2"/><feDisplacementMap in="SourceGraphic" scale="24" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="da" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".012 .016" numOctaves="5" seed="21"/><feColorMatrix values="0 0 0 0 .22 0 0 0 0 .12 0 0 0 0 .05 1.7 0 0 0 -.72"/></filter>
<filter id="tho" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8 .7" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 .18 0 0 0 0 .1 0 0 0 0 .04 0 .9 0 0 -.36"/></filter>
<radialGradient id="ria" cx=".5" cy=".48" r=".74"><stop offset=".52" stop-color="#3a2110" stop-opacity="0"/><stop offset=".82" stop-color="#3a2110" stop-opacity=".34"/><stop offset="1" stop-color="#1d0f06" stop-opacity=".86"/></radialGradient>
<clipPath id="khung"><rect x="26" y="26" width="${W - 52}" height="${H - 52}"/></clipPath>`;
const doc = (body, defs = DEFS) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}"><defs>${defs}</defs>${body}</svg>`;
const url = (svg) => `data:image/svg+xml,${encodeURIComponent(svg)}`;

/** Tranh nhỏ của một vùng, đứng riêng; biển tên vùng cũng dùng. */
export const picture = (id) => {
  const { r, h, s = 1 } = PLACES[id];
  return url(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-r - 14} ${-h - 14} ${r * 2 + 28} ${h + 34}" width="${(r * 2 + 28) * 3}" height="${(h + 34) * 3}"><defs>${DEFS}</defs>${g('filter="url(#tay)"', at(0, 0, s, PICTURES[id]()))}</svg>`);
};

/** Nền hải đồ, không phụ thuộc tiến trình. */
export function chartArt() {
  const coast = curve(COAST, true), bed = curve(BED, true), rays = many(32, (i) => { const a = (i * Math.PI) / 16; return `M1100 520L${n1(1100 + Math.cos(a) * 1500)} ${n1(520 + Math.sin(a) * 1500)}`; }).join('');
  const shore = (d, k) => [[25, INK, 0.3], [23, SEA, 1], [15, INK, 0.42], [13, SEA, 1], [7, INK, 0.6], [5, SEA, 1]].map(([w, c, o]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w * k}" opacity="${o}"/>`);
  const r = noise(31);
  return url(doc([
    `<rect width="${W}" height="${H}" fill="${PAPER}"/>`,
    g('clip-path="url(#khung)"',
      `<rect width="${W}" height="${H}" fill="${SEA}"/>`, ink(rays, 0.6, INK, 'opacity=".22"'),
      many(70, () => { const x = 990 + r() * 220, y = 40 + r() * 820; return ink(`M${n1(x)} ${n1(y)}q4 -3 8 0t8 0`, 0.9, INK, 'opacity=".45"'); }),
      // đáy biển cạn, rồi đất liền đè lên
      g('filter="url(#bo)"', shore(bed, 0.8), fill(bed, '#d3b592'), shore(coast, 1).map((p) => p.replaceAll(SEA, '#c9a987')), fill(coast, PAPER), ink(coast, 2.2)),
      g('opacity=".5" filter="url(#tay)"', many(150, () => { const x = 70 + r() * 1010, y = 48 + r() * 232, s = 7 + r() * 9; return ink(`M${n1(x)} ${n1(y)}l${n1(s)} ${n1(-s * 0.4)}l${n1(s * 0.8)} ${n1(s * 0.5)}M${n1(x + s)} ${n1(y - s * 0.4)}l${n1(-s * 0.2)} ${n1(-s * 0.7)}`, 0.8); })),
      wash(230, 640, 190, 130, '#6b7a45', 0.4, 'vung'), wash(230, 400, 190, 90, '#7a4d35', 0.42, 'vung'), wash(400, 540, 90, 50, '#c79c42', 0.45, 'vung'), wash(560, 430, 160, 80, '#7f8590', 0.3, 'vung'), wash(880, 380, 210, 90, '#b9d0d0', 0.62, 'vung'), wash(900, 170, 210, 100, '#f0d3c8', 0.6, 'vung'), wash(640, 180, 150, 90, '#5c8288', 0.42, 'vung'), wash(400, 160, 150, 90, '#96709a', 0.42, 'vung'), wash(170, 150, 150, 100, '#343c46', 0.55, 'vung'), wash(850, 640, 90, 90, '#7a58a0', 0.4, 'vung'), wash(520, 640, 230, 90, '#a58a4c', 0.4, 'vung'),
      g('filter="url(#tay)"', scatter(),
        routes().filter((l) => !dug(l)).map((l) => [ink(road(l), 5.5, '#dcc08e', 'opacity=".55"'), ink(road(l), 2.3, '#4a2412', `stroke-dasharray="${REGIONS[l[1]].side ? '2 6' : '10 7'}"`)]),
        // giếng hầm cắt dọc ngay dưới thành
        fill('M588 636C582 700 590 800 580 858C620 868 670 866 702 856C692 800 698 700 694 636Z', '#7b5a39', 'opacity=".85"'), hatch(584, 660, 582, 850, 22, -9, 5), hatch(698, 660, 698, 850, 22, 9, -5),
        Object.keys(PLACES).sort((a, b) => PLACES[a].y - PLACES[b].y).map((id) => at(PLACES[id].x, PLACES[id].y, PLACES[id].s ?? 1, PICTURES[id]())),
        serpent(1086, 700, 0.8), rose(1112, 520, 54), cartouche(1078, 822), carcass(1010, 262, 0.62),
        ink('M1150 120v-34M1150 90l-16 26h32ZM1134 122c6 9 26 9 32 0Z', 1.5))),
    `<rect width="${W}" height="${H}" filter="url(#da)" opacity=".5"/><rect width="${W}" height="${H}" filter="url(#tho)" opacity=".55"/>`,
    // nếp gấp
    [[W / 3, 0], [(W * 2) / 3, 0], [0, H / 2]].map(([x, y]) => [ink(x ? `M${x} 0V${H}` : `M0 ${y}H${W}`, 5, '#3a2110', 'opacity=".16"'), ink(x ? `M${x + 2.5} 0V${H}` : `M0 ${y + 2.5}H${W}`, 1.6, '#f3dcae', 'opacity=".4"')]),
    `<rect width="${W}" height="${H}" fill="url(#ria)"/>`,
    g('filter="url(#tay)"', `<rect x="26" y="26" width="${W - 52}" height="${H - 52}" fill="none" stroke="${INK}" stroke-width="2.4"/><rect x="16" y="16" width="${W - 32}" height="${H - 32}" fill="none" stroke="${INK}" stroke-width="1.2"/>`,
      ink([...many(30, (i) => `M${26 + (i * (W - 52)) / 29} 16v10M${26 + (i * (W - 52)) / 29} ${H - 26}v10`), ...many(22, (i) => `M16 ${26 + (i * (H - 52)) / 21}h10M${W - 26} ${26 + (i * (H - 52)) / 21}h10`)].join(''), 1.2),
      ink([...many(15, (i) => `M${26 + ((i * 2) * (W - 52)) / 29} 21h${(W - 52) / 29}M${26 + ((i * 2) * (W - 52)) / 29} ${H - 21}h${(W - 52) / 29}`), ...many(11, (i) => `M21 ${26 + ((i * 2) * (H - 52)) / 21}v${(H - 52) / 21}M${W - 21} ${26 + ((i * 2) * (H - 52)) / 21}v${(H - 52) / 21}`)].join(''), 5, INK, 'opacity=".8" style="stroke-linecap:butt"')),
  ].flat(9).join('')));
}

/** Sương mực: phủ kín mọi thứ, tan quanh nơi đã tới (`seen`) và dọc đường giữa chúng, loãng quanh nơi kế bên (`near`). */
export function fogArt(seen, near) {
  const hole = (id, c, k) => { const p = PLACES[id]; return `<ellipse cx="${p.x + (p.side ? 60 : 0)}" cy="${n1(p.y - p.h * 0.36)}" rx="${(p.r + (p.side ? 105 : 48)) * k}" ry="${(p.h * 0.62 + 46) * k}" fill="${c}"/>`; };
  const clear = routes().filter(([a, b]) => !dug([a, b]) && seen.has(a) && seen.has(b)).map((l) => ink(road(l), 90, '#000')).join('');
  const defs = `<filter id="mo" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".014" numOctaves="4" seed="12"/><feDisplacementMap in="SourceGraphic" scale="70" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="15"/></filter>
<filter id="may" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".007 .012" numOctaves="5" seed="37"/><feColorMatrix values="0 0 0 0 .62 0 0 0 0 .5 0 0 0 0 .35 2.6 0 0 0 -1.1"/></filter>
<filter id="xoay" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".004 .008" numOctaves="4" seed="8"/><feColorMatrix values="0 0 0 0 .06 0 0 0 0 .035 0 0 0 0 .02 3.2 0 0 0 -1.5"/></filter>
<mask id="lo"><g filter="url(#mo)"><rect x="-200" y="-200" width="${W + 400}" height="${H + 400}" fill="#fff"/>${[...near].map((id) => hole(id, '#7a7a7a', 0.95)).join('')}${clear}${[...seen].map((id) => hole(id, '#000', 1)).join('')}<ellipse cx="1120" cy="690" rx="120" ry="330" fill="#000"/><ellipse cx="1070" cy="826" rx="190" ry="90" fill="#000"/></g></mask>`;
  // Đường ngầm là bí mật: chỉ hiện khi đã xuống một trong hai hầm. Đi hết mọi nơi thì sương tan hẳn.
  const tunnel = TUNNELS.filter(([a, b]) => seen.has(a) || seen.has(b)).map(([, , d]) => [ink(d, 1.6, '#4a2412', 'stroke-dasharray="9 8"'), `<path d="${d}" fill="none" stroke="#4a2412" stroke-width="7" stroke-dasharray="1.6 15.4" stroke-dashoffset="4"/>`]).flat().join('');
  if (Object.keys(PLACES).every((id) => seen.has(id))) return url(doc(tunnel, defs));
  return url(doc(`${tunnel}<g mask="url(#lo)"><rect x="27" y="27" width="${W - 54}" height="${H - 54}" fill="#3a281a" opacity=".965"/><g><rect x="27" y="27" width="${W - 54}" height="${H - 54}" filter="url(#may)" opacity=".5"/><rect x="27" y="27" width="${W - 54}" height="${H - 54}" filter="url(#xoay)" opacity=".7"/></g></g>`, defs));
}
