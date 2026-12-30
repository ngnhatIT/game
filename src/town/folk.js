// Người trong thành: chọn điểm đi, trang phục dựng bằng code khoác lên rig có sẵn, và nếp sinh hoạt.
import * as THREE from 'three';
import { Actor, dist, turn, yawTo } from '../entities/actor.js';
import { createRig } from '../entities/models.js';
import { Kit, mat, ball, box, cyl, rock, ring, surf, tube, robe, blade } from '../entities/models/kit.js';
import { belt, boot, fist, rune, skull, spike } from '../entities/models/parts.js';
import { hood } from '../entities/models/heroes.js';
import { cellAt, toWorld } from '../world/dungeon.js';
import { moveCircle } from '../world/pathfinding.js';

// ---- Logic thuần
export function nearestTarget(list, x, z, range) {
  let best = null, bestD = range;
  for (const o of list) {
    const d = Math.hypot(o.x - x, o.z - z);
    if (d <= bestD) { bestD = d; best = o; }
  }
  return best;
}

/** Thứ phím F chọn: người đang có chuyện trong tầm thắng biển, rương, cổng; vật của việc đang làm thì gần hơn là được. Hỏi theo điểm trỏ chuột thì đưa `range` và chỉ tính gần xa. */
export function pressTarget({ deeds, quests }, list, x, z, reach, range) {
  const near = nearestTarget(list, x, z, range ?? reach);
  if (range != null || !near || near.kind === 'deed' || near.kind === 'npc') return near;
  return nearestTarget(list.filter((o) => o.kind === 'npc' && (deeds?.mark(o.id) || quests?.state?.(o.id) === 'ready')), x, z, reach) ?? near;
}

const SPOT_GAP = 5, KEEP_CLEAR = 4.5;

// Loang từ chỗ xuất phát nên hốc kín tự bị loại; cả 8 ô quanh phải trống để không đứng sát tường.
export function walkSpots(map, rng, max = 14) {
  const S = map.size, first = map.start.cz * S + map.start.cx, seen = new Uint8Array(S * S), queue = [first], open = [];
  const keep = [map.portal, ...[map.waypoint, map.rift].filter(Boolean), ...map.npcs];
  seen[first] = 1;
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i], x = c % S, z = (c - x) / S;
    let free = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (cellAt(map, x + dx, z + dz) !== 1) continue;
      free++;
      const n = c + dz * S + dx;
      if (dx && dz || seen[n]) continue;
      seen[n] = 1;
      queue.push(n);
    }
    const p = { x: toWorld(x), z: toWorld(z) };
    if (free === 9 && keep.every((k) => Math.hypot(toWorld(k.x) - p.x, toWorld(k.z) - p.z) >= KEEP_CLEAR)) open.push(p);
  }
  const spots = [];
  while (open.length && spots.length < max) {
    const [p] = open.splice(rng.int(0, open.length - 1), 1);
    if (spots.every((s) => dist(s, p) >= SPOT_GAP)) spots.push(p);
  }
  return spots;
}

export function nextSpot(spots, me, people, rng) {
  const ok = spots.filter((s) => dist(s, me) > 4 && !people.some((p) => p !== me && (p.spot === s || dist(p, s) < 2)));
  return ok.length ? rng.pick(ok) : null;
}

// ---- Trang phục và đạo cụ
const SKIN = mat(0xc9966f, 0, 0.6), SKIN_OLD = mat(0xb58a6c, 0, 0.7), EYE = mat(0x0a0706, 0, 0.3);
const LEATHER = mat(0x5a3a24, 0, 0.75), LEATHER_D = mat(0x33221a, 0, 0.85), WOOD = mat(0x6b4a2c, 0, 0.9), LINEN = mat(0xb7a688, 0, 0.95);
const IRON = mat(0x787c86, 0.9, 0.42), BRASS = mat(0xb9853c, 0.9, 0.35), STEEL = mat(0xb4bac6, 0.95, 0.28, 0.35);
const BONE = mat(0xcdbd96, 0, 0.65), GLOW = mat(0x1a0d05, 0, 0.4, 1);

