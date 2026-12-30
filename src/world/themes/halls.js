import * as THREE from 'three';
import { CELL } from '../../core/config.js';
import { makeRng } from '../../core/rng.js';
import { cellAt, toWorld } from '../dungeon.js';
import { DECOR } from '../props.js';
import { prop } from '../propModels.js';

// Chủ đề hầm: hầm phụ nào cũng cùng một kiểu phòng, khác nhau ở vật liệu, đạo cụ, lửa và sắc trời. Lưới bản đồ không đổi.
// Đạo cụ nướng sẵn tên `hall_<vùng>_<vai>`; chưa nạp được thì cảnh lùi về tường gạch, cột cũ nhuộm màu `stone`.
// looks.js, lighting.js, torches.js và level.js đều đọc bảng này nên file này không được nhập ngược chúng.
const NONE = [[0, 0, 0], 0];
const grade = (shadow, light, exposure, contrast, sat, vig, bloom) => ({ shadow, light, exposure, contrast, sat, vig, bloom });

export const HALLS = {
  sunken: {
    look: {
      grade: grade([0.84, 1.04, 1.06], [1.1, 1, 0.84], 1.08, 1.2, 0.82, 0.82, 0.5), weather: ['motes'],
      ground: { pool: 0.4, wet: 1, dirt: [[0.05, 0.075, 0.04], 0.55], dust: NONE, sky: [0.07, 0.2, 0.17], rain: 0 },
    },
    mood: { fog: 0x04150f, density: 0.02, sky: 0x9cc4b8, ground: 0x34443c, ambient: 0.7, moon: 0xa8dccc, moonPower: 1.9, lamp: 300 },
    mist: [0.05, 0.11, 0.09, 0.8], shaft: [0.34, 0.95, 0.72], arch: [0.7, 0.95, 0.75],
    glow: 0x58d8b8, // ánh sáng quanh vật mốc
    flood: { low: [0.008, 0.045, 0.035], high: [0.03, 0.13, 0.1], cut: [0.35, 0.75], scale: 0.09, flow: [0.12, 0.07], alpha: 0.52, mirror: 0.55 },
    floor: ['tile', 'mud'], tint: [0.8, 0.95, 0.84], stone: [0.68, 0.76, 0.68],
    brazier: { y: 1.42, scale: 0.8 }, litter: ['candles', 'candles', 'candles', 'hymnal', 'lily', 'lily', 'rubble'], loose: 0.05,
  },
  foundry: {
    look: {
      grade: grade([0.96, 0.92, 0.98], [1.08, 0.99, 0.88], 1.04, 1.24, 0.9, 0.84, 0.55), weather: ['ember', 'dust'],
      ground: { pool: 0, wet: 0, dirt: [[0.035, 0.03, 0.03], 0.75], dust: [[0.075, 0.07, 0.07], 0.35], sky: [0, 0, 0], rain: 0 },
    },
    mood: { fog: 0x140b07, density: 0.019, sky: 0x7c8ea8, ground: 0x5a3e2c, ambient: 0.7, moon: 0xffd2a8, moonPower: 1.3, lamp: 300 },
    mist: [0.13, 0.085, 0.06, 0.8], shaft: [0.8, 0.5, 0.3], arch: [0.5, 0.46, 0.46],
    glow: 0xff7a22, // ánh sáng quanh vật mốc
    floor: ['paver', 'ash'], tint: [0.86, 0.8, 0.78], stone: [0.5, 0.42, 0.38],
    fire: { color: 0xff8a34 }, brazier: { y: 1.2, scale: 1.5 }, litter: ['ingot', 'ingot', 'slag', 'slag', 'chain', 'rubble'], loose: 0.05,
  },
  ossuary: {
    look: {
      grade: grade([0.92, 0.95, 1.12], [1.02, 1.01, 1], 0.94, 1.24, 0.8, 0.8, 0.5), weather: ['dust'],
      ground: { pool: 0, wet: 0.2, dirt: [[0.12, 0.1, 0.08], 0.4], dust: [[0.32, 0.29, 0.25], 0.3], sky: [0.1, 0.1, 0.12], rain: 0 },
    },
    mood: { fog: 0x0e0f14, density: 0.0165, sky: 0xc9cede, ground: 0x6a6258, ambient: 0.66, moon: 0xdfe6ff, moonPower: 1.5, lamp: 130 },
    mist: [0.12, 0.12, 0.14, 0.7], shaft: [0.72, 0.78, 1], arch: [1.25, 1.2, 1.1],
    glow: 0x8a5c2c, wash: [0.66, 0.62, 0.58], mark: { scale: 0.74, y: -2.5, behind: 0.22, tint: [0.5, 0.46, 0.42] }, // tường sọ sau tượng tối hẳn để tượng nổi
    floor: ['knuckle', 'flag'], tint: [1, 0.97, 0.92], stone: [1.15, 1.05, 0.88],
    fire: { witch: 3, color: 0xffe6c0 }, brazier: { y: 1.38, scale: 0.75 }, litter: ['candles', 'candles', 'skulls', 'skulls', 'bones', 'skeleton'], loose: 0.05,
  },
  icehall: {
    look: {
      grade: grade([0.82, 0.98, 1.16], [1, 1.01, 1.04], 0.88, 1.3, 0.8, 0.85, 0.42), weather: ['snow'],
      ground: { pool: 0, wet: 0, dirt: [[0.2, 0.27, 0.36], 0.3], dust: [[0.24, 0.34, 0.47], 0.45], sky: [0.2, 0.4, 0.5], rain: 0 },
    },
    mood: { fog: 0x0d2a40, density: 0.0165, sky: 0x9fdcff, ground: 0x35587a, ambient: 0.72, moon: 0xb4e0ff, moonPower: 1.6, lamp: 130 },
    mist: [0.16, 0.27, 0.36, 0.8], shaft: [0.16, 0.34, 0.42], arch: [0.75, 1, 1.35],
    glow: 0x58c0ff, wash: [0.6, 0.72, 0.84], mark: { scale: 0.8, y: -2.7 }, // tường tối hơn vật mốc và khối băng
    floor: ['ice', 'snow'], tint: [0.62, 0.72, 0.8], stone: [0.72, 1.1, 1.5],
    fire: { witch: 2, color: 0x58b4ff }, brazier: { y: 1.12, scale: 1.2 }, litter: ['shards', 'shards', 'shards', 'drift', 'drift', 'bones'], loose: 0.06,
  },
  wreck: {
    look: {
      grade: grade([0.76, 1, 1.12], [1.1, 1.01, 0.84], 1.12, 1.2, 1, 0.84, 0.52), weather: ['dust'],
      ground: { pool: 0.55, wet: 1, dirt: [[0.05, 0.05, 0.04], 0.35], dust: NONE, sky: [0.06, 0.14, 0.16], rain: 0 },
    },
    mood: { fog: 0x06100f, density: 0.0195, sky: 0x9cb8b4, ground: 0x5c4026, ambient: 0.74, moon: 0x9fd8dc, moonPower: 1.8, lamp: 320 },
    mist: [0.06, 0.085, 0.085, 0.7], shaft: [0.36, 0.8, 0.86], arch: [0.8, 0.72, 0.6],
    glow: 0x58d0d8, // ánh sáng quanh vật mốc
    floor: ['deck', 'mud'], tint: [0.95, 0.86, 0.76], stone: [0.62, 0.42, 0.27],
    fire: { color: 0xffb050 }, brazier: { y: 1.27, scale: 0.7 }, litter: ['rope', 'rope', 'staves', 'staves', 'luggage', 'luggage', 'bones'], loose: 0.05,
  },
  ferry: {
    look: {
      grade: grade([0.92, 0.9, 1.16], [1.1, 1.01, 0.88], 1.08, 1.24, 0.9, 0.82, 0.62), weather: ['motes'],
      ground: { pool: 0, wet: 0.5, dirt: [[0.03, 0.03, 0.04], 0.5], dust: NONE, sky: [0, 0, 0], rain: 0 },
    },
    mood: { fog: 0x07060b, density: 0.0165, sky: 0x9d9cb8, ground: 0x37323c, ambient: 0.82, moon: 0xc6c4e4, moonPower: 1.7, lamp: 320 },
    mist: [0.13, 0.125, 0.165, 1.15], shaft: [0.5, 0.48, 0.66], arch: [0.4, 0.4, 0.48],
    floor: ['slate', 'slate'], tint: [1.05, 1.05, 1.15], stone: [0.36, 0.36, 0.43],
    glow: 0xffb050, mark: { scale: 0.95, y: -0.75, out: -2.7 }, // đò đậu ngoài bờ
    open: true, pier: true, // không tường: sàn dựng trên cọc giữa sông, mép nào cũng thấy nước
    deck: 'deck', plank: [0.8, 0.72, 0.66], // phòng cuối là sàn đò
    raft: 'raft', // bè ván ghép hở, nhìn xuống thấy sông
    fire: { color: 0xffc070, flame: false }, brazier: { y: 1.3, scale: 0.9 }, litter: ['pebbles', 'pebbles', 'reeds', 'reeds', 'candles'], loose: 0.03,
  },
  // Ba tầng Hầm Mộ: càng xuống sâu lửa càng lạ, và mỗi tầng một kiểu xây. Tầng 1 là nhà nguyện gạch đầy hòm và nến.
  crypt1: {
    look: {
      grade: grade([0.84, 0.96, 1.2], [1.06, 1, 0.92], 1.12, 1.2, 1, 0.8, 0.5), weather: ['dust'],
      ground: { pool: 0.22, wet: 0.5, dirt: [[0.09, 0.07, 0.05], 0.5], dust: NONE, sky: [0.08, 0.1, 0.14], rain: 0 },
    },
    mood: { fog: 0x070a10, density: 0.0175, sky: 0x93a0bd, ground: 0x4a4038, ambient: 0.62, moon: 0xafc3f5, moonPower: 1.8, lamp: 330 },
    mist: [0.05, 0.068, 0.1, 0.7], shaft: [0.42, 0.59, 1],
    floor: ['parish', 'soil'], tint: [1, 0.96, 0.92], stone: [0.62, 0.4, 0.32],
    glow: 0xff9a40, mark: { scale: 0.97, y: 0 },
    brazier: { y: 1.95, scale: 0.8 }, litter: ['candles', 'candles', 'candles', 'lid', 'rubble', 'bones', 'skeleton'], loose: 0.03,
  },
  // Tầng 2 là cống ngục ngập nước: đá khối thô, xích, lồng treo, rễ cây.
  crypt2: {
    look: {
      grade: grade([0.8, 1.02, 1.12], [1.06, 1.01, 0.88], 1.1, 1.22, 0.94, 0.84, 0.5), weather: ['dust'],
      ground: { pool: 0.6, wet: 1, dirt: [[0.055, 0.065, 0.04], 0.7], dust: NONE, sky: [0.04, 0.075, 0.075], rain: 0 },
    },
    mood: { fog: 0x061210, density: 0.02, sky: 0x86b8ae, ground: 0x34443a, ambient: 0.66, moon: 0x9fe0d0, moonPower: 1.6, lamp: 330 },
    mist: [0.045, 0.08, 0.085, 1], shaft: [0.36, 0.72, 0.86],
    floor: ['sluice', 'mud'], tint: [0.95, 1, 0.98], stone: [0.42, 0.48, 0.46],
    flood: { low: [0.004, 0.022, 0.026], high: [0.03, 0.1, 0.105], cut: [0.4, 0.72], scale: 0.11, flow: [0.34, 0.2], alpha: 0.5, mirror: 0.45, glint: 1 },
    glow: 0x4fd0ff, mark: { scale: 0.97, y: 0 },
    fire: { witch: 2, color: 0x3f9cff }, brazier: { y: 1.08, scale: 1.2 }, litter: ['shackles', 'shackles', 'root', 'root', 'rubble', 'bones'], loose: 0.04,
  },
  // Tầng 3 là cung điện Malgrath dựng trong xác một con vật: sườn khổng lồ, cột đốt sống, khe sáng tím.
  crypt3: {
    look: {
      grade: grade([0.92, 0.88, 1.26], [1.07, 0.99, 0.94], 1.1, 1.24, 1, 0.86, 0.55), weather: ['dust', 'ember'],
      ground: { pool: 0.12, wet: 0.5, dirt: [[0.06, 0.05, 0.055], 0.4], dust: NONE, sky: [0.06, 0.05, 0.11], rain: 0 },
    },
    mood: { fog: 0x0d0716, density: 0.0185, sky: 0x9a86c8, ground: 0x3c3048, ambient: 0.62, moon: 0xc0a4ff, moonPower: 1.6, lamp: 330 },
    mist: [0.07, 0.05, 0.1, 0.7], shaft: [0.6, 0.42, 1],
    floor: ['marrow', 'ash'], tint: [1, 0.98, 1.04], stone: [0.2, 0.18, 0.24],
    glow: 0xa050ff, mark: { scale: 0.97, y: 0 },
    fire: { witch: true, color: 0xa050ff }, brazier: { y: 1.14, scale: 1.3 }, litter: ['ribfall', 'ribfall', 'shards', 'shards', 'bones', 'skeleton'], loose: 0.04,
  },
  mine: {
    look: {
      grade: grade([0.98, 0.95, 1.08], [1.04, 1, 0.96], 1.08, 1.2, 0.86, 0.84, 0.48), weather: ['dust'],
      ground: { pool: 0, wet: 0.15, dirt: [[0.2, 0.1, 0.085], 0.4], dust: [[0.42, 0.33, 0.3], 0.35], sky: [0.05, 0.04, 0.04], rain: 0 },
    },
    mood: { fog: 0x120c10, density: 0.0175, sky: 0xb8bcdc, ground: 0x6c5054, ambient: 0.8, moon: 0xc4d0f4, moonPower: 1.9, lamp: 170 },
    mist: [0.15, 0.09, 0.08, 0.75], shaft: [0.8, 0.58, 0.44], arch: [1.1, 0.8, 0.72],
    glow: 0x9c5c2c, wash: [0.76, 0.68, 0.67], mark: { tint: [0.8, 0.76, 0.76] },
    floor: ['brine', 'salt'], tint: [0.78, 0.7, 0.7], stone: [0.95, 0.66, 0.58],
    fire: { color: 0xffb880, flame: false }, brazier: { y: 1.15, scale: 1 }, litter: ['cubes', 'cubes', 'cubes', 'picks', 'sacks', 'rubble', 'bones'], loose: 0.045,
  },
  bridal: {
    look: {
      grade: grade([0.84, 0.98, 1.14], [1.06, 1, 0.95], 1, 1.22, 0.96, 0.84, 0.52), weather: ['motes'],
      ground: { pool: 0.2, wet: 0.45, dirt: [[0.05, 0.055, 0.06], 0.4], dust: NONE, sky: [0.08, 0.14, 0.17], rain: 0 },
    },
    mood: { fog: 0x070d13, density: 0.0185, sky: 0xa4c0cc, ground: 0x4c3a40, ambient: 0.74, moon: 0xb0dce8, moonPower: 1.8, lamp: 165 },
    mist: [0.07, 0.1, 0.12, 0.75], shaft: [0.5, 0.8, 0.9], arch: [0.95, 0.62, 0.62],
    glow: 0x8c625c,
    floor: ['herring', 'reef'], tint: [0.95, 0.9, 0.92], stone: [0.5, 0.4, 0.44],
    fire: { color: 0xffc8a0, flame: false }, brazier: { y: 1.2, scale: 1 }, litter: ['spools', 'spools', 'scraps', 'scraps', 'slippers', 'candles'], loose: 0.045,
  },
  // Hang cũ: đất đá thay gạch. Vật rải, bàn thờ, quan tài và mọi chuỗi ngẫu nhiên giữ nguyên.
  den: { stone: [0.66, 0.46, 0.3], arch: [0.8, 0.66, 0.5], tint: [1, 1, 1] },
};

