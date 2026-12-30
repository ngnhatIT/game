import * as THREE from 'three';
import { ball, box, cyl, mat, ring, rock, tube } from '../entities/models/kit.js';
import { skull } from '../entities/models/parts.js';
import { raidOf } from '../entities/packs.js';
import { ask, give } from '../rpg/encounters.js';
import { levelAt, newBand } from '../rpg/events.js';
import { groundOf, hash } from '../world/nooks.js';
import { nearestFree } from '../world/pathfinding.js';
import { build, solid } from './portal.js';
import { heap } from './keepsakes.js';
import { Relic } from './shrines.js';

const WOOD = mat(0x4a3322, 0, 0.92), PLANK = mat(0x6e5236, 0, 0.9), IRON = mat(0x5a5e68, 0.9, 0.42), STONE = mat(0x777a84, 0, 0.9), DARK = mat(0x34353e, 0, 0.95), LOAM = mat(0x5e4632, 0, 1), BONE = mat(0xc8bd9e, 0, 0.8);
const FLAME = mat(0x3a1c06, 0, 0.5, 1), WAX = mat(0xd8c89c), CLOTH = mat(0x6b3f3a, 0, 0.95), CLAY = mat(0x8a5a3e, 0, 0.8), GORE = mat(0x4a0c0c, 0, 0.35), VOID = mat(0x060505), LINEN = mat(0xcfc4ac, 0, 0.95), GOLD = mat(0xb08a3c, 0.8, 0.4), CORAL = mat(0xd98a8e, 0, 0.75), STRAW = mat(0xe0b860, 0, 0.95), OLD = mat(0x8a7040, 0, 1);
const PALE = '#e6d3a4', TAU = Math.PI * 2, STIR = 26;

// Chuyện kể bằng đồ vật, mỗi vùng một cảnh. `set`: bày biện nào trong SETS.
const SCENES = {
  wild: { set: 'meal', name: 'Mâm cơm nguội', text: 'Ba cái bát, ba đôi đũa. Hai bát đã ăn hết. Bát thứ ba úp lại, để phần ai chưa về.' },
  swamp: { set: 'cradle', name: 'Chiếc nôi trên cọc', text: 'Nôi buộc cao hơn mực nước. Có người đã ngồi đung đưa nó suốt đêm: sàn ván mòn đúng hai gót chân.' },
  ash: { set: 'pole', name: 'Gánh hành lý cháy sém', text: 'Đòn gánh còn vắt ngang. Một đầu là nồi niêu, đầu kia là chỗ trống vừa một đứa bé ngồi.' },
  abbey: { set: 'bed', name: 'Giường của người gác đêm', text: 'Chăn gấp vuông vức. Dưới gối có bông nhét tai, và một tờ giấy: "Đừng nghe tiếng thứ bảy mươi tư."' },
  frost: { set: 'camp', name: 'Đống lửa chưa nhóm', text: 'Củi xếp xong, đá lửa cầm trong tay. Bên cạnh là đủ thứ cháy được mà họ không nỡ đốt: thư, và một con ngựa gỗ.' },
  salt: { set: 'scales', name: 'Bàn cân muối', text: 'Một bên cân là muối, bên kia là một chiếc nhẫn cưới. Cân thăng bằng.' },
  harbor: { set: 'crate', name: 'Kiện hàng không người nhận', text: 'Nhãn ghi: "Giữ hộ tới chuyến sau." Dưới đó có thêm mười một nét bút, mỗi năm một nét.' },
  coral: { set: 'chess', name: 'Ván cờ dở', text: 'Còn đúng một nước là thắng. Hai người chơi vẫn ngồi đó, san hô che kín mặt, không ai chịu nói cho ai biết.' },
  mill: { set: 'straw', name: 'Ổ rơm của thợ gặt', text: 'Mười hai chỗ nằm, xếp thẳng hàng. Chỗ cuối trải rơm mới. Người trải biết đêm sau tới lượt mình.' },
};
const NAMED = {
  wild: ['Dorn Ngủ Ngày', 'Ai đánh thức gã thì phải thức thay.', 'archer'], swamp: ['Bà Lội', 'Bà vẫn tìm chiếc guốc thứ hai.', 'wraith'], ash: ['Than Cuối', 'Cục than không chịu tắt.', 'brute'],
  abbey: ['Thầy Dòng Quên Kinh', 'Thầy đọc đi đọc lại đúng một câu.', 'cultist'], frost: ['Người Đi Đầu', 'Cả đoàn theo dấu chân hắn. Hắn đi vòng tròn.', 'revenant'], salt: ['Kẻ Liếm Đá', 'Hắn khát đã hai mươi lăm năm.', 'salter'],
  harbor: ['Chủ Nợ Bến Bảy', 'Hắn đòi cả người chết.', 'drowned'], coral: ['Người Chen Hàng', 'Hắn vẫn chưa lên được chỗ đầu.', 'salter'], mill: ['Bù Nhìn Bỏ Ruộng', 'Nó thôi đuổi quạ rồi.', 'ghoul'],
};
const EPITAPHS = ['"Nằm tạm." Bia chỉ khắc hai chữ ấy.', 'Bia không tên. Có người vẽ một cái mặt cười.', '"Trả lại xẻng cho lão gác mộ." Không ai trả cả.', 'Hai người chung một mộ. Bia chỉ đủ tiền khắc một tên.'];
// Câu đố một bước: lời giải nằm ngay trong câu khắc.
const RIDDLES = [
  { text: 'Ba cái vò. Vò Đầu khắc: "Của ở đây." Vò Giữa khắc: "Vò này rỗng." Vò Cuối khắc: "Vò Đầu nói dối." Trên vách có dòng: "Chỉ một câu là thật."', picks: ['Vò Đầu', 'Vò Giữa', 'Vò Cuối'], key: 1 },
  { text: 'Ba cái vò, trên mỗi nắp một ngọn nến cùng cỡ. Ngọn cao, ngọn vừa, ngọn sắp tắt. Dòng khắc: "Ta thắp nến lần lượt. Của nằm dưới ngọn thắp sau cùng."', picks: ['Dưới ngọn cao', 'Dưới ngọn vừa', 'Dưới ngọn sắp tắt'], key: 0 },
  { text: 'Ba cái vò. Một cái phủ rêu kín nắp, một cái rêu bám nửa chừng, một cái nắp nhẵn bóng. Dòng khắc: "Đêm nào ta cũng mở ra đếm lại."', picks: ['Vò phủ rêu', 'Vò rêu nửa chừng', 'Vò nắp nhẵn'], key: 2 },
  { text: 'Ba cái vò, ba câu. Vò Đầu: "Của ở Vò Cuối." Vò Giữa: "Của không ở đây." Vò Cuối: "Của không ở đây." Dòng khắc: "Chỉ một vò nói dối."', picks: ['Vò Đầu', 'Vò Giữa', 'Vò Cuối'], key: 2 },
];