const WEAR = {
  torso(k, o) {
    const b = o.girth ?? 1;
    k.add(robe([[0.6, 0.08, 0.08], [0.5, 0.2, 0.14], [0.25, 0.175 * b, 0.15 * b], [0.02, 0.18 * b, 0.165 * b], [-0.1, 0.2 * b, 0.19 * b]], { depth: 0.04, tatter: 0, sway: 0, rows: 8 }), o.cloth);
    k.add(robe([[0.63, 0.1, 0.1], [0.53, 0.245, 0.17], [0.4, 0.29, 0.21], [0.3, 0.3, 0.23]], { gap: 0.5, tatter: 0.07, sway: 0.2, folds: 7, rows: 6 }), o.trim);
    k.add(tube([[-0.13, 0.6, 0.08], [0, 0.55, 0.155], [0.13, 0.6, 0.08]], [0.03, 0.038, 0.03]), o.trim);
    k.add(ball(0.022, 8, 6), BRASS, [0, 0.535, 0.19]);
    belt(k, LEATHER, BRASS, 0, 0.19 * b, 0.178 * b);
    k.add(ball(1, 9, 7), LEATHER, [-0.17 * b, -0.09, 0.12], [0, 0, 0], [0.055, 0.075, 0.045]);
    if (o.beads) {
      k.add(tube([[-0.14, 0.55, 0.1], [0, 0.26, 0.21], [0.14, 0.55, 0.1]], [0.008, 0.008, 0.008]), LEATHER_D);
      for (let i = -2; i < 3; i++) i ? spike(k, BONE, [i * 0.045, 0.3 + Math.abs(i) * 0.05, 0.2], [i * 0.047, 0.26 + Math.abs(i) * 0.05, 0.22], [i * 0.05, 0.2 + Math.abs(i) * 0.05, 0.21], 0.016) : skull(k, BONE, GLOW, [0, 0.25, 0.215], 0.035, { jaw: false });
    }
    if (o.pack) {
      // Gùi hàng cao quá đầu: nhìn từ xa đã biết là lái buôn
      k.add(box(0.46, 0.52, 0.28), LEATHER, [0, 0.27, -0.35], [0.06, 0, 0], 1, true);
      k.add(box(0.5, 0.07, 0.32), WOOD, [0, 0.55, -0.36], [0.06, 0, 0], 1, true);
      k.add(cyl(0.1, 0.1, 0.62, 12), o.trim, [0, 0.68, -0.36], [0, 0, Math.PI / 2]);
      k.add(cyl(0.075, 0.075, 0.5, 12), LINEN, [0.02, 0.83, -0.38], [0, 0.12, Math.PI / 2]);
      for (const s of [-1, 1]) {
        k.add(ring(0.103, 0.014, 14), LEATHER_D, [s * 0.17, 0.68, -0.36], [0, Math.PI / 2, 0]);
        k.add(tube([[s * 0.13, 0.56, -0.2], [s * 0.17, 0.53, 0.1], [s * 0.15, 0.2, 0.17], [s * 0.2, 0.05, -0.18]], [0.022, 0.026, 0.024, 0.02]), LEATHER_D);
        k.add(ball(1, 9, 7), s > 0 ? BRASS : IRON, [s * 0.29, 0.2, -0.36], [0, 0, 0], [0.07, 0.1, 0.09]);
        k.add(tube([[s * 0.28, 0.45, -0.36], [s * 0.31, 0.36, -0.36], [s * 0.29, 0.28, -0.36]], [0.008, 0.008, 0.008]), LEATHER_D);
      }
      k.add(ball(1, 9, 7), GLOW, [0.2, 0.92, -0.38], [0, 0, 0], [0.035, 0.05, 0.035]);
    }
  },
  head(k, o) {
    const skin = o.old ? SKIN_OLD : SKIN, z = o.hood ? 0.06 : 0.02;
    k.add(cyl(0.05, 0.055, 0.13), skin, [0, 0, 0]);
    if (!o.masked) {
      k.add(ball(1, 14, 11), skin, [0, 0.12, z], [0, 0, 0], [0.088, 0.115, 0.1]);
      k.add(tube([[0, 0.15, z + 0.09], [0, 0.115, z + 0.12], [0, 0.095, z + 0.095]], [0.011, 0.018, 0.012], 6, 5), skin);
      for (const s of [-1, 1]) {
        k.add(ball(0.013, 7, 5), EYE, [s * 0.036, 0.137, z + 0.088]);
        k.add(box(0.036, 0.011, 0.02), o.hair, [s * 0.037, 0.163, z + 0.088], [0, 0, s * -0.12]);
        k.add(ball(0.02, 6, 5), skin, [s * 0.088, 0.12, z]);
      }
    }
    if (o.beard) for (let i = -2; i < 3; i++) k.add(tube([[i * 0.032, 0.075, z + 0.085 - Math.abs(i) * 0.014], [i * 0.028, 0.0, z + 0.11], [i * 0.012, -0.03 - o.beard, z + 0.1]], [0.026, 0.03, 0.004]), o.hair);
    if (o.hood) hood(k, o.trim, { r: 0.165, peak: o.peak ?? 0.08, gap: 1.75, lining: o.masked ? EYE : LEATHER_D });
    if (o.masked) {
      for (const s of [-1, 1]) k.add(ball(1, 8, 6), GLOW, [s * 0.045, 0.13, 0.13], [0, 0, s * 0.35], [0.026, 0.012, 0.016]);
      // Mạng che đính xương trước mặt Bà Đồng
      k.add(surf(8, 5, (u, v) => { const x = u * 2 - 1; return [x * 0.12, 0.1 - v * (0.15 - x * x * 0.05), 0.15 - x * x * 0.06 + v * 0.02]; }, true), o.cloth);
      for (let i = -2; i < 3; i++) k.add(rock(0.014), BONE, [i * 0.045, 0.2 - Math.abs(i) * 0.008, 0.155 - i * i * 0.008], [i, 0, 0], 1, true);
    }
    if (o.head === 'hat') {
      k.add(surf(28, 6, (u, v) => { const a = -u * Math.PI * 2, r = 0.09 + v * 0.17; return [Math.sin(a) * r, 0.205 - v * 0.035 + 0.025 * v * Math.cos(a * 2), Math.cos(a) * r + 0.01]; }, true), o.trim);
      k.add(cyl(0.075, 0.108, 0.13, 14), o.trim, [0, 0.265, 0], [-0.1, 0, 0]);
      k.add(cyl(0.107, 0.11, 0.03, 14), LEATHER_D, [0, 0.217, 0.004], [-0.1, 0, 0]);
      k.add(tube([[0.1, 0.22, 0], [0.15, 0.33, -0.05], [0.13, 0.42, -0.14]], [0.008, 0.022, 0.002]), LINEN);
    } else if (o.head === 'cap') {
      k.add(ball(1, 14, 8), o.trim, [0, 0.185, 0], [-0.15, 0, 0], [0.108, 0.075, 0.12]);
      k.add(ring(0.103, 0.017, 18), LEATHER, [0, 0.172, 0.006], [Math.PI / 2 - 0.15, 0, 0], [1, 1.1, 1]);
    } else if (o.head === 'bun') {
      k.add(ball(1, 14, 10), o.hair, [0, 0.145, -0.02], [0, 0, 0], [0.105, 0.115, 0.112]);
      k.add(ball(1, 10, 8), o.hair, [0, 0.21, -0.13], [0, 0, 0], [0.062, 0.058, 0.055]);
      k.add(cyl(0.006, 0.006, 0.2, 5), BRASS, [0, 0.215, -0.13], [0, 0, 1.2]);
    }
  },
  skirt(k, o) {
    const b = o.girth ?? 1;
    k.add(robe([[0.99, 0.18 * b, 0.165 * b], [0.6, 0.235 * b, 0.225 * b], [0.3, 0.28, 0.285], [0.1, 0.32, 0.335]], { tatter: 0.06, depth: 0.11, folds: 9 }), o.cloth);
    k.add(robe([[0.96, 0.195 * b, 0.18 * b], [0.75, 0.235 * b, 0.22 * b], [0.55, 0.262 * b, 0.25 * b]], { gap: 1.3, tatter: 0.08, depth: 0.08, seed: 3, sway: 0.6, folds: 7 }), o.trim);
    if (o.apron) k.add(surf(6, 9, (u, v) => { const x = u * 2 - 1; return [x * (0.12 + v * 0.05), 0.95 - v * 0.62, (0.185 + v * 0.12) * b - x * x * 0.05, 0.8 * v ** 1.4]; }, true), o.apron);
    if (o.beads) for (let i = 0; i < 3; i++) rune(k, GLOW, [0, 0.74 - i * 0.17, 0.25 + i * 0.034], 0.09, i * 3 + 1);
    for (const s of [-1, 1]) boot(k, LEATHER_D, s, 0.1);
  },
  arm(k, o) { k.add(tube([[0, 0.03, 0], [0, -0.14, 0], [0, -0.29, 0]], [0.075, 0.066, 0.058], 9), o.cloth); },
  fore(k, o) {
    k.add(robe([[0.03, 0.06, 0.06], [-0.1, 0.066, 0.07], [-0.19, 0.075 * (o.sleeve ?? 1), 0.085 * (o.sleeve ?? 1)]], { seg: 16, rows: 5, folds: 3, tatter: 0.02, sway: 0 }), o.trim);
    k.add(tube([[0, 0, 0], [0, -0.25, 0]], [0.036, 0.029], 7), o.old ? SKIN_OLD : SKIN);
    fist(k, o.old ? SKIN_OLD : SKIN, -0.265, 0.042);
  },
};

