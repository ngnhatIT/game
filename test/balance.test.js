import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { Projectiles } from '../src/combat/projectiles.js';
import { STAGES, crawl, duel, horde } from './sim.js';
import { openMap } from './world.js';

// Lối mạnh nhất mỗi nhánh mà máy leo đồi tìm được, dọn lại cho gọn. `order`: thứ tự ưu tiên bấm.
const n = (id, times) => Array(times).fill(id);
const plan = (learn, order) => ({ learn: learn.flat(), order, slots: order });
const BUILDS = {
  bone: {
    6: plan([n('cleave', 4), 'cleave_wide', n('bone_edge', 2)], ['cleave']),
    12: plan([n('cleave', 4), 'cleave_wide', n('bone_edge', 3), 'bone_skin', n('nova', 2), 'nova_brand', 'bone_focus'], ['cleave', 'nova']),
    30: plan([n('cleave', 4), 'cleave_wide', n('spear', 5), 'spear_echo', n('bone_edge', 3), n('bone_break', 3), n('bone_focus', 3), n('nova', 2), 'nova_brand', n('bonestorm', 5), 'bonestorm_feed', 'bone_skin', 'bone_key'], ['bonestorm', 'spear', 'nova', 'cleave']),
  },
  blood: {
    6: plan([n('burst', 5), 'burst_rot', 'blood_scent'], ['burst', 'cleave']),
    12: plan([n('burst', 5), 'burst_rot', n('blood_scent', 3), 'mist', n('cleave', 3)], ['burst', 'cleave', 'mist']),
    30: plan([n('drain', 5), 'drain_wide', n('burst', 5), 'burst_rot', n('blood_scent', 2), n('blood_thirst', 3), n('blood_rage', 2), n('wave', 5), 'wave_corpse', 'tendrils', 'mist', 'blood_key', n('cleave', 3)], ['burst', 'drain', 'cleave', 'wave']),
  },
  summon: {
    6: plan([n('warriors', 5), 'warriors_fury', 'cleave'], ['warriors', 'cleave']),
    12: plan([n('warriors', 5), 'warriors_fury', 'minion_might', 'amplify', 'mages', 'golem', 'grave_call', n('cleave', 2)], ['warriors', 'mages', 'cleave', 'amplify']),
    30: plan([n('warriors', 5), 'warriors_fury', n('minion_might', 3), n('amplify', 2), 'amplify_wide', n('mages', 4), n('curse_deep', 2), n('grave_call', 3), n('golem', 2), 'golem_quake', n('army', 3), 'army_long', 'summon_key', n('cleave', 2)], ['warriors', 'army', 'mages', 'cleave']),
  },
};
// Chỉ để in bảng: lối trộn mạnh nhất tìm được, và cấp 1 với 2 điểm khởi đầu.
const EXTRA = {
  bone: { 1: plan(['spear', 'spear_split'], ['spear', 'cleave']) },
  blood: { 1: plan(['drain', 'burst'], ['burst', 'drain', 'cleave']) },
  summon: { 1: plan(['warriors', 'amplify'], ['warriors', 'amplify', 'cleave']) },
  mixed: {
    1: plan(['spear', 'burst'], ['burst', 'spear', 'cleave']),
    6: plan([n('burst', 4), 'burst_rot', 'amplify', 'warriors'], ['burst', 'amplify', 'cleave', 'warriors']),
    12: plan([n('warriors', 5), 'warriors_fury', n('minion_might', 2), 'amplify', 'amplify_feed', 'mages', 'burst', 'burst_rot'], ['burst', 'warriors', 'amplify', 'cleave']),
    30: plan([n('warriors', 5), 'warriors_fury', n('amplify', 3), n('minion_might', 2), 'minion_vigor', 'mages', 'decrepify', n('grave_call', 3), 'golem', 'golem_quake', 'army', 'army_blast', 'summon_key', n('burst', 2), 'burst_chain', 'blood_vital', 'drain', 'spear', 'cleave_wide', n('nova', 2)], ['amplify', 'burst', 'army', 'cleave']),
  },
};
const LEVELS = [6, 12, 30], SEEDS = [1, 2, 3, 4];
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const cache = {};
const trials = (fight, name, branch, level) => (cache[`${name} ${branch} ${level}`] ??= SEEDS.map((seed) => fight(BUILDS[branch][level], level, seed)));
const skirmish = (build, level, seed) => horde(build, level, seed, { seconds: 20 }); // đủ dài để hết nhiễu, đủ ngắn cho npm test
const hordes = (branch, level) => trials(skirmish, 'đàn', branch, level);
const duels = (branch, level) => trials(duel, 'boss', branch, level);
const gap = (fights, level) => {
  const dps = Object.keys(BUILDS).map((b) => mean(fights(b, level).map((r) => r.dps)));
  return Math.max(...dps) / Math.min(...dps);
};

test('mô phỏng tất định: cùng seed ra đúng cùng một trận', () => {
  const { summon } = BUILDS;
  for (const fight of [horde, duel, crawl]) assert.deepEqual(fight(summon[12], 12, 7), fight(summon[12], 12, 7));
});

test('ba nhánh không lệch nhau quá 2 lần khi đánh đàn', () => {
  for (const level of LEVELS) assert.ok(gap(hordes, level) < 2, `cấp ${level}: lệch ${gap(hordes, level)} lần`);
});

const strong = 'Triệu Hồi gấp hơn 2 lần nhánh yếu nhất; giảm sát thương lính lên boss rồi thì bỏ todo';
for (const [level, todo] of [[6, false], [12, strong], [30, strong]]) {
  test(`ba nhánh không lệch nhau quá 2 lần khi đánh boss, cấp ${level}`, { todo }, () => {
    assert.ok(gap(duels, level) < 2, `lệch ${gap(duels, level)} lần`);
  });
}

