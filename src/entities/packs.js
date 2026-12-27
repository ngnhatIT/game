import { TYPES } from './types.js';

const TAU = Math.PI * 2, GOLDEN = 2.39996;

// Mỗi kiểu bầy trả về đội hình quanh tâm, +Z là phía địch sẽ tới.
export const PACKS = {
  // Bầy đói: hai cụm kẹp hai bên, vồ từ xa.
  swarm(size, rng) {
    const champion = rng.chance(0.4);
    return Array.from({ length: size }, (_, i) => {
      const k = i >> 1, r = 1.15 * Math.sqrt(k), a = k * GOLDEN;
      return { type: 'ghoul', elite: champion && i === 0, x: (i % 2 ? 3.2 : -3.2) + Math.sin(a) * r, z: Math.cos(a) * r };
    });
  },
  // Hội tế: tà giáo đồ đứng vòng trong, xác sống giữ vòng ngoài.
  ritual(size, rng) {
    const casters = Math.round(size * 0.38), champion = rng.chance(0.5);
    return Array.from({ length: size }, (_, i) => {
      const inner = i < casters, n = inner ? casters : size - casters, a = (i / n) * TAU, r = inner ? 2 : 4.2;
      return { type: inner ? 'cultist' : 'ghoul', elite: champion && i === 0, x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: inner ? a + Math.PI : a };
    });
  },
  // Đội cận vệ: hiệp sĩ dẫn đầu, quân xếp hàng phía sau chờ hiệu lệnh.
  warband(size) {
    return Array.from({ length: size }, (_, i) => {
      if (!i) return { type: 'knight', x: 0, z: 2.6 };
      const row = (i - 1) >> 2, col = (i - 1) % 4;
      return { type: i > size - 2 ? 'cultist' : 'ghoul', x: (col - 1.5) * 1.5, z: 0.6 - row * 1.5 };
    });
  },
  // Bầy săn: chó dàn hai cánh, xạ thủ đứng sau xua chó.
  hunt(size, rng) {
    const archers = Math.round(size * 0.25), champion = rng.chance(0.4);
    return Array.from({ length: size }, (_, i) => {
      if (i < archers) return { type: 'archer', elite: champion && i === 0, x: (i - (archers - 1) / 2) * 1.8, z: -2.6, yaw: 0 };
      const k = (i - archers) >> 1, r = 1.1 * Math.sqrt(k), a = k * GOLDEN;
      return { type: 'hound', x: ((i - archers) % 2 ? 2.7 : -2.7) + Math.sin(a) * r, z: 1.2 + Math.cos(a) * r };
    });
  },
  // Đội xạ kích: tường xác sống phía trước, hàng cung vòng cung phía sau.
  volley(size, rng) {
    const archers = Math.round(size * 0.42), wall = size - archers, champion = rng.chance(0.5);
    return Array.from({ length: size }, (_, i) => {
      if (i >= archers) return { type: 'ghoul', x: (((i - archers) % 4) - 1.5) * 1.5, z: 3 - ((i - archers) >> 2) * 1.5 };
      const x = (i - (archers - 1) / 2) * 1.6;
      return { type: 'archer', elite: champion && i === 0, x, z: -1.6 - (wall > 8 ? 1 : 0) + Math.abs(x) * 0.25, yaw: 0 };
    });
  },
  // Đám oan: hồn lơ lửng giữa bầy xác, hồi máu cho chúng.
  haunt(size, rng) {
    const souls = size > 13 ? 3 : 2, champion = rng.chance(0.4);
    return Array.from({ length: size }, (_, i) => {
      const inner = i < souls, n = inner ? souls : size - souls, a = (i / n) * TAU, r = inner ? 1.4 : 3.6;
      return { type: inner ? 'wraith' : 'ghoul', elite: champion && i === souls, x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: a };
    });
  },
  // Lò mổ: hai đồ tể đi trước, chó và xác theo sau nhặt phần thừa.
  butchery(size) {
    return Array.from({ length: size }, (_, i) => {
      if (i < 2) return { type: 'brute', x: i ? 1.9 : -1.9, z: 2.4 };
      const row = (i - 2) >> 2, col = (i - 2) % 4;
      return { type: i % 2 ? 'hound' : 'ghoul', x: (col - 1.5) * 1.6, z: -0.2 - row * 1.5 };
    });
  },
  // Lữ đoàn chết cóng: hàng khiên băng đi trước, xạ thủ nấp sau, mảnh băng bám hai bên.
  caravan(size, rng) {
    const guards = size > 12 ? 3 : 2, archers = guards, champion = rng.chance(0.4);
    return Array.from({ length: size }, (_, i) => {
      if (i < guards) return { type: 'revenant', elite: champion && i === 0, x: (i - (guards - 1) / 2) * 2.1, z: 2.4 };
      if (i < guards + archers) return { type: 'archer', x: (i - guards - (archers - 1) / 2) * 1.8, z: -2.4, yaw: 0 };
      const n = i - guards - archers, k = n >> 1;
      return { type: 'shard', x: (n % 2 ? 1 : -1) * (2 + (k % 2) * 1.3), z: 0.8 - k * 1.1 };
    });
  },
  // Vành khóc: mảnh băng xoay quanh một Oan Hồn.
  weeping(size, rng) {
    const champion = rng.chance(0.4);
    return Array.from({ length: size }, (_, i) => {
      if (!i) return { type: 'wraith', x: 0, z: 0 };
      const inner = i <= 5, a = inner ? (i / 5) * TAU : ((i - 5) / (size - 6)) * TAU, r = inner ? 1.9 : 3.7;
      return { type: 'shard', elite: champion && i === 1, x: Math.sin(a) * r, z: Math.cos(a) * r, yaw: a };
    });
  },
};