function lantern(k, y, z) {
  k.add(ring(0.045, 0.007, 12), IRON, [0, y + 0.17, z]);
  k.add(cyl(0.02, 0.085, 0.06, 6), IRON, [0, y + 0.1, z], [0, 0, 0], 1, true);
  k.add(cyl(0.075, 0.08, 0.03, 6), IRON, [0, y - 0.1, z], [0, 0, 0], 1, true);
  k.add(ball(1, 9, 7), GLOW, [0, y - 0.01, z], [0, 0, 0], [0.045, 0.07, 0.045]);
  for (let i = 0; i < 6; i++) k.add(cyl(0.006, 0.006, 0.18, 4), IRON, [Math.cos(i * 1.047) * 0.07, y, z + Math.sin(i * 1.047) * 0.07]);
}

const HELD = {
  hammer(k) {
    k.add(tube([[0, -0.2, 0], [0, 0.5, 0]], [0.022, 0.019], 7, 5), WOOD);
    k.add(box(0.12, 0.13, 0.2), IRON, [0, 0.47, 0], [0, 0, 0], 1, true);
    k.add(cyl(0.085, 0.07, 0.07, 8), STEEL, [0, 0.47, 0.13], [Math.PI / 2, 0, 0], 1, true);
    k.add(cyl(0.03, 0.075, 0.12, 4), IRON, [0, 0.47, -0.15], [-Math.PI / 2, Math.PI / 4, 0], 1, true);
    k.add(ring(0.026, 0.008, 10), BRASS, [0, 0.38, 0], [Math.PI / 2, 0, 0]);
  },
  pole(k) {
    k.add(tube([[0, -0.95, 0], [0, 0, 0.012], [0, 0.95, 0], [0, 1.12, 0.12], [0, 1.08, 0.27]], [0.02, 0.022, 0.02, 0.017, 0.01], 7, 18), WOOD);
    lantern(k, 0.86, 0.27);
  },
  lantern(k) { lantern(k, -0.2, 0); },
  basket(k) {
    k.add(ring(0.16, 0.013, 14, Math.PI), WOOD, [0, -0.17, 0]);
    k.add(robe([[-0.15, 0.17, 0.13], [-0.25, 0.165, 0.125], [-0.33, 0.12, 0.09], [-0.335, 0.01, 0.01]], { seg: 22, rows: 6, folds: 11, depth: 0.05, tatter: 0, sway: 0 }), WOOD);
    k.add(ring(0.165, 0.018, 18), LEATHER, [0, -0.155, 0], [Math.PI / 2, 0, 0], [1, 0.78, 1]);
    const FRUIT = [mat(0xa33a22, 0, 0.5), mat(0xb98a2e, 0, 0.6), mat(0x5f7a34, 0, 0.6)];
    for (let i = 0; i < 7; i++) k.add(ball(0.045, 8, 6), FRUIT[i % 3], [Math.cos(i * 2.4) * 0.04 * Math.sqrt(i), -0.135, Math.sin(i * 2.4) * 0.035 * Math.sqrt(i)]);
  },
  cane(k) {
    k.add(tube([[0, -0.8, 0.02], [0.01, -0.35, -0.01], [-0.01, 0.1, 0.015], [0.02, 0.36, 0], [0, 0.45, 0.07], [0, 0.38, 0.12]], [0.014, 0.02, 0.019, 0.026, 0.02, 0.01], 7, 18), WOOD);
  },
  halberd(k) {
    k.add(tube([[0, -0.95, 0], [0, 1.2, 0]], [0.021, 0.019], 7, 8), WOOD);
    k.add(cyl(0.03, 0.03, 0.26, 8), IRON, [0, 1.12, 0]);
    k.add(blade([[1.3, 0.02], [1.13, 0.05], [0.97, 0.02]], [[1.42, 0.27], [1.14, 0.34], [0.88, 0.22]], 0.022, 10), STEEL);
    spike(k, IRON, [0, 1.13, -0.02], [0, 1.15, -0.13], [0, 1.08, -0.25], 0.03);
    for (const s of [-1, 1]) k.add(blade([[1.22, 0], [1.4, 0], [1.68, 0]], [[1.22, 0.02], [1.36, 0.045], [1.68, 0.001]], 0.014, 8), STEEL, [0, 0, 0], [0, 0, 0], [1, 1, s]);
    k.add(surf(3, 6, (u, v) => [(v ** 1.2) * -0.26, 0.98 - u * 0.2 + Math.abs(u - 0.5) * v * 0.08, 0.02 + Math.sin(v * 5) * 0.03, 0.6 * v], true), mat(0x8c2a22, 0, 0.9));
  },
};

