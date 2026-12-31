import * as THREE from 'three';
import { CELL } from '../../core/config.js';
import { makeRng } from '../../core/rng.js';
import { cellAt, toWorld } from '../dungeon.js';
import { prop, tend } from '../propModels.js';
import { Builder, EMBER, IRON, SHAPE } from '../props.js';
import { OAK, ROPE, SPIRE, TOWN, sub, tone } from '../townProps.js';
import { WILD, baked, flakes, landmarkSite, limb, meadow, plantMaterial, sward } from '../wildProps.js';
import { lineRoute, ribbon, routeOf, veil } from './shore.js';

// Đồi Cối Xay: đồng lúa mì chết đứng lúc chạng vạng. Lúa cao, bờ đá, rào cháy chia đất thành ngõ; giữa ruộng cối gió vẫn quay.
const GOLD = [0.88, 0.69, 0.37], STRAW = [0.86, 0.66, 0.34], STONE = [0.84, 0.78, 0.68], WOOD = [0.5, 0.4, 0.3], CHAR = [0.16, 0.14, 0.14], RAG = [0.3, 0.27, 0.3], SACK = [0.72, 0.58, 0.4];
const H = Math.SQRT1_2, HUB = [4.36, -1.52], REACH = 2.65; // tâm cánh trên mill_tower0: cao, lùi ra trước; tầm cánh
const SMALL = 0.96, BIG = 1.2, SINK = 2.1; // cỡ cối giữa ruộng, cỡ cối mốc ở mép đồi và phần chân ngập, để ngọn cánh còn lọt khung hình

