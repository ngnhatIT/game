import test from 'node:test';
import assert from 'node:assert/strict';
import { Mesh } from 'three';
import { AFFIXES, Monsters, TYPES } from '../src/entities/monsters.js';
import { REGIONS } from '../src/world/regions.js';
import { generateDungeon, toWorld } from '../src/world/dungeon.js';
import { generateWild } from '../src/world/wild.js';
import { canStand, lineClear } from '../src/world/pathfinding.js';
import { ROVERS, roll, WARDENS, Wardens } from '../src/rpg/wardens.js';
import { field, makeRig } from './field.js';

// Vùng thật, quái thật; người chơi đứng ở cửa vào hoặc ở cổng thông giữa phòng cuối.
function stage(id, seed = 7, gate = false) {
  const g = field(id), def = REGIONS[id], opts = { ...def, region: id, caves: def.links.filter((to) => REGIONS[to].side) };
  const map = def.gen === 'wild' ? generateWild(seed, opts) : generateDungeon(seed, opts);
  g.dungeon = map;
  g.loot = [];
  g.said = [];
  g.monsters = new Monsters(g, makeRig, { map });
  g.drops = { loot: (power, min) => ({ rarity: min, power }), spawn: (x, z, gold, item, mat) => g.loot.push({ gold, item, mat }), fromMonster() {} };
  g.ui = { ...g.ui, banner: (title) => g.said.push(title), toast() {} };
  const record = { id, map, memo: {}, monsters: g.monsters };
  g.zones = { depth: 1, current: record };
  g.wardens = new Wardens(g);
  g.onKill = (m) => g.wardens.kill(m);
  const at = gate ? map.end : map.start;
  Object.assign(g.player, { x: toWorld(at.cx), z: toWorld(at.cz) });
  g.wardens.settle(record);
  return { g, map, record, bosses: g.monsters.active.filter((m) => m.warden) };
}
const slay = (g, m) => { m.byPlayer = true; m.die(g.player); };

test('bảng kẻ có tên: loài, phụ tố, hộ vệ đều có thật, tên không trùng, vùng ngoài trời nào cũng đủ hai', () => {
  const all = [...Object.values(WARDENS), ...Object.values(ROVERS).flat()];
  for (const d of all) {
    for (const t of [d.type, ...d.guards]) assert.ok(TYPES[t], t);
    for (const a of d.affixes) assert.ok(AFFIXES[a], a);
    assert.ok(d.line && !/[–—]/.test(d.line + d.name + d.title));
  }
  assert.equal(new Set(all.map((d) => d.name)).size, all.length);
  for (const [id, r] of Object.entries(REGIONS)) {
    if (r.side && !r.lair && id !== 'den') assert.ok(WARDENS[id], `${id} chưa có kẻ giữ hầm`);
    if (r.gen === 'wild') assert.equal(ROVERS[id]?.length, 2, id);
  }
});

for (const id of Object.keys(WARDENS)) {
  test(`${id}: một kẻ giữ hầm ở phòng cuối, lệch khỏi tâm, đủ hộ vệ, gọi lại không thêm con nào`, () => {
    for (let seed = 1; seed < 9; seed++) {
      const { g, map, record, bosses } = stage(id, seed), [m] = bosses, { end } = map;
      assert.equal(bosses.length, 1);
      assert.ok(m.room === end && canStand(map, m.x, m.z, m.r), `seed ${seed}`);
      assert.ok(Math.hypot(m.x - toWorld(end.cx), m.z - toWorld(end.cz)) >= 2.5, 'đứng đè lên cổng');
      const count = g.monsters.active.length;
      assert.equal(end.left, 1 + WARDENS[id].guards.length, `seed ${seed}`);
      g.wardens.settle(record);
      assert.equal(g.monsters.active.length, count);
    }
  });

  test(`${id}: vào bằng cổng giữa phòng cuối thì quanh chân trống 8 đơn vị`, () => {
    for (let seed = 1; seed < 9; seed++) {
      const { g, map, bosses } = stage(id, seed, true), near = g.monsters.active.filter((m) => m.room === map.end).map((m) => Math.hypot(m.x - g.player.x, m.z - g.player.z));
      assert.ok(bosses.length === 1 && Math.min(...near) >= 7.9, `seed ${seed}: gần nhất ${Math.min(...near)}`);
    }
  });
}

