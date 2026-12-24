import test from 'node:test';
import assert from 'node:assert/strict';
import { toWorld } from '../src/world/dungeon.js';
import { REGIONS } from '../src/world/regions.js';
import { Minimap, goalsOf, waysOf } from '../src/ui/minimap.js';

// Trang giả: canvas chỉ đếm lệnh vẽ và nhớ chữ đã viết.
class Node {
  constructor() {
    this.clientWidth = 1600;
    this.clientHeight = 900;
    this.calls = {};
    this.texts = [];
    this.children = [];
    this.style = { setProperty() {} };
    this.classes = new Set();
    this.classList = { toggle: (c, on) => (on ? this.classes.add(c) : this.classes.delete(c)) };
    this.pen = new Proxy({}, { get: (o, key) => o[key] ?? ((...a) => { this.calls[key] = (this.calls[key] ?? 0) + 1; if (key === 'fillText') this.texts.push(a[0]); }), set: (o, key, v) => { o[key] = v; return true; } });
  }

  append(...n) { this.children.push(...n); }
  prepend(...n) { this.children.unshift(...n); }
  getContext() { return this.pen; }
}
globalThis.document = { createElement: () => new Node(), documentElement: {} };
globalThis.getComputedStyle = () => ({ fontSize: '16px' });
globalThis.Path2D = class {};

const SIZE = 48;
const site = (kind, x, z, more) => ({ kind, x: toWorld(x), z: toWorld(z), ...more });
function region(id) {
  const cells = new Uint8Array(SIZE * SIZE);
  for (let x = 2; x < SIZE - 2; x++) cells[20 * SIZE + x] = 1; // hành lang dài để có chỗ chưa khám phá
  const gates = REGIONS[id].links.map((to, i) => site('gate', i ? 40 + i : 5, 20, { to, name: to }));
  return { id, memo: {}, map: { region: id, shrines: [{ x: 10, z: 20 }], chest: { x: 40, z: 20 }, size: SIZE, cells, wild: REGIONS[id].gen === 'wild' }, site: { gates, targets: [...gates, site('waypoint', 8, 20)] }, monsters: { rooms: [{ level: 1 }, { level: 3.2 }] } };
}
function setup(id = 'wild') {
  const g = { player: { x: toWorld(6), z: toWorld(20), yaw: 0 }, quests: { active: [] }, events: { current: null }, monsters: { active: [] }, drops: { active: [] }, bots: [] };
  Object.defineProperty(g, 'gates', { get: () => g.zones.current.site.gates });
  g.enter = (r) => { g.dungeon = r.map; g.zones = { id: r.id, name: REGIONS[r.id].slot, current: r, inTown: false, bossHere: false }; return r; };
  const first = g.enter(region(id)), root = new Node(), m = new Minimap(g, root);
  m.resize(1);
  return { g, m, root, first, step: () => m.update(0.05) };
}
const hunt = (camp) => ({ kind: 'hunt', done: false, camp, target: { x: 1, z: 2 } });

test('mốc ở vùng khác trỏ vào lối đi đúng hướng, từ ngoài trời, hang và hầm', () => {
  const lead = (id, region_) => { const { g } = setup(id); g.quests.active = [hunt({ region: region_, cx: 3, cz: 3 })]; return goalsOf(g, waysOf(g)).map((o) => o.at.to); };
  assert.deepEqual(lead('wild', 'ash'), ['swamp']);
  assert.deepEqual(lead('abbey', 'wild'), ['ash']);
  assert.deepEqual(lead('den', 'abbey'), ['wild']);
  assert.deepEqual(lead('crypt3', 'swamp'), ['crypt2']);
});

test('trong thành mốc trỏ cổng ra ngoài, tên lối ra theo vùng cổng thật sự dẫn tới', () => {
  const g = { gates: [], town: { portal: { x: 1, z: 1 }, exit: { x: 9, z: 9 } }, zones: { id: 'town', inTown: true, dungeon: { id: 'crypt2' }, outside: 'swamp' }, quests: { active: [hunt({ region: 'abbey' })] } };
  const ways = waysOf(g);
  assert.deepEqual(ways.map((o) => o.name), [REGIONS.crypt2.name, REGIONS.swamp.name]);
  assert.equal(goalsOf(g, ways)[0].at.x, 9);
});

