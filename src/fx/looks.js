import { turned } from '../world/omens.js';
import { REGIONS } from '../world/regions.js';
import { HALL_LOOKS } from '../world/themes/halls.js';

// Sắc thái từng vùng: chỉnh màu (PostFX), thời tiết (Weather) và lớp phủ mặt đất (Level). Đỏ để dành cho vùng cảnh báo.
// grade: nhân vào bóng và vào chỗ sáng; exposure, contrast (quanh xám giữa), sat, vig, bloom.
// ground: pool là phần đất ngập nước, wet độ ẩm, dirt và dust là [màu, độ phủ], sky là màu trời soi trong vũng, rain có gợn mưa.
const DIRT = [0.09, 0.07, 0.05];
export const LOOKS = {
  ...HALL_LOOKS,
  town: {
    grade: { shadow: [0.82, 0.92, 1.24], light: [1.01, 1, 0.97], exposure: 1.08, contrast: 1.18, sat: 0.88, vig: 0.72, bloom: 0.5 },
    weather: ['motes'],
    ground: { pool: 0.3, wet: 0.5, dirt: [DIRT, 0.55], dust: [[0, 0, 0], 0], sky: [0.2, 0.15, 0.2], rain: 0 },
  },
  wild: {
    grade: { shadow: [0.8, 0.97, 1.24], light: [1.02, 1.01, 0.96], exposure: 1.1, contrast: 1.2, sat: 1.04, vig: 0.78, bloom: 0.55 },
    weather: ['firefly'],
    ground: { pool: 0.28, wet: 0.5, dirt: [[0.05, 0.05, 0.035], 0.5], dust: [[0, 0, 0], 0], sky: [0.16, 0.24, 0.36], rain: 0 },
  },
  swamp: {
    grade: { shadow: [0.78, 1.06, 0.98], light: [1, 1.03, 0.88], exposure: 1.08, contrast: 1.2, sat: 0.9, vig: 0.8, bloom: 0.55 },
    weather: ['rain', 'splash'],
    ground: { pool: 0.8, wet: 1, dirt: [[0.045, 0.05, 0.028], 0.65], dust: [[0, 0, 0], 0], sky: [0.17, 0.25, 0.2], rain: 1 },
  },
  ash: {
    grade: { shadow: [0.98, 0.94, 0.98], light: [1.08, 0.99, 0.88], exposure: 1.1, contrast: 1.24, sat: 0.92, vig: 0.8, bloom: 0.6 },
    weather: ['ash', 'ember'],
    ground: { pool: 0, wet: 0, dirt: [[0.03, 0.028, 0.028], 0.7], dust: [[0.3, 0.29, 0.29], 0.5], sky: [0, 0, 0], rain: 0 },
  },
  abbey: {
    grade: { shadow: [0.8, 0.95, 1.26], light: [0.97, 1.01, 1.06], exposure: 1.06, contrast: 1.18, sat: 0.94, vig: 0.74, bloom: 0.55 },
    weather: ['snow'],
    ground: { pool: 0.22, wet: 0.5, dirt: [[0.05, 0.06, 0.045], 0.5], dust: [[0.26, 0.32, 0.43], 0.5], sky: [0.2, 0.28, 0.42], rain: 0 },
  },
  // Tuyết phản sáng nên phơi thấp, tương phản cao: nền ở mức giữa để vùng báo đòn đỏ và quái vẫn nổi.
  frost: {
    grade: { shadow: [0.78, 0.96, 1.22], light: [0.97, 1.01, 1.05], exposure: 0.95, contrast: 1.24, sat: 1, vig: 0.7, bloom: 0.5 },
    weather: ['blizzard', 'spindrift', 'snow'],
    ground: { pool: 0, wet: 0, dirt: [[0.2, 0.25, 0.34], 0.35], dust: [[0.46, 0.55, 0.72], 0.85], sky: [0.2, 0.4, 0.45], rain: 0 },
  },
  // Muối sáng màu dưới nắng bình minh: phơi thấp như tuyết, bóng ngả tím, chỗ sáng ngả đào.
  salt: {
    grade: { shadow: [0.9, 0.9, 1.2], light: [0.95, 0.985, 1], exposure: 0.88, contrast: 1.15, sat: 1, vig: 0.66, bloom: 0.5 },
    weather: ['saltdust', 'glint'],
    ground: { pool: 0.5, wet: 0.45, dirt: [[0.34, 0.27, 0.34], 0.3], dust: [[0.56, 0.52, 0.57], 0.6], sky: [0.66, 0.38, 0.35], rain: 0 },
  },
  harbor: {
    grade: { shadow: [0.76, 1.0, 1.12], light: [1.05, 1.01, 0.88], exposure: 1.17, contrast: 1.22, sat: 0.96, vig: 0.8, bloom: 0.55 },
    weather: ['rain', 'squall', 'splash', 'spray'],
    ground: { pool: 0.55, wet: 1, dirt: [[0.035, 0.045, 0.04], 0.55], dust: [[0, 0, 0], 0], sky: [0.27, 0.29, 0.24], rain: 1 },
  },
  coral: {
    grade: { shadow: [0.88, 0.92, 1.34], light: [1, 1.01, 1.04], exposure: 1.12, contrast: 1.2, sat: 1.1, vig: 0.82, bloom: 0.62 },
    weather: ['spores', 'motelets'],
    ground: { pool: 0.38, wet: 1, dirt: [[0.07, 0.062, 0.1], 0.45], dust: [[0, 0, 0], 0], sky: [0.08, 0.22, 0.31], rain: 0 },
  },
  // Chạng vạng trên đồng lúa: chỗ sáng ngả đồng, bóng ngả tím than cho khỏi lẫn với Tro Tàn.
  mill: {
    grade: { shadow: [0.84, 0.9, 1.26], light: [1.03, 1.0, 0.92], exposure: 1.04, contrast: 1.2, sat: 0.94, vig: 0.74, bloom: 0.5 },
    weather: ['chaff', 'motes'],
    ground: { pool: 0, wet: 0, dirt: [[0.06, 0.05, 0.04], 0.5], dust: [[0.2, 0.165, 0.1], 0.3], sky: [0, 0, 0], rain: 0 },
  },
  crypt1: {
    grade: { shadow: [0.84, 0.96, 1.2], light: [1.06, 1, 0.92], exposure: 1.12, contrast: 1.2, sat: 1, vig: 0.8, bloom: 0.5 },
    weather: ['dust'],
    ground: { pool: 0.42, wet: 0.8, dirt: [DIRT, 0.6], dust: [[0, 0, 0], 0], sky: [0.08, 0.1, 0.14], rain: 0 },
  },
  crypt2: {
    grade: { shadow: [0.8, 1.02, 1.12], light: [1.06, 1.01, 0.88], exposure: 1.1, contrast: 1.22, sat: 0.94, vig: 0.84, bloom: 0.5 },
    weather: ['dust'],
    ground: { pool: 0.6, wet: 1, dirt: [[0.055, 0.065, 0.04], 0.7], dust: [[0, 0, 0], 0], sky: [0.04, 0.075, 0.075], rain: 0 },
  },
  crypt3: {
    grade: { shadow: [0.92, 0.88, 1.26], light: [1.07, 0.99, 0.94], exposure: 1.1, contrast: 1.24, sat: 1, vig: 0.86, bloom: 0.55 },
    weather: ['dust', 'ember'],
    ground: { pool: 0.35, wet: 0.7, dirt: [[0.06, 0.05, 0.055], 0.7], dust: [[0, 0, 0], 0], sky: [0.06, 0.05, 0.11], rain: 0 },
  },
  den: {
    grade: { shadow: [0.94, 0.96, 1.04], light: [1.08, 0.99, 0.86], exposure: 1.1, contrast: 1.24, sat: 0.96, vig: 0.88, bloom: 0.5 },
    weather: ['dust'],
    ground: { pool: 0.3, wet: 0.7, dirt: [[0.075, 0.052, 0.032], 0.95], dust: [[0, 0, 0], 0], sky: [0.05, 0.045, 0.04], rain: 0 },
  },
  rift: {
    grade: { shadow: [1.08, 0.74, 1.5], light: [1.04, 0.94, 1.08], exposure: 1.1, contrast: 1.26, sat: 0.86, vig: 0.9, bloom: 0.68 },
    weather: ['dust', 'motes'],
    ground: { pool: 0.45, wet: 0.9, dirt: [[0.05, 0.035, 0.065], 0.65], dust: [[0, 0, 0], 0], sky: [0.16, 0.07, 0.26], rain: 0 },
  },
};

