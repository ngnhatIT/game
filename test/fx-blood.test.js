import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BloodFx } from '../src/fx/bloodFx.js';
import { CorpseView } from '../src/fx/corpseView.js';
import { Particles } from '../src/fx/particles.js';

const DT = 1 / 60;
function stage() {
  const scene = new THREE.Scene(), particles = new Particles(scene), fx = new BloodFx(scene, particles);
  const s = { scene, particles, fx, time: 0, born: scene.children.length };
  s.live = () => fx.kinds.reduce((n, k) => n + k.active.length, 0);
  s.shown = () => scene.children.filter((o) => o !== particles.points && o.visible).length;
  s.run = (seconds) => { for (const end = s.time + seconds; s.time < end;) { s.time += DT; fx.update(DT, s.time); particles.update(s.time); } };
  return s;
}
const finite = (scene) => scene.traverse((o) => {
  o.updateMatrix();
  assert.ok(o.matrix.elements.every(Number.isFinite), 'ma trận có NaN');
  for (const u of Object.values(o.material?.uniforms ?? {})) if (typeof u.value === 'number') assert.ok(Number.isFinite(u.value));
  for (const a of Object.values(o.geometry?.attributes ?? {})) assert.ok(a.isInterleavedBufferAttribute || a.array.every(Number.isFinite), 'hình học có NaN');
});

test('hiệu ứng máu: hết vòng đời về pool, không NaN, không phình scene, clear sạch', () => {
  const s = stage(), { fx } = s, me = { x: 3, z: 2 };
  // Nổ chuỗi 5 xác và hai sóng: vừa mức tạo sẵn nên không được sinh thêm vật thể.
  const fire = () => {
    for (let i = 0; i < 5; i++) { fx.corpseBlast(i, 0, { radius: 3.5 }); fx.rot(i, 0, { radius: 3.5, duration: 3 }); }
    fx.tendrils(0, 0); fx.mist(me); fx.wave(0, 0, 1); fx.wave(0, 0, 1);
  };
  assert.equal(s.shown(), 0);
  fire();
  assert.equal(s.live(), 14);
  fx.update(0, 0); // game đang dừng: dt = 0
  finite(s.scene);
  s.run(0.5);
  finite(s.scene);
  s.run(5);
  assert.equal(s.live(), 0);
  assert.equal(s.shown(), 0);
  assert.ok(s.particles.data.every(Number.isFinite), 'hạt có NaN');
  fire();
  s.run(0.3);
  fx.clear();
  assert.equal(s.live(), 0);
  assert.equal(s.shown(), 0);
  fire();
  assert.equal(s.scene.children.length, s.born, 'phải dùng lại vật thể trong pool');
});

test('sương máu bám theo người, chiêu bị ngắt thì tắt trong 0,3 giây', () => {
  const s = stage(), me = { x: 1, z: 1 };
  let on = true;
  s.fx.mist(me, { duration: 60, valid: () => on });
  me.x = 9; me.z = -4;
  s.run(1);
  const o = s.scene.children.find((c) => c.visible && c !== s.particles.points);
  assert.deepEqual([o.position.x, o.position.z], [9, -4]);
  on = false;
  s.run(0.3);
  assert.equal(s.live(), 0);
});

test('máu của vụ nổ vọt lên, không dính hướng của sóng vừa chạy', () => {
  const s = stage();
  s.fx.wave(0, 0, 1);
  s.run(0.3);
  assert.notEqual(s.fx.p.dir[1], 1);
  s.fx.clear();
  s.fx.corpseBlast(0, 0);
  s.run(0.2);
  assert.deepEqual(s.fx.p.dir, [0, 1, 0]);
});

test('sóng máu bắt đầu ở (x, z), chạy theo yaw tới đúng chiều dài khi hết giờ', () => {
  const s = stage();
  s.fx.wave(2, 3, Math.PI / 2, { width: 6, length: 10, duration: 0.8 });
  const o = s.fx.waves.active[0];
  assert.equal(o.u.uW.value, 6);
  assert.equal(o.u.uFront.value, 0);
  o.obj.updateMatrixWorld();
  const tip = new THREE.Vector3(0, 0, 10).applyMatrix4(o.obj.matrixWorld);
  assert.ok(Math.abs(tip.x - 12) < 1e-6 && Math.abs(tip.z - 3) < 1e-6);
  s.run(0.4);
  assert.ok(Math.abs(o.u.uFront.value - 5) < 0.3);
  s.run(0.42);
  assert.equal(o.u.uFront.value, 10);
});

