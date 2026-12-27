import { HITS } from '../../combat/combo.js';

export default {
  id: 'amazon', name: 'Nữ Chiến Binh', rig: 'sorceress', role: 'Cung, lao và bản năng',
  blurb: 'Mũi tên đầu tiên để cảnh cáo. Chưa ai nghe được mũi thứ hai.',
  base: { damage: 23, armor: 20, crit: 0.16, critDamage: 2.0, maxHp: 220 },
  speed: 7.8, reach: 12, hits: HITS, gleam: 0xc8ff7a, dash: [0xd0ff9a, 0x1c3a08, 0x5a8a2a],
  free: 'ama_shot', peak: 'Đại Nữ Chiến Binh',
  branches: { bow: 'Cung', javelin: 'Lao Sấm', instinct: 'Bản Năng' },
  colors: { bow: '#c8e06a', javelin: '#ffd86a', instinct: '#7fd0a0' },
  layout: {
    bow: { skills: [['ama_shot', 0]], passives: [], key: ['bow_key', 'Chủ chốt', ''] },
    javelin: { skills: [], passives: [], key: ['javelin_key', 'Chủ chốt', ''] },
    instinct: { skills: [], passives: [], key: ['instinct_key', 'Chủ chốt', ''] },
  },
  upgrades: { ama_shot: [['ama_shot_a', 'Nâng cấp I', ''], ['ama_shot_b', 'Nâng cấp II', '']] },
  powers: [{ id: 'ama_shot_x', skill: 'ama_shot', name: 'Biến thể', desc: 'x' }],
  weapons: { bases: ['Cung Săn', 'Cung Xương', 'Trường Cung', 'Cung Trận'], legends: [['Vũ Khí Vô Danh', '']], myth: ['Vũ Khí Đầu Tiên', ''] },
  bonus: () => ({}),
};