// Khung cổng theo nhóm: tàu gỗ, băng, lò rèn, xương, đám cưới, hư không. Hầm không có tên ở đây giữ vòm đá.
const GATE = { wreck: 'tau', ferry: 'tau', icehall: 'bang', foundry: 'sat', mine: 'sat', ossuary: 'xuong', den: 'xuong', bridal: 'cuoi', rift: 'vuc' };
/** Khung quanh cổng của hầm; false thì nơi gọi vẽ vòm cũ. */
export const hallRing = (d, b) => b.prop(`canh_cong_${GATE[d.region]}`) || b.prop(`hall_${d.region}_arch`);

// Phòng rộng mà trống: thêm cụm vật cản chắn tầm nhìn, mỗi cụm một ngọn sáng khác màu lửa của hầm. `plain` là vật cũ của chính hầm đó, đứng xen kẽ.
const FILL = {
  wreck: { kind: 'canh_hang', plain: 'sarcophagus', light: { y: 1.5, scale: 0.7, color: 0x3fc8c0 } },
  icehall: { kind: 'canh_bang', plain: 'canh_bang', light: { y: 1.2, scale: 0.8, color: 0x9c7cff } },
  rift: { kind: 'canh_vun', plain: 'pillar', light: { y: 1.3, scale: 1, color: 0x9a3cff } },
};
const CLUMPS = [[[0, 0], [1, 0]], [[0, 0], [0, 1]], [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]]];
const VOID = { witch: true, color: 0xa050ff }; // lửa của Khe Nứt

