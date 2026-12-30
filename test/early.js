// Người mới của cả năm lớp lúc gặp hai boss đầu truyện: mỗi lớp hai lối, đúng cấp, đồ nhặt ngay trong vùng, vòng 1.
import { USE, crowd, duel, near } from './sim.js';

const n = (id, times) => Array(times).fill(id);
const calm = (id, use) => (s) => (s.p.buffs[id]?.until > s.g.time ? null : use(s));
const lit = ({ p, foes }) => (p.aura !== 'pal_fire' && foes.length ? p : null);
Object.assign(USE, {
  sor_bolt: crowd(2.4, 13, 1), sor_wall: crowd(4, 12, 2), sor_hydra: crowd(5, 12, 1), sor_spike: crowd(2.3, 13, 1), sor_nova: near(6, 2), sor_ridge: crowd(2, 10, 2), sor_armor: calm('sor_armor', near(5, 1)),
  pal_smite: crowd(1.5, 3.8, 1), pal_zeal: near(3.4, 1), pal_charge: crowd(3, 11, 2), pal_fist: crowd(3, 12, 1), pal_fire: lit,
  bar_bash: crowd(1.5, 3.8, 1), bar_frenzy: crowd(1.5, 3.8, 1), bar_whirl: near(3.5, 2), bar_throw: crowd(2, 11, 1), bar_stomp: near(5, 2), bar_fissure: crowd(2.6, 10, 2),
  ama_shot: crowd(2.2, 13, 1), ama_multi: crowd(4, 9, 1), ama_guided: crowd(6, 13, 1), ama_fend: crowd(1.1, 4.4, 1), ama_charged: crowd(2, 5, 1), ama_fury: crowd(6, 12, 1),
});

/** Nút học theo đúng thứ tự, cắt tới cấp đang đo. */
export const LINES = [
  ['necromancer', [n('spear', 5), 'spear_echo', 'cleave_wide', n('bone_edge', 3), n('bone_focus', 3)], ['spear', 'cleave']],
  ['necromancer', [n('warriors', 5), 'warriors_fury', 'minion_might', 'amplify', 'mages', 'golem', 'grave_call', n('cleave', 2)], ['warriors', 'mages', 'cleave', 'amplify']],
  ['barbarian', [n('bar_bash', 2), n('bar_frenzy', 5), 'bar_frenzy_feast', n('bar_thirst', 2), n('bar_whirl', 3)], ['bar_whirl', 'bar_frenzy']],
  ['barbarian', [n('bar_throw', 5), 'bar_throw_back', 'bar_hide', 'bar_stomp', n('bar_weight', 2), n('bar_fissure', 3)], ['bar_fissure', 'bar_stomp', 'bar_throw']],
  ['sorceress', [n('sor_bolt', 4), 'sor_bolt_wide', n('sor_ember', 3), 'sor_wall', n('sor_melt', 3), 'sor_hydra'], ['sor_hydra', 'sor_wall', 'sor_bolt']],
  ['sorceress', [n('sor_spike', 5), 'sor_spike_deep', 'sor_nova', 'sor_armor', n('sor_brittle', 3), n('sor_ridge', 2)], ['sor_nova', 'sor_ridge', 'sor_spike', 'sor_armor']],
  ['paladin', [n('pal_smite', 2), n('pal_zeal', 5), 'pal_zeal_seven', n('zeal_fervor', 3), n('pal_charge', 2)], ['pal_charge', 'pal_zeal', 'pal_smite']],
  ['paladin', [n('pal_fire', 4), 'pal_fire_brand', n('pal_fist', 5), 'pal_fist_more', n('wrath_oil', 2)], ['pal_fire', 'pal_fist', 'pal_smite']],
  ['amazon', [n('ama_shot', 4), 'ama_shot_far', n('ama_multi', 4), 'ama_multi_tight', n('ama_guided', 3)], ['ama_guided', 'ama_multi', 'ama_shot']],
  ['amazon', [n('ama_fend', 3), n('ama_volt', 2), n('ama_charged', 4), 'ama_charged_more', n('ama_fury', 3)], ['ama_fury', 'ama_charged', 'ama_fend']],
];
export const lineUp = ([cls, learn, order], level, alert = 0.8) => ({ cls, learn: learn.flat().slice(0, level + 1), order, slots: order, alert });

/** Vòng 1, bậc của vùng, đồ mạnh bằng chín phần mười bậc ấy: đúng cách đo các kẻ có tên trong balance.test.js. */
export const early = (tier, gear = 2) => ({ depth: 1, gear, tier, power: Math.max(1.2, tier * 0.9) });
export const debuts = (boss, level, tier, { alert = 0.8, gears = [1, 2], seeds = [1, 2, 3] } = {}) => LINES.map((line) => ({
  cls: line[0], list: gears.flatMap((gear) => seeds.map((seed) => duel(lineUp(line, level, alert), level, seed, { boss, first: true, stage: early(tier, gear) }))),
}));
