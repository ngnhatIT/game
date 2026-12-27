// BUG-001: phím U, H ở cây kỹ năng; boss Khe Nứt và cốt truyện; trạng thái, hiệu ứng sót khi đổi vùng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene } from 'three';
import { hero, quiet } from './hero.js';
import { HuntFx } from '../src/classes/amazon/fx.js';
import { CLASSES } from '../src/classes/index.js';
import { makeRng } from '../src/core/rng.js';
import { FEATS, Feats } from '../src/rpg/feats.js';
import { Rift } from '../src/rpg/rift.js';
import { CHAPTERS } from '../src/rpg/story.js';
import { TreePanel } from '../src/ui/tree.js';
import { Zones } from '../src/world/zones.js';

const noop = () => {};

// ---- AC-1
const press = (code, controlMode) => {
  const muted = new Set(), had = Object.getOwnPropertyDescriptor(globalThis, 'document');
  let stopped = false;
  globalThis.document = { activeElement: null };
  try {
    TreePanel.prototype.key.call({ isOpen: true, panel: { contains: () => false }, game: { ui: {}, input: { muted }, controlMode }, assign: noop }, { code, key: code.slice(3).toLowerCase(), stopPropagation() { stopped = true; }, preventDefault: noop });
  } finally {
    if (had) Object.defineProperty(globalThis, 'document', had); else delete globalThis.document;
  }
  return { stopped, muted: muted.has(code) };
};

test('AC-1: đang mở cây kỹ năng, phím U và H đi qua như phím I, phím chiêu vẫn bị chặn', () => {
  const free = { stopped: false, muted: false }, held = { stopped: true, muted: true };
  for (const [mode, skill] of [['click', 'KeyQ'], ['wasd', 'KeyE']]) {
    const got = Object.fromEntries(['KeyI', 'KeyU', 'KeyH', skill].map((code) => [code, press(code, mode)]));
    assert.deepEqual(got, { KeyI: free, KeyU: free, KeyH: free, [skill]: held }, mode);
  }
});

// ---- AC-2, AC-3, AC-4: sổ đếm và cốt truyện
const OWN = [['matron', 'mire', 'swamp'], ['colossus', 'kiln', 'ash'], ['abbess', 'bells', 'frost']];
function ledger(saved) {
  const g = { time: 0, player: { hp: 1, maxHp: 1 }, quests: { camps: [] }, boss: { alive: true }, zones: { id: 'town', depth: 1, records: {} }, rift: { inside: false } };
  g.feats = new Feats(g);
  g.feats.load(saved);
  const slay = (type, zone) => { g.zones.id = zone; g.rift.inside = zone === 'rift'; g.feats.kill({ boss: true, type }); };
  const aim = (id) => CHAPTERS.find((c) => c.id === id).aim.have(g);
  const feat = (id) => g.feats.have(FEATS.find((f) => f.id === id));
  return { slay, aim, feat, reload: () => ledger(JSON.parse(JSON.stringify(g.feats.save()))) };
}

test('AC-2: boss hạ trong Khe Nứt không tính cho chương, hạ ở vùng của nó mới tính, lưu rồi nạp vẫn vậy', () => {
  for (const [boss, chapter, home] of OWN) {
    const a = ledger();
    assert.equal(a.aim(chapter), 0, boss);
    a.slay(boss, 'rift');
    assert.equal(a.aim(chapter), 0, `${boss} trong khe`);
    const b = a.reload();
    assert.equal(b.aim(chapter), 0, `${boss} trong khe, nạp lại`);
    b.slay(boss, home);
    assert.equal(b.aim(chapter), 1, `${boss} ở vùng`);
    const c = b.reload();
    assert.equal(c.aim(chapter), 1, `${boss} ở vùng, nạp lại`);
    c.slay(boss, 'rift');
    assert.equal(c.aim(chapter), 1, `${boss} hạ lại trong khe`);
  }
});

