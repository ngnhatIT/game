import { HITS } from '../../combat/combo.js';

export default {
  id: 'sorceress', name: 'Phù Thủy', rig: 'sorceress', role: 'Lửa, băng và sét',
  blurb: 'Mỏng manh như giấy, và cũng như giấy, chỉ cần một đốm lửa.',
  base: { damage: 24, armor: 10, crit: 0.12, critDamage: 1.9, maxHp: 200 },
  speed: 7.4, reach: 11, hits: HITS, gleam: 0x7ab8ff, dash: [0x9ad0ff, 0x10305a, 0x2a5a9a],
  free: 'sor_bolt', peak: 'Đại Phù Thủy',
  branches: { fire: 'Hỏa', ice: 'Băng', storm: 'Lôi' },
  colors: { fire: '#ff7a3a', ice: '#8fd8ff', storm: '#b9a2ff' },
  layout: {
    fire: { skills: [['sor_bolt', 0]], passives: [], key: ['fire_key', 'Chủ chốt', ''] },
    ice: { skills: [], passives: [], key: ['ice_key', 'Chủ chốt', ''] },
    storm: { skills: [], passives: [], key: ['storm_key', 'Chủ chốt', ''] },
  },
  upgrades: { sor_bolt: [['sor_bolt_a', 'Nâng cấp I', ''], ['sor_bolt_b', 'Nâng cấp II', '']] },
  powers: [{ id: 'sor_bolt_x', skill: 'sor_bolt', name: 'Biến thể', desc: 'x' }],
  weapons: { bases: ['Trượng Pha Lê', 'Trượng Tro', 'Quyền Trượng Bão', 'Gậy Tiên Tri'], legends: [['Vũ Khí Vô Danh', '']], myth: ['Vũ Khí Đầu Tiên', ''] },
  bonus: () => ({}),
};
