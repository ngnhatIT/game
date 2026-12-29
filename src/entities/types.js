// Bảng loại quái, nguồn duy nhất: chỉ số, thưởng (xp, drop, mat), nhiệm vụ (quota diệt, relic thu thập).
// Không import gì để bảng kinh nghiệm, đồ rơi, nguyên liệu và nhiệm vụ đọc thẳng được.
// `ranged`: tính vào hạn mức đánh xa. `heavy`: không bị hất tung, choáng. `champ`: hệ số máu khi hóa tinh anh.
// `tone`: màu nhận mặt của loại, viền và phớt lên thân để bầy đông vẫn phân biệt được từng con. `vivid`: giữ màu riêng, ít ăn sắc vùng. `brittle`: đòn nặng ăn thêm. `song`: đánh xa bằng vành sóng thay cho đạn. `lunge`: ra đòn bằng cú vọt thẳng. `shield`: máu của khiên so với máu thân. `pivot`: tốc độ xoay người tối đa (radian mỗi giây). `swing`: đòn quét hình quạt. `blood`: màu máu khác thường.
export const TYPES = {
  ghoul: {
    name: 'Xác Sống', tone: 0xa8d470, hp: 34, damage: 8, armor: 0, speed: 5.1, r: 0.45, range: 1.3, windup: 0.45, recover: 0.55, aggro: 12,
    xp: 4, drop: 0.14, mat: ['bone', 0.3], quota: [20, 28], relic: { id: 'fang', name: 'Răng Xác Sống', color: '#ffe9a8' },
  },
  cultist: {
    name: 'Tà Giáo Đồ', tone: 0xb070ff, hp: 30, damage: 12, armor: 0, speed: 3.4, r: 0.45, range: 11, windup: 0.75, recover: 1, aggro: 14, ranged: true, keep: 4.5,
    shot: { speed: 12, length: 11, color: 0xb04aff, tell: 0x9a3aff },
    xp: 5, drop: 0.2, mat: ['cloth', 0.35], quota: [10, 14], relic: { id: 'page', name: 'Trang Kinh Cấm', color: '#ffb0d8' },
  },
  knight: {
    name: 'Hiệp Sĩ Sa Ngã', tone: 0xc8b8a8, hp: 380, damage: 28, armor: 35, speed: 3.9, r: 0.75, range: 2.6, windup: 0.85, recover: 0.7, aggro: 12, elite: true,
    swing: { radius: 4.3, arc: 1.7, color: 0xff5a2a },
    xp: 30, drop: 1, mat: ['steel', 1],
  },
  archer: {
    name: 'Xạ Thủ Xương', tone: 0xffa040, hp: 26, damage: 16, armor: 0, speed: 4.4, r: 0.45, range: 13.5, windup: 1.05, recover: 0.7, aggro: 16, ranged: true, keep: 6.5, shy: 3.2,
    shot: { speed: 26, length: 15, color: 0xffb45a, tell: 0xff2a10 },
    xp: 6, drop: 0.2, mat: ['bone', 0.4], quota: [10, 14], relic: { id: 'string', name: 'Dây Cung Bện Tóc', color: '#ffc98a' },
  },
  hound: {
    name: 'Chó Săn Xương', tone: 0xf4e0b0, hp: 20, damage: 10, armor: 0, speed: 7.4, r: 0.45, range: 1.3, windup: 0.6, recover: 0.75, aggro: 15, lunge: true,
    xp: 3, drop: 0.1, mat: ['bone', 0.25], quota: [16, 22], relic: { id: 'collar', name: 'Vòng Cổ Chó Săn', color: '#d8a860' },
  },
  brute: {
    name: 'Đồ Tể', tone: 0xe8b06a, hp: 170, damage: 32, armor: 12, speed: 3, r: 0.7, range: 2.2, windup: 1.45, recover: 0.9, aggro: 12, heavy: true, champ: 2.5,
    xp: 16, drop: 0.4, mat: ['steel', 0.5], quota: [5, 7], relic: { id: 'hook', name: 'Móc Thịt', color: '#c8b0a0', few: true },
  },
  wraith: {
    name: 'Oan Hồn', tone: 0x70e0ff, hp: 46, damage: 13, armor: 0, speed: 4.6, r: 0.45, range: 3.2, windup: 0.9, recover: 0.9, aggro: 14, ranged: true, champ: 5,
    xp: 10, drop: 0.25, mat: ['cloth', 0.5], quota: [5, 7], relic: { id: 'tear', name: 'Lệ Oan Hồn', color: '#9ae8ff', few: true },
  },
  revenant: {
    name: 'Lữ Khách Chết Cóng', tone: 0x8cc8ff, hp: 105, damage: 30, armor: 10, speed: 2.9, r: 0.7, range: 2.3, windup: 1.25, recover: 1, aggro: 12, champ: 3, shield: 0.8, pivot: 1.9, blood: 0x8fc4dc,
    swing: { radius: 3.7, arc: 2.3, color: 0x9ae8ff },
    xp: 14, drop: 0.35, mat: ['cloth', 0.6], quota: [5, 7], relic: { id: 'tag', name: 'Thẻ Bài Lữ Đoàn', color: '#bfe0f0', few: true },
  },
  shard: {
    name: 'Mảnh Khóc', tone: 0x80f0ff, hp: 17, damage: 9, armor: 0, speed: 6.6, r: 0.4, range: 1.3, windup: 0.6, recover: 0.8, aggro: 15, lunge: true, blood: 0x9ae8ff,
    xp: 3, drop: 0.1, mat: ['bone', 0.25], quota: [16, 22], relic: { id: 'sliver', name: 'Giọt Khóc Đông', color: '#8fe4ff' },
  },
  drowned: {
    name: 'Kẻ Chết Đuối', hp: 190, damage: 30, armor: 14, speed: 2.7, r: 0.75, range: 2.2, windup: 1.3, recover: 1.1, aggro: 14, heavy: true, vivid: true, champ: 2.5, blood: 0x4f8f84,
    xp: 18, drop: 0.4, mat: ['steel', 0.5], quota: [5, 7], relic: { id: 'button', name: 'Cúc Áo Thủy Thủ', color: '#e8c060', few: true },
  },
  salter: {
    name: 'Xác Muối', hp: 58, damage: 15, armor: 6, speed: 4.3, r: 0.45, range: 1.6, windup: 0.62, recover: 0.7, aggro: 13, brittle: true, vivid: true, champ: 5, blood: 0xe8a8b0,
    xp: 7, drop: 0.18, mat: ['bone', 0.4], quota: [12, 16], relic: { id: 'coin', name: 'Xu Đóng Muối', color: '#ffd0d4' },
  },
  siren: {
    name: 'San Hô Hát', hp: 62, damage: 20, armor: 0, speed: 3.1, r: 0.5, range: 7, windup: 1.15, recover: 1.7, aggro: 14, ranged: true, keep: 4.2, song: true, vivid: true, champ: 4, blood: 0xc04a90,
    xp: 12, drop: 0.28, mat: ['cloth', 0.5], quota: [5, 7], relic: { id: 'reed', name: 'Lưỡi San Hô', color: '#7affe0', few: true },
  },
};
