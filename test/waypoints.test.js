import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Waypoints } from '../src/rpg/waypoints.js';
import { WaypointStone } from '../src/town/waypoint.js';
import { tripTo } from '../src/ui/worldMap.js';
import { REGIONS } from '../src/world/regions.js';
import { toWorld } from '../src/world/dungeon.js';

const PLACES = ['town', 'wild', 'swamp', 'ash', 'abbey', 'crypt2', 'frost', 'salt', 'harbor', 'coral', 'mill'];

function makeGame(at = 'town') {
  const log = [], g = {
    log, running: true, player: { alive: true }, boss: { alive: true, engaged: false }, zones: { id: at },
    actions: { travel: (...a) => log.push(a), renew: () => log.push('renew') },
    audio: { play() {} }, particles: { emit: () => log.push('hạt') },
    effects: { createAura: () => new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color() } } })) },
    ui: { toast: () => log.push('toast'), waypoints: { open: () => log.push('bảng') } },
  };
  g.waypoints = new Waypoints(g);
  return g;
}
const record = (id, waypoint = { x: 5, z: 6 }) => ({ id, map: { waypoint }, group: new THREE.Group() });

test('danh sách: đủ mười nơi có trụ, chỉ thành mở sẵn', () => {
  const g = makeGame('wild'), list = g.waypoints.list();
  assert.deepEqual(list.map((w) => w.id), PLACES);
  assert.deepEqual(list.filter((w) => w.open).map((w) => w.id), ['town']);
  assert.deepEqual(list.filter((w) => w.here).map((w) => w.id), ['wild']);
  assert.ok(list.every((w) => w.name === REGIONS[w.id].name));
});

test('mở trụ: true đúng một lần, bỏ qua vùng không có trụ và tên lạ', () => {
  const { waypoints: w } = makeGame();
  assert.deepEqual([w.unlock('swamp'), w.unlock('swamp'), w.unlock('town')], [true, false, false]);
  assert.deepEqual([w.unlock('den'), w.unlock('crypt3'), w.unlock('xyz')], [false, false, false]);
  assert.deepEqual([...w.open], ['town', 'swamp']);
});

test('đi: chỉ gọi travel khi được phép, còn lại nói rõ lý do', () => {
  const g = makeGame(), { waypoints: w } = g, denied = (id, why) => { const r = w.travel(id); assert.equal(r.ok, false); assert.match(r.reason, why); };
  denied('swamp', /Chưa mở/);
  denied('den', /Chưa mở/);
  denied('town', /đang ở đây/);
  w.unlock('swamp');
  g.boss.engaged = true;
  denied('swamp', /boss/);
  g.boss.alive = false; // boss đã hạ thì cờ giao chiến cũ không được chặn
  g.player.alive = false;
  denied('swamp', /gục/);
  assert.deepEqual(g.log, []);
  g.player.alive = true;
  assert.deepEqual(w.travel('swamp'), { ok: true });
  assert.deepEqual(g.log, [['swamp', 'waypoint']]);
});

test('hải đồ: chỉ đi được khi đứng cạnh trụ đã thức hoặc trong thành, còn lại nói lý do', () => {
  const g = makeGame('swamp'), { waypoints: w } = g, stone = { x: 5, z: 6 };
  g.zones.current = { map: { waypoint: stone } };
  Object.assign(g.player, { x: toWorld(5) + 1, z: toWorld(6) });
  assert.match(tripTo(g, 'town').reason, /Đứng cạnh trụ/); // trụ này chưa thức
  w.unlock('swamp');
  assert.deepEqual(tripTo(g, 'town'), { ok: true });
  assert.match(tripTo(g, 'swamp').reason, /đang ở đây/);
  assert.match(tripTo(g, 'ash').reason, /Chưa mở.*chạm vào trụ/);
  assert.match(tripTo(g, 'den').reason, /không có trụ/);
  g.player.x += 9;
  assert.match(tripTo(g, 'town').reason, /Đứng cạnh trụ/);
  g.zones.id = 'town';
  assert.deepEqual(tripTo(g, 'swamp'), { ok: true });
  g.boss.engaged = true;
  assert.match(tripTo(g, 'swamp').reason, /boss/);
});

test('trụ đá: chạm lần đầu thì mở và sáng dần, dựng lại thì sáng sẵn; không thêm đèn', () => {
  const g = makeGame('wild'), r = record('wild'), stone = new WaypointStone(g, r), [t] = stone.targets;
  assert.deepEqual([t.x, t.z, t.kind, t.to], [toWorld(5), toWorld(6), 'waypoint', undefined]);
  stone.update(0.1, null);
  assert.equal(stone.power, 0);
  assert.equal(stone.sigil.visible, false);
  const passer = makeGame('wild'), way = new WaypointStone(passer, record('wild'));
  Object.assign(passer, { running: true });
  Object.assign(passer.player, { x: t.x + 20, z: t.z });
  way.update(0.1, null);
  assert.equal(passer.waypoints.open.has('wild'), false);
  passer.player.x = t.x + 6;
  way.update(0.1, null);
  assert.ok(passer.waypoints.open.has('wild'), 'đi ngang thì trụ tự thức');
  assert.ok(!passer.log.includes('bảng'), 'đi ngang thì không bật bảng');
  t.use();
  assert.deepEqual(g.log, ['hạt', 'toast', 'bảng']);
  t.use();
  assert.equal(g.log.filter((l) => l === 'toast').length, 1);
  stone.update(0.1, t);
  assert.ok(stone.power > 0 && stone.power < 1);
  for (let i = 0; i < 60; i++) stone.update(0.1, null);
  assert.ok(stone.power > 0.99 && stone.sigil.visible);
  r.group.traverse((o) => assert.ok(!o.isLight));
  const again = new WaypointStone(g, record('wild'));
  again.update(0, null);
  assert.equal(again.power, 1);
});

test('vùng không có trụ thì không đặt gì; thành dựng trước khi có luật vẫn chạy', () => {
  const g = makeGame(), r = record('den', null), none = new WaypointStone(g, r);
  none.update(0.1, null);
  assert.deepEqual([none.targets, r.group.children], [[], []]);
  delete g.waypoints;
  new WaypointStone(g, record('town')).update(0, null);
});

test('từ ngoài xuống tầng 2 thì mở hầm mới nếu cần, giữa các tầng thì không', () => {
  const go = (from) => { const g = makeGame(from); g.waypoints.unlock('crypt2'); g.waypoints.travel('crypt2'); return g.log; };
  assert.deepEqual(go('town'), ['renew', ['crypt2', 'waypoint']]);
  assert.deepEqual(go('crypt1'), [['crypt2', 'waypoint']]);
});