/**
 * Bày thêm vật cản vào phòng trống. Chạy sau khi sinh bản đồ, chuỗi ngẫu nhiên riêng: hình phòng, lối đi, cổng, đuốc, vật cũ giữ nguyên.
 * Quanh cả cụm luôn còn một vòng sàn trống nên không chia cắt bản đồ mà thành lối vòng.
 */
export function furnish(d) {
  const fill = !d.wild && FILL[d.region];
  if (!fill) return d;
  const mark = markSite(d), keep = [...d.exits, d.waypoint, d.chest, d.shrine, ...(d.shrines ?? []), mark && { x: mark.cells[1].x, z: mark.cells[1].z }].filter(Boolean);
  const lights = (d.lights ??= []);
  for (const r of d.rooms) {
    const rng = hash(r.x, r.z, 21), big = r.w * r.h;
    for (let want = r === d.start ? 2 : Math.round(big / 34), tries = 0; want > 0 && tries < 60; tries++) {
      const clump = rng.pick(CLUMPS), x = rng.int(r.x + 1, r.x + r.w - 2), z = rng.int(r.z + 1, r.z + r.h - 2), cells = clump.map(([i, j]) => ({ x: x + i, z: z + j }));
      const fits = cells.every((c) => {
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (cellAt(d, c.x + i, c.z + j) !== 1) return false;
        return Math.max(Math.abs(c.x - r.cx), Math.abs(c.z - r.cz)) > (r === d.end ? 4 : r === d.start ? 2 : 1) && keep.every((k) => Math.hypot(k.x - c.x, k.z - c.z) > 3) && !d.track?.some((t) => t.x === c.x && t.z === c.z);
      });
      if (!fits) continue;
      cells.forEach((c, i) => {
        d.cells[c.z * d.size + c.x] = 2;
        d.obstacles.push({ x: c.x, z: c.z, kind: i ? fill.plain : fill.kind });
      });
      if (want % 2) lights.push({ x: toWorld(x), z: toWorld(z) + 0.9, nx: 0, nz: 0, flame: false, ...fill.light });
      want--;
    }
  }
  return d;
}