const EXTRA = {
  apron: ['root', (k) => {
    k.add(surf(8, 12, (u, v) => { const x = u * 2 - 1; return [x * (0.13 + v * 0.07), 1.3 - v * 0.82, 0.215 + 0.03 * Math.sin(v * 5) + v * 0.05 - x * x * 0.07, 0.5 * Math.max(0, v - 0.4) ** 1.4]; }, true), LEATHER);
    k.add(box(0.13, 0.1, 0.02), LEATHER_D, [0.02, 0.82, 0.262], [0.05, 0, 0], 1, true);
    for (const s of [-1, 1]) k.add(tube([[s * 0.12, 1.3, 0.16], [s * 0.15, 1.47, 0.08], [s * 0.1, 1.53, -0.08]], [0.014, 0.014, 0.014]), LEATHER_D);
  }],
  orb: ['torso', (k) => {
    k.add(ball(0.1, 20, 14), GLOW);
    for (const a of [0, 1.05, 2.1]) k.add(ring(0.135, 0.006, 30), BRASS, [0, 0, 0], [a, a * 1.7, 0]);
  }],
  // Quân bài bói bay quanh người Bà Đồng
  cards: ['group', (k) => {
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047, x = Math.sin(a) * 0.72, z = Math.cos(a) * 0.72, y = (i % 2) * 0.14;
      k.add(box(0.13, 0.21, 0.008), LEATHER_D, [x, y, z], [0, a, 0]);
      for (const s of [0.988, 1.012]) k.add(ring(0.045, 0.006, 4), BRASS, [x * s, y, z * s], [0, a, 0]);
      rune(k, GLOW, [x * 1.014, y, z * 1.014], 0.07, i * 3 + 1, a);
    }
  }],
};