// ---------- hình dựng bằng code, dùng khi chưa nạp được gói nướng sẵn ----------
const rick = (b, r, h) => { b.add(SHAPE.ball, [0, h * 0.35, 0], [r, h * 0.62, r], STRAW); limb(b, [0, h * 0.8, 0], [0.04, h * 1.08, 0], 0.04, WOOD); };
const hay = (b) => rick(b, 1.6, 2.1), stook = (b) => rick(b, 0.85, 1.25);
function scare(b) {
  limb(b, [0, 0, 0], [0.04, 2.05, 0], 0.055, WOOD); limb(b, [-0.95, 1.52, 0], [0.98, 1.66, 0], 0.04, WOOD);
  b.add(SHAPE.cone, [0.02, 1.15, 0], [0.38, 1.25, 0.28], RAG).add(SHAPE.ball, [0.1, 1.95, 0], [0.17, 0.2, 0.17], SACK, null, false).add(SHAPE.cone, [0.12, 2.18, 0], [0.38, 0.28, 0.38], STRAW, null, false);
}
function cart(b) {
  b.add(SHAPE.box, [0, 0.62, 0], [2.2, 0.08, 1.05], WOOD, [0, 0, -0.13]).add(SHAPE.ball, [-0.15, 0.85, 0], [1, 0.45, 0.6], STRAW, null, false);
  for (const s of [-1, 1]) { b.add(SHAPE.rib, [-0.25, 0.5, s * 0.72], [0.5, 0.5, 0.5], WOOD, null, false).add(SHAPE.rib, [-0.25, 0.5, s * 0.72], [0.5, 0.5, 0.5], WOOD, [0, 0, 3.14], false); limb(b, [0.95, 0.5, s * 0.33], [2.05, 0.08, s * 0.3], 0.045, WOOD); }
}
function wall(b, rng) { for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) b.add(SHAPE.box, [-1.65 + i * 0.66 + (r % 2) * 0.1 - 0.05, 0.14 + r * 0.27, 0], [0.62, 0.25, 0.5 - r * 0.05], tone(STONE, rng.range(0.75, 1.15)), [0, rng.range(-0.06, 0.06), 0]); }
function rail(b) { for (const x of [-1.6, 0, 1.6]) limb(b, [x, 0, 0], [x + 0.05, 1.1, 0], 0.07, CHAR); for (const y of [0.45, 0.85]) limb(b, [-1.8, y, -0.08], [1.8, y - 0.04, -0.08], 0.045, CHAR); }
function barn(b, rng) {
  for (const [x, z, h] of [[-1.5, -1.45, 1.75], [1.5, -1.45, 1.6], [-1.5, 1.4, 1.1], [1.5, 1.4, 0.7]]) limb(b, [x, 0, z], [x, h, z], 0.09, CHAR);
  limb(b, [-1.6, 1.72, -1.45], [1.6, 1.6, -1.45], 0.08, CHAR); limb(b, [1.5, 1.6, -1.4], [0.35, 0.05, 1.45], 0.07, CHAR);
  for (let i = 0; i < 8; i++) { const h = rng.range(0.7, 1.55); b.add(SHAPE.box, [-1.25 + i * 0.36, h / 2, -1.5], [0.3, h, 0.05], tone(CHAR, rng.range(0.7, 1.4))); }
}
const stones = (b) => b.add(SHAPE.cyl, [-0.1, 0.13, -0.1], [0.65, 0.24, 0.65], STONE).add(SHAPE.cyl, [0.2, 0.55, 0.4], [0.6, 0.22, 0.6], tone(STONE, 0.9), [1.1, 0, 0.2]);
const sacks = (b) => { for (const [x, y, z] of [[-0.4, 0.3, -0.2], [0.35, 0.3, -0.25], [0, 0.3, 0.4], [0, 0.8, -0.1]]) b.add(SHAPE.ball, [x, y, z], [0.36, 0.38, 0.34], tone(SACK, 0.8 + y * 0.3)); };
function shock(b) { b.add(SHAPE.cone, [0, 0.42, 0], [0.42, 0.85, 0.42], STRAW); for (let i = 0; i < 9; i++) limb(b, [0, 0.6, 0], [Math.cos(i * 0.7) * 0.4, 1.12, Math.sin(i * 0.7) * 0.4], 0.03, STRAW); }
function tower(b) {
  if (b.prop('mill_tower0', [0, 0, 0], 0, SMALL)) return;
  b.add(SHAPE.cyl, [0, 0.55, 0], [1.5, 1.1, 1.5], STONE).add(SHAPE.cone, [0, 3.2, 0], [1.4, 4.2, 1.4], WOOD).add(SHAPE.ball, [0, 4.1, 0], [1.05, 0.9, 1.1], STRAW, null, false);
  b.add(SHAPE.cyl, [0, 1.18, 0], [1.9, 0.06, 1.9], WOOD, null, false).add(SHAPE.box, [0, 0.5, 1.5], [0.7, 0.95, 0.12], CHAR, null, false);
  limb(b, [0, 4.3, 0.3], [0, HUB[0], -HUB[1]], 0.12, WOOD);
}
/** Đống gỗ chuồng còn cháy. */
function pyre(b, rng) {
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + rng.range(-0.2, 0.2); limb(b, [Math.cos(a) * 0.85, 0.04, Math.sin(a) * 0.85], [Math.cos(a + 2.6) * 0.18, rng.range(0.45, 0.8), Math.sin(a + 2.6) * 0.18], 0.075, tone(CHAR, rng.range(0.8, 1.5))); }
  for (let i = 0; i < 9; i++) b.add(SHAPE.rocks[i % 3], [rng.range(-0.5, 0.5), 0.07, rng.range(-0.5, 0.5)], [0.17, 0.09, 0.15], i % 3 ? EMBER : CHAR, [i, i, 0], false);
}
/** Tường và rào có hai chiều: cùng một hình, xoay ngang khi chạy theo trục z. */
const both = (draw, names) => {
  const along = baked(draw, names, { spin: 0.04, k: [0.98, 1.02] });
  return [along, (b, rng, extra, o) => sub(b, extra, 0, 0, Math.PI / 2, () => along(b, rng, extra, o))];
};
const [wallX, wallZ] = both(wall, ['mill_wall0', 'mill_wall0', 'mill_wall1']), [railX, railZ] = both(rail, ['mill_fence0']);