/** Vực quanh hầm: màu biển sương dưới chân vách, [tối, sáng]. */
export function abyss(d) {
  const { mood, mist } = HALLS[d.region] ?? { mood: { fog: 0x12081c }, mist: [0.13, 0.05, 0.2] }, fog = new THREE.Color(mood?.fog ?? 0x140c08).toArray();
  return [fog.map((v) => v * 0.7), (mist ?? [0.1, 0.06, 0.035]).slice(0, 3).map((v, i) => Math.min(v * 1.35, 0.2) + fog[i])];
}

/** Nền đá dưới chân tường ngoài, trụ đá và mảnh vỡ nhô lên từ vực: đỉnh thấp hơn sàn nên không che gì. */
export function chasm(d, chunkAt, wallHeight) {
  const kind = { rift: 'canh_vun', icehall: 'canh_bang' }[d.region], tint = (HALLS[d.region]?.stone ?? [0.42, 0.34, 0.6]).map((v) => Math.min(v, 0.8));
  for (let z = 0; z < d.size; z++) for (let x = 0; x < d.size; x++) {
    if (wallHeight(d, x, z) > 0) for (const [nx, nz] of [[1, 0], [0, 1]]) if (wallHeight(d, x + nx, z + nz) < 0) { // chỉ hai mặt quay về máy quay
      const r = hash(x * 2 + nx, z * 2 + nz, 25);
      chunkAt(x, z).trim.at(toWorld(x) + nx * 0.75, 0, toWorld(z) + nz * 0.75, Math.atan2(nx, nz) + r.range(-0.2, 0.2)).prop(`cliff_block${r.int(0, 3)}`, [0, r.range(-0.5, 0.1), 0], 0, r.range(0.85, 1.15), tint);
    }
    let gap = 9;
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (cellAt(d, x + i, z + j)) gap = Math.min(gap, Math.max(Math.abs(i), Math.abs(j)));
    const r = hash(x, z, 23);
    if (gap < 2 || gap > 3 || !r.chance(0.3)) continue;
    const b = chunkAt(x, z).trim.at(toWorld(x) + r.range(-0.6, 0.6), 0, toWorld(z) + r.range(-0.6, 0.6), r.range(0, 6.28)), k = r.range(0.9, 1.5);
    if (kind) b.prop(kind, [0, -5.2 - r.next(), 0], 0, k * 1.3);
    else b.prop(`cliff_block${r.int(0, 3)}`, [0, r.range(-2.6, -0.9), 0], 0, k, tint);
  }
}

export const hash = (x, z, k = 0) => makeRng(x * 7919 + z * 104729 + k * 31 + 11);

const NAMES = {};
/** Các bản đã nạp của một vai: `hall_den_wall0`, `hall_den_wall1`... */
export function models(id, role) {
  const key = `hall_${id}_${role}`;
  if (NAMES[key]) return NAMES[key];
  const list = prop(key) ? [key] : [];
  for (let i = 0; prop(key + i); i++) list.push(key + i);
  if (list.length) NAMES[key] = list; // chưa nạp thì đừng nhớ
  return list;
}

/** Vẽ vật cản theo chủ đề; false thì nơi gọi vẽ vật cũ. */
export function hallProp(d, b, o, flames) {
  if (o.kind.startsWith('canh_')) { const r = hash(o.x, o.z); return b.at(o.wx, 0, o.wz).prop(o.kind, undefined, r.range(0, 6.28), r.range(0.88, 1.12)); }
  if (!HALLS[d.region]) return false;
  const list = models(d.region, o.kind), r = hash(o.x, o.z);
  if (!list.length) return false;
  b.at(o.wx, 0, o.wz);
  const turn = o.kind === 'sarcophagus' ? r.int(0, 1) : o.kind === 'pillar' ? r.int(0, 3) : 0;
  const name = r.pick(list);
  kindle(b, name, flames, turn * Math.PI / 2);
  return b.prop(name, undefined, turn * Math.PI / 2);
}

/** Một viên mũ tường 1x1; false thì vẽ phiến đá cũ. */
export function hallCap(d, b, px, y, pz, light) {
  const list = HALLS[d.region] ? models(d.region, 'cap') : [];
  if (!list.length) return false;
  const r = hash(Math.round(px * 2), Math.round(pz * 2), 3);
  b.at(px, 0, pz);
  const dim = d.region === 'icehall' ? Math.max(light, 0.7) : light; // băng tự sáng, tuyết trên nó tối quá sẽ thành đen
  return b.prop(r.pick(list), [0, y, 0], r.int(0, 3) * Math.PI / 2, 1, (HALLS[d.region].wash ?? [1, 1, 1]).map((k) => k * dim));
}

/** Vật nhỏ rải nền: tên cũ trong DECOR hoặc đạo cụ riêng của hầm. */
export function hallLitter(d, b, rng, flames, kind) {
  if (DECOR[kind]) return DECOR[kind](b, rng, flames);
  const list = models(d.region, kind);
  if (list.length) b.prop(rng.pick(list), undefined, 0, rng.range(0.85, 1.12), kind === 'drift' ? [0.45, 0.56, 0.68] : undefined); // tuyết vun phải trầm hơn nền băng một chút, không thành miếng giấy trắng
  else DECOR.rubble(b, rng);
}

/** Máng kim loại của xưởng đúc: mỗi phòng một dòng chảy từ vách xa (-Z) ra mép gần, tránh vật cản, cổng và tâm phòng. */
export function channels(d) {
  if (d.region !== 'foundry') return [];
  const out = [];
  for (const r of d.rooms) {
    const fits = [];
    for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
      if (Math.abs(x - r.cx) < 2 || cellAt(d, x, r.z - 1) || cellAt(d, x, r.z - 2) || cellAt(d, x, r.z + r.h) || [-1, 1].some((k) => cellAt(d, x + k, r.z - 1))) continue;
      let clear = true;
      for (let z = r.z; z < r.z + r.h; z++) clear &&= cellAt(d, x, z) === 1;
      if (clear) fits.push(x);
    }
    if (fits.length) out.push({ x: hash(r.x, r.z, 5).pick(fits), z: r.z, len: r.h });
  }
  return out;
}

/** Ô rải được vật nhỏ: không rải lên máng đang chảy, lên đường ray hay thảm, dưới rương kho. */
export function dryCells(d, free) {
  const runs = channels(d);
  if (d.track) free = free.filter(({ x, z }) => !d.track.some((c) => c.x === x && c.z === z) && Math.hypot(x - d.chest.x, z - d.chest.z) > 1.5);
  return runs.length ? free.filter(({ x, z }) => runs.every((c) => c.x !== x || z < c.z || z >= c.z + c.len)) : free;
}

