// Man Tộc và Nữ Chiến Binh: ba lối chơi mỗi lớp mạnh ngang Tử Linh Sư. Phù Thủy và Thánh Kỵ Sĩ có test cân bằng trong file riêng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { USE, crowd, duel, horde, near } from './sim.js';

const n = (id, times) => Array(times).fill(id);
// near() ngắm vào chính mình, chỉ hợp chiêu nổ quanh người; chiêu có hướng phải dùng crowd().
const calm = (id, use) => (s) => (s.p.buffs[id]?.until > s.g.time ? null : use(s));
const lootable = ({ g, p }) => (p.energy < 60 && g.corpses.list.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 5) ? p : null);
Object.assign(USE, {
  bar_bash: crowd(1.5, 3.8, 1), bar_frenzy: crowd(1.5, 3.8, 1), bar_leap: crowd(3.8, 10, 2), bar_whirl: near(3.5, 2), bar_berserk: crowd(2.8, 7, 1), bar_rage: near(7, 3),
  bar_throw: crowd(2, 11, 1), bar_stomp: near(5, 2), bar_hook: crowd(2, 11, 2), bar_fissure: crowd(2.6, 10, 2), bar_quake: crowd(6, 10, 2), bar_titan: crowd(6, 12, 3),
  bar_howl: near(6, 2), bar_orders: calm('bar_orders', near(9, 1)), bar_find: lootable, bar_brace: near(5, 2), bar_warcry: near(8, 2), bar_ancients: near(8, 2),
  ama_shot: crowd(2.2, 13, 1), ama_multi: crowd(4, 9, 1), ama_frost: crowd(3, 13, 2), ama_guided: crowd(6, 13, 1), ama_strafe: crowd(5, 13, 1), ama_rain: crowd(5, 13, 3),
  ama_fend: crowd(1.1, 4.4, 1), ama_venom: crowd(2.5, 11, 1), ama_charged: crowd(2, 5, 1), ama_fury: crowd(6, 12, 1), ama_rod: crowd(6, 11, 1), ama_dive: crowd(5, 12, 2),
  ama_vault: crowd(2, 6, 1), ama_slow: near(7, 2), ama_decoy: near(8, 2), ama_hunt: calm('ama_hunt', crowd(6, 13, 1)), ama_prey: crowd(4, 13, 1), ama_valk: crowd(5, 12, 1),
});
const BUILDS = {
  barbarian: {
    fury: {
      6: [[n('bar_bash', 2), n('bar_frenzy', 4), 'bar_frenzy_storm'], ['bar_frenzy', 'bar_bash']],
      12: [[n('bar_bash', 2), n('bar_frenzy', 5), 'bar_frenzy_feast', n('bar_thirst', 2), n('bar_whirl', 3)], ['bar_whirl', 'bar_frenzy']],
      30: [[n('bar_bash', 1), n('bar_edge', 3), n('bar_frenzy', 5), 'bar_frenzy_storm', n('bar_thirst', 2), n('bar_whirl', 5), 'bar_whirl_long', n('bar_berserk', 5), 'bar_berserk_sweep', n('bar_wrath', 3), n('bar_rage', 3), 'bar_fury_key'], ['bar_rage', 'bar_berserk', 'bar_whirl', 'bar_frenzy']],
    },
    arms: {
      6: [[n('bar_throw', 5), 'bar_throw_back', 'bar_hide'], ['bar_throw']],
      12: [[n('bar_throw', 5), 'bar_throw_back', 'bar_hide', 'bar_stomp', n('bar_weight', 2), n('bar_fissure', 3)], ['bar_fissure', 'bar_stomp', 'bar_throw']],
      30: [[n('bar_throw', 5), 'bar_throw_back', 'bar_stomp', n('bar_weight', 3), n('bar_grip', 2), n('bar_fissure', 5), 'bar_fissure_lava', n('bar_quake', 5), 'bar_quake_long', n('bar_titan', 5), 'bar_titan_split', 'bar_arms_key'], ['bar_titan', 'bar_quake', 'bar_fissure', 'bar_throw']],
    },
    cry: { // nhánh trợ lực: lấy một chiêu đánh thường xuyên của nhánh khác
      6: [[n('bar_howl', 2), n('bar_orders', 2), n('bar_bash', 2), 'bar_bash_wide'], ['bar_orders', 'bar_howl', 'bar_bash']],
      12: [[n('bar_howl', 2), 'bar_howl_break', n('bar_orders', 4), 'bar_vital', n('bar_bash', 4), 'bar_bash_wide'], ['bar_orders', 'bar_howl', 'bar_bash']],
      30: [[n('bar_howl', 2), 'bar_howl_break', n('bar_orders', 5), 'bar_orders_haste', n('bar_banner', 3), 'bar_voice', n('bar_warcry', 4), 'bar_warcry_echo', n('bar_ancients', 4), 'bar_ancients_long', 'bar_cry_key', n('bar_bash', 4), 'bar_bash_wide'], ['bar_ancients', 'bar_warcry', 'bar_orders', 'bar_howl', 'bar_bash']],
    },
  },
  amazon: {
    bow: {
      6: [[n('ama_shot', 2), n('ama_multi', 4), 'ama_multi_wide'], ['ama_multi', 'ama_shot']],
      12: [[n('ama_shot', 4), 'ama_shot_far', n('ama_multi', 4), 'ama_multi_tight', n('ama_guided', 3)], ['ama_guided', 'ama_multi', 'ama_shot']],
      30: [[n('ama_shot', 2), n('ama_draw', 3), n('ama_fletch', 3), n('ama_multi', 5), 'ama_multi_wide', n('ama_guided', 4), 'ama_guided_pair', n('ama_strafe', 5), 'ama_strafe_more', n('ama_rain', 4), 'ama_rain_fire', 'bow_key'], ['ama_rain', 'ama_strafe', 'ama_guided', 'ama_multi']],
    },
    javelin: {
      6: [[n('ama_fend', 5), 'ama_fend_more', 'ama_volt'], ['ama_fend']],
      12: [[n('ama_fend', 3), n('ama_volt', 2), n('ama_charged', 4), 'ama_charged_more', n('ama_fury', 3)], ['ama_fury', 'ama_charged', 'ama_fend']],
      30: [[n('ama_fend', 2), n('ama_volt', 3), n('ama_charged', 5), 'ama_charged_more', n('ama_static', 2), n('ama_fury', 5), 'ama_fury_chain', n('ama_rod', 4), 'ama_rod_fork', n('ama_dive', 5), 'ama_dive_field', 'javelin_key'], ['ama_dive', 'ama_rod', 'ama_fury', 'ama_charged']],
    },
    instinct: { // nhánh trợ lực, đi cùng Mũi Tên Phép
      6: [[n('ama_vault', 3), 'ama_vault_fan', n('ama_shot', 3)], ['ama_vault', 'ama_shot']],
      12: [[n('ama_vault', 4), 'ama_vault_fan', 'ama_swift', n('ama_breath', 2), n('ama_shot', 4), 'ama_shot_far'], ['ama_vault', 'ama_shot']],
      30: [[n('ama_vault', 4), 'ama_vault_fan', n('ama_swift', 3), 'ama_breath', n('ama_prowl', 3), n('ama_hunt', 3), 'ama_hunt_long', n('ama_prey', 3), 'ama_prey_deep', n('ama_valk', 3), 'ama_valk_storm', 'instinct_key', n('ama_shot', 4), 'ama_shot_far'], ['ama_valk', 'ama_hunt', 'ama_prey', 'ama_shot', 'ama_vault']],
    },
  },
};
// Trung bình ba nhánh của Tử Linh Sư, cùng mốc với class-sorceress.test.js.
const BAR = { 6: [720, 247], 12: [1638, 516], 30: [3926, 1250] };
const SEEDS = [1, 2, 3], mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