test('nhánh nào cũng hạ được boss đúng tầm, không treo và không hạ trong chớp mắt', () => {
  for (const branch in BUILDS) {
    for (const level of LEVELS) {
      for (const r of duels(branch, level)) assert.ok(r.won && r.time > 5 && r.time < 200, `${branch} cấp ${level}: ${r.won ? 'thắng' : 'thua'} sau ${r.time} giây`);
      assert.ok(hordes(branch, level).filter((r) => r.alive).length >= 3, `${branch} cấp ${level}: gục giữa bầy`);
    }
  }
});

test('không có vòng xác vô hạn: xác dùng không vượt số quái hạ cộng xác boss rơi và xác sóng tạo ra', () => {
  const feed = { ranks: { cleave: 1, burst: 5, burst_chain: 1, blood_scent: 3, wave: 1, wave_corpse: 1, blood_key: 1 }, order: ['wave', 'burst', 'cleave'], slots: ['wave', 'burst', 'cleave'] };
  for (const [fight, bled] of [[horde, 0], [duel, 20]]) {
    for (const seed of SEEDS) {
      const r = fight(feed, 30, seed);
      assert.ok(r.casts.burst > 5, 'phải có nổ xác thì phép thử mới có nghĩa');
      assert.ok(r.eaten <= r.kills + bled + 5 * r.casts.wave, `${r.eaten} xác từ ${r.kills} quái`);
    }
  }
});

test('Lốc Nuốt Xác kéo dài tối đa 5 giây dù xác rơi liên tục', () => {
  // Thêm Tường Xương chỉ để đọc được lúc nào còn lốc.
  const storm = { ranks: { cleave: 1, bonestorm: 5, bonestorm_feed: 1, bonestorm_guard: 1 }, order: ['bonestorm'], slots: ['bonestorm'] };
  for (const seed of SEEDS) {
    const r = horde(storm, 30, seed, { seconds: 27 }); // hồi chiêu 28 giây nên chỉ có một cơn lốc
    assert.ok(r.eaten === 5 && r.braced > 12.5 && r.braced < 13.5, `${r.eaten} xác, ${r.braced} giây`);
  }
});

test('phòng đầu: 1 chiêu và 2 điểm không chậm quá 1,5 lần bản cũ có sẵn 4 chiêu, không ai gục', () => {
  const old = { ranks: { cleave: 1, nova: 1, drain: 1, meteor: 1 }, order: ['meteor', 'nova', 'drain', 'cleave'], slots: ['cleave', 'nova', 'drain', 'meteor'] };
  const starts = { spear: plan(['spear', 'spear_split'], ['spear', 'cleave']), burst: plan(['drain', 'burst'], ['burst', 'drain', 'cleave']), warriors: plan(['warriors', 'amplify'], ['warriors', 'amplify', 'cleave']), 'chưa cộng điểm': plan([], ['cleave']) };
  const clear = (build) => mean(SEEDS.map((seed) => { const r = crawl(build, 1, seed, { rooms: 1 }); assert.ok(r.won, `seed ${seed}`); return r.time; }));
  const base = clear(old);
  for (const name in starts) assert.ok(clear(starts[name]) < base * 1.5, name);
});

test('đạn của lính hoặc đồng đội hạ boss giữa lúc còn đạn khác bay: vòng cập nhật không được ném lỗi', { todo: 'projectiles.js: boss gục gọi clear() ngay trong vòng lặp, game đứng hình' }, () => {
  const quiet = new Proxy({}, { get: () => () => {} }), boss = { alive: true, x: 20, z: 20, r: 1 };
  const g = { scene: new Scene(), particles: quiet, time: 0, dungeon: openMap(), heroes: [], enemies: () => [boss] };
  g.projectiles = new Projectiles(g);
  g.combat = { hitEnemy() { boss.alive = false; g.projectiles.clear(); } };
  for (const x of [40, 40, 20]) g.projectiles.fire({ x, z: 20, yaw: 0, speed: 0, color: 1, source: {} });
  g.projectiles.update(1 / 60);
  assert.equal(g.projectiles.pool.active.length, 0);
});

// Bảng đầy đủ để chỉnh số: BALANCE=20 node --test test/balance.test.js
test('bảng cân bằng', { skip: !process.env.BALANCE }, () => {
  const rows = [];
  for (const level of [1, ...LEVELS]) for (const branch in EXTRA) {
    const build = BUILDS[branch]?.[level] ?? EXTRA[branch][level];
    const list = Array.from({ length: Number(process.env.BALANCE) }, (_, i) => i + 1), of = (fight) => list.map((seed) => fight(build, level, seed));
    const h = of(horde), d = of(duel), c = of(crawl), pct = (v) => Math.round(v * 1000) / 10;
    rows.push({ cấp: level, hầm: STAGES[level].depth, nhánh: branch, 'DPS đàn': Math.round(mean(h.map((r) => r.dps))), 'mất máu %/s': pct(mean(h.map((r) => r.taken / r.time))), 'sống': h.filter((r) => r.alive).length, 'DPS boss': Math.round(mean(d.map((r) => r.dps))), thắng: d.filter((r) => r.won).length, 'hạ boss (s)': Math.round(mean(d.map((r) => r.time))), 'boss: mất máu %/s': pct(mean(d.map((r) => r.taken / r.time))), '3 phòng (s)': Math.round(mean(c.map((r) => r.time))) });
  }
  console.table(rows);
});
