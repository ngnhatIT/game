import test from 'node:test';
import assert from 'node:assert/strict';
import { hero } from './hero.js';
import { DT } from './world.js';
import { GuideTrail } from '../src/fx/guideTrail.js';
import { Guide, nextStop, stopText } from '../src/rpg/guide.js';
import { generateDungeon, toWorld } from '../src/world/dungeon.js';
import { REGIONS } from '../src/world/regions.js';
import { generateTown } from '../src/world/town.js';
import { generateWild } from '../src/world/wild.js';
import { landing } from '../src/world/zones.js';

const maps = {};
const mapOf = (id) => (maps[id] ??= id === 'town' ? generateTown() : (REGIONS[id].gen === 'wild' ? generateWild : generateDungeon)(11 + Object.keys(REGIONS).indexOf(id), { ...REGIONS[id], region: id }));
const at = ({ x, z }, more) => ({ x: toWorld(x), z: toWorld(z), r: 1, ...more });

// Người chơi, A* và bản đồ thật; vùng chỉ là dữ liệu, không dựng cảnh.
function setup(from = 'town') {
  const { g, p } = hero(), town = mapOf('town'), opened = [];
  Object.assign(g, {
    running: true, enemyList: [], activeBoss: null, toasts: [], opened, story: { chapter: null, waits: () => false }, quests: { active: [] },
    settings: { trail: true }, drops: { active: [] }, bosses: { here: null }, boss: { alive: true }, monsters: { active: [], rooms: [] },
    town: { npcs: town.npcs.map((n) => at(n, { id: n.id, kind: 'npc' })), portal: at(town.portal, { kind: 'portal' }), exit: at(town.exit, { kind: 'exit' }), tear: at(town.rift, { kind: 'rift' }), stone: { targets: [at(town.waypoint, { kind: 'waypoint' })] } },
    waypoints: { open: new Set(['town']), travel: (id) => g.zones.enter(id, 'waypoint') },
  });
  Object.assign(g.ui, { toast: (t) => g.toasts.push(t), panels: [], hasModal: false, shop: { open: (id) => opened.push(id) } });
  g.zones = {
    dungeon: { id: 'crypt1' }, outside: 'wild', trips: [], settledAt: -9,
    get inTown() { return this.id === 'town'; },
    get settling() { return g.time - this.settledAt < 1; },
    enter(id, arrive) {
      const old = this.id, map = mapOf(id), cell = arrive === 'gate' ? map.exits?.find((e) => e.to === old) : arrive === 'waypoint' ? map.waypoint : null, spot = cell ? landing(map, cell) : { x: toWorld(map.start.cx), z: toWorld(map.start.cz) };
      Object.assign(this, { id, current: { id, map, memo: {} }, settledAt: g.time });
      if (REGIONS[id].gen === 'wild') this.outside = id;
      g.dungeon = map;
      g.gates = (map.exits ?? []).map((e) => at(e, { to: e.to }));
      g.monsters = { active: [], rooms: [] };
      g.enemyList = [];
      p.dest = p.target = p.loot = p.act = p.visit = null;
      p.place(spot.x, spot.z);
      this.trips.push(id);
    },
  };
  g.actions = {
    townPortal: () => p.perform('cast', 0.9, 0.1, () => g.zones.enter('town')),
    interact(o) {
      if (o.kind === 'npc' || o.kind === 'rift') opened.push(o.id ?? o.kind);
      else g.zones.enter(o.kind === 'portal' ? g.zones.dungeon.id : o.kind === 'exit' ? g.zones.outside : o.to, 'gate');
    },
  };
  g.zones.enter(from);
  g.zones.trips.length = 0;
  g.guide = new Guide(g);
  const wake = () => { const w = g.zones.current.map.waypoint; if (w && Math.hypot(toWorld(w.x) - p.x, toWorld(w.z) - p.z) < 7) g.waypoints.open.add(g.zones.id); }; // như WaypointStone
  const run = (seconds, until = () => false) => { for (const end = g.time + seconds; g.time < end && !until();) { g.time += DT; p.update(DT); wake(); g.guide.update(DT); g.input.pressed.clear(); } return until(); };
  const foe = (type, x, z, more) => { const m = { type, x, z, r: 0.4, alive: true, room: {}, hp: 1, ...more }; g.monsters.active.push(m); g.enemyList.push(m); return m; };
  return { g, p, run, foe, guide: g.guide };
}
const job = (more) => ({ id: 1, npc: 'smith', kind: 'kill', type: null, goal: 3, have: 0, done: false, ...more });
const tale = (region, phase = 'quest', giver = 'seer') => ({ chapter: { giver, aim: { region } }, phase, waits: () => phase !== 'quest', mark: () => null });