const build = (fn, o) => { const k = new Kit(); fn(k, o); return k.build(); };

// Thay hình trên khớp của rig dựng bằng code; rig có xương (GLB) thì giữ nguyên hình gốc.
function dress(rig, def) {
  if (def.tint) rig.setTint(def.tint);
  const j = rig.animator?.j;
  if (!j) return {};
  if (def.glow) rig.u.uGlowColor.value.set(def.glow);
  if (def.shade) rig.material.color.set(def.shade);
  if (def.wear) {
    const o = def.wear, skirt = j.root.children.find((m) => m !== j.torso);
    j.torso.geometry = build(WEAR.torso, o);
    j.head.geometry = build(WEAR.head, o);
    skirt.geometry = build(WEAR.skirt, o);
    j.armL.geometry = j.armR.geometry = build(WEAR.arm, o);
    j.foreL.geometry = j.foreR.geometry = build(WEAR.fore, o);
  }
  if (def.held) j.weapon.geometry = build(HELD[def.held]);
  else j.weapon.visible = false;
  const extras = {};
  for (const name of def.extras ?? []) {
    const [joint, fn] = EXTRA[name], m = (extras[name] = new THREE.Mesh(build(fn), rig.material));
    m.castShadow = true;
    (joint === 'group' ? rig.group : j[joint]).add(m);
  }
  return extras;
}

