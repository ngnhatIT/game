import { HITS } from '../../combat/combo.js';

export default {
  id: 'barbarian', name: 'Man Tộc', rig: 'barbarian', role: 'Cận chiến và tiếng thét',
  blurb: 'Không khiên, không phép. Chỉ có hai lưỡi rìu và một tiếng thét làm rơi cả bầy quạ.',
  base: { damage: 26, armor: 45, crit: 0.1, critDamage: 1.9, maxHp: 330 },
  speed: 7.4, reach: 2.7, hits: HITS, gleam: 0xff7a2a, dash: [0xff9a4a, 0x3a1204, 0x8a3a12],
  free: 'bar_bash', peak: 'Đại Man Tộc',
  branches: { fury: 'Cuồng Chiến', arms: 'Binh Khí', cry: 'Tiếng Thét' },
  colors: { fury: '#e2663a', arms: '#c9b48a', cry: '#d9b23c' },
  layout: {
    fury: { skills: [['bar_bash', 0]], passives: [], key: ['fury_key', 'Chủ chốt', ''] },
    arms: { skills: [], passives: [], key: ['arms_key', 'Chủ chốt', ''] },
    cry: { skills: [], passives: [], key: ['cry_key', 'Chủ chốt', ''] },
  },
  upgrades: { bar_bash: [['bar_bash_a', 'Nâng cấp I', ''], ['bar_bash_b', 'Nâng cấp II', '']] },
  powers: [{ id: 'bar_bash_x', skill: 'bar_bash', name: 'Biến thể', desc: 'x' }],
  weapons: { bases: ['Rìu Chiến', 'Rìu Hai Lưỡi', 'Búa Phá Cổng', 'Đại Phủ'], legends: [['Vũ Khí Vô Danh', '']], myth: ['Vũ Khí Đầu Tiên', ''] },
  bonus: () => ({}),
};