test('AC-2, AC-3: boss Khe Nứt vẫn tính cho hai thử thách mà không tính cho chương, cùng một boss ở hai nơi chỉ là một loại', () => {
  for (const [boss, , home] of OWN) {
    const one = ledger();
    one.slay(boss, 'rift');
    assert.deepEqual([one.feat('bosses'), one.feat('thrones')], [1, 1], `${boss} chỉ trong khe`);
    one.slay(boss, home);
    assert.deepEqual([one.feat('bosses'), one.feat('thrones')], [1, 1], `${boss} hai nơi`);
  }
  const all = ledger();
  for (const type of ['matron', 'colossus', 'abbess', 'boss']) all.slay(type, 'rift');
  assert.deepEqual([all.feat('bosses'), all.feat('thrones')], [3, 4]);
  const again = all.reload();
  assert.deepEqual([again.feat('bosses'), again.feat('thrones')], [3, 4]);
  for (const [when, w] of [['trong khe', all], ['nạp lại', again]]) assert.deepEqual(OWN.map(([, chapter]) => w.aim(chapter)), [0, 0, 0], `ba chương, ${when}`);
});

test('AC-2, AC-4: bản lưu cũ đã hạ Mẹ Đầm Lầy thì giữ nguyên tiến độ, hạ thêm trong Khe Nứt không mất mà cũng không qua chương khác', () => {
  const old = ledger({ n: { kills: 50, 'boss:matron': 1 }, done: [], paid: [], title: '' });
  assert.equal(old.aim('mire'), 1);
  old.slay('matron', 'rift');
  assert.equal(old.aim('mire'), 1);
  assert.equal(old.reload().aim('mire'), 1);
  old.slay('colossus', 'rift');
  const again = old.reload();
  assert.deepEqual([old.aim('mire'), again.aim('mire')], [1, 1]);
  assert.deepEqual([old.aim('kiln'), again.aim('kiln')], [0, 0], 'Khổng Lồ Tro chỉ hạ trong khe');
});

// ---- AC-5 đến AC-11: người chơi, trận, vùng và Khe Nứt thật; hình, tiếng và bầy quái giả.
function journey(cls, ranks = {}, powers = []) {
  const { g, p, tick } = hero([], [[0, 3]], ranks, [], cls), [foe] = g.list;
  const pack = { active: [], load: noop, hide: noop, dismiss: noop };
  Object.assign(g, {
    time: 1, scene: new Scene(), rng: makeRng(3), bots: [], boss: { alive: false, rig: { group: new Object3D() } }, bosses: { here: null, hide: noop, ready: async () => {} },
    events: { clear: noop }, onRelic: noop, actions: { travel: (id, arrive) => g.zones.enter(id, arrive) },
  });
  Object.assign(g.projectiles, { clear: noop });
  Object.assign(g.minions, { hide: noop, regroup: noop });
  Object.assign(g.input, { reset: noop });
  g.zones = new Zones(g, 7);
  g.zones.arm({ dungeon: pack, wild: pack });
  g.rift = new Rift(g);
  g.onZone = () => g.rift.moved();
  g.zones.enter('town');
  // Quyền năng đi theo món đồ thật: tính lại chỉ số là đọc lại đồ đang mặc.
  powers.forEach((power) => { p.inventory.equipment.ring = { slot: 'ring', name: 'Thử', rarity: 3, stats: {}, power }; });
  p.refreshStats();
  p.xpNext = Infinity; // thưởng của khe không được làm lên cấp, lên cấp cũng tính lại chỉ số
  const meet = () => { Object.assign(foe, { x: p.x, z: p.z + 3 }); for (const at of [p.aim, g.input.ground]) Object.assign(at, { x: foe.x, z: foe.z }); };
  const cast = (id, seconds) => { meet(); p.act = null; p.book[id].cast(g, p, p.aim); tick(seconds); };
  meet();
  return { g, p, foe, tick, meet, cast };
}

