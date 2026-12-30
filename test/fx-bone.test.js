import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Particles } from '../src/fx/particles.js';
import { BoneFx } from '../src/fx/boneFx.js';
import { DT, near } from './world.js';

function stage() {
  const scene = new THREE.Scene(), particles = new Particles(scene), fx = new BoneFx(scene, particles);
  const s = { scene, particles, fx, time: 0, live: () => fx.kinds.reduce((n, k) => n + k.active.length, 0) };
  s.run = (seconds) => {
    for (const end = s.time + seconds; s.time < end - 1e-9;) { s.time += DT; fx.update(DT, s.time); particles.update(s.time); }
  };
  return s;
}

function assertFinite({ scene, particles }) {
  assert.ok(particles.data.every(Number.isFinite), 'hạt có NaN');
  scene.traverse((o) => {
    assert.ok([...o.position, ...o.scale, o.quaternion.x, o.quaternion.y, o.quaternion.z, o.quaternion.w].every(Number.isFinite), 'vật thể có NaN');
    for (const { value: v } of Object.values(o.material?.userData.u ?? o.material?.uniforms ?? {})) {
      const nums = typeof v === 'number' ? [v] : v?.isColor || v?.isVector2 || v?.isVector3 ? v.toArray() : [];
      assert.ok(nums.every(Number.isFinite), 'uniform có NaN');
    }
  });
}

// Lượt dùng nặng nhất: Đạo Quân 8 mồ, hai hồn, thương vỡ ba mảnh rồi bay ngược.
function fire(fx, hero, foe) {
  for (let i = 0; i < 5; i++) fx.spear(0, 0, i, { length: 4 + i * 2, width: 1.4, duration: 0.3 });
  fx.cage(1, 2); fx.spirit(hero, foe); fx.spirit(hero, hero); fx.cyclone(hero, { duration: 2 });
  for (let i = 0; i < 8; i++) fx.grave(i, 1);
  fx.curse(0, 0); fx.curse(3, 0, { radius: 7, color: 0x40a0ff }); fx.hex(1, 1, { radius: 7 }); fx.wither(2, 2);
  return 5 + 1 + 2 + 1 + 8 + 2 + 2;
}

test('mọi hiệu ứng xương chạy hết vòng đời, về pool, không NaN, không phình scene', () => {
  const s = stage(), born = s.scene.children.length, hero = { x: 0, z: 0 }, foe = { x: 6, z: 3 };
  for (let round = 0; round < 3; round++) {
    const n = fire(s.fx, hero, foe);
    assert.equal(s.live(), n);
    s.fx.update(0, s.time); // tạm dừng: dt = 0
    s.run(0.2);
    foe.x += 2; hero.z -= 1;
    assertFinite(s);
    s.run(4);
    assert.equal(s.live(), 0);
    assertFinite(s);
  }
  assert.equal(s.scene.children.length, born, 'phải dùng lại vật thể trong pool');
  assert.ok(s.fx.kinds.every((k) => k.free.every((o) => !o.obj.visible)));
  s.scene.traverse((o) => assert.ok(!o.isLight, 'không được tạo đèn'));
});

test('clear() giữa chừng ẩn sạch và bỏ tham chiếu', () => {
  const s = stage(), hero = { x: 0, z: 0 };
  fire(s.fx, hero, { x: 5, z: 5 });
  s.run(0.1);
  s.fx.clear();
  assert.equal(s.live(), 0);
  for (const k of s.fx.kinds) for (const o of k.free) {
    assert.ok(!o.obj.visible);
    assert.ok(!o.target && !o.to && !o.valid);
  }
  s.run(0.1);
  fire(s.fx, hero, { x: 5, z: 5 });
  s.run(4);
  assert.equal(s.live(), 0);
});

test('lốc xương bám người và tắt trong 0,3 giây khi valid() sai, kể cả thời lượng vô hạn', () => {
  const s = stage(), hero = { x: 0, z: 0 };
  let on = true;
  s.fx.cyclone(hero, { radius: 5, duration: Infinity, valid: () => on });
  const [o] = s.fx.cyclones.active;
  hero.x = 7;
  s.run(3);
  assert.equal(o.obj.position.x, 7);
  assertFinite(s);
  on = false;
  s.run(0.3);
  assert.equal(s.live(), 0);
});

