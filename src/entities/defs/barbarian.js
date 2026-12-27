export default {
  height: 2.2, scale: 1.15, glow: 0xff5a1c, wardrobe: true,
  // Từ chân dưới tới mũi trên của lưỡi trước, trong hệ của xương vũ khí (Y dọc cán, Z về phía lưỡi).
  blades: { 0: [[0, 0.46, 0.1], [0, 1.1, 0.27]] },
  clips: { attack: 'attack', cast: 'roar', spin: 'whirl' },
  stride: 1.7, // = 5 * STANCE / (REACH * scale) trong barbarian_clips.py để bàn chân không trượt
  cloth: ['coat', 'cape'],
};
