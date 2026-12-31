export default {
  height: 2.05, scale: 1.04, glow: 0x4aa8ff, wardrobe: true,
  // Chỉ quanh đầu trượng để vệt đòn là một nét chổi, không phải tấm quét cả cán, trong hệ của xương vũ khí (Y dọc cán).
  blades: {
    0: [[0, 0.8, 0], [0, 1.22, 0]], 1: [[0, 0.88, 0], [0, 1.42, 0]], 2: [[0, 0.88, 0], [0, 1.42, 0]], 3: [[0, 0.86, 0], [0, 1.44, 0]],
    4: [[-0.24, 0.8, 0], [-0.24, 1.32, 0]], 5: [[-0.16, 0.8, 0], [-0.16, 1.4, 0]], 6: [[-0.15, 0.8, 0], [-0.15, 1.4, 0]],
  },
  // Thân áo: 0 áo đi đường, 1 áo rách tà lệch, 2 áo ngắn, 3 áo chầu; 4, 5 là áo 0 và 6 là áo 1 với cán cong riêng (`bent`, `ALIAS` trong tools/blender/sorceress.py). Mũ, vai, lưng, đầu trượng là mảnh riêng của từng bộ; `hair`, `hair_<bộ>` là tóc, game không nhuộm.
  suits: { tang: 0, plague: 4, frost: 5, grave: 1, blood: 1, marrow: 6, ember: 2, legion: 2, king: 3, myth: 3 },
  bits: {
    tang: ['tang', 'hair'], king: ['king', 'hair_king'], grave: ['grave', 'hair_grave'], blood: ['blood', 'hair_blood'], legion: ['legion', 'hair_legion'],
    marrow: ['marrow', 'hair_marrow'], myth: ['myth', 'hair_myth'], plague: ['plague', 'hair_plague'], ember: ['ember', 'hair_ember'], frost: ['frost', 'hair_frost'],
  },
  clips: { cast: 'cast', spin: 'spin' },
  stride: 1.8, // khớp quãng chân chạm đất với tốc độ 5 m/s nên không trượt
};