// ---- Nếp sinh hoạt
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (x) => x * x * (3 - 2 * x);
const mix = (from, down, high, up, k) => from + (down + (high - down) * up - from) * k;
const HIT = 0.66; // thời điểm búa chạm đe trong một nhịp
const FAR = 27; // ngoài tầm camera: vẫn đi nhưng khỏi diễn

export class Person extends Actor {
  constructor(game, group, def, x, z, yaw = 0) {
    super(game, createRig(def.type, true), 0.4);
    Object.assign(this, { kind: def.kind, id: def.id, name: def.name, title: def.title, def });
    this.extras = dress(this.rig, def);
    group.add(this.rig.group);
    this.home = { x, z, yaw };
    this.yaw = yaw;
    this.spot = null;
    this.wait = Math.random() * 2;
    this.speed = def.speed ?? 1.9;
    this.phase = Math.random() * 6;
    this.greetAt = this.talkUntil = 0;
    this.look = this.talk = this.work = this.beat = 0;
    this.place(x, z);
  }

  update(dt, time, town) {
    const { player } = this.game, d = dist(this, player);
    this.idle();
    const bell = town?.toll > 0 ? town.bellAt : null; // chuông đang kêu: ai cũng dừng tay ngẩng lên
    let watch = bell ?? (d < 5 ? player : null);
    if (bell && this.kind === 'walker') this.wait = Math.max(this.wait, 0.6);
    this.heed = (this.heed ?? 0) + (Number(Boolean(bell)) - (this.heed ?? 0)) * (1 - Math.exp(-dt * 3));
    if (bell) turn(this, yawTo(this, bell), 3, dt);
    else if (this.kind === 'npc') turn(this, this.facing ?? (d < 5.5 ? yawTo(this, player) : this.home.yaw), 5, dt);
    else if (this.kind === 'talker') watch = this.chat(dt, time, d, town.talkers) ?? watch;
    else this.stroll(dt, d, town);

    if (d < 4 && this.kind !== 'talker' && time > this.greetAt) {
      this.greetAt = time + 14;
      this.talkUntil = time + 1.8;
      if (this.kind === 'walker') this.wait = 2.2;
    }
    if (this.kind !== 'npc') {
      this.avoid(player, dt);
      if (this.kind === 'walker') for (const o of town.people) if (o !== this) this.avoid(o, dt);
    }
    this.syncRig();
    this.rig.group.visible = d < FAR;
    if (d >= FAR) return;
    this.rig.update(dt, this.anim);
    this.pose(dt, time, watch, d);
  }

