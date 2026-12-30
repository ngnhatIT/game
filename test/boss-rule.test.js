// Luật riêng của từng trùm: áp vào mà chém thì gục hoặc giẫm chân tại chỗ, làm đúng luật thì cả năm lớp đều thắng. Đúng cấp, đồ thường của vùng, không uống bình.
import test from 'node:test';
import assert from 'node:assert/strict';
import { USE, crowd, duel, near } from './sim.js';

const n = (id, times) => Array(times).fill(id);
const calm = (id, use) => (s) => (s.p.buffs[id]?.until > s.g.time ? null : use(s));
Object.assign(USE, {
  bar_throw: crowd(2, 11, 1), bar_stomp: near(5, 2), bar_fissure: crowd(2.6, 10, 2), bar_quake: crowd(6, 10, 2), bar_titan: crowd(6, 12, 3),
  ama_shot: crowd(2.2, 13, 1), ama_multi: crowd(4, 9, 1), ama_guided: crowd(6, 13, 1), ama_strafe: crowd(5, 13, 1), ama_rain: crowd(5, 13, 3),
  sor_spike: crowd(2.3, 13, 1), sor_nova: near(6, 2), sor_armor: calm('sor_armor', near(5, 1)), sor_orb: crowd(3.5, 11, 2), sor_blizzard: crowd(6, 12, 3),
  pal_smite: crowd(1.5, 3.8, 1), pal_zeal: near(3.4, 1), pal_hammer: near(5, 1), pal_blade: crowd(4.5, 12, 3), pal_dawn: near(8, 3),
});
const plan = (cls, learn, order) => ({ cls, learn: learn.flat(), order, slots: order });
const BUILDS = {
  necromancer: plan('necromancer', [n('cleave', 4), 'cleave_wide', n('spear', 5), 'spear_echo', n('bone_edge', 3), n('bone_break', 3), n('bone_focus', 3), n('nova', 2), 'nova_brand', n('bonestorm', 5), 'bonestorm_feed'], ['bonestorm', 'spear', 'nova', 'cleave']),
  barbarian: plan('barbarian', [n('bar_throw', 5), 'bar_throw_back', 'bar_stomp', n('bar_weight', 3), n('bar_grip', 2), n('bar_fissure', 5), 'bar_fissure_lava', n('bar_quake', 5), 'bar_quake_long', n('bar_titan', 5)], ['bar_titan', 'bar_quake', 'bar_fissure', 'bar_throw']),
  amazon: plan('amazon', [n('ama_shot', 2), n('ama_draw', 3), n('ama_fletch', 3), n('ama_multi', 5), 'ama_multi_wide', n('ama_guided', 4), 'ama_guided_pair', n('ama_strafe', 5), 'ama_strafe_more', n('ama_rain', 4)], ['ama_rain', 'ama_strafe', 'ama_guided', 'ama_multi']),
  sorceress: plan('sorceress', [n('sor_spike', 5), 'sor_spike_deep', n('sor_nova', 1), n('sor_brittle', 3), n('sor_stillness', 3), n('sor_orb', 5), 'sor_orb_core', n('sor_blizzard', 5), 'sor_blizzard_hail', 'sor_armor'], ['sor_armor', 'sor_blizzard', 'sor_orb', 'sor_spike']),
  paladin: plan('paladin', [n('zeal_edge', 3), n('pal_zeal', 5), 'pal_zeal_seven', n('zeal_fervor', 3), n('zeal_weight', 2), n('pal_hammer', 5), 'pal_hammer_twin', n('pal_blade', 5), 'pal_blade_stay', n('zeal_giant', 2), n('pal_dawn', 2)], ['pal_dawn', 'pal_blade', 'pal_zeal', 'pal_hammer']),
};
// Cấp, vòng và bậc vùng của người vừa tới trận ấy lần đầu theo truyện.
const FIRST = { matron: [10, 1, 1.6], colossus: [14, 1, 2.2], malgrath: [17, 1, 1.8], abbess: [20, 1, 3.4], captain: [24, 2, 4.7], ferryman: [27, 2, 5.3] };
const LIMIT = 150, SEEDS = [1, 2, 3], mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const fight = (cls, boss, still, seed) => {
  const [level, depth, tier] = FIRST[boss], b = BUILDS[cls];
  return duel({ ...b, learn: b.learn.slice(0, level + 1), still }, level, seed, { boss, first: true, limit: LIMIT, stage: { depth, gear: 1 + (seed % 2), tier, power: Math.max(1.2, tier * (1 + (depth - 1) * 0.3) * 0.9) } });
};
for (const boss in FIRST) test(`${boss}: đứng lì thì không thắng nổi, đánh đúng luật thì lớp nào cũng thắng`, () => {
  const off = [];
  for (const cls in BUILDS) {
    const [still, rule] = [true, false].map((s) => SEEDS.map((seed) => fight(cls, boss, s, seed)));
    if (process.env.BALANCE) console.log(boss, cls, ...[still, rule].map((l) => l.map((r) => `${r.won ? 'thắng' : r.alive ? 'treo' : 'gục'} ${r.time.toFixed(0)}s còn ${(r.left * 100).toFixed(0)}% máu thấp ${(r.low * 100).toFixed(0)} nặng ${(r.worst * 100).toFixed(0)}`).join(' | ')).map((t, i) => `\n   ${i ? 'luật' : 'lì  '} ${t}`));
    if (still.some((r) => r.won)) off.push(`${cls}: đứng lì mà thắng`);
    // Tay người đóng không uống bình nào, nên cho gục một trong ba lượt.
    if (rule.filter((r) => r.won).length < 2 || rule.some((r) => r.worst > 0.3)) off.push(`${cls}: đúng luật mà ${rule.map((r) => `${r.won ? '' : 'thua '}${r.time.toFixed(0)}s/${r.worst.toFixed(2)}`)}`);
  }
  assert.deepEqual(off, []);
});