test('kẻ giữ hầm gục ngay trên cổng: rương dạt ra ngoài tầm bấm của cổng', () => {
  for (const id of Object.keys(WARDENS)) {
    const { g, map, record, bosses: [m] } = stage(id), e = map.exits.at(-1), x = toWorld(e.x), z = toWorld(e.z);
    m.place(x, z);
    slay(g, m);
    const { hoard } = record.memo;
    assert.ok(Math.hypot(hoard.x - x, hoard.z - z) >= 3 && canStand(map, hoard.x, hoard.z, 0.9), `${id}: ${JSON.stringify(hoard)}`);
  }
});

test('bản lưu cũ: chủ hầm đã chết, rương nằm giữa phòng cuối nơi nay có thêm cổng thì rương dạt ra, chủ hầm không sống lại', () => {
  for (const id of ['foundry', 'icehall']) {
    const { g, map, record } = stage(id), x = toWorld(map.end.cx), z = toWorld(map.end.cz);
    g.monsters.load(map, 1);
    record.memo = { warden: true, hoard: { x, z } };
    g.wardens.settle(record);
    assert.ok(!g.monsters.active.some((m) => m.warden), id);
    assert.ok(Math.hypot(record.memo.hoard.x - x, record.memo.hoard.z - z) >= 3, id);
  }
});

test('hạ kẻ giữ hầm: chắc chắn món Hiếm và vàng, để lại rương mở đúng một lần, cả vòng không trở lại', () => {
  const { g, record, bosses: [m] } = stage('sunken');
  slay(g, m);
  assert.ok(g.loot.some((d) => d.item?.rarity >= 2) && g.loot.filter((d) => d.gold).length >= 5);
  assert.ok(record.memo.warden && record.memo.hoard);
  g.loot.length = 0;
  g.wardens.open();
  assert.ok(g.loot.some((d) => d.item?.rarity >= 2), 'rương không có món Hiếm');
  const n = g.loot.length;
  g.wardens.open();
  assert.equal(g.loot.length, n);
  record.memo = JSON.parse(JSON.stringify(record.memo)); // qua bản lưu
  g.monsters.load(record.map, 1);
  g.wardens.settle(record);
  assert.ok(!g.monsters.active.some((x) => x.warden));
  record.memo = {}; // vòng mới
  g.monsters.load(record.map, 2);
  g.wardens.settle(record);
  assert.equal(g.monsters.active.filter((x) => x.warden).length, 1);
});

test('xác kẻ có tên dùng lại cho con thường thì không còn tên, không rơi lần hai', () => {
  const { g, bosses: [m] } = stage('foundry');
  slay(g, m);
  const n = g.loot.length;
  m.spawn(m.x, m.z, null, 1);
  assert.equal(m.warden, null);
  slay(g, m);
  assert.equal(g.loot.length, n);
});

const roams = (id) => ROVERS[id][0].camp == null;
for (const id of Object.keys(ROVERS).filter((x) => !roams(x))) {
  test(`${id}: hai kẻ có tên đứng hai bãi khác nhau, vào lại vẫn đúng chỗ, hạ rồi thì bãi trả về bầy thường`, () => {
    const a = stage(id), b = stage(id);
    assert.equal(a.bosses.length, 2);
    assert.notEqual(a.bosses[0].room, a.bosses[1].room);
    a.bosses.forEach((m, i) => {
      assert.deepEqual([m.room.cx, m.room.cz], [b.bosses[i].room.cx, b.bosses[i].room.cz]);
      assert.equal(m.room.left, 1 + m.warden.guards.length, m.name);
      assert.ok(Math.hypot(m.x - a.g.player.x, m.z - a.g.player.z) > 15);
    });
    slay(a.g, a.bosses[0]);
    a.g.monsters.load(a.map, 1);
    a.g.wardens.settle(a.record);
    assert.deepEqual(a.g.monsters.active.filter((m) => m.warden).map((m) => m.warden), [ROVERS[id][1]]);
  });
}

