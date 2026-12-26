import { CELL, GRID } from '../core/config.js';
import { toWorld } from './dungeon.js';

const C = GRID >> 1; // tâm quảng trường; mọi số bên dưới tính theo ô từ đây
const X = -12, Z = -11, W = 24, H = 21;

// `top`: độ cao còn che được tầm nhìn; `slim`: quá mảnh để che người.
// `yaw` xoay đầu hồi nhà sang +X. `lights`: [x, y, z, cỡ lửa, {halo, flame, color}] so với tâm vật.
const E = Math.PI / 2;
const LANTERN = { top: 3.2, slim: true, lights: [[0.45, 2.22, 0, 0.32, { halo: false }]] };
const ITEMS = [
  // Phía bắc: cổng lớn cuối trục chính, nhà nguyện và dãy nhà sau chợ.
  ['gate', -2, -11, 5, 1, { top: 7 }],
  ['chapel', -9, -11, 6, 6, { top: 8, lights: [[2, 1.2, 6.6, 0.7, { halo: false, flame: false, color: 0xffa050 }]] }],
  ['house', -12, -11, 3, 6, { top: 3.4, tone: 1 }],
  ['house', 4, -11, 4, 5, { top: 3.4, tone: 0 }],
  ['house', 8, -11, 4, 5, { top: 3.4, tone: 2, yaw: E }],
  ['barrels', 3, -11], ['crates', 3, -10], ['hay', 3, -9], ['barrels', 3, -8], ['crates', 3, -7], ['barrels', 3, -6], ['crates', 3, -5],
  ['woodpile', 4, -6, 3, 1], ['hay', 7, -6], ['barrels', 8, -6], ['crates', 9, -6], ['woodpile', 10, -6, 2, 1],
  // Chợ
  ['stall', 4, -5, 3, 2, { top: 2.9, goods: 'potions', hue: 0 }],
  ['crates', 7, -5],
  ['stall', 8, -5, 3, 2, { top: 2.9, goods: 'food', hue: 1 }],
  ['barrels', 11, -5],
  // Lò rèn tựa vào nhà thợ rèn
  ['house', -12, -5, 5, 5, { top: 3.4, tone: 2, yaw: E, plain: true }],
  ['barrels', -7, -5], ['crates', -6, -5], ['woodpile', -7, -4, 2, 1], ['barrels', -8, 0],
  ['forge', -7, -3, 3, 4, { top: 3.6, lights: [[-1.7, 1.08, -1.5, 1.3]], smoke: [-2.3, 5.4, -1.5, 1.1] }],
  ['house', -12, 0, 4, 5, { top: 3.4, tone: 0, yaw: E }],
  ['house', -12, 5, 4, 5, { top: 3.4, tone: 1 }],
  // Lều Bà Đồng
  ['graves', -8, 1, 2, 3, { top: 1.2 }],
  ['tent', -8, 4, 3, 3, { top: 2.6, lights: [[1.9, 1.15, 0.1, 0.9, { halo: false, flame: false, color: 0xa060ff }]] }],
  // Quảng trường
  ['well', 0, 0, 1, 1, { top: 2.7, slim: true }],
  ['statue', -3, -5, 1, 1, { top: 4.2, slim: true }],
  ['campfire', 5, -1, 1, 1, { top: 0.5, lights: [[0, 0.22, 0, 1.5]], smoke: [0, 1.4, 0, 0.7] }],
  ['bench', 5, -2, 1, 1, { top: 0.6 }], ['bench', 6, -1, 1, 1, { top: 0.6, yaw: E }],
  // Sân phía nam và phía đông: chỉ đồ thấp vì ở gần camera.
  ['cart', 8, 2, 2, 1, { top: 1.7, slim: true }], ['hay', 10, 2], ['crates', 11, -2], ['barrels', 11, 1],
  ['garden', 7, 6, 3, 2, { top: 0.6 }],
  ['dummy', -7, 8, 1, 1, { top: 1.9, slim: true }], ['dummy', -5, 8, 1, 1, { top: 1.9, slim: true }],
  ['crates', 5, 9], ['barrels', 6, 9], ['hay', -4, 9], ['cart', 10, 9, 2, 1, { top: 1.7, slim: true }], ['woodpile', 11, 4, 1, 1], ['barrels', 11, 5],
  ['flag', -3, 6, 1, 1, { top: 5, slim: true }], ['flag', 3, 6, 1, 1, { top: 5, slim: true }],
  // Hai hàng đèn kéo mắt dọc trục chính tới cổng.
  ...[-6, -2, 3, 8].flatMap((z) => [-2, 2].map((x) => ['lantern', x, z, 1, 1, { ...LANTERN, yaw: x > 0 ? Math.PI : 0 }])),
  ['lantern', 9, -1, 1, 1, LANTERN], ['lantern', -6, 2, 1, 1, LANTERN], ['lantern', 7, 4, 1, 1, LANTERN],
  ['brazier', -2, -9], ['brazier', 2, -9], ['brazier', 8, 8], ['brazier', -8, 9],
];

