import * as THREE from 'three';
import { ball, box, cyl, mat, rock, tube } from '../entities/models/kit.js';
import { toWorld } from '../world/dungeon.js';
import { canStand, findPath } from '../world/pathfinding.js';
import { build, solid } from './portal.js';
import { Relic } from './shrines.js';

const WOOD = mat(0x5a4028, 0, 0.92), PLANK = mat(0x8a6a42, 0, 0.9), DARK = mat(0x1e150e, 0, 0.95), STONE = mat(0x7c7f88, 0, 0.9), IRON = mat(0x6d7078, 0.9, 0.42);
const STRAW = mat(0xd8ab52, 0, 0.9), MOSS = mat(0x4f7a4a, 0, 0.95), FLAME = mat(0x3a1c06, 0, 0.5, 1);
const NEAR = 10, AHEAD = 14, APART = 9; // nhắc một lần khi tới gần; tay biển chỉ về chỗ đường ấy tới sau chừng này; hai đường cách nhau chừng này là đã rẽ

/** Điểm cách nhau một đơn vị dọc đường đi. */
function walk(path) {
  const out = [];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], l = Math.hypot(b.x - a.x, b.z - a.z);
    for (let d = 0; d < l; d++) out.push({ x: a.x + ((b.x - a.x) * d) / l, z: a.z + ((b.z - a.z) * d) / l });
  }
  return out;
}

/** Chỗ dựng biển: giữa hai đường từ cổng thành tới hai lối `to`, nơi chúng vừa tách ra xa nhau; tay nào chỉ theo đường nấy. */
export function forkOf(map, to) {
  const from = { x: toWorld(map.start.cx), z: toWorld(map.start.cz) }, gates = to.map((id) => { const e = map.exits.find((o) => o.to === id); return { x: toWorld(e.x), z: toWorld(e.z) }; });
  const [a, b] = gates.map((g) => walk([from, ...findPath(map, from.x, from.z, g.x, g.z, 0.6)])), far = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), gap = (p, list) => Math.min(...list.map((q) => far(p, q)));
  const split = a.findIndex((p) => gap(p, b) > APART), at = split < 0 ? a.length - 1 : split, other = b.reduce((m, q, i) => (far(q, a[at]) < far(b[m], a[at]) ? i : m), 0);
  const mid = { x: (a[at].x + b[other].x) / 2, z: (a[at].z + b[other].z) / 2 };
  let best = mid, least = Infinity;
  for (let z = -8; z <= 8; z++) for (let x = -8; x <= 8; x++) {
    const p = { x: mid.x + x, z: mid.z + z }, l = Math.hypot(x, z);
    if (l < least && gates.every((g) => far(g, p) > 7) && gap(p, a) > 1.6 && gap(p, b) > 1.6 && canStand(map, p.x, p.z, 1)) { best = p; least = l; }
  }
  return { ...best, ways: [[a, at], [b, other]].map(([road, i], k) => { const p = road[Math.min(road.length - 1, i + AHEAD)]; return { to: to[k], yaw: Math.atan2(p.x - best.x, p.z - best.z) }; }) };
}

/** Biển chỉ đường ở ngã rẽ Hoang Dã: tay buộc dải rêu chỉ đầm, tay buộc bó lúa chỉ đồi. */
export class ForkSign extends Relic {
  constructor(game, record) {
    const { x, z, ways } = forkOf(record.map, ['swamp', 'mill']);
    super(game, record.group, { x: 0, z: 0 }, 0xffb45a, { x, z, r: 1, kind: 'page', name: 'Biển chỉ đường', use: () => game.ui.tale.play([
      'Hai tay biển, hai lối. Tay buộc dải rêu ghi: Đầm Lầy. Tay buộc bó lúa ghi: Đồi Cối Xay.',
      'Bên dưới có người khắc thêm bằng dao: lối nào cũng lên tới Cao Nguyên Tro Tàn. Chọn thứ mình chịu được, nước hay gió.',
    ]) });
    this.record = record;
    solid(build((k) => {
      k.add(tube([[0, -0.1, 0], [0.04, 1.2, 0], [-0.02, 2.75, 0]], [0.12, 0.1, 0.08], 8), WOOD, [0, 0, 0], [0, 0, 0], 1, true);
      for (let i = 0; i < 6; i++) k.add(rock(0.2 + (i % 3) * 0.06), STONE, [Math.sin(i * 1.05) * 0.3, 0.06, Math.cos(i * 1.05) * 0.3], [i, i * 2, 0], 1, true);
      k.add(box(0.5, 0.05, 0.05), IRON, [0.2, 2.68, 0]);
      k.add(cyl(0.1, 0.12, 0.04, 6), IRON, [0.42, 2.28, 0]); k.add(cyl(0.02, 0.12, 0.1, 6), IRON, [0.42, 2.57, 0]); k.add(ball(0.085, 9, 7), FLAME, [0.42, 2.41, 0], [0, 0, 0], [1, 1.4, 1]);
    }), this.mat, this.root);
    ways.forEach(({ to, yaw }, i) => {
      const arm = solid(build((k) => {
        k.add(box(0.07, 0.34, 1.35), PLANK, [0, 0, 0.72], [0, 0, 0], 1, true);
        k.add(box(0.07, 0.24, 0.24), PLANK, [0, 0, 1.4], [Math.PI / 4, 0, 0], 1, true); // mũi nhọn
        for (const s of [-1, 1]) for (let n = 0; n < 7; n++) k.add(box(0.012, 0.13 - (n % 3) * 0.03, 0.03), DARK, [s * 0.038, (n % 2) * 0.02, 0.36 + n * 0.13], [(n % 3 - 1) * 0.3, 0, 0]); // chữ khắc
        if (to === 'swamp') for (let n = 0; n < 4; n++) k.add(tube([[0.05, -0.1, 0.3 + n * 0.1], [0.08, -0.35, 0.32 + n * 0.1], [0.04, -0.55 - (n % 2) * 0.16, 0.3 + n * 0.1]], [0.035, 0.03, 0.01], 5), MOSS);
        else for (const s of [-1, 1]) for (let n = 0; n < 13; n++) k.add(cyl(0.035, 0.012, 0.75, 4), STRAW, [s * (0.07 + (n % 2) * 0.04), 0.02, 0.45 + (n - 6) * 0.02], [(n - 6) * 0.09, 0, 0]);
      }), this.mat, this.root);
      arm.position.y = 2.2 - i * 0.42;
      arm.rotation.y = yaw - this.root.rotation.y;
    });
    this.root.scale.setScalar(1.2);
    this.aura.visible = this.halo.visible = false; // biển gỗ thường, chỉ ngọn đèn là sáng
  }

  get targets() { return [this.target]; }

  update(dt) {
    this.u.uTime.value = this.time += dt;
    this.u.uGlow.value = 0.9 + Math.sin(this.time * 7) * 0.08;
    const { game, target: { x, z }, record: { memo } } = this, p = game.player;
    if (memo.fork || !game.running || Math.hypot(p.x - x, p.z - z) > NEAR) return;
    memo.fork = true;
    game.ui.toast('Đường chia đôi: qua Đầm Lầy hoặc lên Đồi Cối Xay. Lối nào cũng tới Cao Nguyên Tro Tàn.', '#e8c878');
  }
}