test('hình xác: đổi thứ tự không đổi hướng, tối đa 40, chìm dần trước `until`', () => {
  const scene = new THREE.Scene(), view = new CorpseView(scene), born = scene.children.length;
  const list = Array.from({ length: 45 }, (_, i) => ({ x: (i % 7) * 2.3, z: i * 1.1 - 9, until: 20 }));
  const { pile } = view, at = (c) => {
    const a = pile.instanceMatrix.array;
    for (let i = 0; i < pile.count; i++) if (Math.abs(a[i * 16 + 12] - c.x) + Math.abs(a[i * 16 + 14] - c.z) < 1e-4) return [...a.slice(i * 16, i * 16 + 16)];
    return null;
  };
  view.update(list, 5);
  assert.equal(pile.count, 40);
  const few = list.slice(0, 10);
  view.update(few, 5);
  const before = few.map(at);
  assert.ok(before.every((m) => m.every(Number.isFinite)));
  assert.ok(new Set(before.map((m) => m[0].toFixed(3))).size > 5, 'các xác phải nằm khác hướng');
  view.update([...few].reverse().slice(0, 9), 5);
  few.slice(1).forEach((c, i) => assert.deepEqual(at(c), before[i + 1]));

  const y = (t) => { view.update(few, t); return at(few[0])[13]; };
  assert.equal(y(18.4), y(5));
  assert.ok(y(19.5) < y(18.9) && y(18.9) < y(18.4));
  view.update([], 5);
  assert.ok(scene.children.every((o) => o.count === 0));
  assert.equal(scene.children.length, born);
});

test('Huyết Quỷ: thân thịt gắn vào xương, che áo và vũ khí, trả lại đủ khi hết hạn hoặc clear()', () => {
  const bones = ['chest', 'head', 'hand_R'].map((name) => Object.assign(new THREE.Bone(), { name })), wanted = { armor: 0 };
  const rig = { skeleton: new THREE.Skeleton(bones), wanted, parts: { body: { visible: true }, armor0: { visible: true }, weapon0: { visible: true } },
    setOutfit(w) { assert.equal(w, wanted); this.parts.armor0.visible = this.parts.weapon0.visible = true; } };
  const s = stage(), me = { x: 0, z: 0, rig }, seen = () => Object.values(rig.parts).map((o) => o.visible), worn = () => bones.map((b) => b.children.length);
  let on = true;
  for (const end of [() => { on = false; s.run(0.5); }, () => s.fx.clear()]) {
    on = true;
    s.fx.fiend(me, { valid: () => on });
    rig.setOutfit(wanted); // thay đồ giữa chừng
    s.run(0.1);
    assert.deepEqual([seen(), worn()], [[true, false, false], [1, 1, 1]]);
    end();
    assert.deepEqual([seen(), worn(), s.live()], [[true, true, true], [0, 0, 0], 0]);
  }
});

test('Sương Máu: người ẩn trong bóng sương, hiện lại đủ đồ khi hết hạn hoặc clear()', () => {
  const wanted = { armor: 0 }, rig = { wanted, parts: { body: { visible: true }, armor0: { visible: true } }, setOutfit(w) { assert.equal(w, wanted); this.parts.armor0.visible = true; } };
  const s = stage(), me = { x: 0, z: 0, rig }, seen = () => Object.values(rig.parts).map((o) => o.visible);
  let on;
  for (const end of [() => { on = false; s.run(0.3); }, () => s.fx.clear()]) {
    on = true;
    s.fx.mist(me, { duration: 60, valid: () => on });
    s.run(0.3);
    assert.deepEqual(seen(), [false, false]);
    end();
    assert.deepEqual([seen(), s.live()], [[true, true], 0]);
  }
});

test('Sương Máu khi đang là Huyết Quỷ: không giấu thân quỷ; hết quỷ giữa chừng thì tan thành sương', () => {
  const rig = { wanted: {}, parts: { body: { visible: true } }, setOutfit() {} }, me = { x: 0, z: 0, rig, demon: {} }, s = stage();
  let on = true;
  s.fx.mist(me, { duration: 60, valid: () => on });
  s.run(0.3);
  assert.equal(rig.parts.body.visible, true);
  me.demon = null;
  s.run(0.1);
  assert.equal(rig.parts.body.visible, false);
  me.demon = {}; // hóa quỷ giữa sương thì hiện lại ngay
  s.run(0.1);
  assert.equal(rig.parts.body.visible, true);
  on = false;
  s.run(0.3);
  assert.equal(s.live(), 0);
});

test('mạch máu Hút Máu nối đúng hai người đang đi và buông tham chiếu khi hết giờ', () => {
  const s = stage(), foe = { x: 4, z: 0 }, me = { x: 0, z: 0 };
  s.fx.vein(foe, me, { duration: 0.5 });
  const [o] = s.fx.veins.active;
  foe.x = 6;
  s.run(0.2);
  assert.deepEqual([o.u.uFrom.value.x, o.u.uTo.value.x], [6, 0]);
  s.run(0.5);
  assert.deepEqual([o.from, o.target, s.live()], [null, null, 0]);
});