/** Nguồn sáng thêm của hầm, dùng chung cho đèn thật, quầng và ánh nướng. */
export function hallLights(d) {
  const out = [];
  for (const c of channels(d)) for (let k = 0; k < c.len; k += 3) out.push({ x: toWorld(c.x), y: k ? 0.25 : 1.1, z: c.z * CELL + 0.6 + k * CELL, nx: 0, nz: 0, scale: k ? 0.55 : 1.1, color: 0xff7a22, flame: false });
  for (const c of crossings(d)) out.push({ ...c.lamp, nx: 0, nz: 0, scale: 0.8, color: 0xff8a30, flame: false });
  const site = HALLS[d.region]?.glow && markSite(d); // vật mốc có ánh sáng riêng
  if (site) out.push({ x: site.x + site.nx * 1.5, y: 1.9, z: site.z + site.nz * 1.5, nx: 0, nz: 0, scale: 1.2, color: HALLS[d.region].glow, flame: false });
  return out;
}

/**
 * Vật mốc giữa một vách xa của phòng cuối, gần tâm phòng nhất để lọt khung hình: {x, z} chân vách (world), `yaw` quay ra phòng, `cells` ba ô vách nó che.
 * Ba ô vách phải đặc hai lớp, trước mặt trống, không đuốc, xa cổng; null nếu phòng không còn chỗ.
 */
export function markSite(d, room = null) {
  // Hầm Mộ không có phòng chủ hầm: lấy phòng boss, hoặc phòng có lối xuống. `room`: tìm trong phòng khác.
  const e = d.exits?.at(-1), r = room ?? d.end ?? d.boss ?? (HALLS[d.region]?.mark && d.rooms.find((q) => q.cx === e.x && q.cz === e.z)), spots = [], runs = channels(d);
  if (!r) return null;
  for (const [nx, nz] of [[0, 1], [1, 0]]) for (let k = 1; k < (nz ? r.w : r.h) - 1; k++) {
    const x = nz ? r.x + k : r.x - 1, z = nz ? r.z - 1 : r.z + k, cells = [-1, 0, 1].map((i) => ({ x: x + i * nz, z: z + i * nx }));
    if (!cells.every((c) => !cellAt(d, c.x, c.z) && !cellAt(d, c.x - nx, c.z - nz) && cellAt(d, c.x + nx, c.z + nz) === 1)) continue;
    if (d.torches.some((t) => cells.some((c) => Math.hypot(t.x - toWorld(c.x + nx), t.z - toWorld(c.z + nz)) < 1.2)) || d.exits.some((e) => Math.hypot(e.x - x, e.z - z) < 4)) continue;
    if (nz && runs.some((c) => c.z === r.z && Math.abs(c.x - x) < 2)) continue; // chỗ của miệng rót
    spots.push({ x: toWorld(x) + nx, z: toWorld(z) + nz, nx, nz, yaw: nx * Math.PI / 2, cells, far: Math.hypot(x - r.cx, z - r.cz) });
  }
  return spots.sort((p, q) => p.far - q.far)[0] ?? null;
}

/** Vật mốc để máy quay lướt tới ngắm khi vào hầm phụ lần đầu; hầm mộ chính thì để người chơi tự gặp. */
export const hallMark = (d) => (HALLS[d.region] && d.end && models(d.region, 'mark').length ? markSite(d) : null);

/** Chỗ đặt rương lớn của phòng cuối: sát hai vách xa, cách mọi cổng và tâm phòng từ 3 ô. */
export function chestSite(d) {
  const r = d.end, mark = markSite(d), runs = channels(d), spots = [];
  for (let z = r.z; z < r.z + r.h; z++) for (let x = r.x; x < r.x + r.w; x++) {
    if (cellAt(d, x, z) !== 1 || Math.min(x - r.x, z - r.z) !== 1 || [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([i, j]) => cellAt(d, x + i, z + j) !== 1)) continue;
    if (d.obstacles.some((o) => Math.max(Math.abs(o.x - x), Math.abs(o.z - z)) < 2)) continue; // chừa lối đi quanh rương
    if (runs.some((c) => Math.abs(c.x - x) < 2 && z >= c.z && z < c.z + c.len)) continue; // không đè lên máng
    if ([...d.exits, { x: r.cx, z: r.cz }, ...(mark ? [mark.cells[1]] : [])].every((e) => Math.hypot(e.x - x, e.z - z) >= 3)) spots.push({ x, z });
  }
  // Gần góc xa nhất nhưng chừa góc cho vật mốc.
  return spots.sort((a, b) => Math.abs(a.x + a.z - r.x - r.z - 4) - Math.abs(b.x + b.z - r.x - r.z - 4) || a.x - b.x)[0] ?? null;
}