const candle = (k, x, y, z, h) => { k.add(cyl(0.05, 0.06, h, 8), WAX, [x, y + h / 2, z]); k.add(ball(0.04, 7, 6), FLAME, [x, y + h + 0.06, z], [0, 0, 0], [1, 2, 1]); };
const plate = (k, r) => { k.add(cyl(r, r + 0.12, 0.12, 9), DARK, [0, 0.05, 0], [0, 0.3, 0], 1, true); };
const SETS = {
  meal(k) {
    plate(k, 1.5);
    k.add(box(1.5, 0.09, 0.95), PLANK, [0, 0.62, 0], [0, 0.1, 0.02], 1, true);
    for (const [x, z] of [[-0.62, -0.36], [0.62, -0.36], [-0.62, 0.36], [0.62, 0.36]]) k.add(cyl(0.05, 0.06, 0.62, 6), WOOD, [x, 0.31, z]);
    for (const [x, z, up] of [[-0.45, 0.1, 1], [0.1, -0.18, 1], [0.5, 0.15, -1]]) k.add(cyl(up > 0 ? 0.15 : 0.08, up > 0 ? 0.08 : 0.15, 0.1, 12), CLAY, [x, 0.72, z]);
    for (const [x, z, y] of [[-0.55, 1.15, 0.5], [0.75, 1.05, -0.4], [0.1, -1.15, 0.2]]) { k.add(cyl(0.27, 0.27, 0.08, 9), PLANK, [x, 0.4, z], [0, y, 0], 1, true); for (let i = 0; i < 3; i++) k.add(cyl(0.035, 0.045, 0.4, 5), WOOD, [x + Math.sin(i * 2.1) * 0.17, 0.2, z + Math.cos(i * 2.1) * 0.17]); }
    candle(k, -0.1, 0.66, 0.25, 0.2);
  },
  bed(k) {
    plate(k, 1.5);
    k.add(box(1.05, 0.16, 2), WOOD, [0, 0.3, 0], [0, 0, 0], 1, true);
    for (const [x, z] of [[-0.46, -0.92], [0.46, -0.92], [-0.46, 0.92], [0.46, 0.92]]) k.add(cyl(0.05, 0.06, z < 0 ? 1.05 : 0.6, 6), WOOD, [x, z < 0 ? 0.52 : 0.3, z]);
    k.add(box(0.98, 0.3, 0.06), PLANK, [0, 0.82, -0.94], [0, 0, 0], 1, true);
    k.add(box(0.98, 0.13, 1.25), CLOTH, [0, 0.44, 0.3], [0, 0, 0], 1, true);
    k.add(ball(0.3, 12, 8), mat(0xb8ac94, 0, 0.95), [0, 0.46, -0.62], [0, 0, 0], [1.2, 0.42, 0.75]);
    k.add(cyl(0.2, 0.2, 0.42, 8), WOOD, [0.92, 0.21, -0.6], [0, 0, 0], 1, true);
    candle(k, 0.92, 0.42, -0.6, 0.24);
  },
  cradle(k) { // nôi buộc trên bốn cọc, cao hơn mực nước
    k.add(box(2.4, 0.1, 1.9), PLANK, [0, 0.1, 0], [0, 0.05, 0], 1, true);
    for (const [x, z] of [[-0.85, -0.5], [0.85, -0.5], [-0.85, 0.5], [0.85, 0.5]]) k.add(cyl(0.06, 0.08, 1.9, 7), WOOD, [x, 0.95, z], [z * 0.12, 0, -x * 0.08], 1, true);
    for (const s of [-1, 1]) k.add(cyl(0.05, 0.05, 1.2, 7), WOOD, [s * 0.8, 1.75, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.add(cyl(0.022, 0.022, 0.42, 5), PLANK, [-0.6 + i * 0.2, 1.18, s * 0.32], [s * 0.25, 0, 0]);
    k.add(box(1.4, 0.08, 0.56), WOOD, [0, 0.96, 0], [0, 0, 0], 1, true);
    for (const s of [-1, 1]) { k.add(box(1.45, 0.06, 0.06), PLANK, [0, 1.4, s * 0.37]); for (const x of [-0.7, 0.7]) k.add(cyl(0.014, 0.014, 0.75, 4), LINEN, [x * 1.07, 1.45, s * 0.2], [s * 0.4, 0, 0]); }
    k.add(ball(0.4, 12, 8), LINEN, [0.05, 1.06, 0], [0, 0, 0], [1.4, 0.35, 0.65]);
    for (const x of [-0.14, 0.14]) k.add(box(0.12, 0.02, 0.3), VOID, [x, 0.155, 0.78]); // hai gót chân mòn
    candle(k, -0.95, 0.15, 0.75, 0.24);
  },
  pole(k) { // gánh: một đầu nồi niêu, một đầu trống
    k.add(cyl(0.04, 0.045, 2.9, 7), PLANK, [0, 0.95, 0], [0, 0, Math.PI / 2 - 0.07]);
    k.add(rock(0.42, 1), DARK, [0, 0.35, 0], [0, 0, 0], [0.8, 1.5, 0.8], true);
    for (const s of [-1, 1]) {
      k.add(cyl(0.5, 0.34, 0.28, 14), PLANK, [s * 1.25, 0.16, 0.05], [0, 0, 0], 1, true);
      k.add(cyl(0.44, 0.44, 0.02, 14), VOID, [s * 1.25, 0.305, 0.05]);
      for (const a of [0.5, 2.6, 4.7]) k.add(cyl(0.012, 0.012, 0.78, 4), LINEN, [s * 1.25 + Math.sin(a) * 0.22, 0.62, 0.05 + Math.cos(a) * 0.22], [-Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6]);
    }
    k.add(ball(0.26, 12, 8), IRON, [-1.35, 0.42, 0.12], [0, 0, 0], [1, 0.8, 1]); k.add(ball(0.18, 10, 8), CLAY, [-1.05, 0.4, -0.05]);
    k.add(heap(), CLOTH, [1.25, 0.24, 0.05], [0, 0, 0], [0.36, 0.12, 0.34]); // tấm lót còn hằn chỗ ngồi
    candle(k, 0.4, 0, 0.7, 0.2);
  },
  camp(k) { // củi xếp mà chưa nhóm, thư và con ngựa gỗ
    for (let i = 0; i < 8; i++) { const a = i * TAU / 8; k.add(cyl(0.05, 0.065, 1.05, 6), WOOD, [Math.sin(a) * 0.24, 0.42, Math.cos(a) * 0.24], [-Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55]); k.add(rock(0.17), STONE, [Math.sin(a) * 0.72, 0.05, Math.cos(a) * 0.72], [a, a, 0], 1, true); }
    k.add(ball(0.2, 10, 8), PLANK, [1.25, 0.5, 0.3], [0, 0, 0], [1.6, 0.8, 0.7]);
    for (const [x, z] of [[1.03, 0.2], [1.03, 0.4], [1.47, 0.2], [1.47, 0.4]]) k.add(cyl(0.035, 0.04, 0.42, 6), PLANK, [x, 0.22, z]);
    k.add(cyl(0.07, 0.1, 0.36, 7), PLANK, [1.52, 0.72, 0.3], [0, 0, -0.45]); k.add(ball(0.1, 9, 7), PLANK, [1.65, 0.88, 0.3], [0, 0, -0.4], [1.6, 0.8, 0.8]);
    for (const s of [-1, 1]) k.add(tube([[0.8, 0.1, 0.3 + s * 0.12], [1.25, 0.02, 0.3 + s * 0.12], [1.72, 0.1, 0.3 + s * 0.12]], [0.03, 0.035, 0.03], 5), WOOD);
    for (let i = 0; i < 7; i++) k.add(box(0.32, 0.015, 0.22), LINEN, [-1.15 + (i % 3) * 0.17, 0.05 + i * 0.018, 0.3 + (i % 2) * 0.16], [0, i * 0.7, 0]);
    k.add(cyl(0.18, 0.2, 0.36, 9), WOOD, [-0.85, 0.18, -0.65], [0, 0, 0], 1, true); candle(k, -0.85, 0.36, -0.65, 0.14);
  },
  scales(k) { // muối một bên, nhẫn cưới một bên, cân thăng bằng
    k.add(box(2.1, 0.7, 0.95), STONE, [0, 0.35, 0], [0, 0.04, 0], 1, true);
    k.add(cyl(0.2, 0.28, 0.1, 12), GOLD, [0, 0.75, 0]); k.add(cyl(0.035, 0.05, 1.25, 8), GOLD, [0, 1.35, 0]); k.add(ball(0.09, 10, 8), GOLD, [0, 2, 0]);
    k.add(box(1.6, 0.06, 0.06), GOLD, [0, 1.88, 0]);
    for (const s of [-1, 1]) {
      for (const a of [0.5, 2.6, 4.7]) k.add(cyl(0.01, 0.01, 0.68, 4), GOLD, [s * 0.76 + Math.sin(a) * 0.15, 1.56, Math.cos(a) * 0.15], [-Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42]);
      k.add(cyl(0.34, 0.18, 0.09, 16), GOLD, [s * 0.76, 1.2, 0]);
    }
    k.add(heap(), LINEN, [-0.76, 1.2, 0], [0, 0, 0], [0.28, 0.26, 0.28]);
    k.add(ring(0.1, 0.026, 16), FLAME, [0.76, 1.34, 0], [0.5, 0.5, 0]);
    candle(k, -0.9, 0.7, 0.3, 0.16); candle(k, 0.85, 0.7, 0.32, 0.24);
  },
  crate(k) { // kiện hàng, mỗi năm một nét bút
    k.add(box(1.7, 1.2, 1.15), PLANK, [0, 0.7, -0.1], [0, 0.12, 0], 1, true);
    for (const y of [0.18, 1.22]) k.add(box(1.82, 0.14, 1.27), WOOD, [0, y, -0.1], [0, 0.12, 0], 1, true);
    for (const x of [-0.8, 0.8]) k.add(box(0.14, 1.2, 1.25), WOOD, [x, 0.7, -0.1 - x * 0.12], [0, 0.12, 0], 1, true);
    k.add(box(0.95, 0.62, 0.03), LINEN, [0.06, 0.74, 0.5], [0, 0.12, 0]);
    for (let i = 0; i < 11; i++) k.add(box(0.026, 0.26, 0.02), VOID, [-0.3 + i * 0.07, 0.66, 0.565 - i * 0.0084], [0, 0.12, i % 5 === 4 ? 0.9 : 0.05]);
    for (const [a, w] of [[0.12, 1.86], [0.12 + Math.PI / 2, 1.32]]) k.add(box(w, 0.04, 0.07), CLOTH, [0, 1.32, -0.1], [0, a, 0]);
    k.add(cyl(0.2, 0.2, 0.42, 9), WOOD, [1.25, 0.21, 0.55], [0, 0, 0], 1, true); candle(k, 1.25, 0.42, 0.55, 0.26);
  },
  chess(k) { // hai người chơi đã thành san hô
    k.add(cyl(0.16, 0.26, 0.72, 9), STONE, [0, 0.36, 0], [0, 0, 0], 1, true); k.add(box(1.05, 0.09, 1.05), WOOD, [0, 0.76, 0], [0, 0, 0], 1, true);
    for (let i = 0; i < 64; i++) if ((i + (i >> 3)) % 2) k.add(box(0.118, 0.02, 0.118), LINEN, [-0.413 + (i % 8) * 0.118, 0.81, -0.413 + (i >> 3) * 0.118]);
    for (const [x, z, h, own] of [[-1, -3, 0.3, 0], [2, -2, 0.22, 0], [-3, 1, 0.22, 1], [1, 2, 0.34, 1], [0, -1, 0.2, 1], [3, 3, 0.2, 0]]) { k.add(cyl(0.025, 0.05, h, 8), own ? BONE : GORE, [x * 0.118 + 0.06, 0.82 + h / 2, z * 0.118 + 0.06]); k.add(ball(0.042, 8, 6), own ? BONE : GORE, [x * 0.118 + 0.06, 0.84 + h, z * 0.118 + 0.06]); }
    for (const s of [-1, 1]) {
      k.add(cyl(0.3, 0.34, 0.42, 9), DARK, [s * 1.2, 0.21, 0], [0, 0, 0], 1, true);
      k.add(tube([[s * 1.25, 0.4, 0], [s * 1.28, 0.9, 0], [s * 1.12, 1.3, 0]], [0.27, 0.24, 0.13], 9), STONE); k.add(ball(0.19, 12, 9), STONE, [s * 1.04, 1.52, 0]);
      for (const z of [-0.17, 0.17]) { k.add(tube([[s * 1.2, 1.15, z * 1.4], [s * 0.9, 0.85, z * 1.6], [s * 0.55, 0.86, z]], [0.08, 0.065, 0.045], 6), STONE); k.add(tube([[s * 1.2, 0.46, z], [s * 0.78, 0.48, z], [s * 0.74, 0.04, z]], [0.12, 0.1, 0.07], 6), STONE); }
      for (let i = 0; i < 16; i++) { // san hô bám kín mặt, vai và lưng
        const a = i * 2.4, up = 0.55 + (i % 8) * 0.15, r = i < 8 ? 0.17 : 0.24;
        k.add(cyl(0.016, 0.05, 0.2 + (i % 3) * 0.07, 6), CORAL, [s * (up > 1.2 ? 1.04 : 1.24) + Math.sin(a) * r, up, Math.cos(a) * r], [Math.cos(a) * 1.2, 0, -Math.sin(a) * 1.2]);
        k.add(ball(0.07, 7, 6), CORAL, [s * (up > 1.2 ? 1.04 : 1.24) + Math.sin(a) * r * 0.9, up + 0.05, Math.cos(a) * r * 0.9]);
      }
    }
  },
  straw(k) { // mười hai chỗ nằm, chỗ cuối rơm mới
    for (let i = 0; i < 12; i++) {
      const x = -1.375 + (i % 6) * 0.55, z = i < 6 ? -0.75 : 0.75, last = i === 11;
      k.add(heap(), last ? STRAW : OLD, [x, -0.03, z], [0, (i % 3 - 1) * 0.06, 0], [0.22, last ? 0.3 : 0.15, 0.6]);
      k.add(ball(0.13, 8, 6), last ? LINEN : CLOTH, [x, last ? 0.24 : 0.12, z - 0.42], [0, 0, 0], [1.1, 0.5, 0.7]);
      if (!last) k.add(cyl(0.018, 0.018, 0.5, 5), WOOD, [x, 0.25, z - 0.62]); // cọc đánh dấu chỗ đã có người đi
    }
    candle(k, 1.75, 0, 0.75, 0.26);
  },
};

const SHAPE = {
  scene: (k, o) => SETS[o.def.set](k),
  grave(k) {
    k.add(heap(), LOAM, [0, -0.1, 0.1], [0, 0, 0], [0.75, 0.42, 1.2]);
    k.add(box(0.8, 1.05, 0.17), STONE, [0, 0.5, -1.15], [-0.1, 0, 0.07], 1, true);
    k.add(cyl(0.4, 0.4, 0.17, 16), STONE, [-0.035, 1.02, -1.2], [Math.PI / 2 - 0.1, 0, 0], 1, true);
    k.add(cyl(0.032, 0.032, 1.3, 7), WOOD, [0.62, 0.72, 0.35], [0.2, 0, -0.22]);
    k.add(box(0.28, 0.36, 0.035), IRON, [0.48, 0.1, 0.23], [0.2, 0, -0.22]);
    candle(k, -0.6, 0, -0.75, 0.3); candle(k, -0.78, 0, -0.5, 0.18);
    for (let i = 0; i < 7; i++) k.add(rock(0.13 + (i % 3) * 0.05), DARK, [Math.sin(i * 0.9) * 0.95, 0.04, Math.cos(i * 0.9) * 1.35], [i, i * 2, 0], 1, true);
  },
  named(k) { // chỗ ngồi của kẻ có tên: ghế xương giữa vòng cọc treo sọ
    plate(k, 1.35);
    k.add(box(0.95, 0.16, 0.8), WOOD, [0, 0.55, -0.1], [0, 0, 0], 1, true);
    k.add(box(0.95, 1.4, 0.12), WOOD, [0, 1.1, -0.52], [-0.12, 0, 0.03], 1, true);
    for (const s of [-1, 1]) {
      k.add(tube([[s * 0.5, 0.2, -0.45], [s * 0.75, 1.3, -0.6], [s * 0.5, 2.25, -0.5]], [0.1, 0.08, 0.02], 6), BONE);
      k.add(box(0.12, 0.5, 0.75), WOOD, [s * 0.44, 0.3, -0.1], [0, 0, 0], 1, true);
      k.add(cyl(0.05, 0.07, 1.7, 6), WOOD, [s * 1.35, 0.85, 0.7], [0.08 * s, 0, -0.1 * s], 1, true);
      skull(k, BONE, FLAME, [s * 1.43, 1.78, 0.72], 0.2, {});
    }
    skull(k, BONE, FLAME, [0, 1.95, -0.6], 0.24, { horns: 1 });
    for (let i = 0; i < 9; i++) k.add(cyl(0.035, 0.05, 0.5 + (i % 3) * 0.12, 5), BONE, [Math.sin(i * 1.7) * 1.1, 0.1, 0.3 + Math.cos(i * 2.2) * 0.75], [Math.PI / 2, i * 1.3, 0]);
  },
  altar(k) {
    k.add(cyl(1.05, 1.2, 0.2, 7), DARK, [0, 0.1, 0], [0, 0.2, 0], 1, true);
    k.add(box(1.5, 0.75, 0.75), STONE, [0, 0.55, 0], [0, 0, 0], 1, true);
    k.add(box(1.75, 0.16, 0.95), DARK, [0, 1, 0], [0, 0, 0.02], 1, true);
    k.add(cyl(0.34, 0.2, 0.2, 14), IRON, [0, 1.18, 0]);
    k.add(cyl(0.29, 0.29, 0.02, 14), GORE, [0, 1.27, 0]);
    k.add(box(0.05, 0.03, 0.6), IRON, [0.55, 1.1, 0.05], [0, 0.4, 0]);
    k.add(tube([[-0.1, 1.08, 0.46], [-0.12, 0.8, 0.5], [-0.09, 0.4, 0.42]], [0.06, 0.05, 0.02], 5), GORE);
    candle(k, -0.65, 1.08, -0.2, 0.3); candle(k, -0.5, 1.08, 0.25, 0.16); candle(k, 0.72, 1.08, -0.3, 0.22);
    for (const s of [-1, 1]) k.add(tube([[s * 0.95, 0, -0.6], [s * 1.15, 1.1, -0.75], [s * 0.75, 2, -0.65]], [0.15, 0.11, 0.02], 6), STONE, [0, 0, 0], [0, 0, 0], 1, true);
  },
  riddle(k) {
    k.add(box(3, 0.2, 1.1), DARK, [0, 0.1, 0], [0, 0, 0], 1, true);
    k.add(box(2.9, 1.5, 0.22), STONE, [0, 0.85, -0.6], [-0.06, 0, 0], 1, true);
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) k.add(box(0.16 + ((i * 7 + r) % 3) * 0.04, 0.05, 0.03), VOID, [-1.15 + i * 0.285, 1.4 - r * 0.17, -0.45], [-0.06, 0, 0]);
    for (const x of [-0.95, 0, 0.95]) {
      k.add(new THREE.LatheGeometry([[0, 0], [0.22, 0], [0.38, 0.28], [0.34, 0.55], [0.19, 0.7], [0.23, 0.78], [0, 0.78]].map((p) => new THREE.Vector2(...p)), 14), CLAY, [x, 0.2, 0.05]);
      k.add(cyl(0.25, 0.25, 0.05, 12), WOOD, [x, 1, 0.05]);
      candle(k, x, 1.02, 0.05, 0.12 + (x + 1) * 0.12);
    }
  },
  chest(k) {
    plate(k, 0.95);
    k.add(box(1.15, 0.52, 0.72), WOOD, [0, 0.36, 0], [0, 0.1, 0], 1, true);
    k.add(new THREE.CylinderGeometry(0.36, 0.36, 1.15, 12, 1, false, 0, Math.PI), PLANK, [0, 0.62, 0], [0, 0.1, Math.PI / 2, 'YXZ'], [0.8, 1, 1], true);
    for (const s of [-0.38, 0.38]) k.add(box(0.1, 0.56, 0.76), IRON, [s, 0.36, -s * 0.1], [0, 0.1, 0], 1, true);
    k.add(box(0.2, 0.22, 0.06), IRON, [0.03, 0.55, 0.38], [0, 0.1, 0]);
    k.add(ball(0.05), FLAME, [0.03, 0.55, 0.42]);
    for (let i = 0; i < 6; i++) k.add(cyl(0.05, 0.05, 0.02, 9), mat(0xc79a3a, 0.9, 0.35), [Math.sin(i * 2) * 0.8, 0.12, 0.35 + Math.cos(i * 3) * 0.35], [i * 0.2, 0, 0.1]);
  },
};
const COLOR = { scene: 0xffc890, grave: 0xa8c8ff, named: 0xff6a3a, altar: 0xff3a4a, riddle: 0x8fe0c0, chest: 0xffb52e };
const VERB = { scene: 'Nhìn kỹ', grave: 'Đào lên', altar: 'Đặt tay lên', riddle: 'Đọc câu khắc', chest: 'Mở nắp' };
const NAME = { grave: 'Mộ hoang', altar: 'Bàn đá uống máu', riddle: 'Ba cái vò', chest: 'Rương giấu' };

class Nook extends Relic {
  constructor(game, record, i, { x, z, kind }) {
    const { region } = record.map, def = SCENES[region];
    super(game, record.group, { x: 0, z: 0 }, COLOR[kind], { x, z, r: 1.3, kind: 'nook', verb: VERB[kind], name: NAME[kind] ?? (kind === 'scene' ? def.name : NAMED[region][0]), use: () => this.use() });
    Object.assign(this, { record, i, kind, def, region, foe: null, luck: hash(`${region}${i}${Math.round(x)}`) });
    solid(build((k) => SHAPE[kind](k, this)), this.mat, this.root);
    if (kind === 'named' || kind === 'altar') this.halo.position.y = 1.6;
    else this.halo.removeFromParent(); // quầng đứng sát đất bị mặt bệ cắt thành một vệt thẳng
  }

  get ready() { return !this.record.memo.nooks?.[this.i]; }
  get level() { return levelAt(this.record.map, this.target.x, this.target.z, this.game.zones.depth); }
  give(what) { give(this.game, { ...this.target, band: { level: this.level } }, what); }
  tell(text) { const { ui } = this.game; ui.toast(text, PALE); ui.chat?.system?.(text); }

  done(text) {
    (this.record.memo.nooks ??= {})[this.i] = true;
    this.burst();
    this.game.audio.play('gamble', this.target);
    if (text) this.tell(text);
  }

  raise(types, elite) {
    const { game: g, target: { x, z } } = this, band = newBand(x, z, this.level);
    return types.map((type, i) => {
      const a = (i / types.length) * TAU + 0.6, at = nearestFree(g.dungeon, x + Math.sin(a) * 2.6, z + Math.cos(a) * 2.6), m = g.monsters.spawn(type, at.x, at.z, band, band.level, { elite: elite && i === 0 });
      m.rise();
      m.target = g.player;
      return m;
    });
  }

  use() { if (this.ready) this[this.kind](); }

  scene() {
    this.game.ui.tale.play([this.def.text], () => { if (!this.ready) return; this.done(); this.give({ gold: 4, item: 1, xp: 45, mats: { soul: 1 } }); });
  }

  grave() {
    this.done(EPITAPHS[this.luck % EPITAPHS.length]);
    this.give({ gold: 3, item: 2, xp: 30, mats: { bone: 3 } });
    if (this.luck % 2) this.raise(['ghoul', 'ghoul', 'ghoul'], true); // có mộ còn người
  }

  altar() {
    const { game: g } = this, p = g.player, sealed = (what, text) => { this.done(text); this.give(what); };
    ask(g, 'Bàn Đá Uống Máu', 'Lòng chén còn ướt. Bên mép có dòng: "Cho nhiều thì trả nhiều."', [
      { label: 'Cho nửa số máu', run: () => { p.hp = Math.max(1, p.hp - p.maxHp / 2); sealed({ item: 3, xp: 40, mats: { soul: 2 } }, 'Đá uống cạn. Nó nhả ra một món còn ấm.'); } },
      { label: 'Cho vài giọt', run: () => { p.hp = Math.max(1, p.hp - p.maxHp * 0.1); sealed({ gold: 4, item: 1, xp: 20 }, 'Đá liếm mép, coi như đã nhận.'); } },
      { label: 'Để yên' },
    ]);
  }

  riddle() {
    const { text, picks, key } = RIDDLES[this.luck % RIDDLES.length];
    ask(this.game, 'Ba Cái Vò', text, [...picks.map((label, i) => ({ label, run: () => {
      if (i === key) { this.done('Đúng vò. Người chủ cũ hẳn cũng thích đùa.'); return this.give({ gold: 5, item: 2, xp: 70, mats: { soul: 1 } }); }
      this.done('Sai vò. Trong ấy có tiếng cười.');
      this.raise([...raidOf(this.region), raidOf(this.region)[0], raidOf(this.region)[0]], true);
    } })), { label: 'Để yên' }]);
  }

  chest() { this.done('Ai đó giấu của ở đây rồi không quay lại.'); this.give({ gold: 6, item: 1, xp: 20 }); }

  // Kẻ có tên thức dậy khi có người tới gần; hạ xong thì cả vòng không trở lại.
  watch() {
    const { game: g, foe, target: at } = this, p = g.player, [name, line, type] = NAMED[this.region];
    if (foe && (!foe.alive || foe.room !== this.band)) {
      this.foe = null;
      if (foe.room !== this.band || foe.hp > 0) return; // đổi vùng nên bị dọn, chưa phải bị hạ
      this.done(`${name} nằm xuống. ${line}`);
      return this.give({ gold: 6, item: 3, xp: 120, mats: { soul: 2 } });
    }
    if (foe || !g.running || g.activeBoss || g.events?.barred || Math.hypot(p.x - at.x, p.z - at.z) > STIR) return;
    const { map } = this.record, band = (this.band = newBand(at.x, at.z, this.level)), o = nearestFree(map, at.x + 1.6, at.z + 1.6), kinds = raidOf(this.region);
    const m = (this.foe = g.monsters.spawn(type, o.x, o.z, band, band.level * 1.1, { elite: true, yaw: Math.PI / 4 }));
    m.name = name;
    for (const s of [-1, 1]) { const q = nearestFree(map, o.x + s * 2, o.z + 1); g.monsters.spawn(kinds[0], q.x, q.z, band, band.level, { yaw: Math.PI / 4 }); }
  }

  update(dt, near) {
    const { ready } = this;
    this.glow(dt, ready, near === this.target);
    if (ready && this.kind === 'named') this.watch();
  }
}

/** Thứ đáng công ở mọi ngõ cụt của vùng đang dựng. Đã lấy hay chưa nằm trong `record.memo.nooks`, sang vòng mới thì có lại. */
export class Nooks {
  constructor(game, record) { Object.assign(this, { game, record, list: null }); }

  get targets() { return (this.list ?? []).filter((o) => o.ready && o.kind !== 'named').map((o) => o.target); }

  update(dt, near) {
    if (!this.list) { // khung đầu: lúc vùng lên cảnh lần đầu thì bộ máy việc chưa có
      const { game: g, record: { map } } = this;
      if (!g.deeds) return;
      this.list = groundOf(map, map.region, g.deeds.plan).nooks.map((o, i) => new Nook(g, this.record, i, o));
    }
    for (const o of this.list) o.update(dt, near);
  }
}