/** Trụ cổng: chồng thớt cối cũ, cây cánh gãy dựng chếch, đèn treo và bó lúa khô. */
function sailGate(b, rng, extra, { side: s }) {
  const k = s < 0 ? 1 : 0.84;
  for (let i = 0; i < 5; i++) b.add(SHAPE.cyl, [s * (0.75 + 0.05 * Math.sin(i * 2)), 0.17 + i * 0.33, 0], [0.9 - i * 0.04, 0.31, 0.9 - i * 0.04], tone(STONE, rng.range(0.8, 1.1)), [0.02 * (i % 2), i, 0.02]);
  limb(b, [s * 0.75, 1.5, 0], [s * 0.6, 5.6 * k, 0], 0.15, WOOD);
  limb(b, [s * 1.6, 3.5 * k, 0.05], [-s * 2.3, 5.9 * k, 0.05], 0.09, WOOD); limb(b, [s * 1.7, 4.2 * k, 0.05], [-s * 1.9, 6.4 * k, 0.05], 0.045, WOOD);
  for (let i = 0; i < 9; i++) { const t = i / 8, x = s * (1.6 - 3.8 * t), y = (3.52 + 2.35 * t) * k; limb(b, [x, y, 0.05], [x + s * 0.12, y + 0.62 * k, 0.05], 0.03, WOOD); }
  // Đèn khớp với đuốc cổng khai trong wild.js: (-s·0,35; 2,5; 1,35).
  limb(b, [s * 0.65, 3.2, 0.1], [-s * 0.35, 3.45, 1.35], 0.07, WOOD);
  b.add(SHAPE.stick, [-s * 0.35, 3.15, 1.35], [0.015, 0.5, 0.015], ROPE, null, false).add(SPIRE, [-s * 0.35, 2.92, 1.35], [0.22, 0.2, 0.22], IRON, null, false).add(SHAPE.bowl, [-s * 0.35, 2.4, 1.35], [0.2, 0.1, 0.2], IRON, null, false);
  for (const [x, z] of [[1.5, 0.75], [0.1, 0.9]]) sub(b, extra, s * x, z, rng.range(0, 3), () => { if (!b.prop('mill_shock0', [0, 0, 0], 0, 0.85)) shock(b); });
}
/** Lối phụ: hai cột gỗ, xà ngang treo thớt cối. */
function beamRing(b, rng) {
  for (const s of [-1, 1]) {
    limb(b, [s * 2.0, -0.1, 0], [s * 1.9, 4.9, 0], 0.16, tone(WOOD, rng.range(0.9, 1.1)));
    for (let i = 0; i < 3; i++) b.add(rng.pick(SHAPE.rocks), [s * 2.1 + rng.range(-0.2, 0.2), 0.15, rng.range(-0.4, 0.4)], [0.42, 0.34, 0.4], STONE, [0, i * 2, 0]);
  }
  limb(b, [-2.7, 4.75, 0], [2.7, 4.95, 0], 0.15, WOOD);
  b.add(SHAPE.cyl, [0, 4.62, 0.22], [0.5, 0.16, 0.5], STONE, [1.57, 0, 0], false);
}

// ---------- ngõ ----------
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Đường rẻ nhất từ mọi ô có `from[i]` tới ô `goal`, chỉ qua ô còn trống; trả danh sách ô, rỗng nếu không tới được. */
function lane(d, from, goal, price) {
  const n = d.size, cost = new Float32Array(n * n).fill(Infinity), back = new Int32Array(n * n).fill(-1), queue = [];
  for (let i = 0; i < n * n; i++) if (from[i]) { cost[i] = 0; queue.push(i); }
  for (const i of queue) for (const k of [i + 1, i - 1, i + n, i - n]) {
    if (d.cells[k] !== 1) continue;
    const c = cost[i] + price(k);
    if (c < cost[k] - 1e-4) { cost[k] = c; back[k] = i; queue.push(k); }
  }
  const out = [];
  for (let i = goal; i >= 0 && cost[goal] < Infinity; i = back[i]) out.push(i);
  return out;
}
/** Số bước từ ô `from` tới mọi ô có `open[i]`. */
function steps(open, n, from) {
  const far = new Int32Array(n * n).fill(-1), queue = [from];
  far[from] = 0;
  for (const i of queue) for (const k of [i + 1, i - 1, i + n, i - n]) if (open[k] && far[k] < 0) { far[k] = far[i] + 1; queue.push(k); }
  return far;
}

/**
 * Gieo lúa kín mọi chỗ trừ đường mòn, bãi, và ngõ khoét thêm: ngõ cụt tới từng bàn thờ, một lối tắt nối hai bãi mà đường mòn đi vòng.
 * Chỉ lấp phần ngoài một khối ngõ đã liền nhau, nên không bao giờ cắt rời bãi, cổng, trụ hay rương.
 */