const UP = new THREE.Vector3(0, 1, 0);
// Ngọn nến nướng sẵn trong halls_crypt.py: [x, y, z] đầu bấc theo gốc của vật.
const WICKS = {
  hall_crypt1_art0: [[-0.78, 1.24, 0.5], [-0.45, 1.16, 0.5], [0.62, 1.28, 0.5]], hall_crypt1_art1: [[-0.05, 0.67, 0.55], [0.95, 0.61, 0.55]],
  hall_crypt1_pillar0: [[-0.1, 1.13, 0.55]], hall_crypt1_pillar1: [[0.12, 2.5, 0.2], [-0.16, 2.38, 0.1], [-0.02, 2.44, -0.2]],
  hall_crypt1_mark: [[-1.25, 1.62, 0.82], [-0.72, 1.7, 0.82], [0.98, 1.7, 0.82], [-1.6, 0.91, 0.82], [1.9, 0.93, 0.82]],
};
/** Thắp nến của vật vừa đặt bằng khung của `b`. */
function kindle(b, name, flames, yaw = 0) {
  for (const w of WICKS[name] ?? []) {
    const p = new THREE.Vector3(...w).applyAxisAngle(UP, yaw).applyMatrix4(b.frame);
    flames.push({ x: p.x, y: p.y + 0.02, z: p.z, scale: 0.3, phase: (p.x + p.z) * 2.4 });
  }
}
/** Ốp tường, tranh tường, vật mốc, máng chảy: chỉ đặt đạo cụ nướng sẵn, chuỗi ngẫu nhiên riêng. */
export function dressHall(d, chunkAt, wallHeight, flames) {
  const id = d.region, hall = HALLS[id], torches = new Set(d.torches.map((t) => `${Math.floor(t.x / CELL)},${Math.floor(t.z / CELL)}`));
  const walls = models(id, 'wall'), lows = models(id, 'low'), art = models(id, 'art'), spout = models(id, 'spout'), runs = channels(d);
  const site = markSite(d), mark = models(id, 'mark'), hidden = new Set(mark.length && site ? site.cells.map((c) => `${c.x},${c.z},${site.nx}`) : []);
  const panes = []; // mặt băng trong trước hốc người đông cứng: {x, z, nx, nz}
  let bag = [];
  for (let z = 0; z < d.size; z++) for (let x = 0; x < d.size; x++) {
    const h = wallHeight(d, x, z);
    if (h <= 0 || hall.pier) continue;
    for (const [nx, nz] of [[1, 0], [0, 1], ...(hall.open ? [[-1, 0], [0, -1]] : [])]) {
      const beside = wallHeight(d, x + nx, z + nz);
      if (h >= 2 && beside > 0 && beside < 2 && walls.length) { // vách cao ló lên sau vách thấp, không giáp sàn
        chunkAt(x + nx, z + nz).trim.at(toWorld(x) + nx, 0, toWorld(z) + nz, Math.atan2(nx, nz)).prop(hash(x * 2 + nx, z * 2 + nz, 1).pick(walls), undefined, 0, 1, hall.wash);
        continue;
      }
      if (!cellAt(d, x + nx, z + nz) || (!hall.open && !hall.mark?.behind && hidden.has(`${x},${z},${nx}`))) continue;
      const r = hash(x * 2 + nx, z * 2 + nz, 1), b = chunkAt(x + nx, z + nz).trim.at(toWorld(x) + nx, 0, toWorld(z) + nz, Math.atan2(nx, nz));
      if (h < 2) { if (lows.length) b.prop(r.pick(lows), undefined, 0, 1, hall.wash); continue; }
      if (hidden.has(`${x},${z},${nx}`) && hall.mark?.behind) { b.prop(walls[0] ?? '', undefined, 0, 1, hall.wash.map((k) => k * hall.mark.behind)); continue; }
      if (nz && spout.length && runs.some((c) => c.x === x && c.z === z + 1)) { b.prop(spout[0]); continue; }
      const flat = cellAt(d, x + nx + nz, z + nz + nx) === 1 && cellAt(d, x + nx - nz, z + nz - nx) === 1 && !cellAt(d, x + nz, z + nx) && !cellAt(d, x - nz, z - nx);
      const busy = torches.has(`${x + nx},${z + nz}`) || d.exits?.some((e) => Math.abs(e.x - x) + Math.abs(e.z - z) < 3);
      if (art.length && flat && !busy && (nx ? z : x) % 2 && r.chance(0.5)) {
        if (!bag.length) bag = [...art];
        const [name] = bag.splice(r.int(0, bag.length - 1), 1);
        b.prop(name, undefined, 0, 1, hall.wash);
        kindle(b, name, flames);
        if (id === 'icehall') panes.push({ x: toWorld(x) + nx, z: toWorld(z) + nz, nx, nz });
      } else if (walls.length) b.prop(r.pick(walls), undefined, 0, 1, hall.wash);
    }
  }
  if (site && mark.length) {
    const { scale = 0.7, y = -2.35, out = 0, tint } = hall.mark ?? {};
    chunkAt(site.cells[1].x, site.cells[1].z).trim.at(site.x + site.nx * out, 0, site.z + site.nz * out, site.yaw).prop(mark[0], [0, y, 0], 0, scale, tint);
    kindle(chunkAt(site.cells[1].x, site.cells[1].z).trim, mark[0], flames);
  }
  const trough = models(id, 'trough');
  if (trough.length) for (const c of runs) for (let k = 0; k < c.len; k++) chunkAt(c.x, c.z + k).trim.at(toWorld(c.x), 0, toWorld(c.z + k)).prop(trough[k % 3 === 2 ? trough.length - 1 : 0]);
  const at = (x, z) => chunkAt(Math.min(d.size - 1, Math.max(0, x)), Math.min(d.size - 1, Math.max(0, z))).trim;
  for (const f of drifters(d)) at(f.cx, f.cz).at(f.x, RIVER, f.z, f.yaw).prop('hall_ferry_float');
  if (hall.pier) {
    banks(d, chunkAt);
    for (const c of crossings(d)) at(c.cx, c.cz).at(c.x, RIVER, c.z, c.yaw).prop('hall_ferry_shade', undefined, 0, c.scale);
    for (const s of stumps(d)) at(s.x, s.z).at(toWorld(s.x), RIVER, toWorld(s.z), s.yaw).prop('hall_ferry_posts', undefined, 0, s.k);
  }
  // Đường ray của mỏ, thảm lụa của nhà may: ô thẳng quay theo hướng chạy, ô cua nối hai hướng vuông góc.
  const TURN = { 5: 0, 9: 1, 10: 2, 6: 3 };
  if (models(id, 'line').length) for (const { x, z, dirs } of d.track ?? []) {
    const b = chunkAt(x, z).trim.at(toWorld(x), 0, toWorld(z));
    if (dirs in TURN) b.prop(`hall_${id}_bend`, undefined, TURN[dirs] * Math.PI / 2);
    else for (const axis of [dirs & 3, dirs & 12]) if (axis) b.prop(`hall_${id}_line`, undefined, axis < 4 ? Math.PI / 2 : 0);
  }
  return panes;
}

const RIVER = -0.55;
export const riftFire = (d) => (d.region === 'rift' && !d.wild ? VOID : null);

const ISLES = new WeakMap();
/** Nền của một ô Bến Đò: 'deck' là sàn đò ở phòng cuối, 'floor' là đảo đá, còn lại là bè ván. */
export function ferryFloor(d, x, z) {
  const inside = (r) => x >= r.x && z >= r.z && x < r.x + r.w && z < r.z + r.h;
  if (inside(d.end)) return 'deck';
  if (!ISLES.has(d)) ISLES.set(d, d.rooms.filter((r) => r !== d.start && r !== d.end && hash(r.x, r.z, 9).chance(0.35)));
  return ISLES.get(d).some(inside) ? 'floor' : 'raft';
}

/** Mép sàn quanh Bến Đò, một ô sông cạnh ô đi được: ván và cọc cho bè, bờ đá cho đảo. */
function banks(d, chunkAt) {
  const piers = models(d.region, 'pier'), shores = models(d.region, 'shore');
  for (let z = 0; z < d.size; z++) for (let x = 0; x < d.size; x++) if (!cellAt(d, x, z)) for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    if (!cellAt(d, x + nx, z + nz)) continue;
    const list = ferryFloor(d, x + nx, z + nz) === 'floor' ? shores : piers;
    if (list.length) chunkAt(x + nx, z + nz).trim.at(toWorld(x) + nx, 0, toWorld(z) + nz, Math.atan2(-nx, -nz)).prop(hash(x * 2 + nx, z * 2 + nz, 1).pick(list));
  }
}