// Mọi đường dứt trạng thái tạm. `before` đưa tới nơi, `end` là lúc dứt.
const intoRift = ({ g }) => { const r = g.rift.start(1, g.rift.offer[0]); assert.ok(r.ok && g.rift.inside, r.reason); };
const TRAVEL = { before: noop, end: ({ g }) => g.zones.enter('wild') };
const ENDS = {
  'gục rồi đứng dậy trong khe': { before: intoRift, end: ({ p, tick }) => { p.die(); assert.ok(!p.alive); p.revive(); tick(2.6); } }, // qua lúc bất tử, kẻo đòn trượt mà tưởng hết phản
  'tẩy điểm': { before: noop, end: ({ g, p }) => { p.tree.respec(); g.combat.clear(); } }, // hai bước đầu của actions.tree.respec trong main.js
  'thắng khe': { before: intoRift, end: ({ g, p }) => { Object.assign(g.rift.run, { slain: true, foe: { x: p.x, z: p.z } }); g.rift.update(0.01); assert.ok(g.rift.run.done); } },
};

test('AC-5: buff cộng giáp và chí mạng hết ngay khi đổi vùng ở cả năm lớp, và ở mọi nơi dùng chung bước dọn', () => {
  const got = {}, want = {};
  const probe = (name, cls, { before, end }) => {
    const w = journey(cls), { p } = w, read = () => ({ armor: p.stats.armor, crit: p.stats.crit });
    before(w);
    want[name] = read();
    p.buff('x', 5, { armor: 40, crit: 0.2 });
    assert.ok(p.stats.armor >= want[name].armor + 39 && p.stats.crit > want[name].crit + 0.19, `${name}: buff phải có tác dụng trước`);
    end(w);
    assert.deepEqual(p.buffs, {}, name);
    got[name] = read();
  };
  assert.equal(Object.keys(CLASSES).length, 5);
  for (const cls in CLASSES) probe(`đổi vùng, ${cls}`, cls, TRAVEL);
  for (const [name, way] of Object.entries(ENDS)) probe(name, 'necromancer', way);
  assert.deepEqual(got, want);
});

test('AC-5: máu tối đa của Hiệu Lệnh hết khi đổi vùng, máu hiện tại không vượt quá', () => {
  const w = journey('barbarian', { bar_orders: 1 }), { p } = w, base = p.maxHp;
  p.hp = base;
  w.cast('bar_orders', 0.6);
  assert.ok(p.maxHp > base && p.hp > base, 'Hiệu Lệnh phải có tác dụng trước');
  TRAVEL.end(w);
  assert.deepEqual([p.maxHp, p.hp], [base, base]);
});

// Số đòn mà trạng thái còn sót gây ra sau `end`; không có `end` là vế đối chứng.
const struck = (w) => { w.meet(); w.g.hits.length = 0; w.g.combat.hurtHero(w.p, 5, w.foe); return w.g.hits.length; };
const LEFTOVERS = {
  'Thánh Thuẫn': { cls: 'paladin', ranks: { pal_shield: 1 }, skill: 'pal_shield', count: struck },
  'Giáp Băng': { cls: 'sorceress', ranks: { sor_armor: 1 }, skill: 'sor_armor', count: struck },
  'Lôi Bão': {
    cls: 'sorceress', ranks: { sor_storm: 1, sor_bolt: 1, sor_spike: 1 }, powers: ['sor_storm_call'], skill: 'sor_storm',
    count: (w) => { w.g.hits.length = 0; w.cast('sor_spike', 0.5); return w.g.hits.filter((h) => h.mult === 1.5).length; },
  },
};
const after = (name, { before, end } = { before: noop, end: noop }) => {
  const { cls, ranks, powers, skill, count } = LEFTOVERS[name], w = journey(cls, ranks, powers);
  before(w);
  w.cast(skill, 1.5);
  end(w);
  return count(w);
};