function finish(d, rng) {
  d.route = routeOf(d);
  // Tay bù nhìn chỉ dọc lối chính.
  lineRoute(d, 'scare', 13, (p) => { const yaw = Math.atan2(p.nx, p.nz); return { yaw: Math.sin(yaw) + Math.cos(yaw) < 0 ? yaw + Math.PI : yaw }; });
  const n = d.size, { cells } = d, open = new Uint8Array(n * n), cell = (x, z) => z * n + x;
  const camps = d.rooms.slice(1), spots = [...d.exits, ...d.shrines, d.waypoint, d.chest].filter(Boolean);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    if (cells[cell(x, z)] !== 1) continue;
    const wide = 2.7 + 0.8 * Math.sin(x * 0.7 + 1.3 * Math.sin(z * 0.4)) * Math.sin(z * 0.6);
    const near = d.trailAt(toWorld(x), toWorld(z)) < wide || spots.some((s) => Math.max(Math.abs(s.x - x), Math.abs(s.z - z)) < 2);
    if (near || d.rooms.some((r) => x >= r.x - 1 && z >= r.z - 1 && x <= r.x + r.w && z <= r.z + r.h)) open[cell(x, z)] = 1;
  }
  for (const p of d.route) open[cell(Math.floor(p.x / CELL), Math.floor(p.z / CELL))] = cellAt(d, Math.floor(p.x / CELL), Math.floor(p.z / CELL)) === 1 ? 1 : 0;
  // Khoét ngõ rộng hai ô, ngoằn ngoèo theo nhiễu cho khỏi thẳng đuột.
  const bend = Float32Array.from({ length: n * n }, () => 1 + 2.4 * rng.next());
  const dig = (path) => { for (const i of path) for (const k of [i, i + 1, i + n, i + n + 1]) if (cells[k] === 1) open[k] = 1; };
  const main = () => steps(open, n, cell(d.start.cx, d.start.cz)).map((v) => (v >= 0 ? 1 : 0));
  d.stubs = [];
  for (const s of [...spots, ...camps.map((r) => ({ x: r.cx, z: r.cz }))]) {
    const got = main(), goal = [0, 1, -1, n, -n].map((k) => cell(s.x, s.z) + k).find((i) => cells[i] === 1);
    if (goal === undefined || got[goal]) continue;
    const path = lane(d, got, goal, (k) => bend[k]);
    dig(path);
    if (d.shrines.includes(s)) d.stubs.push({ x: s.x, z: s.z, long: path.length });
  }
  // Lối tắt: cặp bãi gần nhau nhất tính theo đường chim bay mà đi theo ngõ thì xa nhất.
  let best = null;
  for (const a of camps) {
    const far = steps(open, n, cell(a.cx, a.cz));
    for (const b of camps) {
      const air = Math.hypot(a.cx - b.cx, a.cz - b.cz), walk = far[cell(b.cx, b.cz)];
      if (a !== b && air < 26 && walk > 0 && (!best || walk / air > best.gain)) best = { a, b, gain: walk / air, walk };
    }
  }
  if (best) {
    const from = new Uint8Array(n * n), goal = cell(best.b.cx, best.b.cz);
    from[cell(best.a.cx, best.a.cz)] = 1;
    dig(lane(d, from, goal, (k) => bend[k] + (open[k] ? 3 : 0)));
    d.shortcut = { from: best.a.name, to: best.b.name, long: best.walk, short: steps(open, n, cell(best.a.cx, best.a.cz))[goal] };
  }
  const got = main(), crop = new Uint8Array(n * n);
  for (let i = 0; i < n * n; i++) if (cells[i] === 1 && !got[i]) crop[i] = 1;
  const put = (kind, x, z, more) => { const o = { kind, x, z, w: 1, h: 1, ...d.theme.props[kind], ...more }; for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) { cells[cell(x + i, z + j)] = 2; crop[cell(x + i, z + j)] = 0; } d.obstacles.push(o); return o; };
  const all = (x, z, w, h, test) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!test(cell(x + i, z + j))) return false; return true; };
  d.mills = turnMills(d, crop, all, put);
  // Mép ngõ: bờ đá ở miền giữa, rào cháy ở miền xa, chỗ còn lại lúa mọc sát đường.
  for (let z = 1; z < n - 2; z++) for (let x = 1; x < n - 2; x++) {
    const { hedge } = d.theme.biomes[d.biomeAt(toWorld(x), toWorld(z))];
    if (!hedge || !crop[cell(x, z)] || !rng.chance(hedge[2])) continue;
    const faces = (w, h, a, b) => all(x, z, w, h, (i) => crop[i]) && (all(x + a, z + b, w, h, (i) => got[i]) || all(x - a, z - b, w, h, (i) => got[i]));
    if (faces(2, 1, 0, 1)) put(hedge[0], x, z);
    else if (faces(1, 2, 1, 0)) put(hedge[1], x, z);
  }
  for (let i = 0; i < n * n; i++) if (crop[i]) put(d.theme.biomes[d.biomeAt(toWorld(i % n), toWorld((i / n) | 0))].crop, i % n, (i / n) | 0);
}

