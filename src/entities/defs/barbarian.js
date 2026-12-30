export default {
  height: 2.2, scale: 1.15, glow: 0xff5a1c, wardrobe: true,
  // Từ chân dưới tới mũi trên của lưỡi trước, trong hệ của xương vũ khí (Y dọc cán, Z về phía lưỡi).
  blades: { 0: [[0, 0.46, 0.1], [0, 1.1, 0.27]], 1: [[0, 0.44, 0.2], [0, 1.05, 0.3]], 2: [[0, 0.52, 0.3], [0, 1.2, 0.45]], 3: [[0, 0.36, 0.15], [0, 1.4, 0.24]] },
  // Bốn hình trong GLB: 0 sọ sừng trâu, 1 trùm đầu sói, 2 ngà voi, 3 Chiến Vương. Trang phục cùng hình khác nhau ở màu nhuộm.
  suits: { tang: 0, king: 3, grave: 1, marrow: 1, plague: 1, frost: 1, blood: 2, legion: 2, myth: 2, ember: 0 },
  clips: { attack: 'attack', cast: 'roar', spin: 'whirl' },
  stride: 1.7, // = 5 * STANCE / (REACH * scale) trong barbarian_clips.py để bàn chân không trượt
  cloth: ['coat', 'cape'],
};
