export default {
  height: 2, scale: 1.02, glow: 0xb8ff6a, wardrobe: true,
  // Cung không có lưỡi: chân và mũi trùng nhau nên vệt chém không hiện, tên bay đã có vệt riêng.
  blades: { 0: [[0, 0, 0.1], [0, 0, 0.1]], 3: [[0, 0, 0.1], [0, 0, 0.1]] },
  ring: { bone: 'hand_L', at: [0, 0.07, 0.02], size: 0.3 },
  clips: { cast: 'cast', spin: 'cast' },
  stride: 1.75, // khớp quãng chân chạm đất ở amazon_clips.py nên không trượt
  cloth: ['coat', 'cape'],
};
