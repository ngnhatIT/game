// Bảng loại quái, nguồn duy nhất: chỉ số, thưởng (xp, drop, mat), nhiệm vụ (quota diệt, relic thu thập).
// Không import gì để bảng kinh nghiệm, đồ rơi, nguyên liệu và nhiệm vụ đọc thẳng được.
// `ranged`: tính vào hạn mức đánh xa. `heavy`: không bị hất tung, choáng. `champ`: hệ số máu khi hóa tinh anh.
export const TYPES = {
  ghoul: {
    name: 'Xác Sống', hp: 34, damage: 8, armor: 0, speed: 5.1, r: 0.45, range: 1.3, windup: 0.45, recover: 0.55, aggro: 12,
    xp: 4, drop: 0.14, mat: ['bone', 0.3], quota: [20, 28], relic: { id: 'fang', name: 'Răng Xác Sống', color: '#ffe9a8' },
  },
  cultist: {
    name: 'Tà Giáo Đồ', hp: 30, damage: 12, armor: 0, speed: 3.4, r: 0.45, range: 11, windup: 0.75, recover: 1, aggro: 14, ranged: true, keep: 4.5,
    shot: { speed: 12, length: 11, color: 0xb04aff, tell: 0x9a3aff },
    xp: 5, drop: 0.2, mat: ['cloth', 0.35], quota: [10, 14], relic: { id: 'page', name: 'Trang Kinh Cấm', color: '#ffb0d8' },
  },
  knight: {
    name: 'Hiệp Sĩ Sa Ngã', hp: 380, damage: 28, armor: 35, speed: 3.9, r: 0.75, range: 2.6, windup: 0.85, recover: 0.7, aggro: 12, elite: true,
    xp: 30, drop: 1, mat: ['steel', 1],
  },
  archer: {
    name: 'Xạ Thủ Xương', hp: 26, damage: 16, armor: 0, speed: 4.4, r: 0.45, range: 13.5, windup: 1.05, recover: 0.7, aggro: 16, ranged: true, keep: 6.5, shy: 3.2,
    shot: { speed: 26, length: 15, color: 0xffb45a, tell: 0xff2a10 },
    xp: 6, drop: 0.2, mat: ['bone', 0.4], quota: [10, 14], relic: { id: 'string', name: 'Dây Cung Bện Tóc', color: '#ffc98a' },
  },
  hound: {
    name: 'Chó Săn Xương', hp: 20, damage: 10, armor: 0, speed: 7.4, r: 0.45, range: 1.3, windup: 0.6, recover: 0.75, aggro: 15,
    xp: 3, drop: 0.1, mat: ['bone', 0.25], quota: [16, 22], relic: { id: 'collar', name: 'Vòng Cổ Chó Săn', color: '#d8a860' },
  },
  brute: {
    name: 'Đồ Tể', hp: 170, damage: 32, armor: 12, speed: 3, r: 0.7, range: 2.2, windup: 1.45, recover: 0.9, aggro: 12, heavy: true, champ: 2.5,
    xp: 16, drop: 0.4, mat: ['steel', 0.5], quota: [5, 7], relic: { id: 'hook', name: 'Móc Thịt', color: '#c8b0a0', few: true },
  },
  wraith: {
    name: 'Oan Hồn', hp: 46, damage: 13, armor: 0, speed: 4.6, r: 0.45, range: 3.2, windup: 0.9, recover: 0.9, aggro: 14, ranged: true, champ: 5,
    xp: 10, drop: 0.25, mat: ['cloth', 0.5], quota: [5, 7], relic: { id: 'tear', name: 'Lệ Oan Hồn', color: '#9ae8ff', few: true },
  },
};