const RIFT = { x: C + 8, z: C }; // Vết Nứt Hư Vô ở sân phía đông

/** Màu nền theo điểm world: đường và quảng trường lát đá sáng, viền sẫm, còn lại là đất nện. */
function paint(px, pz) {
  const x = px - toWorld(C), z = pz - toWorld(C), r = Math.hypot(x, z);
  const wobble = 0.35 * Math.sin(px * 1.9 + pz) + 0.25 * Math.sin(pz * 2.7 - px * 0.6);
  // Quãng cách tới mép phần lát: âm là bên trong.
  const edge = Math.min(r - 9.2, Math.abs(x) - 3, Math.max(Math.abs(z + 7) - 2.2, -x));
  if (edge > 0.6 + wobble) return [0.66, 0.5, 0.33];
  return edge > -0.6 ? [0.55, 0.47, 0.4] : [1.4, 1.28, 1.12];
}

/** Thành Valdrak: cùng cấu trúc với generateDungeon, thêm `portal`, `npcs` (ô), `lights`, `smokes`, `paving` (world). */
export function generateTown() {
  const size = GRID, cells = new Uint8Array(size * size), obstacles = [], lights = [], smokes = [];
  for (let j = 0; j < H; j++) cells.fill(1, (C + Z + j) * size + C + X, (C + Z + j) * size + C + X + W);
  for (const [kind, dx, dz, w = 1, h = 1, extra] of ITEMS) {
    const o = { kind, x: C + dx, z: C + dz, w, h, ...extra };
    obstacles.push(o);
    for (let j = 0; j < h; j++) cells.fill(2, (o.z + j) * size + o.x, (o.z + j) * size + o.x + w);
    const cx = toWorld(o.x) + (w - 1) * CELL / 2, cz = toWorld(o.z) + (h - 1) * CELL / 2;
    const side = o.yaw === Math.PI ? -1 : 1; // chỉ đèn lồng xoay kèm nguồn sáng
    for (const [x, y, z, scale, more] of o.lights ?? []) lights.push({ x: cx + x * side, y, z: cz + z, nx: 0, nz: 0, scale, ...more });
    if (o.smoke) smokes.push({ x: cx + o.smoke[0], y: o.smoke[1], z: cz + o.smoke[2], scale: o.smoke[3] });
  }
  const start = { x: C + X, z: C + Z, w: W, h: H, cx: C, cz: C + 1, kind: 'town' };
  const wall = (C + Z) * CELL + 0.25;
  for (const s of [-1, 1]) lights.push({ x: toWorld(C) + s * 3.55, y: 2.55, z: toWorld(C + 10), nx: 0, nz: 0, scale: 0.32, halo: false });
  return {
    size, cells, rooms: [start], obstacles, start, boss: null, town: true, wall: 4.4, paint, lights, smokes,
    torches: [-3, 3].map((dx) => ({ x: toWorld(C + dx), y: 2.1, z: wall, nx: 0, nz: 1 })),
    portal: { x: C, z: C - 8 },
    exit: { x: C, z: C + 9 }, // cổng phụ cuối trục chính, ra hoang dã
    waypoint: { x: C + 4, z: C + 4 },
    rift: RIFT,
    region: 'town',
    tier: 1,
    exits: [{ x: C, z: C - 8, to: 'crypt1', kind: 'stairs' }, { x: C, z: C + 9, to: 'wild', kind: 'gate' }, { ...RIFT, to: 'rift', kind: 'gate' }], // trùng chỗ với portal và exit
    shrines: [],
    chest: null,
    // Vòng đá lát quanh giếng và bệ dưới cổng dịch chuyển.
    paving: [{ x: toWorld(C), z: toWorld(C), inner: 1.35, outer: 8.6 }, { x: toWorld(C), z: toWorld(C - 8), inner: 1, outer: 2.6 }],
    npcs: [{ id: 'smith', x: C - 4, z: C }, { id: 'merchant', x: C + 3, z: C - 3 }, { id: 'seer', x: C - 4, z: C + 4 }],
  };
}