for (const [ac, name, what] of [['AC-6', 'Thánh Thuẫn', 'phản đòn'], ['AC-7', 'Giáp Băng', 'gai băng'], ['AC-8', 'Lôi Bão', 'tia sét gọi theo chiêu']]) {
  test(`${ac}: đổi vùng là hết ${what} của ${name}, chưa đổi thì vẫn còn`, () => {
    assert.equal(after(name), 1, 'chưa đổi vùng');
    assert.equal(after(name, TRAVEL), 0, 'đã đổi vùng');
  });
}

test('AC-11: gục rồi đứng dậy trong khe, tẩy điểm, thắng khe đều dứt phản đòn, gai băng và tia sét', () => {
  const got = {}, want = {};
  for (const name in LEFTOVERS) for (const way in ENDS) { got[`${name}, ${way}`] = after(name, ENDS[way]); want[`${name}, ${way}`] = 0; }
  assert.deepEqual(got, want);
});

// ---- AC-9, AC-10: hiệu ứng Amazon
function hunt() {
  const w = journey('amazon'), { g } = w, fx = (g.huntFx = new HuntFx(g.scene, quiet())), flow = { on: true };
  const draw = () => { g.time += 0.016; fx.update(0.016, g.time); };
  draw();
  const count = () => ({ // vệt còn sống khi hạn lớn hơn giờ của lần vẽ gần nhất, vốn bằng g.time
    wings: fx.wings.active.length, rings: fx.rings.active.length, pools: fx.pools.active.length,
    bolts: fx.bolts.filter((b) => b.on).length, streaks: fx.streaks.filter((s) => s.until > g.time).length,
  });
  // Mọi flow còn bật: hiệu ứng tắt là nhờ bước dọn, không nhờ phép sinh ra nó đã hết.
  const fill = () => {
    fx.beam(1, 1);
    fx.arc(0, 1, 0, 2, 1, 2);
    fx.bolt({ flow });
    fx.bolt({ kind: 'lance', stick: 1, flow });
    fx.drop(3, 3, { keep: flow });
    fx.ring({ x: 0, z: 0 }, { radius: 3, flow });
    fx.venom(0, 0, { length: 4, flow });
  };
  return { ...w, fx, draw, count, fill };
}

test('AC-9: đổi vùng là cánh Nữ Thần tắt ngay, chưa cần qua khung hình nào', () => {
  const { g, fx, count } = hunt(), shown = () => fx.wings.free.concat(fx.wings.active).filter((o) => o.obj.visible).length;
  fx.wing({ x: 0, z: 0, yaw: 0, alive: true });
  assert.deepEqual([count().wings, shown()], [1, 1]);
  g.zones.enter('wild');
  assert.deepEqual([count().wings, shown()], [0, 0]);
});

test('AC-10: đổi vùng dọn mọi hiệu ứng Amazon ngay lúc đó, hiệu ứng tạo ở vùng mới vẫn hiện', () => {
  const { g, fx, draw, count, fill } = hunt(), full = { wings: 0, rings: 1, pools: 1, bolts: 3, streaks: 2 };
  fill();
  assert.deepEqual(count(), full);
  g.zones.enter('wild');
  assert.deepEqual(count(), { wings: 0, rings: 0, pools: 0, bolts: 0, streaks: 0 });
  draw();
  assert.deepEqual([fx.ribbon.visible, fx.bodies.arrow.count, fx.bodies.lance.count], [false, 0, 0], 'khung đầu ở vùng mới không vẽ gì của vùng cũ');
  fill();
  draw();
  assert.deepEqual(count(), full);
  assert.deepEqual([fx.ribbon.visible, fx.bodies.arrow.count, fx.bodies.lance.count], [true, 2, 1]);
  assert.ok(fx.rings.active[0].obj.visible && fx.pools.active[0].obj.visible);
});
