// Hình của Nữ Chiến Binh: hiệu ứng tự tắt đúng lúc, và mỗi bộ trang phục trỏ tới lưới có thật trong GLB.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Scene } from 'three';
import { quiet } from './hero.js';
import { HuntFx } from '../src/classes/amazon/fx.js';
import amazon from '../src/entities/defs/amazon.js';
import { OUTFITS } from '../src/loot/outfits.js';

const run = (fx, from, to) => { for (let t = from; t < to; t += 1 / 60) fx.update(1 / 60, t); };

test('dấu đất, gió, chim ưng, bù nhìn tắt theo phép; đổi vùng là sạch', () => {
  const fx = new HuntFx(new Scene(), quiet()), flow = { on: true }, at = { x: 0, z: 0, yaw: 0, hp: 9 };
  const start = () => {
    fx.mark(at, { kind: 'wind', radius: 3, color: 1, duration: 9, flow });
    fx.gust(at, { radius: 3, color: 1, duration: 9, flow });
    fx.hawk(at, { color: 1, flow });
    fx.doll(at, flow);
    fx.scatter(0, 1, 0, { count: 5, life: 9, orbit: { target: at, radius: 3, flow } });
  };
  const alive = () => ['marks', 'gusts', 'hawks', 'dolls'].map((k) => fx[k].active.length).join() + ',' + fx.scraps.filter((s) => s.until > fx.uTime.value).length;
  start();
  run(fx, 0, 1);
  assert.equal(alive().slice(0, 7), '1,1,1,1');
  flow.on = false;
  run(fx, 1, 5);
  assert.equal(alive(), '0,0,0,0,0');
  flow.on = true;
  start();
  fx.clear();
  assert.equal(alive(), '0,0,0,0,0');
});

test('nhát giáo phóng ra hết tầm rồi tự thu, trả lại chỗ cho nhát sau', () => {
  const fx = new HuntFx(new Scene(), quiet());
  fx.blade(0, 1, 0, 0, 4, { color: 1, deep: 1, duration: 0.3 });
  const { obj } = fx.solids.active[0];
  let far = 0;
  for (let t = 0; t < 0.4; t += 1 / 60) { fx.update(1 / 60, t); far = Math.max(far, obj.position.z); }
  assert.ok(far > 3 && far <= 4, `${far}`);
  assert.equal(fx.solids.active.length, 0);
});

test('mỗi bộ trang phục có đủ lưới giáp và cung trong GLB, bốn hình khác nhau đều được dùng', () => {
  const file = readFileSync(new URL('../public/models/amazon.glb', import.meta.url));
  const names = new Set(JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12))).nodes.map((n) => n.name));
  for (const id in OUTFITS) {
    const n = amazon.suits[id];
    assert.ok(names.has(`armor${n}`) && names.has(`weapon${n}`) && amazon.blades[n], id);
  }
  assert.equal(new Set(Object.values(amazon.suits)).size, 4);
  for (const bits of Object.values(amazon.bits)) for (const x of bits) assert.ok(names.has(`armorbit_${x}`), x);
  const looks = Object.keys(OUTFITS).map((id) => `${amazon.suits[id]}:${amazon.bits[id] ?? ''}`);
  assert.equal(new Set(looks).size, looks.length, 'hai bộ trang phục cùng một bóng đen');
});

test('tên ghim trên quái đi theo nó, quái chết thì rụng; cắm nhiều quá thì mũi cũ nhường chỗ', () => {
  const fx = new HuntFx(new Scene(), quiet()), m = { x: 0, z: 0, y: 0, yaw: 0, r: 0.5, alive: true };
  const b = fx.stick(m, 1, { life: 3 });
  run(fx, 0, 0.5);
  const near = Math.hypot(b.x, b.z);
  Object.assign(m, { x: 6, z: -2, yaw: 2 });
  run(fx, 0.5, 0.6);
  assert.ok(Math.abs(Math.hypot(b.x - 6, b.z + 2) - near) < 1e-6);
  m.alive = false;
  run(fx, 0.6, 1);
  assert.equal(b.on, false);
  for (let i = 0; i < 200; i++) fx.plant(i, 0, 0, { life: 9, steep: 0.95 });
  assert.ok(fx.bolts.every((o) => !o.on || Number.isFinite(o.dx)), 'tên cắm gần thẳng đứng thành NaN');
  assert.ok(fx.bolts.filter((o) => o.on).length <= 90);
  run(fx, 1, 11);
  assert.equal(fx.bolts.some((o) => o.on), false);
});

test('khối ánh sáng: đủ hình, tự tan đúng hạn hoặc khi `move` bảo thôi, có trần, đổi vùng là sạch', () => {
  const fx = new HuntFx(new Scene(), quiet()), look = { color: 1, deep: 1 };
  for (const g of Object.values(fx.solidGeos)) for (const k of ['position', 'normal']) assert.ok(g.attributes[k].array.every(Number.isFinite), k);
  fx.blade(0, 1, 0, 0, 4, { ...look, duration: 0.3 });
  fx.solid('tree', { ...look, duration: 9, move: (o) => o.t > 0.2 });
  run(fx, 0, 0.1);
  assert.equal(fx.solids.active.length, 2);
  run(fx, 0.1, 0.5);
  assert.equal(fx.solids.active.length, 0);
  for (let i = 0; i < 80; i++) fx.burst(i, 1, 0, 0, look);
  assert.ok(fx.solids.active.length <= 32);
  fx.clear();
  assert.equal(fx.solids.active.length, 0);
});

