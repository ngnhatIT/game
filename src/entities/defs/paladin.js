export default {
  height: 2.15, scale: 1.1, glow: 0xffc24a, wardrobe: true,
  blades: { 0: [[0, 0.16, 0], [0, 1.12, 0]], 1: [[0, 0.5, 0], [0, 1.02, 0]], 2: [[0, 0.24, 0], [0, 1.26, 0.08]], 3: [[0, 0.62, 0.1], [0, 1.2, 0.2]] },
  // 1: tu sĩ thập tự, chùy và khiên tròn; 2: kỵ sĩ gô tích, kiếm bản rộng và khiên tháp. Bộ cùng hình thì phân biệt bằng màu vải.
  suits: { tang: 0, king: 3, grave: 1, marrow: 1, plague: 1, frost: 1, ember: 1, blood: 2, legion: 2, myth: 2 },
  clips: { attack: 'attack', cast: 'bless', spin: 'sweep' },
  stride: 1.5, // mỗi bước tì chân 0,9 m trong 30% chu kỳ, khớp với tốc độ 5 m/s khi speed = 1
};
