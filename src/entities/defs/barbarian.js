export default {
  height: 2.2, scale: 1.15, glow: 0xff5a1c, wardrobe: true,
  // Từ chân dưới tới mũi trên của lưỡi trước, trong hệ của xương vũ khí (Y dọc cán, Z về phía lưỡi).
  blades: { 0: [[0, 0.46, 0.1], [0, 1.1, 0.27]], 1: [[0, 0.5, 0.2], [0, 1.25, 0.3]], 2: [[0, 0.52, 0.3], [0, 1.25, 0.42]], 3: [[0, 0.36, 0.15], [0, 1.4, 0.24]] },
  // Hình 0 sọ sừng trâu và 3 Chiến Vương trọn bộ; 1 (váy da) và 2 (khố lông, thép) là phần nền, mũ, vai, lưng, đầu vũ khí là mảnh rời theo từng bộ.
  suits: { tang: 0, king: 3, grave: 1, marrow: 1, plague: 1, frost: 1, blood: 2, legion: 2, myth: 2, ember: 2 },
  bits: {
    grave: ['cowl', 'mantle', 'slab', 'spade'], marrow: ['antler', 'ribs', 'skull', 'jaw'], plague: ['beak', 'plume', 'pack', 'hook'], frost: ['wolf', 'mantle', 'pelt', 'ice', 'rime'],
    blood: ['crest', 'rack', 'warlord', 'saw'], legion: ['centurion', 'square', 'tower', 'glaive'], myth: ['visage', 'halo', 'hand', 'moon'], ember: ['furnace', 'stacks', 'anvil', 'hammer'],
  },
  clips: { attack: 'attack', cast: 'roar', spin: 'whirl' },
  stride: 1.7, // = 5 * STANCE / (REACH * scale) trong barbarian_clips.py để bàn chân không trượt
  cloth: ['coat', 'cape'],
};