// Bầy của từng vùng; tên lặp lại là hay gặp hơn. Bãi xếp theo thứ tự này từ gần ra xa nên kiểu dễ đọc đứng trước.
export const MIX = {
  wild: ['swarm', 'hunt', 'warband', 'hunt', 'ritual'],
  swamp: ['haunt', 'swarm', 'ritual', 'haunt', 'hunt'],
  ash: ['butchery', 'volley', 'warband', 'butchery', 'swarm'],
  abbey: ['ritual', 'volley', 'haunt', 'warband', 'volley'],
  frost: ['weeping', 'caravan', 'hunt', 'weeping', 'warband', 'caravan'],
  crypt1: ['swarm', 'ritual', 'warband', 'volley'],
  crypt2: ['haunt', 'hunt', 'volley', 'warband'],
  crypt3: ['butchery', 'haunt', 'warband', 'volley', 'ritual'],
  den: ['swarm', 'hunt', 'butchery'],
  rift: ['swarm', 'volley', 'butchery', 'haunt', 'hunt', 'ritual', 'warband'], // khe trộn đủ mọi kiểu
};
const BASE = ['swarm', 'ritual', 'warband']; // bản đồ không thuộc vùng nào
export const mixOf = (region) => MIX[region] ?? BASE;

// Hai loại quái của đợt tràn ngoài trời: đông, và xen kẽ.
const RAIDS = { wild: ['hound', 'archer'], swamp: ['ghoul', 'wraith'], ash: ['ghoul', 'brute'], abbey: ['ghoul', 'archer'], frost: ['shard', 'revenant'] };
export const raidOf = (region) => RAIDS[region] ?? ['ghoul', 'cultist'];

/** Các loại quái chắc chắn gặp ở vùng này. */
export function roster(region) {
  const plain = { chance: () => false }, seen = new Set(mixOf(region).flatMap((kind) => PACKS[kind](12, plain).map((p) => p.type)));
  return Object.keys(TYPES).filter((type) => seen.has(type));
}
