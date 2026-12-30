export default {
  height: 2.05, scale: 1.04, glow: 0x4aa8ff, wardrobe: true,
  // Từ chạc trượng tới quãng giữa đầu trượng, trong hệ của xương vũ khí (Y dọc cán).
  blades: { 0: [[0, 0.8, 0], [0, 1.2, 0]], 1: [[0, 0.8, 0], [0, 1.35, 0]], 2: [[0, 0.8, 0], [0, 1.35, 0]], 3: [[0, 0.76, 0], [0, 1.4, 0]] },
  // Thân áo: 0 áo đi đường, 1 áo rách tà lệch, 2 áo ngắn, 3 áo chầu. Mũ, vai, lưng, đầu trượng là mảnh riêng của từng bộ; đội mũ trùm thì cất tóc.
  suits: { tang: 0, plague: 0, frost: 0, grave: 1, blood: 1, marrow: 1, ember: 2, legion: 2, king: 3, myth: 3 },
  bits: {
    tang: ['tang', 'hair'], king: ['king', 'hair'], grave: ['grave'], blood: ['blood', 'hair'], legion: ['legion', 'hair'],
    marrow: ['marrow', 'hair'], myth: ['myth', 'hair'], plague: ['plague'], ember: ['ember', 'hair'], frost: ['frost'],
  },
  clips: { cast: 'cast', spin: 'spin' },
  stride: 1.8, // khớp quãng chân chạm đất với tốc độ 5 m/s nên không trượt
};
