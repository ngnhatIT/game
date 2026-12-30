export default {
  height: 2, scale: 1.02, glow: 0xb8ff6a, wardrobe: true,
  // Cung không có lưỡi: chân và mũi trùng nhau nên vệt chém không hiện, tên bay đã có vệt riêng.
  blades: { 0: [[0, 0, 0.1], [0, 0, 0.1]], 1: [[0, 0, 0.1], [0, 0, 0.1]], 2: [[0, 0, 0.1], [0, 0, 0.1]], 3: [[0, 0, 0.1], [0, 0, 0.1]] },
  // 0 thợ săn da thép, 1 mũ trùm gạc hươu cung sừng, 2 mũ mào giáp vảy cung thép, 3 Nữ Thần Săn vàng.
  suits: { tang: 0, king: 3, grave: 1, plague: 1, frost: 1, marrow: 1, blood: 2, legion: 2, ember: 2, myth: 2 },
  ring: { bone: 'hand_L', at: [0, 0.07, 0.02], size: 0.3 },
  clips: { cast: 'cast', spin: 'cast' },
  stride: 1.75, // khớp quãng chân chạm đất ở amazon_clips.py nên không trượt
  cloth: ['coat', 'cape'],
};