const CROSSINGS = new WeakMap();
/** Bóng con đò ngoài sông cạnh mỗi phòng: đậu ngoài vách xa cho lọt khung hình; càng gần phòng cuối càng sát bờ và càng lớn. */
export function crossings(d) {
  if (d.region !== 'ferry') return [];
  if (CROSSINGS.has(d)) return CROSSINGS.get(d);
  const out = [], whole = Math.hypot(d.start.cx - d.end.cx, d.start.cz - d.end.cz);
  for (const r of d.rooms) {
    if (r === d.end) continue; // ở đó con đò thật đang đậu
    // Phòng đầu đò áp sát mép và lệch về phía máy quay cho người vừa vào đã thấy.
    const near = 1 - Math.min(1, Math.hypot(r.cx - d.end.cx, r.cz - d.end.cz) / whole), first = r === d.start, want = first ? 2 : 4 - near * 2, spots = [];
    for (const [nx, nz] of [[1, 0], [0, 1]]) for (let deep = 2; deep <= 5; deep++) for (let k = -4; k <= 4; k++) {
      const x = nx ? r.x - deep : r.cx + k, z = nz ? r.z - deep : r.cz + k;
      let clear = true;
      for (let i = -2; clear && i <= 2; i++) for (let j = -1; j <= 1; j++) if (cellAt(d, x + (nz ? i : j), z + (nz ? j : i))) clear = false;
      if (clear) spots.push({ cx: x, cz: z, yaw: nx ? Math.PI / 2 : 0, far: Math.abs(k - (first ? 2 : 1)) + Math.abs(deep - want) * 1.5 });
    }
    const s = spots.sort((p, q) => p.far - q.far)[0];
    if (!s || out.some((o) => Math.hypot(o.cx - s.cx, o.cz - s.cz) < 6)) continue;
    const turn = hash(r.x, r.z, 4), scale = 0.8 + near * 0.4, yaw = s.yaw + (turn.chance(0.5) ? Math.PI : 0) + turn.range(-0.18, 0.18), x = toWorld(s.cx), z = toWorld(s.cz);
    out.push({ ...s, x, z, yaw, scale, lamp: { x: x + Math.cos(yaw) * 2.8 * scale, y: RIVER + 1.75 * scale, z: z - Math.sin(yaw) * 2.8 * scale } });
  }
  CROSSINGS.set(d, out);
  return out;
}

/** Cọc gãy của cây cầu cũ, đứng dưới nước gần mép sàn. */
function stumps(d) {
  const out = [], rng = makeRng(d.start.cx * 57 + d.start.cz * 23 + 3), boats = crossings(d);
  for (let z = 0; z < d.size; z++) for (let x = 0; x < d.size; x++) {
    if (!rng.chance(0.09) || boats.some((b) => Math.hypot(b.cx - x, b.cz - z) < 4)) continue;
    let gap = 9;
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (cellAt(d, x + i, z + j)) gap = Math.min(gap, Math.max(Math.abs(i), Math.abs(j)));
    if (gap === 2 || gap === 3) out.push({ x, z, yaw: rng.range(0, 6.28), k: rng.range(0.8, 1.3) });
  }
  return out;
}
/** Đèn giấy trôi trên sông, cách bờ vài ô. */
export function drifters(d) {
  if (d.region !== 'ferry') return [];
  const out = [], rng = makeRng(d.start.cx * 131 + d.start.cz * 17 + 5), near = (x, z, k) => { for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) if (cellAt(d, x + i, z + j)) return true; return false; };
  for (let z = -4; z < d.size + 4; z++) for (let x = -4; x < d.size + 4; x++) {
    // Đèn dày dần về phía đò đậu.
    if (!rng.chance(0.05 + 0.1 * Math.max(0, 1 - Math.hypot(x - d.end.cx, z - d.end.cz) / 30)) || near(x, z, 1) || !near(x, z, 6)) continue;
    out.push({ cx: x, cz: z, x: toWorld(x) + rng.range(-0.8, 0.8), z: toWorld(z) + rng.range(-0.8, 0.8), yaw: rng.range(0, 6.28) });
  }
  return out;
}
/** Quầng quanh đèn trôi: chỉ là hình, không tranh chỗ với đèn thật. */
export const hallHalos = (d) => drifters(d).map((f, i) => ({ x: f.x, y: RIVER + 0.1, z: f.z, nx: 0, nz: 0, scale: 0.7, color: 0xb86a2a, phase: i * 1.7 }));