test('việc diệt và thu thập chỉ tới vùng gần nhất có loại quái đó, tới nơi thì chỉ con gần nhất', () => {
  const { g, p, foe } = setup();
  assert.equal(nextStop(g, job()).to, 'wild');
  assert.equal(nextStop(g, job({ kind: 'collect', type: 'revenant' })).region, 'frost');
  assert.equal(nextStop(g, job({ type: 'brute' })).region, 'ash');
  g.monsters.active.push({ type: 'brute', alive: true, x: p.x, z: p.z }); // bầy của vùng vừa rời
  assert.equal(nextStop(g, job({ type: 'brute' })).kind, 'gate');
  g.zones.enter('wild');
  foe('hound', p.x + 20, p.z);
  const near = foe('hound', p.x + 9, p.z), dead = foe('hound', p.x + 1, p.z, { alive: false });
  foe('ghoul', p.x + 2, p.z);
  assert.equal(nextStop(g, job({ type: 'hound' })).at, near);
  assert.ok(!dead.alive);
  g.drops.active.push({ x: p.x + 30, z: p.z, mat: { quest: 1 } });
  assert.equal(nextStop(g, job({ kind: 'collect', type: 'hound' })).kind, 'loot');
});

test('bãi vừa dọn sạch: ghé bãi trống lâu nhất chứ không bỏ sang vùng khác', () => {
  const { g } = setup('wild');
  g.monsters.rooms = [{ cx: 5, cz: 5, clearedAt: 9 }, { cx: 60, cz: 60, clearedAt: 4 }, { cx: 9, cz: 50 }];
  assert.deepEqual(nextStop(g, job({ type: 'hound' })).at, { x: toWorld(60), z: toWorld(60) });
});

test('việc xong thì chỉ về đúng người giao; cách thành nhiều vùng thì nên mở cổng', () => {
  const { g } = setup('abbey'), q = job({ done: true, npc: 'seer' }), stop = nextStop(g, q);
  assert.deepEqual([stop.to, stop.region, stop.home], ['ash', 'town', true]);
  assert.match(stopText(g, stop), /\(T\)/);
  g.zones.enter('town');
  assert.equal(nextStop(g, q).at.id, 'seer');
});

test('trụ đã mở chỉ được dùng khi bớt được chặng đường', () => {
  const { g } = setup(), hunt = (region) => job({ kind: 'hunt', camp: { region, cx: 30, cz: 30 } });
  g.waypoints.open.add('wild');
  assert.equal(nextStop(g, hunt('wild')).kind, 'gate');
  g.waypoints.open.add('ash');
  assert.deepEqual([nextStop(g, hunt('abbey')).kind, nextStop(g, hunt('abbey')).to], ['stone', 'ash']);
  g.zones.outside = 'abbey'; // cổng thành đang dẫn thẳng tới đó
  assert.equal(nextStop(g, hunt('abbey')).kind, 'gate');
  g.zones.enter('wild');
  assert.equal(nextStop(g, hunt('frost')).home, false, 'bằng nhau thì cứ đi bộ');
  g.waypoints.open.add('abbey');
  assert.equal(nextStop(g, hunt('frost')).home, true);
  assert.equal(nextStop(g, hunt('swamp')).home, false);
});

