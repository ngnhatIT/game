import { HITS } from '../../combat/combo.js';

export default {
  id: 'paladin', name: 'Thánh Kỵ Sĩ', rig: 'paladin', role: 'Khiên và hào quang',
  blurb: 'Đức tin là một tấm khiên. Khi khiên vỡ thì còn cây búa.',
  base: { damage: 22, armor: 60, crit: 0.1, critDamage: 1.8, maxHp: 290 },
  speed: 7.2, reach: 2.6, hits: HITS, gleam: 0xffd070, dash: [0xffe09a, 0x4a3208, 0x9a7a2a],
  free: 'pal_smite', peak: 'Đại Thánh Kỵ Sĩ',
  branches: { zeal: 'Thánh Chiến', wrath: 'Hào Quang Phạt', ward: 'Hào Quang Hộ' },
  colors: { zeal: '#ffd45a', wrath: '#ff8f5a', ward: '#9fc4ff' },
  layout: {
    zeal: { skills: [['pal_smite', 0]], passives: [], key: ['zeal_key', 'Chủ chốt', ''] },
    wrath: { skills: [], passives: [], key: ['wrath_key', 'Chủ chốt', ''] },
    ward: { skills: [], passives: [], key: ['ward_key', 'Chủ chốt', ''] },
  },
  upgrades: { pal_smite: [['pal_smite_a', 'Nâng cấp I', ''], ['pal_smite_b', 'Nâng cấp II', '']] },
  powers: [{ id: 'pal_smite_x', skill: 'pal_smite', name: 'Biến thể', desc: 'x' }],
  weapons: { bases: ['Trường Kiếm', 'Chùy Thánh', 'Kiếm Hành Lễ', 'Búa Phán Quyết'], legends: [['Vũ Khí Vô Danh', '']], myth: ['Vũ Khí Đầu Tiên', ''] },
  bonus: () => ({}),
};