/** Cối gió dựng giữa ruộng: chỉ ở chỗ cả thân lẫn cánh không che ô nào có người đi, và có ngõ chạy ngang hông. */
function turnMills(d, crop, all, put) {
  const n = d.size, found = [], site = landmarkSite(d), taken = site ? [site] : [], walk = (x, z) => cellAt(d, Math.floor(x / CELL), Math.floor(z / CELL)) === 1 && !crop[Math.floor(z / CELL) * n + Math.floor(x / CELL)];
  const list = [];
  for (let z = 2; z < n - 3; z++) for (let x = 2; x < n - 3; x++) {
    if (!all(x, z, 2, 2, (i) => crop[i])) continue;
    const cx = (x + 1) * CELL, cz = (z + 1) * CELL;
    let clear = true;
    for (let k = -2; clear && k <= 6; k++) for (let s = -3; s <= 3; s++) if (walk(cx - (k * H) + s * H, cz - (k * H) - s * H)) { clear = false; break; }
    if (!clear) continue;
    let near = 99;
    for (let j = -6; j <= 7; j++) for (let i = -6; i <= 7; i++) if (walk(cx + i * CELL, cz + j * CELL)) near = Math.min(near, Math.abs(i - j) + 2 * Math.abs(i + j)); // đứng ngang hông cối thì cả cánh mới lọt khung hình
    list.push({ x, z, cx, cz, near });
  }
  for (const c of list.sort((a, b) => a.near - b.near)) {
    if (found.length === 4) break;
    if (taken.some((t) => Math.hypot(t.x - c.cx, t.z - c.cz) < 34)) continue;
    const yaw = Math.PI / 4 + 0.3 * Math.sin(c.x * 3 + c.z);
    put('windmill', c.x, c.z, { yaw });
    taken.push({ x: c.cx, z: c.cz });
    found.push({ x: c.cx, z: c.cz, yaw, k: SMALL, y: 0 });
  }
  return found;
}

// ---------- cánh quay, lúa, vết xe ----------
const TURN = new THREE.Matrix4(), SPIN = new THREE.Matrix4();
/** Cánh cối: lưới riêng cho từng cối, quay trong lúc vẽ nên khỏi cần ai gọi mỗi khung hình. */
function sails(d, scene, uniforms) {
  const site = landmarkSite(d), mills = [...(d.mills ?? [])];
  if (site) mills.push({ x: site.x, z: site.z, yaw: Math.PI / 4, k: BIG, y: -SINK });
  const made = prop('mill_sail0'), dressed = scene.getObjectByName('mill_tower0')?.material;
  let shape = made?.geometry, paint = dressed;
  if (!shape || !paint) {
    const b = new Builder();
    for (let a = 0; a < 4; a++) { const c = Math.cos(a * 1.571 + 0.785), s = Math.sin(a * 1.571 + 0.785); limb(b, [0, 0, 0], [c * REACH, s * REACH, 0], 0.07, WOOD); for (let i = 1; i < 8; i++) { const r = i * 0.33; limb(b, [c * r, s * r, 0], [c * r - s * 0.7, s * r + c * 0.7, 0.05], 0.025, SACK); } }
    [shape, paint] = [b.build(), new THREE.MeshLambertMaterial({ vertexColors: true })];
  }
  const lift = made && dressed ? -2.75 : 0; // cánh nướng sẵn có tâm ở cao 2,75
  mills.forEach((m, i) => {
    const mesh = new THREE.InstancedMesh(shape, paint, 1);
    const pose = new THREE.Matrix4().makeRotationY(m.yaw).setPosition(m.x, m.y, m.z).scale(new THREE.Vector3(m.k, m.k, m.k)).multiply(new THREE.Matrix4().makeTranslation(0, HUB[0], -HUB[1]));
    const set = () => { SPIN.makeRotationZ(-(uniforms.uTime.value * 0.42 + i * 1.3)); mesh.setMatrixAt(0, TURN.multiplyMatrices(pose, SPIN).multiply(SPIN.makeTranslation(0, lift, 0))); mesh.instanceMatrix.needsUpdate = true; };
    mesh.setColorAt(0, new THREE.Color(1, 1, 1));
    set();
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3().setFromMatrixPosition(pose), REACH * m.k + 1);
    mesh.onBeforeRender = set;
    mesh.castShadow = mesh.receiveShadow = true;
    paint.addEventListener('dispose', () => mesh.dispose());
    scene.add(mesh);
  });
}