test('đi ra xa xuyên vùng còn trụ ngủ thì ghé đánh thức trước, một lần; đường về và Hoang Dã thì thôi', () => {
  const { g, run, guide } = setup('salt'), camp = (region) => job({ kind: 'hunt', camp: { region, cx: 30, cz: 30 } });
  assert.equal(nextStop(g, camp('coral')).kind, 'post');
  assert.match(stopText(g, nextStop(g, camp('coral'))), /Đánh thức trụ.*Rừng Người Chờ/);
  assert.notEqual(nextStop(g, camp('frost')).kind, 'post');
  g.quests.active = [camp('harbor')];
  guide.toggle();
  assert.ok(run(120, () => g.zones.id === 'harbor'), g.toasts.at(-1));
  assert.ok(g.waypoints.open.has('salt'));
  g.zones.enter('wild');
  assert.equal(nextStop(g, camp('swamp')).kind, 'gate');
});

test('tự đi xuyên mọi vùng tới nơi săn, qua cả thành, hang và ba tầng hầm', () => {
  for (const [from, region, trips] of [
    ['town', 'abbey', ['wild', 'swamp', 'ash', 'abbey']], ['town', 'crypt3', ['crypt1', 'crypt2', 'crypt3']], ['crypt2', 'den', ['town', 'wild', 'den']], ['swamp', 'crypt1', ['town', 'crypt1']],
  ]) {
    const { g, p, run, guide } = setup(from), room = mapOf(region).rooms.find((r) => r.kind === 'normal'), camp = { region, cx: room.cx, cz: room.cz };
    g.quests.active = [job({ kind: 'hunt', camp })];
    guide.toggle();
    assert.ok(run(240, () => g.zones.id === region && Math.hypot(p.x - toWorld(camp.cx), p.z - toWorld(camp.cz)) < 4), `${from} tới ${region}: kẹt ở ${g.zones.id}, ${g.toasts.at(-1)}`);
    assert.deepEqual(g.zones.trips, trips);
  }
});

test('trọn vòng: tới bãi nhường tay, dọn xong tìm bầy kế, đủ số thì về đúng người giao', () => {
  const { g, p, run, foe, guide } = setup(), q = job({ type: 'hound', npc: 'merchant' });
  g.quests.active = [q];
  guide.toggle();
  assert.ok(run(60, () => g.zones.id === 'wild'));
  const spots = mapOf('wild').rooms.filter((r) => r.kind === 'normal').slice(0, 2).map((r) => ({ x: toWorld(r.cx), z: toWorld(r.cz) }));
  const pack = spots.map(({ x, z }) => foe('hound', x, z));
  assert.ok(run(90, () => guide.fighting), g.toasts.at(-1));
  const first = pack.find((m) => Math.hypot(m.x - p.x, m.z - p.z) < 13);
  g.input.pressed.add('Space'); // đánh nhau ở bãi không tắt tự đi
  p.lastHit = g.time;
  run(3);
  assert.ok(guide.on && guide.fighting);
  first.alive = false;
  assert.ok(run(90, () => guide.fighting && guide.stop.at !== first && Math.hypot(guide.stop.at.x - p.x, guide.stop.at.z - p.z) < 13));
  for (const m of pack) m.alive = false;
  q.done = true;
  assert.ok(run(60, () => !guide.on), 'về tới người giao');
  assert.deepEqual([g.zones.id, g.opened], ['town', ['merchant']]);
});

