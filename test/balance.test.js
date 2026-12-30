import test from 'node:test';
import assert from 'node:assert/strict';
import { menace } from '../src/entities/monsters.js';
import { STAGES, crawl, duel, guardian, horde } from './sim.js';
import { ROVERS, WARDENS } from '../src/rpg/wardens.js';
import { REGIONS } from '../src/world/regions.js';

// Lối mạnh nhất mỗi nhánh mà máy leo đồi tìm được, dọn lại cho gọn. `order`: thứ tự ưu tiên bấm.
const n = (id, times) => Array(times).fill(id);
const plan = (learn, order) => ({ learn: learn.flat(), order, slots: order });
const BUILDS = {
  bone: {
    6: plan([n('spear', 5), 'spear_echo', 'bone_edge'], ['spear', 'cleave']),
    12: plan([n('spear', 5), 'spear_echo', 'cleave_wide', n('bone_edge', 3), n('bone_focus', 3)], ['spear', 'cleave']),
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

for (const level of [6, 12, 30]) {
  test(`ba nhánh không lệch nhau quá 2 lần khi đánh boss, cấp ${level}`, () => {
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
    const r = horde(storm, 30, seed, { seconds: 16 }); // hồi chiêu 28 giây, giảm tối đa 40% còn 16,8: chỉ có một cơn lốc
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

// Đường cong khó. Vòng 1-2 để tập chơi; từ vòng 4 người mặc đồ Hiếm đi một mình hạ boss trong 45-75 giây.
const EIGHT = [1, 2, 3, 4, 5, 6, 7, 8], NAMES = Object.keys(BUILDS);
// Hai boss Hồi Hai có luật phải làm giữa trận (thắp đèn, nhặt xu) nên dài hơn: 60-120 giây.
for (const [boss, from, to] of [['malgrath', 45, 75], ['matron', 45, 75], ['colossus', 45, 75], ['abbess', 45, 75], ['captain', 60, 120], ['ferryman', 60, 120]]) {
  test(`đường cong: ${boss} ở vòng 4 và 12 tốn ${from}-${to} giây, đòn nào cũng còn đường sống, thắng gần hết`, () => {
    for (const level of [12, 30]) {
      const fights = NAMES.map((b) => EIGHT.map((seed) => duel(BUILDS[b][level], level, seed, { boss }))), all = fights.flat();
      const times = fights.map((list) => mean(list.map((r) => r.time)));
      assert.ok(mean(times) > from && mean(times) < to, `cấp ${level}: trung bình ${mean(times)} giây`);
      times.forEach((t, i) => assert.ok(t > from - 7 && t < to + 15, `cấp ${level} ${NAMES[i]}: ${t} giây`));
      assert.ok(all.filter((r) => r.won).length >= all.length * 0.8, `cấp ${level}: thắng ${all.filter((r) => r.won).length}/${all.length}`);
      assert.ok(Math.max(...all.map((r) => r.worst)) < 0.3, `cấp ${level}: một đòn mất ${Math.max(...all.map((r) => r.worst))} máu`);
      assert.ok(mean(all.map((r) => r.taken / r.time)) > 0.004, `cấp ${level}: boss hiền quá`);
    }
  });
}

// Lần gặp đầu trong truyện: cấp 24 tới 27 ở vòng 2 hoặc 3, đồ nhặt ngay vùng đó, một nửa Ma Thuật một nửa Hiếm.
test('Vorr và Người Lái Đò lần đầu: đủ lâu để thấy hết các pha, không ai gục, đòn nào cũng còn đường sống', () => {
  for (const [boss, level, tier] of [['captain', 24, 4.7], ['ferryman', 27, 5.3]]) for (const depth of [2, 3]) {
    const all = NAMES.flatMap((b) => [1, 2].flatMap((gear) => [1, 2, 3].map((seed) => duel({ ...BUILDS[b][30], learn: BUILDS[b][30].learn.slice(0, level + 1) }, level, seed, { boss, first: true, stage: { depth, gear, power: tier * (1 + (depth - 1) * 0.3) * 0.92 } }))));
    const time = mean(all.map((r) => r.time));
    assert.ok(time > 60 && time < 120, `${boss} vòng ${depth}: ${time} giây`);
    assert.ok(all.every((r) => r.won && r.time > 35 && r.worst < 0.3), `${boss} vòng ${depth}: ${all.map((r) => `${r.won ? '' : 'thua '}${r.time.toFixed(0)}/${r.worst.toFixed(2)}`)}`);
  }
});

test('đường cong: vòng 1 và 2 không dữ thêm, từ đó chỉ tăng chứ không giảm', () => {
  assert.deepEqual([menace(1), menace(2), menace(4), menace(12), menace(99)], [0, 0, 1, 1, 3]);
  for (let d = 1; d < 30; d++) assert.ok(menace(d + 1) >= menace(d));
  for (const branch of NAMES) assert.ok(mean(duels(branch, 6).map((r) => r.time)) < 60, `${branch}: vòng 2 phải còn dễ`);
});

test('đường cong: từ vòng 4 đứng ì chịu đòn giữa bầy thì đau gấp rưỡi người biết né, mà không đòn nào giết ngay', () => {
  for (const level of [12, 30]) {
    const run = (alert) => NAMES.flatMap((b) => ['crypt1', 'crypt3', 'abbey'].flatMap((region) => [1, 2, 3].map((seed) => crawl({ ...BUILDS[b][level], alert }, level, seed, { rooms: 5, region }))));
    const good = run(0.8), lazy = run(0), hurt = (list) => mean(list.map((r) => r.taken / r.time));
    assert.ok(good.every((r) => r.won), `cấp ${level}: né tốt mà vẫn gục`);
    assert.ok(hurt(lazy) > hurt(good) * 1.5, `cấp ${level}: ${hurt(lazy)} so với ${hurt(good)}`);
    assert.ok(Math.max(...[...good, ...lazy].map((r) => r.worst)) < 0.4, `cấp ${level}: một đòn quá nặng`);
  }
});

test('đường cong: vòng 24 dữ hết mức, người kín đồ Huyền Thoại vẫn dọn được và không đòn nào quá một phần ba máu', () => {
  const stage = { depth: 24, gear: 3 };
  for (const branch of NAMES) for (const region of ['abbey', 'crypt3']) for (const seed of [1, 2]) {
    const r = crawl(BUILDS[branch][30], 30, seed, { rooms: 5, region, stage });
    assert.ok(r.won && r.worst < 0.33, `${branch} ${region}: ${r.won ? 'xong' : 'gục'}, đòn nặng nhất ${r.worst}`);
    assert.ok(r.time < 150, `${branch} ${region}: ${r.time} giây, quái thành bao cát`);
  }
});

test('bầy theo vùng: vùng nào cũng dọn xong đúng hạn, kể cả vùng nhiều Oan Hồn', () => {
  for (const level of LEVELS) for (const region of ['wild', 'swamp', 'ash', 'abbey', 'crypt1', 'crypt2', 'crypt3', 'den']) for (const branch of NAMES) {
    const r = crawl(BUILDS[branch][level], level, 1, { rooms: 5, region });
    assert.ok(r.won, `${region} cấp ${level} ${branch}: ${r.alive ? 'không dứt' : 'gục'}`);
    const longest = Math.max(...r.marks.map((t, i) => t - (r.marks[i - 1] ?? 0)));
    assert.ok(longest < 60, `${region} cấp ${level} ${branch}: một phòng ${longest} giây`);
  }
});

// Người mới tới vùng: cấp 22 ở vòng 2 hoặc cấp 30 ở vòng 4, đồ Hiếm nhặt từ vùng liền trước (bậc thấp hơn chừng 0,7), đi một mình, không uống bình.
const newcomer = (branch, region, level, depth) => {
  const { tier } = REGIONS[region], b = BUILDS[branch][30];
  return [{ ...b, learn: b.learn.slice(0, level + 1) }, { depth, gear: 2, tier, power: (tier - 0.7) * (1 + (depth - 1) * 0.3) }];
};
test('Hồi Hai và hầm phụ: người mới tới dọn được, không đòn nào quá bốn phần mười máu', () => {
  for (const region of ['sunken', 'foundry', 'ossuary', 'icehall', 'salt', 'harbor', 'coral', 'wreck', 'ferry', 'mine', 'bridal']) for (const [level, depth] of [[22, 2], [30, 4]]) for (const branch of NAMES) {
    const [build, stage] = newcomer(branch, region, level, depth), r = crawl(build, level, 1, { rooms: 4, region, stage });
    assert.ok(r.won && r.worst < 0.4, `${region} cấp ${level} ${branch}: ${r.won ? 'xong' : 'gục'}, đòn nặng nhất ${r.worst}`);
  }
});

// Cấp người chơi thường có khi lần đầu tới từng vùng cũ; vùng Hồi Hai và hầm phụ dùng cấp 24 ở vòng 2.
const FIRST = { wild: 5, swamp: 9, ash: 13, abbey: 16, frost: 20, mill: 9 };
test('kẻ có tên: ai tới đúng tầm cũng hạ được, đủ lâu để thấy chiêu riêng', () => {
  for (const [region, def] of [...Object.keys(WARDENS).map((id) => [id]), ...Object.entries(ROVERS).flatMap(([id, list]) => list.map((d) => [id, d]))]) {
    const level = FIRST[region] ?? 24, { tier } = REGIONS[region];
    const list = NAMES.flatMap((branch) => [1, 2].map((seed) => {
      if (level === 24) { const [build, stage] = newcomer(branch, region, 24, 2); return guardian(build, 24, seed, { region, def, stage }); }
      const b = BUILDS[branch][level < 9 ? 6 : level < 16 ? 12 : 30];
      return guardian({ ...b, learn: b.learn.slice(0, level + 1) }, level, seed, { region, def, stage: { depth: 1, gear: level < 9 ? 1 : 2, tier, power: Math.max(1.2, tier * 0.9) } });
    }));
    const { name } = def ?? WARDENS[region], time = mean(list.map((r) => r.time));
    assert.ok(list.every((r) => r.won && r.worst < 0.3), `${name}: có người gục hoặc một đòn quá nặng`);
    assert.ok(time > 6 && time < 60, `${name}: ${time} giây`);
  }
});

test('kẻ có tên ở vòng 4, cấp 30, không uống thuốc: phần lớn lượt vẫn thắng', () => {
  for (const [region, def] of [...Object.keys(WARDENS).map((id) => [id]), ...['salt', 'harbor', 'coral'].flatMap((id) => ROVERS[id].map((d) => [id, d]))]) {
    const { tier } = REGIONS[region];
    const list = NAMES.flatMap((b) => [1, 2, 3, 4].map((seed) => guardian(BUILDS[b][30], 30, seed, { region, def, stage: { depth: 4, gear: 2, tier, power: (tier - 0.7) * 1.9 } })));
    const won = list.filter((r) => r.won).length;
    assert.ok(won >= list.length * 0.7, `${(def ?? WARDENS[region]).name}: thắng ${won}/${list.length}`);
  }
});

test('bốn quái mới: trộn vào bầy thì không con nào lấn át hay vô hại', () => {
  for (const level of LEVELS) {
    const lost = {}, own = {}, kills = {};
    for (const type of ['ghoul', 'archer', 'hound', 'brute', 'wraith']) {
      const list = NAMES.flatMap((b) => [1, 2].map((seed) => horde({ ...BUILDS[b][level], alert: 0 }, level, seed, { seconds: 20, types: ['ghoul', type] })));
      lost[type] = mean(list.map((r) => r.taken / r.time));
      own[type] = mean(list.map((r) => (r.hurtBy[type] ?? 0) / r.time));
      kills[type] = mean(list.map((r) => r.kills));
      assert.ok(own[type] > 0, `${type} cấp ${level} không gây nổi một vết xước`);
      assert.ok(lost[type] < lost.ghoul * 3.5, `${type} cấp ${level}: mất máu x${lost[type] / lost.ghoul}`);
    }
    assert.ok(kills.wraith > kills.ghoul * 0.5, `cấp ${level}: Oan Hồn kéo trận dài gấp đôi`);
  }
});

// So hai lối cùng số điểm, trung bình 10 trận ngắn mỗi bên. Biên Hiến Tế rộng hơn đích chỉnh số (0,85-1,15 lần) để đổi thứ tự ngẫu nhiên không làm đỏ.
const MANY = Array.from({ length: 10 }, (_, i) => i + 1);
const versus = (a, b, level) => {
  const [x, y] = [a, b].map((build) => { const list = MANY.map((seed) => skirmish(build, level, seed)); return { dps: mean(list.map((r) => r.dps)), hurt: mean(list.map((r) => r.taken / r.time)) }; });
  return { dps: x.dps / y.dps, hurt: x.hurt / y.hurt };
};

test('Hài Cốt cấp 6 và 12: thêm Thương Xương hơn hẳn chỉ dồn điểm và bấm Quét Hái', () => {
  const reaper = {
    6: plan([n('cleave', 4), 'cleave_wide', n('bone_edge', 2)], ['cleave']),
    12: plan([n('cleave', 4), 'cleave_wide', n('bone_edge', 3), n('bone_skin', 2), n('bone_focus', 3)], ['cleave']),
  };
  for (const level of [6, 12]) {
    const k = versus(BUILDS.bone[level], reaper[level], level).dps;
    assert.ok(k > 1.1, `cấp ${level}: x${k}`);
  }
});

// Mỗi cặp nâng cấp trên cùng các điểm còn lại: `own` chuyên Triệu Hồi, `guest` nhánh khác ghé qua.
const PAIRS = {
  warriors: ['warriors_fury', 'warriors_sac', {
    own12: (u) => plan([n('warriors', 5), u, 'minion_might', 'amplify', 'mages', 'golem', 'grave_call', n('cleave', 2)], ['warriors', 'mages', 'cleave', 'amplify']),
    own30: (u) => plan([n('warriors', 5), u, n('minion_might', 3), n('amplify', 2), 'amplify_wide', n('mages', 4), n('curse_deep', 2), n('grave_call', 3), n('golem', 2), 'golem_quake', n('army', 3), 'army_long', 'summon_key', n('cleave', 2)], ['warriors', 'army', 'mages', 'cleave']),
    guest12: (u) => plan([n('spear', 5), 'spear_echo', n('bone_edge', 3), 'cleave_wide', 'amplify', 'warriors', u], ['amplify', 'spear', 'warriors', 'cleave']),
    'guest bậc 5, 12': (u) => plan([n('burst', 5), 'burst_rot', 'blood_scent', n('warriors', 5), u], ['burst', 'warriors', 'cleave']),
    guest30: (u) => plan([n('drain', 5), 'drain_wide', n('burst', 5), 'burst_rot', n('blood_scent', 3), n('blood_thirst', 3), n('blood_rage', 2), n('wave', 5), 'wave_corpse', 'mist', 'blood_key', 'cleave', 'warriors', u], ['burst', 'drain', 'wave', 'warriors']),
  }],
  mages: ['mages_frost', 'mages_sac', {
    own12: (u) => plan([n('warriors', 5), 'warriors_fury', n('minion_might', 2), 'mages', u, 'amplify', 'grave_call', 'cleave'], ['warriors', 'mages', 'cleave', 'amplify']),
    own30: (u) => plan([n('warriors', 5), 'warriors_fury', n('minion_might', 3), n('amplify', 2), 'amplify_wide', n('mages', 4), u, 'curse_deep', n('grave_call', 3), n('golem', 2), 'golem_quake', n('army', 3), 'army_long', 'summon_key', n('cleave', 2)], ['warriors', 'army', 'mages', 'cleave']),
    guest12: (u) => plan([n('burst', 5), 'burst_rot', n('blood_scent', 3), n('amplify', 2), 'mages', u], ['amplify', 'burst', 'mages', 'cleave']),
    guest30: (u) => plan([n('spear', 5), 'spear_echo', n('bone_edge', 3), n('bone_focus', 3), 'bone_skin', n('bonestorm', 5), 'bonestorm_feed', 'bone_key', n('cleave', 4), 'cleave_wide', n('amplify', 4), 'mages', u], ['bonestorm', 'amplify', 'spear', 'mages']),
  }],
  golem: ['golem_quake', 'golem_sac', {
    own12: (u) => plan([n('warriors', 5), 'warriors_fury', 'minion_might', 'amplify', 'mages', 'golem', u, n('cleave', 2)], ['warriors', 'golem', 'cleave', 'mages']),
    own30: (u) => plan([n('warriors', 5), 'warriors_fury', n('minion_might', 3), n('amplify', 2), 'amplify_wide', n('mages', 4), n('curse_deep', 2), n('grave_call', 3), n('golem', 2), u, n('army', 3), 'army_long', 'summon_key', n('cleave', 2)], ['warriors', 'golem', 'army', 'cleave']),
    guest30: (u) => plan([n('drain', 5), 'drain_wide', n('burst', 5), 'burst_rot', n('blood_scent', 3), n('blood_thirst', 3), 'mist', 'mist_long', n('amplify', 5), 'amplify_wide', n('curse_deep', 3), 'golem', u], ['golem', 'burst', 'drain', 'amplify']),
  }],
};
for (const [skill, [rival, sac, builds]] of Object.entries(PAIRS)) {
  test(`Hiến Tế ${skill} ngang giá với nâng cấp đối thủ khi đánh đàn`, () => {
    for (const [name, make] of Object.entries(builds)) {
      const { dps, hurt } = versus(make(sac), make(rival), Number(name.slice(-2)));
      assert.ok(dps > 0.8 && dps < 1.2, `${name}: sát thương x${dps}`);
      if (skill === 'golem') assert.ok(hurt > 0.7 && hurt < 1.3, `${name}: mất máu x${hurt}`); // hai nút Golem là nút sống sót
    }
  });
}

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