// Trời đổi khi truyện qua một mốc (xem omens.js): Khổng Lồ Tro ngã thì tro thưa, trời hé; Thuyền Trưởng ngã thì mưa tạnh.
export const LOOKS_AFTER = {
  ash: {
    grade: { shadow: [0.78, 0.95, 1.24], light: [1.09, 1.01, 0.84], exposure: 1.1, contrast: 1.18, sat: 1.12, vig: 0.62, bloom: 0.55 },
    weather: ['cinder', 'motes'],
    ground: { ...LOOKS.ash.ground, dust: [[0.27, 0.265, 0.26], 0.32] },
  },
  harbor: {
    grade: { shadow: [0.82, 0.96, 1.16], light: [1.09, 1.01, 0.86], exposure: 1.14, contrast: 1.18, sat: 1.04, vig: 0.7, bloom: 0.6 },
    weather: ['motes'],
    ground: LOOKS.harbor.ground, // vũng nước còn đó, gợn mưa tắt theo omens.calm
  },
};

// Khe Nứt giữ thời tiết và mặt đất của chủ đề lượt đó; màu nghiêng 60% về tím hư không để không lẫn với vùng thật.
const mix = (a, b) => (Array.isArray(a) ? a.map((v, i) => mix(v, b[i])) : a + (b - a) * 0.6);
const RIFTS = Object.fromEntries(['crypt2', 'wild', 'swamp', 'ash', 'abbey', 'frost'].map((id) => {
  const { grade, weather, ground } = LOOKS[id], to = LOOKS.rift.grade;
  return [`rift:${id}`, { grade: Object.fromEntries(Object.keys(grade).map((k) => [k, mix(grade[k], to[k])])), weather, ground: { ...ground, sky: mix(ground.sky, LOOKS.rift.ground.sky) } }];
}));

/** Vùng chưa có sắc thái riêng thì mượn của vùng gốc cùng kiểu cảnh. */
export const lookOf = (id) => (turned(id) && LOOKS_AFTER[id]) || (LOOKS[id] ?? RIFTS[id] ?? LOOKS[REGIONS[id]?.gen] ?? LOOKS.crypt1);
