export default {
  height: 2, scale: 1.02, glow: 0xb8ff6a, wardrobe: true,
  // Cung không có lưỡi: chân và mũi trùng nhau nên vệt chém không hiện, tên bay đã có vệt riêng.
  blades: { 0: [[0, 0, 0.1], [0, 0, 0.1]], 1: [[0, 0, 0.1], [0, 0, 0.1]], 2: [[0, 0, 0.1], [0, 0, 0.1]], 3: [[0, 0, 0.1], [0, 0, 0.1]] },
  // 0 thợ săn khăn vàng nghệ, 1 áo da xương thú cung sừng, 2 giáp vảy cung thép, 3 Nữ Thần Săn vàng.
  suits: { tang: 0, king: 3, grave: 1, plague: 1, frost: 1, marrow: 1, blood: 2, legion: 2, ember: 2, myth: 2 },
  // Mảnh rời làm nên bóng dáng từng bộ; phải khớp SUITS ở cuối tools/blender/amazon.py.
  bits: {
    0: ['hair'], tang: ['hair'], // 0: bạn đường và dân thành mặc theo độ hiếm
    grave: ['cloak', 'thicket', 'stag'], marrow: ['ruff', 'spine', 'skull'], plague: ['longcoat', 'doctor'], frost: ['icicles', 'nun'],
    blood: ['casque', 'moon', 'moonhem', 'hair'], legion: ['casque', 'legate', 'phalanx'], ember: ['casque', 'forge', 'apron'], myth: ['god', 'ribs'],
  },
  ring: { bone: 'hand_L', at: [0, 0.07, 0.02], size: 0.3 },
  clips: { cast: 'cast', spin: 'cast' },
  stride: 1.75, // khớp quãng chân chạm đất ở amazon_clips.py nên không trượt
  cloth: ['coat', 'cape'],
};
