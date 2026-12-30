// Phần nhìn dùng chung của nhân vật: vải không dựng thành ván, trúng đòn đúng hướng, lấy đà đúng lớp.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferAttribute, BufferGeometry, Group, Object3D, Quaternion, Scene, Vector3 } from 'three';
import { Cloth } from '../src/entities/cloth.js';
import { SkinnedRig } from '../src/entities/skinnedRig.js';
import { Combat } from '../src/combat/combat.js';
import { byPiece, takes } from '../src/entities/dyeMask.js';
import { Effects } from '../src/fx/effects.js';

const bone = (name, parent, x, y, z) => { const o = new Object3D(); o.name = name; o.position.set(x, y, z); parent.add(o); return o; };
/** Thân đứng tối giản có áo choàng ba sợi, mỗi sợi ba khúc 0,36 m. */
function body() {
  const group = new Group(), root = bone('root', group, 0, 0, 0), hips = bone('hips', root, 0, 0.96, 0), spine = bone('spine', hips, 0, 0.12, 0), chest = bone('chest', spine, 0, 0.17, 0);
  bone('head', bone('neck', chest, 0, 0.25, 0), 0, 0.1, 0);
  for (const s of ['R', 'L']) bone(`foot_${s}`, bone(`shin_${s}`, bone(`thigh_${s}`, hips, s === 'R' ? 0.1 : -0.1, 0, 0), 0, -0.43, 0), 0, -0.41, 0);
  const capes = [-0.17, 0, 0.17].map((x, i) => {
    const a = bone(`cape${i}_0`, chest, x, 0.19, -0.17);
    a.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(0, -1, -0.2).normalize());
    const b = bone(`cape${i}_1`, a, 0, 0.36, 0);
    return [a, b, bone(`cape${i}_2`, b, 0, 0.36, 0)];
  });
  return { group, root, chest, capes };
}

test('áo choàng: gập người và xoay gắt thì gấu vẫn rủ, sợi cạnh nhau không rời, không ra số lạ', () => {
  const { group, chest, capes } = body(), cloth = new Cloth(group, 1, ['cape']), up = new Vector3(0, 1, 0), q = new Quaternion();
  for (let i = 0; i < 90; i++) {
    chest.rotation.x = 1.3 * Math.sin(Math.min(1, i / 8) * Math.PI / 2); // bổ xuống trong 0,13 giây
    group.rotation.y = i * 0.12;
    group.position.x = i * 0.12;
    group.updateMatrixWorld(true);
    cloth.update(1 / 60, group);
    group.updateMatrixWorld(true);
    for (const c of capes) {
      const hem = up.clone().applyQuaternion(c[2].getWorldQuaternion(q));
      assert.ok(Number.isFinite(hem.y) && hem.y < -0.3, `khung ${i}: gấu chĩa ${hem.y.toFixed(2)}`);
    }
    for (const [a, b] of [[0, 1], [1, 2]]) assert.ok(cloth.chains[a].tip[2].distanceTo(cloth.chains[b].tip[2]) < 0.45, `khung ${i}: vải bị xé`);
  }
});

test('trúng đòn: ngả theo hướng đẩy dù đang quay mặt đi đâu, tự thẳng lại, không đổi chỗ đứng; đòn cuối thì trượt', () => {
  for (const yaw of [0, 1.2, -2.5]) {
    const { group, root, chest } = body(), names = ['spine', 'chest', 'head'];
    const still = Object.assign(Object.create(SkinnedRig.prototype), {
      group, root, def: { height: 2 }, time: 0, phase: 0, hurt: 1, glow: 1, fade: 0.1, current: 'idle', clips: { idle: 'idle', dead: 'idle' },
      actions: Object.fromEntries(['idle', 'hurt'].map((k) => [k, { weight: 0, time: 0, getClip: () => ({ duration: 1 }), setEffectiveWeight() {} }])), mixer: { update() {} }, cloth: { update() {} }, cloths: [],
      uFlash: { value: 0 }, uBlow: { value: new Vector3() }, material: { userData: { mark: { value: 1 }, edge: { value: new Vector3() } } },
      jolt: { x: 0, z: 0, at: 0, speed: 0, age: 9, slide: 0, soft: 1 }, spines: names.map((n) => ({ o: group.getObjectByName(n), q: new Quaternion(), share: 0.5 })),
    });
    group.rotation.y = yaw;
    group.updateMatrixWorld(true);
    const neck = group.getObjectByName('neck'), at = () => { group.updateMatrixWorld(true); return neck.getWorldPosition(new Vector3()); }, from = at();
    still.flash(0.5, 3, 0);
    for (let i = 0; i < 4; i++) still.update(1 / 60, { state: 'idle' });
    const pushed = at().sub(from);
    assert.ok(pushed.x > 0.08 && Math.abs(pushed.z) < pushed.x * 0.4, `yaw ${yaw}: ${pushed.toArray()}`);
    for (let i = 0; i < 60; i++) still.update(1 / 60, { state: 'idle' });
    assert.ok(at().distanceTo(from) < 1e-3, 'không trở lại dáng cũ');
    assert.ok(chest.quaternion.angleTo(new Quaternion()) < 1e-3 && root.position.length() === 0);
    still.flash(0.5, 0, 1);
    for (let i = 0; i < 60; i++) still.update(1 / 60, { state: 'dead', t: 0.5 });
    const slid = at().sub(from);
    assert.ok(slid.z > 0.3 && slid.z < 0.7 && Math.abs(slid.x) < 0.05, `${slid.toArray()}`);
  }
});