test('mốc trong vùng: con mồi tại chỗ, việc xong và Bầy Tràn không có mốc', () => {
  const { g } = setup();
  g.quests.active = [hunt({ region: 'wild' }), { ...hunt({ region: 'wild' }), done: true }, { kind: 'kill' }];
  g.events.current = { kind: 'horde', x: 0, z: 0 };
  assert.deepEqual(goalsOf(g, waysOf(g)).map((o) => o.at), [{ x: 1, z: 2 }]);
  g.events.current = { kind: 'chest', x: 7, z: 7 };
  assert.equal(goalsOf(g, waysOf(g))[1].at, g.events.current);
});

test('phần khám phá còn nguyên khi quay lại, kể cả đổi vùng lúc bản đồ đang mở', () => {
  const { g, m, first, step } = setup();
  m.toggle();
  step();
  const { seen, explored } = m, count = seen.reduce((a, b) => a + b, 0);
  assert.ok(count > 0);
  g.enter(region('swamp'));
  g.player.x = toWorld(40);
  step();
  assert.notEqual(m.seen, seen);
  assert.equal(m.seen[20 * SIZE + 6], 0);
  const swamp = m.land;
  g.enter(first);
  g.player.x = toWorld(6);
  step();
  assert.equal(m.seen, seen);
  assert.equal(m.explored, explored);
  assert.equal(m.seen.reduce((a, b) => a + b, 0), count);
  assert.notEqual(m.land, swamp);
  assert.ok(m.land.pen.fillRect && m.land.calls.fillRect >= count, 'địa hình phải được dựng lại từ phần đã khám phá');
});

test('lối ra, trụ, bàn thờ, rương chỉ hiện khi đã khám phá', () => {
  const { g, m, step } = setup();
  step();
  const kinds = () => m.marks(waysOf(g)).map((o) => o.glyph + (o.name && `:${o.name}`));
  assert.deepEqual(kinds(), ['waypoint', 'shrine', `way:${REGIONS.town.name}`]);
  g.player.x = toWorld(38);
  step();
  assert.ok(kinds().includes('coffer') && kinds().includes(`way:${REGIONS.swamp.name}`));
});

test('bàn thờ và rương đã dùng thì mờ đi, dùng lại được hoặc sang vòng mới thì sáng lại', () => {
  const { g, m, first, step } = setup(), color = (glyph) => m.marks(waysOf(g)).find((o) => o.glyph === glyph).color;
  g.time = 10;
  step();
  g.player.x = toWorld(38);
  step();
  const lit = [color('shrine'), color('coffer')];
  first.memo = { shrines: { 0: 130 }, coffer: true };
  assert.equal(color('shrine'), color('coffer'));
  assert.ok(!lit.includes(color('shrine')));
  g.time = 131;
  assert.equal(color('shrine'), lit[0]);
  first.memo = {};
  assert.deepEqual([color('shrine'), color('coffer')], lit);
});

test('đứng yên thì không vẽ lại; quái động đậy, bước đi hay mở lại thì vẽ', () => {
  const { g, m, root, step } = setup(), { calls } = m.wideCanvas;
  step();
  assert.equal(calls.clearRect, undefined, 'đang tắt thì không vẽ');
  m.toggle();
  assert.ok(root.children[0].classes.has('on'));
  step();
  step();
  assert.equal(calls.clearRect, 1);
  g.monsters.active.push({ alive: true, x: toWorld(7), z: toWorld(20) });
  step();
  assert.equal(calls.clearRect, 2);
  g.player.x += 1;
  step();
  assert.equal(calls.clearRect, 3);
  const small = m.canvas.calls.fillRect;
  step();
  assert.equal(m.canvas.calls.fillRect, small, 'bản góc đang ẩn thì không vẽ');
  m.toggle();
  step();
  assert.ok(m.canvas.calls.fillRect > small);
  assert.equal(calls.clearRect, 3);
});