  stroll(dt, d, town) {
    if (this.wait > 0) {
      this.wait -= dt;
      if (d < 4) turn(this, yawTo(this, this.game.player), 4, dt);
      if (this.wait <= 0) this.spot = nextSpot(town.spots, this, town.people, town.rng);
    } else if (!this.spot || !this.travel(this.spot.x, this.spot.z, this.speed, dt)) {
      this.idle();
      this.wait = 2 + Math.random() * 5;
    } else this.anim.speed = this.speed * 0.32; // bước dạo ngắn hơn bước chạy
  }

  // Lần lượt từng người nói, những người còn lại nhìn người đang nói.
  chat(dt, time, d, group) {
    const { home } = this;
    if (d > 2 && dist(this, home) > 0.2 && this.travel(home.x, home.z, 1.4, dt)) {
      this.anim.speed = 0.5;
      return null;
    }
    this.idle();
    turn(this, home.yaw, 4, dt);
    const speaker = group[Math.floor(time / 4.2) % group.length];
    if (speaker === this) this.talkUntil = time + 0.2;
    return d < 2.6 ? null : speaker === this ? group[(group.indexOf(this) + 1) % group.length] : speaker;
  }

  // Đẩy chéo chứ không đẩy thẳng để hai người đối đầu tự lách qua nhau.
  avoid(o, dt) {
    const dx = this.x - o.x, dz = this.z - o.z, l = Math.hypot(dx, dz) || 1, over = this.r + o.r - l;
    if (over <= 0) return;
    const k = (Math.min(1, dt * 10) * over) / l;
    moveCircle(this.game.dungeon, this, (dx * 0.8 - dz * 0.6) * k, (dz * 0.8 + dx * 0.6) * k);
  }

  // Cộng thêm cử chỉ lên tư thế rig vừa đặt: ngoái đầu, khoa tay, gõ búa.
  pose(dt, time, watch, d) {
    const j = this.rig.animator?.j, k = 1 - Math.exp(-dt * 6), t = time + this.phase;
    const off = watch ? wrap(yawTo(this, watch) - this.yaw) : 0;
    this.look += ((Math.abs(off) < 2 ? Math.max(-0.95, Math.min(0.95, off)) : 0) - this.look) * k;
    this.talk += ((time < this.talkUntil ? 1 : 0) - this.talk) * k;
    if (!j) return;
    const g = this.talk;
    if (this.def.upright) j.weapon.rotation.x -= this.def.upright;
    if (this.def.smith) this.hammering(dt, d, j);
    j.head.rotation.y += this.look;
    j.head.rotation.x -= (this.heed ?? 0) * 0.42;
    j.head.rotation.x += g * 0.09 * Math.sin(t * 7);
    j.armL.rotation.x -= g * (0.5 + 0.22 * Math.sin(t * 4.3));
    j.armL.rotation.z += g * 0.22;
    j.foreL.rotation.x -= g * (0.45 + 0.3 * Math.sin(t * 5.1 + 1));
    const { orb, cards } = this.extras;
    if (orb) {
      orb.position.set(0, 0.4 + Math.sin(t * 1.6) * 0.025, 0.46);
      orb.rotation.y += dt * (0.8 + g * 3);
    }
    if (cards) {
      cards.position.y = 1.3 + Math.sin(t * 1.1) * 0.05;
      cards.rotation.y += dt * (0.45 + g * 2.2);
    }
  }