test('lấy đà: năm lớp năm kiểu, chọn theo người tung; ai lạ thì về kiểu rune; đè được bằng `style`', () => {
  const fx = new Effects(new Scene(), { emit() {} }), style = (target, more) => { fx.charge({ x: 1, z: 2, ...target }, { duration: 0.2, ...more }); const s = fx.charges.active.at(-1).u.uStyle.value; fx.clear(); return s; };
  const ids = ['necromancer', 'barbarian', 'sorceress', 'paladin', 'amazon'];
  assert.deepEqual(ids.map((rig) => style({ cls: { rig } })), [0, 1, 2, 3, 4]);
  assert.deepEqual([style({ def: { type: 'paladin' } }), style({}), style({ def: { type: 'ghoul' } }), style({}, { style: 'amazon' })], [3, 0, 0, 4]);
  const lean = (more) => { fx.charge({ x: 0, z: 0, cls: { rig: 'paladin' } }, more); const o = fx.charges.active.at(-1), seen = o && [o.style, o.mark.visible, o.motes.visible, o.r]; fx.clear(); return seen; };
  assert.deepEqual([lean({ style: 'none' }), lean({ style: 'small' }), lean({ style: 'tip' }), lean({})], [undefined, [3, true, false, 1.5], [3, false, false, 3], [3, true, true, 3]]);
});

test('vùng báo đòn: quái thường vẽ nhẹ và chia nhau lòng khi chồng; tinh anh và đòn không chủ cũng thế, riêng boss đậm hơn một bậc', () => {
  const fx = new Effects(new Scene(), { emit() {} }), shape = { type: 'line', x: 0, z: 0, yaw: 0, length: 5, width: 1 };
  const combat = Object.assign(Object.create(Combat.prototype), { game: { time: 0, effects: fx, audio: { play() {} } }, strikes: [], tasks: [] });
  for (const owner of [{ elite: false }, { elite: false }, { elite: true }, { boss: true }, null]) combat.strike(shape, 1, 5, owner);
  fx.thinTells();
  assert.deepEqual(fx.tells.active.map((o) => o.u.uMinor.value), [1, 1, 1, 0, 1]);
  assert.deepEqual(fx.tells.active.map((o) => o.u.uFill.value), [0.2, 0.2, 0.2, 5 ** -0.7, 0.2]);
});

test('nhuộm: ăn theo cả mảnh vải; xương, thép, da thuộc, chỗ phát sáng thì không; vải sáng xếp hạng riêng', () => {
  // Hai tam giác liền nhau có độ nhám chênh nhiều vẫn là một tấm vải; tam giác rời bên cạnh là xương.
  const g = new BufferGeometry(), n = 4, px = (f) => Uint8ClampedArray.from({ length: n * n * 4 }, (_, i) => f(Math.floor(i / 4) % n)[i % 4]);
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 5, 0, 0, 6, 0, 0, 5, 1, 0]), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0.1, 0.4, 0.8].flatMap((u) => [u, 0, u, 0, u, 0])), 2));
  g.setIndex([...Array(9).keys()]);
  const of = byPiece(g, px((x) => (x < 2 ? [30, 40, 110, 255] : [150, 130, 100, 255])), px((x) => [255, [235, 165, 0, 130][x], 0, 255]), px(() => [0, 0, 0, 255]), n, takes);
  assert.deepEqual([0, 1, 4, 5, 6, 8].map(of), [1, 1, 1, 1, 0, 0]);
  const cloth = takes(0.02, 0.05, 0.17, 0.77, 0, 0), ivory = takes(0.19, 0.165, 0.12, 0.8, 0, 0);
  assert.deepEqual([cloth, ivory, takes(0.07, 0.04, 0.02, 0.65, 0, 0), takes(0.2, 0.2, 0.2, 0.8, 0.45, 0), takes(0.02, 0.05, 0.17, 0.77, 0, 0.5)], [1, 0.5, 0, 0, 0]);
  assert.deepEqual([takes(0.005, 0.02, 0.13, 0.4, 0, 0), takes(0.25, 0.5, 0.63, 0.15, 0, 0)], [1, 0]); // men khiên ăn, băng thì không
});