test('nấm và bong bóng độc mọc theo vệt rồi tan; nhiều vệt chồng nhau vẫn trong trần; lấy đà tắt khi thôi gồng', () => {
  const fx = new HuntFx(new Scene(), quiet()), venom = () => fx.venom(0, 0, { half: 1.15, length: 12, color: 1, duration: 2 });
  venom();
  run(fx, 0, 1);
  assert.ok(fx.shrooms.count > 5 && fx.bubbles.count > 5, `${fx.shrooms.count} nấm, ${fx.bubbles.count} bong bóng`);
  assert.ok(fx.bubbles.instanceMatrix.array.every(Number.isFinite));
  run(fx, 1, 3.5);
  assert.deepEqual([fx.shrooms.count, fx.bubbles.count], [0, 0]);
  for (let i = 0; i < 30; i++) venom();
  run(fx, 3.5, 4.5);
  assert.ok(fx.shrooms.count <= 120 && fx.bubbles.count <= 160);
  fx.clear();
  let on = true;
  const p = { x: 0, z: 0, yaw: 0 };
  fx.coil(p, () => on, { color: 1, deep: 1 });
  fx.scent(p, () => on, { color: 1 });
  run(fx, 5, 5.2);
  assert.deepEqual([fx.solids.active.length, fx.rings.active.length], [1, 1]);
  on = false;
  run(fx, 5.2, 6);
  assert.deepEqual([fx.solids.active.length, fx.rings.active.length], [0, 0]);
});

test('tên và lao thật: đủ hình, bị giữ trong trần, tự tan hoặc nghe `move`, đổi vùng là sạch', () => {
  const fx = new HuntFx(new Scene(), quiet());
  for (const g of [...Object.values(fx.realGeos), fx.sheathGeo]) for (const k of ['position', 'normal']) assert.ok(g.attributes[k].array.every(Number.isFinite), k);
  for (const kind of ['arrow', 'swallow', 'spear']) fx.missile(kind, { color: 1, duration: 0.3 });
  fx.missile('spear', { color: 1, duration: 9, move: (o) => o.t > 0.2 });
  run(fx, 0, 0.1);
  assert.equal(fx.missiles.active.length, 4);
  run(fx, 0.1, 0.5);
  assert.equal(fx.missiles.active.length, 0);
  for (let i = 0; i < 80; i++) fx.missile('arrow', { color: 1 });
  assert.ok(fx.missiles.active.length <= 28);
  fx.clear();
  assert.equal(fx.missiles.active.length, 0);
});

test('rãnh đất nằm lại lâu nhưng có trần, vết sắp tắt nhường chỗ, không làm mờ chiêu khác; đổi vùng là sạch', () => {
  const fx = new HuntFx(new Scene(), quiet());
  for (let i = 0; i < 40; i++) fx.furrow(i, 0, 0, 3, 0.4, { color: 1 });
  assert.equal(fx.scars.active.length, 30);
  assert.ok(!fx.kinds.includes(fx.scars), 'calm.js không được đếm rãnh đất');
  run(fx, 0, 6);
  assert.equal(fx.scars.active.length, 30, 'sáu giây sau vẫn còn');
  run(fx, 6, 8);
  assert.equal(fx.scars.active.length, 0);
  fx.furrow(0, 0, 0, 3, 0.4, { color: 1 });
  fx.clear();
  assert.equal(fx.scars.active.length, 0);
});

test('dấu bám trên quái đi theo nó, gọi lại chỉ gia hạn, quái chết hay hết giờ thì mất, có trần', () => {
  const fx = new HuntFx(new Scene(), quiet()), m = { x: 0, z: 0, r: 0.5, alive: true };
  fx.sign(m, 'claw', { life: 2 });
  fx.sign(m, 'claw', { life: 3 });
  fx.sign(m, 'vine', { life: 9 });
  run(fx, 0, 2.5);
  assert.deepEqual([fx.signMeshes.claw.count, fx.signMeshes.vine.count], [1, 1]);
  m.x = 5;
  run(fx, 2.5, 2.6);
  assert.ok(Math.abs(fx.signMeshes.vine.instanceMatrix.array[12] - 5) < 1e-6);
  run(fx, 2.6, 3.5);
  assert.deepEqual([fx.signMeshes.claw.count, fx.signMeshes.vine.count], [0, 1]);
  m.alive = false;
  run(fx, 3.5, 3.6);
  assert.equal(fx.signs.length, 0);
  for (let i = 0; i < 90; i++) fx.sign({ x: i, z: 0, r: 0.5, alive: true }, 'brand');
  run(fx, 3.6, 3.7);
  assert.ok(fx.signMeshes.brand.count <= 48 && fx.signMeshes.brand.instanceMatrix.array.every(Number.isFinite));
  fx.clear();
  assert.equal(fx.signs.length, 0);
});

test('mũi tên cắm hay rơi xuống đều ngập đầu thép trong đất', () => {
  const fx = new HuntFx(new Scene(), quiet()), fall = fx.drop(0, 0, { size: 1.5, stick: 3, speed: 40 }), stuck = fx.plant(2, 0, 0, { size: 2, life: 3, steep: 0.9 });
  run(fx, 0, 1);
  assert.ok(fall.y < 0.02 && stuck.y < 0.02, `${fall.y} ${stuck.y}`);
});