test('hình khớp tầm chiêu: thương dừng ở đúng chiều dài, hồn tới đúng mục tiêu đang chạy, vòng đúng bán kính', () => {
  const s = stage(), { fx } = s, foe = { x: 0, z: 8 };
  fx.spear(2, 1, Math.PI / 2, { length: 13, width: 1.4, duration: 0.4 });
  fx.spirit({ x: 0, z: 0 }, foe, { duration: 0.4 });
  fx.cage(0, 0, { radius: 3.2 });
  fx.curse(0, 0, { radius: 5 });
  const [spear] = fx.spears.active, [ghost] = fx.spirits.active, [cage] = fx.cages.active, [curse] = fx.curses.active;
  s.run(0.2);
  foe.x = 4;
  s.run(0.25);
  s.scene.updateMatrixWorld(true);
  const tip = spear.body.getWorldPosition(new THREE.Vector3());
  near(tip.x, 15); near(tip.z, 1);
  near(ghost.obj.position.x, 4); near(ghost.obj.position.z, 8);
  near(cage.ru.uR.value, 3.2);
  // Shader đặt biên ở r = 1 nên cỡ decal chia uExt phải ra đúng bán kính.
  near(cage.mesh.scale.x / cage.u.uExt.value.x, 3.2);
  near(curse.obj.scale.x / curse.u.uExt.value.x, 5);
  near(spear.path.mesh.scale.x - spear.path.u.uExt.value.x, 0);
});

test('hồn vẫn bay tới chỗ xác khi mục tiêu chết giữa đường', () => {
  const s = stage(), foe = { x: 6, z: 2, alive: true };
  s.fx.spirit({ x: 0, z: 0 }, foe, { duration: 0.6 });
  const [o] = s.fx.spirits.active;
  s.run(0.3);
  foe.alive = false;
  s.run(0.25);
  assert.equal(s.live(), 1);
  s.run(0.1);
  near(o.obj.position.x, 6); near(o.obj.position.z, 2);
  s.run(0.3);
  assert.equal(s.live(), 0);
});

test('lốc 13 giây tắt theo valid() ở giây thứ 8, không chờ hết duration', () => {
  const s = stage();
  s.fx.cyclone({ x: 0, z: 0 }, { duration: 13, valid: () => s.time < 8 });
  s.run(7.9);
  assert.equal(s.live(), 1);
  s.run(0.4);
  assert.equal(s.live(), 0);
});

test('dấu nguyền trên thân: gia hạn chứ không nhân đôi, rụng khi hết hạn, quái chết hoặc clear()', () => {
  const s = stage(), { mesh, list } = s.fx.brands.amplify, a = { x: 1, z: 2, r: 0.5, alive: true }, b = { x: 3, z: 0, r: 0.9, alive: true };
  let on = true;
  s.fx.brand('amplify', a, () => false);
  s.fx.brand('amplify', a, () => on); // yểm lại
  s.fx.brand('amplify', b, () => on);
  a.x = 5;
  s.run(0.5);
  assert.deepEqual([list.length, mesh.count, mesh.visible], [2, 2, true]);
  near(mesh.instanceMatrix.array[12], 5); // bám theo quái
  assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
  b.alive = false;
  s.run(0.3);
  assert.deepEqual(list.map((o) => o.m), [a]);
  on = false;
  s.run(0.3);
  assert.deepEqual([list.length, mesh.visible], [0, false]);
  s.fx.brand('decrepify', a, () => true);
  s.run(0.1);
  s.fx.clear();
  assert.deepEqual([s.fx.brands.decrepify.list.length, s.fx.brands.decrepify.mesh.visible], [0, false]);
});

test('Đổi Hồn: dải hồn nối đúng hai chỗ rồi về pool', () => {
  const s = stage();
  s.fx.trade({ x: 0, z: 0 }, { x: 0, z: 8 }, { duration: 0.5 });
  const [{ u }] = s.fx.trades.active;
  near(u.uFrom.value.z, 0); near(u.uTo.value.z, 8);
  s.run(0.55);
  assert.equal(s.live(), 0);
});

test('dấu đất của các chiêu gọi và bia mộ hiện rồi về pool, không NaN', () => {
  const s = stage();
  for (const kind of ['graves', 'wick', 'rift']) s.fx.mark(kind, 1, 2, 0.5);
  s.fx.gather(0, 0);
  s.fx.grave(0, 0, { stone: true });
  s.run(1.5);
  assert.equal(s.live(), 5); // bia đứng lâu hơn hai cánh tay
  assertFinite(s);
  s.run(2);
  assert.equal(s.live(), 0);
});