/** Một chương trình cho mọi mặt lỏng: nước ngập, sông câm, kim loại chảy, băng trong. `flow` theo world/giây, `mirror` là độ soi ánh lửa, `glint` thay mảng loang bằng gợn mảnh lấp lánh, `fade` là màu chìm vào ở xa. */
function liquid(uniforms, { low, high, cut, scale, flow = [0, 0], alpha = 1, mirror = 0, glint = 0, fade = null, order = -1 }) {
  const m = new THREE.ShaderMaterial({
    transparent: alpha < 1, depthWrite: alpha === 1, side: THREE.DoubleSide,
    uniforms: {
      uTime: uniforms.uTime, uNoise: uniforms.uNoise, uBake: uniforms.uBake, uSpan: uniforms.uSpan, uFocus: uniforms.uFocus,
      uLow: { value: new THREE.Vector3(...low) }, uHigh: { value: new THREE.Vector3(...high) }, uCut: { value: new THREE.Vector2(...cut) }, uFlow: { value: new THREE.Vector2(...flow) },
      uKind: { value: new THREE.Vector4(scale, alpha, mirror, fade ? 1 : 0) }, uGlint: { value: glint }, uFade: { value: new THREE.Color(fade ?? 0) },
    },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uBake; uniform float uTime, uSpan, uGlint; uniform vec3 uFocus, uLow, uHigh, uFade; uniform vec2 uCut, uFlow; uniform vec4 uKind; varying vec3 vWorld;
      void main() {
        vec2 at = (vWorld.xz + vWorld.y * vec2(0.7, -0.4)) * uKind.x, go = uFlow * uTime * uKind.x;
        vec2 bend = texture2D(uNoise, at * 0.7 - go * 0.6).rg - 0.5;
        float n = texture2D(uNoise, at + bend * 0.12 - go).r * 0.6 + texture2D(uNoise, at * 2.3 + bend * 0.2 - go * 1.6).g * 0.4;
        vec3 eye = normalize(vWorld - cameraPosition), c = mix(uLow, uHigh, smoothstep(uCut.x, uCut.y, n));
        float rim = pow(1.0 - abs(eye.y), 2.0);
        if (uKind.z > 0.0) {
          // Ánh lửa soi xuống nước: dò ngược theo tia phản chiếu, gợn làm vệt sáng đứt đoạn.
          vec2 wave = (texture2D(uNoise, vWorld.xz * 0.23 + uTime * 0.017).rg - texture2D(uNoise, vWorld.xz * 0.19 - uTime * 0.013).gr) * 1.5;
          vec2 ray = eye.xz / max(-eye.y, 0.2);
          vec3 fire = texture2D(uBake, (vWorld.xz + ray * 1.1 + wave) / uSpan).rgb + texture2D(uBake, (vWorld.xz + ray * 2.4 + wave * 1.7) / uSpan).rgb;
          float lit = 0.35 + 1.3 * smoothstep(0.42, 0.62, n);
          if (uGlint > 0.0) {
            // Nước tối: gợn nằm ngang màn hình, sóng nào hắt đúng góc mới lóe lên thành vệt.
            vec2 lie = vec2(vWorld.x - vWorld.z, vWorld.x + vWorld.z) * vec2(0.09, 0.46), drift = uFlow * uTime * 0.09;
            float crest = texture2D(uNoise, lie + drift + bend * 0.25).r * 0.55 + texture2D(uNoise, lie * 2.1 - drift * 1.4 + bend * 0.3).g * 0.45, line = smoothstep(0.52, 0.76, crest);
            c += uHigh * line * 1.6;
            lit = mix(lit, 0.12 + 1.9 * line, uGlint);
          }
          c += fire * uKind.z * lit;
        }
        c = mix(c, uFade, uKind.w * smoothstep(13.0, 30.0, length(vWorld.xz - uFocus.xz)));
        gl_FragColor = vec4(c, clamp(uKind.y * (0.8 + rim * 0.5), 0.0, 1.0));
      }`,
  });
  m.userData.order = order;
  return m;
}

/** Gom các tấm chữ nhật [x0, z0, x1, z1] ở cao độ y, hoặc tấm đứng [x0, y0, z0, x1, y1, z1]. */
function quads(list, y, material) {
  const p = [], ix = [];
  for (const q of list) {
    const n = p.length / 3;
    if (q.length === 4) p.push(q[0], y, q[1], q[2], y, q[1], q[0], y, q[3], q[2], y, q[3]);
    else p.push(q[0], q[1], q[2], q[3], q[1], q[5], q[0], q[4], q[2], q[3], q[4], q[5]);
    ix.push(n, n + 2, n + 1, n + 1, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  const m = new THREE.Mesh(g, material);
  m.renderOrder = material.userData.order;
  m.matrixAutoUpdate = false;
  return m;
}

/** Tấm băng trong suốt chắn trước hốc: gần như không màu ở giữa, mép dày trắng đục, vài đường nứt và vệt loáng trượt theo góc nhìn. */
function clearIce(panes, uniforms) {
  const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 2.95).translate(0, 1.45, 0.8), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNoise: uniforms.uNoise },
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld;
      void main() { vUv = uv; vec4 w = instanceMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; varying vec2 vUv; varying vec3 vWorld;
      void main() {
        vec2 at = vec2(vWorld.x + vWorld.z, vWorld.y); vec4 n = texture2D(uNoise, at * 0.21), f = texture2D(uNoise, at * 0.83);
        vec2 e = min(vUv, 1.0 - vUv) * vec2(1.5, 2.95); float edge = min(e.x, e.y) + (f.r - 0.5) * 0.16;
        float rim = smoothstep(0.34, 0.03, edge), crack = smoothstep(0.012, 0.0, abs(n.g - 0.5)) * smoothstep(0.42, 0.6, f.b);
        vec3 eye = normalize(cameraPosition - vWorld);
        float gloss = smoothstep(0.07, 0.0, abs(fract((at.x * 0.9 + at.y * 0.55) * 0.42 + eye.x * 1.3 + (n.r - 0.5) * 0.12) - 0.5) - 0.035);
        float a = 0.07 + rim * 0.55 + crack * 0.55 + gloss * 0.2;
        gl_FragColor = vec4(mix(vec3(0.12, 0.4, 0.6), vec3(0.4, 0.74, 1.0), clamp(crack + gloss + rim * f.g, 0.0, 1.0)), a * smoothstep(0.0, 0.05, edge));
      }`,
  }), panes.length), at = new THREE.Object3D();
  panes.forEach((p, i) => { at.position.set(p.x, 0, p.z); at.rotation.y = Math.atan2(p.nx, p.nz); at.updateMatrix(); m.setMatrixAt(i, at.matrix); });
  m.material.addEventListener('dispose', () => m.dispose());
  m.matrixAutoUpdate = false;
  m.renderOrder = 1;
  return m;
}

/** Mặt lỏng của từng hầm. Trả về lưới phải trượt theo người chơi, nếu có. */
export function pourHall(scene, d, uniforms, panes) {
  const hall = HALLS[d.region];
  if (hall?.flood) {
    // Nước ngang ống chân; vẽ trước mọi vệt trên đất (thứ tự từ 0) nên vùng báo đòn vẫn nổi lên mặt nước.
    const cells = [];
    for (let z = 0; z < d.size; z++) for (let x = 0; x < d.size; x++) if (cellAt(d, x, z)) cells.push([x * CELL, z * CELL, (x + 1) * CELL, (z + 1) * CELL]);
    scene.add(quads(cells, 0.24, liquid(uniforms, hall.flood)));
  }
  if (d.region === 'foundry') scene.add(quads(channels(d).map((c) => [toWorld(c.x) - 0.42, c.z * CELL - 0.1, toWorld(c.x) + 0.42, (c.z + c.len) * CELL]), 0.07,
    liquid(uniforms, { low: [0.2, 0.03, 0.008], high: [1.7, 0.6, 0.1], cut: [0.42, 0.7], scale: 0.24, flow: [0, 0.75] })));
  if (panes?.length) scene.add(clearIce(panes, uniforms));
  if (!hall?.open) return null;
  const river = new THREE.Mesh(new THREE.PlaneGeometry(170, 170).rotateX(-Math.PI / 2), liquid(uniforms, { low: [0.006, 0.009, 0.017], high: [0.035, 0.046, 0.075], cut: [0.47, 0.76], scale: 0.05, flow: [0.5, 0.35], mirror: 0.42, glint: 1, fade: hall.mood.fog }));
  river.position.y = RIVER;
  river.frustumCulled = false;
  scene.add(river);
  return river;
}

export const HALL_LOOKS = Object.fromEntries(Object.entries(HALLS).filter(([, h]) => h.look).map(([id, h]) => [id, h.look]));