for (const cls in BUILDS) for (const level of [6, 12, 30]) {
  test(`${cls} cấp ${level}: ba lối chơi mạnh ngang Tử Linh Sư, lệch không quá 30%`, () => {
    const off = [];
    for (const branch in BUILDS[cls]) {
      const [learn, order] = BUILDS[cls][branch][level], build = { cls, learn: learn.flat(), order, slots: order };
      const mob = SEEDS.map((s) => horde(build, level, s, { seconds: 20 })), boss = SEEDS.map((s) => duel(build, level, s));
      const k = [mob, boss].map((runs, i) => mean(runs.map((r) => r.dps)) / BAR[level][i]), alive = mob.filter((r) => r.alive).length, won = boss.filter((r) => r.won).length;
      if (process.env.BALANCE) console.log(level, cls, branch, 'đàn', k[0].toFixed(2), 'boss', k[1].toFixed(2), 'sống', alive, 'thắng', won, JSON.stringify(mob[0].casts));
      if (k.some((v) => v < 0.7 || v > 1.3) || alive < 2 || won < 2) off.push(`${branch}: đàn x${k[0].toFixed(2)}, boss x${k[1].toFixed(2)}, sống ${alive}/3, thắng ${won}/3`);
    }
    assert.deepEqual(off, []);
  });
}
