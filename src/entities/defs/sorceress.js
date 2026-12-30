export default {
  height: 2.05, scale: 1.04, glow: 0x4aa8ff, wardrobe: true,
  // Từ chạc trượng tới mũi pha lê, trong hệ của xương vũ khí (Y dọc cán).
  blades: { 0: [[0, 0.8, 0], [0, 1.15, 0]], 1: [[0, 0.86, 0], [0, 1.3, 0]], 2: [[0, 0.76, 0], [0, 1.46, 0]], 3: [[0, 0.76, 0], [0, 1.45, 0]] },
  // Hình 0 áo đi đường, 1 áo trùm lông vũ, 2 mũ rộng vành, 3 áo chầu trăng khuyết; bộ chung hình phân biệt bằng màu nhuộm.
  suits: { tang: 0, grave: 1, blood: 1, frost: 1, plague: 1, ember: 2, marrow: 2, legion: 2, king: 3, myth: 3 },
  clips: { cast: 'cast', spin: 'spin' },
  stride: 1.8, // khớp quãng chân chạm đất với tốc độ 5 m/s nên không trượt
};