/** Lúa đứng kín từng ô, ngả theo gió, sáng lên từng đợt khi gió lướt qua mặt ruộng. */
function wheat(scene, d, uniforms) {
  const rng = makeRng(d.start.cx * 53 + d.start.cz * 7), pose = new THREE.Object3D(), color = new THREE.Color(), m = plantMaterial(uniforms), base = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'wheat';
  m.onBeforeCompile = (s) => {
    base(s);
    s.uniforms.uNoise = uniforms.uNoise;
    s.uniforms.uTime = uniforms.uTime;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise; uniform float uTime;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wave = texture2D(uNoise, vWorld.xz * 0.018 - vec2(uTime * 0.021, uTime * 0.012)).r, patchy = texture2D(uNoise, vWorld.xz * 0.05).g;
        diffuseColor.rgb *= (0.72 + 0.5 * patchy) * (0.86 + 0.7 * smoothstep(0.5, 0.72, wave) * smoothstep(0.5, 1.2, vWorld.y));`);
  };
  const beds = { wheat: [], burnt: [] };
  for (const o of d.obstacles) {
    if (!beds[o.kind]) continue;
    const lone = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => cellAt(d, o.x + i, o.z + j) === 1);
    for (let k = 0; k < 7; k++) { // rải đều trong ô, mép ngõ thưa và ngả ra
      const a = k * 2.4 + o.x, r = k ? 0.88 : 0;
      beds[o.kind].push({ x: toWorld(o.x) + Math.cos(a) * r + rng.range(-0.18, 0.18), z: toWorld(o.z) + Math.sin(a) * r + rng.range(-0.18, 0.18), s: rng.range(0.84, 1.04) * (lone ? 0.9 : 1), t: rng.range(0.72, 1.12) });
    }
  }
  const shapes = {
    wheat: [{ n: 20, h: [0.85, 1.22], w: 0.02, reach: 0.52, out: 0.16, drop: 0.07, heads: 3 }, GOLD],
    burnt: [{ n: 16, h: [0.3, 0.85], w: 0.02, reach: 0.5, out: 0.3, drop: 0.04, heads: 1 }, [0.2, 0.165, 0.15]],
  };
  for (const kind in beds) {
    if (!beds[kind].length) continue;
    const [shape, tint] = shapes[kind], mesh = new THREE.InstancedMesh(sward(shape, 11), m, beds[kind].length);
    beds[kind].forEach((o, i) => {
      pose.position.set(o.x, 0, o.z);
      pose.rotation.y = i * 2.4;
      pose.scale.setScalar(o.s);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      mesh.setColorAt(i, color.setRGB(...tone(tint, o.t)));
    });
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    tend(mesh, uniforms);
    m.addEventListener('dispose', () => mesh.dispose());
    scene.add(mesh);
  }
}

const RUTS = /* glsl */`
  // Hai rãnh bánh xe bò, rơm rụng dồn mép rãnh, vết móng giữa đường.
  vec4 rough = texture2D(uNoise, p * 0.1), bits = texture2D(uNoise, p * 0.47);
  float side = sign(vLay.x), wob = (texture2D(uNoise, vec2(vLay.y * 0.015, 0.4 + side * 0.06)).r - 0.5) * 0.6, x = abs(vLay.x * 1.6 + wob) - 0.62 + (bits.r - 0.5) * 0.12;
  float worn = smoothstep(0.32, 0.46, rough.g), rut = smoothstep(0.2, 0.05, abs(x)) * worn, chaff = smoothstep(0.5, 0.8, bits.g * 0.6 + bits.a * 0.5) * smoothstep(0.6, 0.0, abs(abs(x) - 0.28)), hoof = smoothstep(0.32, 0.1, abs(vLay.x * 1.6 + wob)) * smoothstep(0.52, 0.62, bits.b);
  color = vec3(0.05, 0.03, 0.03) * rut * 0.8 + vec3(0.3, 0.23, 0.13) * chaff * 0.5 + vec3(0.05, 0.03, 0.03) * hoof * 0.35; cover = clamp(rut * 0.8 + chaff * 0.5 + hoof * 0.35, 0.0, 0.8);`;

const scatter = {
  straws(b, rng) { for (let i = rng.int(6, 13); i > 0; i--) b.add(SHAPE.stick, [rng.range(-0.8, 0.8), 0.03, rng.range(-0.8, 0.8)], [0.014, rng.range(0.25, 0.6), 0.014], tone(STRAW, rng.range(0.6, 1.1)), [1.5, rng.range(0, 3), rng.range(0, 3)], false); },
  husks(b, rng) { flakes(b, rng, rng.int(12, 24), 1.1, [0.03, 0.07], [[0.5, 0.42, 0.26], [0.36, 0.31, 0.2]]); },
  cinders(b, rng) { for (let i = rng.int(4, 8); i > 0; i--) b.add(rng.pick(SHAPE.rocks), [rng.range(-0.6, 0.6), 0.04, rng.range(-0.6, 0.6)], [0.14, 0.07, 0.12], rng.chance(0.12) ? EMBER : CHAR, [i, i, 0], false); },
  plank(b, rng) { for (let i = rng.int(1, 3); i > 0; i--) b.add(SHAPE.box, [rng.range(-0.4, 0.4), 0.04, rng.range(-0.4, 0.4)], [rng.range(0.6, 1.2), 0.05, 0.16], tone(OAK, rng.range(0.5, 0.8)), [0.04, i * 1.3, 0.03], false); },
};

const deadTree = baked(WILD.deadTree, ['wild_tree0', 'wild_tree1', 'wild_tree2'], { spin: 3.14, k: [0.84, 1] });
const DRY = [0.7, 0.53, 0.26], OLIVE = [0.34, 0.32, 0.16];
const grove = { rimChance: 0.22, rim: (b, rng) => deadTree(b, rng, null, { size: rng.range(0.9, 1.35) }) };

export default {
  ground: 'soil',
  path: [1.3, 1.16, 0.92],
  mist: [0.42, 0.26, 0.2, 0.34],
  sea: [[0.1, 0.06, 0.085], [0.42, 0.24, 0.2]],
  shaft: [0.9, 0.46, 0.18],
  mood: { fog: 0x4a3540, density: 0.0085, sky: 0xc0aebc, ground: 0x565a80, ambient: 1.0, moon: 0xffd0a0, moonPower: 2.6, lamp: 90 },
  props: {
    wheat: { top: 1.35 }, burnt: { top: 1.05 }, wallX: { w: 2, top: 1.35 }, wallZ: { h: 2, top: 1.35 }, railX: { w: 2, top: 1.35 }, railZ: { h: 2, top: 1.35 },
    windmill: { w: 2, h: 2, top: 5.35 }, hay: { w: 2, h: 2, top: 2.45 }, stook: { top: 1.7 }, scare: { top: 2.6, slim: true }, cart: { w: 2, top: 1.75 }, barn: { w: 2, h: 2, top: 2.1 },
    millstone: { top: 1.35 }, sacks: { top: 1.35 }, shock: { top: 1.4 }, deadTree: { top: 6, slim: true },
    campfire: { top: 0.6, lights: [[0, 0.22, 0, 1.4]] }, pyre: { top: 1, lights: [[0, 0.35, 0, 1.7]] },
  },
  gate: { post: sailGate, ring: beamRing, light: { color: 0xffa64c } },
  landmark: {
    r: 3.1, high: 9, lights: [[0.1, 1, 4.2, 0.3, { flame: false }]], // cửa sổ cối có đèn: ai đó còn thức
    draw: (b, rng, extra) => { if (!b.prop('mill_tower0', [0, -SINK, 0], 0, BIG)) sub(b, extra, 0, 0, 0, () => tower(b)); },
  },
  make: {
    wheat: () => {}, burnt: () => {}, wallX, wallZ, railX, railZ, windmill: tower, campfire: TOWN.campfire, pyre, deadTree,
    hay: baked(hay, ['mill_hay0'], { spin: 0.4, k: [0.94, 1.01] }), stook: baked(stook, ['mill_hay1'], { spin: 3.14 }), scare: baked(scare, ['mill_scare0', 'mill_scare1'], { spin: 0.15, k: [0.96, 1.04] }),
    cart: baked(cart, ['mill_cart0'], { spin: 0.1 }), barn: baked(barn, ['mill_barn0'], { spin: 0.08, k: [0.98, 1.04] }), millstone: baked(stones, ['mill_stone0'], { spin: 0.6 }), sacks: baked(sacks, ['mill_sack0'], { spin: 0.6 }), shock: baked(shock, ['mill_shock0'], { spin: 3.14 }),
  },
  moss: [0.2, 0.15, 0.05, 0.6],
  pebble: 'mill_pebble',
  scatter,
  finish,
  dress(scene, d, uniforms) {
    scene.add(veil(d, uniforms, {}, RUTS, ribbon(d.route, 1.6, 0.014)));
    sails(d, scene, uniforms);
    wheat(scene, d, uniforms);
    meadow(scene, d, uniforms);
  },
  // `crop`: thứ mọc kín ngoài ngõ; `hedge`: vật chắn mép ngõ theo trục x, theo trục z, và độ dày.
  biomes: {
    wheat: {
      names: ['Ruộng Bỏ Gặt', 'Hội Bù Nhìn', 'Sân Đập Lúa', 'Đụn Rơm Thở'], label: '#f0cf86', crop: 'wheat',
      big: ['hay'], fire: 'campfire', edge: ['stook', 'shock', 'shock', 'cart', 'scare'], stray: ['stook', 'shock', 'shock', 'scare', 'cart', 'hay'], density: 0.05,
      soil: [0.62, 0.58, 0.46], cliff: [0.95, 0.8, 0.62], straw: STRAW,
      lush: 0.5, plants: [['tuft', DRY], ['tall', DRY], ['tuft', OLIVE]],
      litter: 0.34, small: ['straws', 'straws', 'husks', 'husks', 'plank'], ...grove,
    },
    stone: {
      names: ['Bờ Đá Chín Khúc', 'Vườn Thớt Cối', 'Ngõ Xe Bò', 'Chòi Người Xay'], label: '#d8d0b8', crop: 'wheat', hedge: ['wallX', 'wallZ', 0.85],
      big: ['hay'], fire: 'campfire', edge: ['millstone', 'sacks', 'cart', 'shock', 'sacks'], stray: ['millstone', 'sacks', 'deadTree', 'stook', 'cart'], density: 0.06,
      soil: [0.6, 0.6, 0.5], cliff: [0.95, 0.86, 0.72], straw: STRAW,
      lush: 0.55, plants: [['tuft', OLIVE], ['tall', DRY], ['bush', OLIVE], ['tuft', DRY]],
      litter: 0.3, small: ['husks', 'straws', 'rubble', 'plank', 'straws'], ...grove,
    },
    burnt: {
      names: ['Chuồng Cháy', 'Kho Thóc Đen', 'Bãi Rạ Khói', 'Máng Ăn Trống'], label: '#e39a76', crop: 'burnt', hedge: ['railX', 'railZ', 0.45],
      big: ['barn', 'barn'], fire: 'pyre', edge: ['deadTree', 'stook', 'cart', 'sacks'], stray: ['deadTree', 'deadTree', 'barn', 'cart', 'scare'], density: 0.05,
      soil: [0.34, 0.32, 0.36], cliff: [0.66, 0.54, 0.5], straw: [0.4, 0.3, 0.2],
      lush: 0.3, plants: [['thorn', [0.17, 0.12, 0.11]], ['tuft', [0.4, 0.28, 0.16]]],
      litter: 0.32, small: ['cinders', 'cinders', 'cinders', 'plank', 'bones', 'straws'], ...grove,
    },
  },
};
