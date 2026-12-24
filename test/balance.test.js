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
    6: plan([n('cleave', 4), 'cleave_wide', 'bone_edge', 'bone_skin'], ['cleave']),
    12: plan([n('cleave', 4), 'cleave_wide', n('bone_edge', 3), 'bone_skin', n('bone_break', 2), n('bone_focus', 2)], ['cleave']),
    30: plan([n('cleave', 4), 'cleave_wide', n('spear', 5), 'spear_echo', n('bone_edge', 3), n('bone_break', 3), n('bone_focus', 3), n('spirit', 5), 'spirit_twin', 'bonestorm', 'bonestorm_feed', 'bone_key', n('bonestorm', 2)], ['bonestorm', 'spirit', 'spear', 'cleave']),
  },
  blood: {
    6: plan([n('burst', 3), 'burst_rot', 'blood_vital', n('blood_scent', 2)], ['burst', 'cleave']),
    12: plan(['drain', n('burst', 5), 'burst_rot', 'tendrils', n('blood_scent', 3), n('drain', 2)], ['burst', 'drain', 'cleave']),
    30: plan(['drain', n('burst', 5), 'burst_rot', n('blood_scent', 3), n('blood_thirst', 3), n('blood_rage', 3), 'wave', 'wave_corpse', n('drain', 4), 'blood_key', n('wave', 4), n('blood_vital', 3), 'drain_wide'], ['burst', 'wave', 'drain', 'cleave']),
  },
  summon: {
    6: plan([n('warriors', 5), 'warriors_fury', 'amplify'], ['warriors', 'amplify', 'cleave']),
    12: plan([n('warriors', 5), 'warriors_fury', n('minion_might', 3), 'amplify', 'golem', 'mages', 'curse_deep'], ['warriors', 'mages', 'amplify', 'cleave']),
    30: plan([n('warriors', 5), 'warriors_fury', n('minion_might', 3), n('amplify', 3), n('mages', 4), 'mages_frost', n('golem', 3), n('grave_call', 2), n('army', 2), 'army_long', 'summon_key', n('minion_vigor', 2), 'curse_deep', 'amplify_feed', 'cleave'], ['warriors', 'army', 'amplify', 'cleave']),
  },
};
const LEVELS = [6, 12, 30], SEEDS = [1, 2, 3, 4];
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const cache = {};
const trials = (fight, name, branch, level) => (cache[`${name} ${branch} ${level}`] ??= SEEDS.map((seed) => fight(BUILDS[branch][level], level, seed)));
const hordes = (branch, level) => trials(horde, 'đàn', branch, level);
const duels = (branch, level) => trials(duel, 'boss', branch, level);
const gap = (fights, level) => {
  const dps = Object.keys(BUILDS).map((b) => mean(fights(b, level).map((r) => r.dps)));
  return Math.max(...dps) / Math.min(...dps);
};

test('mô phỏng tất định: cùng seed ra đúng cùng một trận', () => {
  const { summon } = BUILDS;
  for (const fight of [horde, duel, crawl]) assert.deepEqual(fight(summon[12], 12, 7), fight(summon[12], 12, 7));
});

test('ba nhánh không lệch nhau quá 3 lần khi đánh đàn', () => {
  for (const level of LEVELS) assert.ok(gap(hordes, level) < 3, `cấp ${level}: lệch ${gap(hordes, level)} lần`);
});

test('ba nhánh không lệch nhau quá 3 lần khi đánh boss, cấp 6 và 12', () => {
  for (const level of [6, 12]) assert.ok(gap(duels, level) < 3, `cấp ${level}: lệch ${gap(duels, level)} lần`);
});

test('ba nhánh không lệch nhau quá 3 lần khi đánh boss, cấp 30', { todo: 'Triệu Hồi gấp hơn 3 lần nhánh yếu nhất; giảm sát thương lính lên boss rồi thì bỏ todo' }, () => {
  assert.ok(gap(duels, 30) < 3, `lệch ${gap(duels, 30)} lần`);
});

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
  for (const level of LEVELS) for (const branch in BUILDS) {
    const list = Array.from({ length: Number(process.env.BALANCE) }, (_, i) => i + 1), of = (fight) => list.map((seed) => fight(BUILDS[branch][level], level, seed));
    const h = of(horde), d = of(duel), c = of(crawl), pct = (v) => Math.round(v * 1000) / 10;
    rows.push({ cấp: level, hầm: STAGES[level].depth, nhánh: branch, 'DPS đàn': Math.round(mean(h.map((r) => r.dps))), 'mất máu %/s': pct(mean(h.map((r) => r.taken / r.time))), 'DPS boss': Math.round(mean(d.map((r) => r.dps))), 'hạ boss (s)': Math.round(mean(d.map((r) => r.time))), 'boss: mất máu %/s': pct(mean(d.map((r) => r.taken / r.time))), '3 phòng (s)': Math.round(mean(c.map((r) => r.time))) });
  }
  console.table(rows);
});