for (const id of Object.keys(ROVERS).filter(roams)) {
  test(`${id}: hai kẻ có tên đi lang, ở xa lúc mới tới, có đi thật, hạ con nào nhớ con ấy`, () => {
    const { g, record, bosses } = stage(id), p = g.player;
    assert.equal(bosses.length, 2);
    for (const m of bosses) assert.ok(Math.hypot(m.x - p.x, m.z - p.z) > 30);
    const from = bosses.map((m) => [m.x, m.z]);
    p.x = p.z = -500; // không ai thấy
    g.run(12, () => g.wardens.update(1 / 60));
    bosses.forEach((m, i) => assert.ok(Math.hypot(m.x - from[i][0], m.z - from[i][1]) > 3, `${m.name} đứng yên`));
    slay(g, bosses[0]);
    assert.deepEqual(Object.keys(record.memo), ['rover0']);
    g.monsters.load(record.map, 1);
    g.wardens.settle(record);
    assert.deepEqual(g.monsters.active.filter((m) => m.warden).map((m) => m.warden), [ROVERS[id][1]]);
  });
}

test('chiêu riêng: kẻ nào cũng tung được, có vạch báo trước, chết thì chiêu tan', () => {
  for (const id of [...Object.keys(WARDENS), ...Object.keys(ROVERS)]) {
    const { g, bosses } = stage(id);
    for (const m of bosses) {
      const p = g.player, spots = [5, 4, 3, 2].flatMap((r) => Array.from({ length: 24 }, (_, i) => ({ x: m.x + Math.sin(i * 0.262) * r, z: m.z + Math.cos(i * 0.262) * r })));
      Object.assign(p, spots.find((q) => canStand(g.dungeon, q.x, q.z, 0.5) && lineClear(g.dungeon, m.x, m.z, q.x, q.z, 0.6)), { hp: 1e6 });
      m.target = p;
      let cast = 0;
      const near = { x: p.x, z: p.z }, home = { x: m.x, z: m.z }; // kẻ đánh xa hay lùi khuất: kéo nó về cho trận không trôi đi mất
      for (let k = 0; k < 3 && !cast; k++) g.run(40, () => { p.hp = 1e6; if (cast) return; if (!m.act && Math.hypot(m.x - near.x, m.z - near.z) > 9) m.place(home.x, home.z); const was = m.trickAt; g.wardens.update(1 / 60); if (was && m.trickAt > was) { cast++; assert.ok(g.combat.strikes.some((s) => s.owner === m), m.name); } });
      assert.ok(cast > 0, `${m.name} không tung chiêu riêng`);
      assert.ok(g.said.includes(m.warden.name.toUpperCase()));
      slay(g, m);
      assert.ok(!g.combat.strikes.some((s) => s.owner === m));
    }
  }
});

test('Cai Bertil: người chơi chạy xa, hình ông bị gỡ khỏi cảnh thì goòng vẫn chạy, không lỗi', () => {
  const { g, bosses: [m] } = stage('mine');
  g.player.x = g.player.z = -500;
  g.monsters.show(m, false);
  roll(g, m, { x: m.x, z: m.z, yaw: 0, length: 9 }, 0.4, new Mesh());
  g.run(1.5);
  assert.ok(!m.rig.group.parent && g.scene.children.some((o) => o.isMesh));
});