test('người chơi điều khiển hoặc bị đánh thì dừng ngay và giữ lệnh vừa ra', () => {
  const orders = {
    click: (g, p) => { p.setDest({ x: p.x + 4, z: p.z }); },
    wasd: (g) => { g.controlMode = 'wasd'; g.input.held.add('KeyD'); },
    dash: (g) => { g.input.pressed.add('Space'); },
    strike: (g, p) => { p.attack(); },
    hurt: (g, p) => { p.lastHit = g.time + DT; },
  };
  for (const name in orders) {
    const { g, p, run, guide } = setup();
    g.quests.active = [job()];
    guide.toggle();
    run(2);
    assert.ok(guide.on && p.dest, name);
    orders[name](g, p);
    const mine = p.dest;
    run(DT * 2);
    assert.equal(guide.on, false, name);
    if (name === 'click') assert.equal(p.dest, mine);
    assert.match(g.toasts.at(-1), /V để đi tiếp/);
  }
});

test('không kẹt: bảng đang mở thì chờ, cổng không mở thì thôi, boss và Khe Nứt dở thì từ chối', () => {
  const { g, p, run, guide } = setup();
  g.quests.active = [job()];
  guide.toggle();
  run(1.5);
  g.ui.hasModal = true;
  const { x } = p;
  run(6);
  assert.ok(guide.on && p.x === x, 'mở bảng thì đứng chờ');
  g.ui.hasModal = false;
  let knocks = 0;
  g.actions.interact = () => { knocks++; };
  run(60);
  assert.ok(!guide.on && knocks > 0 && knocks < 6, `gõ cổng ${knocks} lần rồi thôi`);
  g.activeBoss = {};
  guide.toggle();
  assert.equal(guide.on, false);
  g.activeBoss = null;
  g.zones.id = 'rift';
  g.gates = [{ x: 1, z: 1, to: 'town' }];
  g.rift = { inside: true, run: { done: false } };
  g.quests.active = [job({ done: true })];
  g.time += 2;
  guide.toggle();
  assert.equal(guide.on, false, 'bỏ dở Khe Nứt phải do người chơi quyết');
  g.rift.run.done = true;
  guide.toggle();
  assert.ok(guide.on);
});

test('chọn việc khác lúc đang đi thì đổi hướng, bấm lại việc đó thì dừng; bỏ việc thì về cốt truyện', () => {
  const { g, guide } = setup();
  g.quests.active = [job(), job({ id: 2, kind: 'hunt', camp: { region: 'crypt1', cx: 9, cz: 9 } })];
  guide.toggle(1);
  assert.equal(guide.stop.to, 'wild');
  guide.toggle(2);
  assert.deepEqual([guide.on, guide.stop.to], [true, 'crypt1']);
  guide.toggle(2);
  assert.equal(guide.on, false);
  g.quests.active = [];
  g.story = tale('swamp');
  assert.equal(guide.job, 'story');
  assert.equal(nextStop(g, 'story').region, 'swamp');
});

test('boss của chương: chỉ tới bãi và dừng ngoài vòng; Malgrath đã ngã thì về thành mở hầm mới', () => {
  const { g, p, run, guide } = setup('swamp'), { arena } = mapOf('swamp');
  g.story = tale('swamp');
  guide.toggle();
  assert.equal(guide.stop.kind, 'boss');
  assert.ok(run(120, () => guide.fighting), g.toasts.at(-1));
  assert.ok(Math.hypot(p.x - arena.x, p.z - arena.z) > arena.radius);
  g.zones.enter('crypt3');
  g.story = tale('crypt3');
  g.boss.alive = false;
  assert.deepEqual([nextStop(g, 'story').region, nextStop(g, 'story').home], ['town', true]);
});

test('truyện vừa khép giữa hai nhịp tính: vệt sáng tắt dần, không văng lỗi', () => {
  const { g, p, guide } = setup('swamp'), trail = new GuideTrail({ add() {} });
  g.story = tale('swamp');
  p.lastHit = -9;
  guide.think();
  trail.update(DT, g);
  assert.ok(trail.mesh.visible);
  g.story = { chapter: null, waits: () => false };
  assert.ok(guide.stop && !guide.job);
  trail.update(DT, g);
});
