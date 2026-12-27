// BUG-001: sang vòng mới khi mũi tên của Amazon còn bay. Người chơi, vùng, đạn và HuntFx thật.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene, Matrix4, Vector3 } from 'three';
import { hero, quiet } from './hero.js';
import { DT } from './world.js';
import { HuntFx } from '../src/classes/amazon/fx.js';
import { Projectiles } from '../src/combat/projectiles.js';
import { Zones } from '../src/world/zones.js';

const noop = () => {};

function archer() {
  const { g, p, tick } = hero([], [], {}, [], 'amazon'), pack = { active: [], load: noop, hide: noop, dismiss: noop };
  Object.assign(g, { scene: new Scene(), bots: [], boss: { alive: false, load: noop, rig: { group: new Object3D() } }, events: { clear: noop } });
  Object.assign(g.minions, { hide: noop, regroup: noop });
  g.projectiles = new Projectiles(g);
  const fx = (g.huntFx = new HuntFx(g.scene, quiet())), arrows = g.projectiles.pool.active;
  g.zones = new Zones(g, 7);
  g.zones.arm({ dungeon: pack, wild: pack });
  g.zones.enter('wild');
  const frame = () => { tick(DT); g.projectiles.update(DT); fx.update(DT, g.time); };
  // Đòn thường thật: lấy đà xong mới có tên, rồi bay thêm hai khung.
  const shoot = () => {
    p.attack();
    for (let i = 0; i < 60 && !arrows.length; i++) frame();
    assert.equal(arrows.length, 1, 'phải có đúng một mũi tên đang bay');
    frame(); frame();
    return arrows[0];
  };
  return { g, fx, arrows, frame, shoot };
}

test('AC-10: sang vòng mới lúc tên còn bay thì đổi vùng không lỗi, tên bắn ở vùng mới vẫn hiện và bay theo đạn', () => {
  const { g, fx, arrows, frame, shoot } = archer();
  shoot();
  assert.doesNotThrow(() => { g.zones.newDungeon(); g.zones.enter('crypt1'); });
  const shot = shoot(), from = { x: shot.x, z: shot.z }, at = new Matrix4(), seen = new Vector3();
  frame();
  assert.ok(arrows[0] === shot && Math.hypot(shot.x - from.x, shot.z - from.z) > 0.3, 'tên phải đang bay');
  assert.deepEqual([fx.bodies.arrow.count, fx.ribbon.visible], [1, true]);
  fx.bodies.arrow.getMatrixAt(0, at);
  seen.setFromMatrixPosition(at);
  assert.ok(Math.hypot(seen.x - shot.x, seen.z - shot.z) < 1e-3, 'hình phải nằm đúng chỗ viên đạn');
});

test('AC-10: sang vòng mới là hết ngay cả hiệu ứng Amazon lẫn mũi tên đang bay', () => {
  const { g, fx, arrows, shoot } = archer();
  shoot();
  fx.beam(1, 1);
  fx.ring({ x: 0, z: 0 }, { radius: 3 });
  fx.venom(0, 0, {});
  fx.wing({ x: 0, z: 0, yaw: 0, alive: true });
  const count = () => ({ wings: fx.wings.active.length, rings: fx.rings.active.length, pools: fx.pools.active.length, bolts: fx.bolts.filter((b) => b.on).length, streaks: fx.streaks.filter((s) => s.until > g.time).length, arrows: arrows.length });
  assert.deepEqual(count(), { wings: 1, rings: 1, pools: 1, bolts: 1, streaks: 1, arrows: 1 });
  g.zones.newDungeon();
  // Đạn còn sống sẽ kéo theo hình đã trả về, tới lúc hình đó thuộc về mũi tên khác.
  assert.deepEqual(count(), { wings: 0, rings: 0, pools: 0, bolts: 0, streaks: 0, arrows: 0 });
});