  hammering(dt, d, j) {
    this.work += ((d < 5.5 || this.heed > 0.05 ? 0 : 1) - this.work) * (1 - Math.exp(-dt * 5));
    const before = this.beat % 1;
    this.beat = (this.beat + dt / 1.05) % 6;
    const c = this.beat % 1, rest = this.beat >= 5; // năm nhát rồi nghỉ một nhịp ngắm phôi
    const up = rest ? 0.45 : c < 0.44 ? ease(c / 0.44) : c < HIT ? 1 - ((c - 0.44) / (HIT - 0.44)) ** 3 : 0.1 * Math.sin(((c - HIT) / (1 - HIT)) * Math.PI);
    const { armR, foreR, armL, foreL, weapon, torso, head } = j, k = this.work;
    torso.rotation.x = mix(torso.rotation.x, 0.24, 0.02, up, k);
    torso.rotation.y = mix(torso.rotation.y, 0.12, -0.22, up, k);
    armR.rotation.set(mix(armR.rotation.x, -0.8, -1.75, up, k), mix(armR.rotation.y, 0, 0, up, k), mix(armR.rotation.z, 0.12, -0.2, up, k));
    foreR.rotation.x = mix(foreR.rotation.x, -0.4, -1.45, up, k);
    weapon.rotation.set(mix(weapon.rotation.x, 2.65, 2.9, up, k), mix(weapon.rotation.y, 0, 0, up, k), mix(weapon.rotation.z, 0, 0, up, k));
    armL.rotation.set(mix(armL.rotation.x, -0.75, -0.7, up, k), 0, mix(armL.rotation.z, -0.1, 0, up, k));
    foreL.rotation.x = mix(foreL.rotation.x, -0.55, -0.6, up, k);
    head.rotation.x = mix(head.rotation.x, 0.32, 0.2, up, k);
    if (!rest && before < HIT && c >= HIT && this.work > 0.97) this.onStrike?.();
  }
}

const HAIR_B = mat(0x2a1a12, 0, 0.9), HAIR_G = mat(0x8f8a82, 0, 0.95), HAIR_R = mat(0x74371c, 0, 0.9);
const cloth = (hex) => mat(hex, 0, 0.93);

export const NPCS = {
  smith: { kind: 'npc', type: 'barbarian', name: 'Gorrim', title: 'Thợ Rèn', tint: 0xc4521a, held: 'hammer', extras: ['apron'], smith: true },
  merchant: {
    kind: 'npc', type: 'sorceress', name: 'Selvane', title: 'Thương Nhân', tint: 0xb07f2a, held: 'pole', mark: 1.35,
    wear: { cloth: cloth(0x2f5f5a), trim: cloth(0xa8772e), hair: HAIR_B, head: 'hat', beard: 0.05, girth: 1.22, pack: true, apron: cloth(0x7a2f2a) },
  },
  seer: {
    kind: 'npc', type: 'cultist', name: 'Morwen', title: 'Bà Đồng', tint: 0x8a45d8, extras: ['orb', 'cards'],
    wear: { cloth: cloth(0x3b2450), trim: cloth(0x6d4a86), hair: HAIR_G, hood: true, masked: true, peak: 0.2, old: true, beads: true, sleeve: 1.6, apron: cloth(0x22182c) },
  },
};

const GUARD = { kind: 'walker', type: 'paladin', held: 'halberd', upright: 0.38, shade: 0xa9abb5, speed: 2.1 };
export const WALKERS = [
  GUARD, GUARD,
  { kind: 'walker', type: 'cultist', held: 'basket', speed: 1.8, wear: { cloth: cloth(0x5d7350), trim: cloth(0xa08a62), hair: HAIR_R, head: 'bun', apron: LINEN } },
  { kind: 'walker', type: 'sorceress', held: 'cane', speed: 1.5, wear: { cloth: cloth(0x6b5442), trim: cloth(0x4a4a52), hair: HAIR_G, head: 'hat', beard: 0.14, old: true } },
];
export const TALKERS = [
  { kind: 'talker', type: 'cultist', held: 'lantern', glow: 0xff9a3c, wear: { cloth: cloth(0x3f5878), trim: cloth(0x5a6f8c), hair: HAIR_B, hood: true } },
  { kind: 'talker', type: 'sorceress', wear: { cloth: cloth(0x8c4634), trim: cloth(0xb59a72), hair: HAIR_B, head: 'bun', apron: LINEN } },
  { kind: 'talker', type: 'cultist', wear: { cloth: cloth(0x97783f), trim: cloth(0x574032), hair: HAIR_R, head: 'cap', beard: 0.06, girth: 1.15, apron: LEATHER } },
];
