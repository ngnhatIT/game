export default {
  height: 2.05, scale: 1.04, glow: 0x4aa8ff, wardrobe: true,
  // Từ nửa trên cán tới mũi đầu trượng cho vệt đòn rộng bản, trong hệ của xương vũ khí (Y dọc cán).
  blades: {
    0: [[0, 0.5, 0], [0, 1.22, 0]], 1: [[0, 0.55, 0], [0, 1.38, 0]], 2: [[0, 0.55, 0], [0, 1.4, 0]], 3: [[0, 0.52, 0], [0, 1.42, 0]],
    4: [[-0.3, 0.52, 0], [-0.3, 1.26, 0]], 5: [[-0.16, 0.54, 0], [-0.16, 1.36, 0]], 6: [[-0.15, 0.52, 0], [-0.15, 1.34, 0]],
  },
  // Thân áo: 0 áo đi đường, 1 áo rách tà lệch, 2 áo ngắn, 3 áo chầu; 4, 5 là áo 0 và 6 là áo 1 với đầu trượng dời khỏi cán (`ALIAS` trong tools/blender/sorceress.py). Mũ, vai, lưng, đầu trượng là mảnh riêng của từng bộ; đội mũ trùm thì cất tóc.
  suits: { tang: 0, plague: 4, frost: 5, grave: 1, blood: 1, marrow: 6, ember: 2, legion: 2, king: 3, myth: 3 },
  bits: {
    tang: ['tang', 'hair'], king: ['king', 'hair'], grave: ['grave'], blood: ['blood', 'hair'], legion: ['legion', 'hair'],
    marrow: ['marrow', 'hair'], myth: ['myth', 'hair'], plague: ['plague'], ember: ['ember', 'hair'], frost: ['frost'],
  },
  clips: { cast: 'cast', spin: 'spin' },
  stride: 1.8, // khớp quãng chân chạm đất với tốc độ 5 m/s nên không trượt
};
