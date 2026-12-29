// CR-002: đồ rơi dưới đất và món bay cạnh vai, dùng lưới thật nạp qua loadProps.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { assertMesh, assertOld, catalog, KINDS, loadMeshes, make, MATS, OLD, table } from './cr-002-kit.js';
// Nạp động: móc nạp trong cr-002-dom.js phải chạy trước mọi mã nguồn của game.
const { CLASSES, hero } = await import('../src/classes/index.js');
const { Familiar } = await import('../src/entities/familiar.js');
const { createDropVisual } = await import('../src/fx/visuals.js');
const { Drops, matDrop } = await import('../src/loot/drops.js');
const { C } = await import('./world.js');

const land = (d) => { for (let t = 0; t < 1; t += 0.05) d.visual.update(t); return d.visual.group; };

test('AC-10: vòng sáng và cột sáng của Huyền Thoại, Thần Thoại thu lại và dịu đi, vẫn hơn đồ Hiếm; ba bậc dưới như cũ', () => {
  const v = createDropVisual(), beam = v.group.getObjectByName('beam'), seal = v.group.getObjectByName('seal');
  const others = [];
  v.group.traverse((o) => { if (o.material?.isShaderMaterial && o !== beam && o !== seal) others.push(o); });
  assert.equal(others.length, 1, 'còn đúng một quầng sáng ngoài cột và vòng');
  const [glow] = others, got = [];
  for (let rarity = 0; rarity < 5; rarity++) {
    v.set('helm', '#ff8000', rarity);
    v.update(1);
    const { uH, uPow } = beam.material.uniforms;
    got.push({ vòng: seal.visible ? seal.scale.x : null, sángVòng: seal.visible ? seal.material.uniforms.uPow?.value ?? 1 : null, quầng: glow.scale.x, cột: uH.value, sángCột: uPow.value });
  }
  assert.deepEqual(got, [
    { vòng: null, sángVòng: null, quầng: 0.6, cột: 1.6, sángCột: 0.35 },
    { vòng: null, sángVòng: null, quầng: 0.85, cột: 3, sángCột: 0.7 },
    { vòng: null, sángVòng: null, quầng: 1.1, cột: 5, sángCột: 1 },
    { vòng: 1.45, sángVòng: 0.7, quầng: 1.2, cột: 6.2, sángCột: 1 },
    { vòng: 2.05, sángVòng: 0.7, quầng: 1.5, cột: 9.5, sángCột: 1.1 },
  ]);
  assert.ok(seal.material.fragmentShader.match(/\buPow\b/g)?.length >= 2, 'shader của vòng phải khai và nhân uPow, đặt số không thì vòng không dịu');
});

test('AC-8: thả đủ 208 món xuống đất, món nào cũng là đúng lưới của món đó', async () => {
  const { artOf, prop } = await loadMeshes(), g = await table(), drops = new Drops(g);
  for (const item of catalog()) {
    const d = drops.spawn(C, C, 0, item);
    assertMesh(land(d), artOf(item), prop, `«${item.name}»`);
    drops.remove(d); // món sau lấy lại đúng hình này từ pool
  }
  assertOld(land(drops.spawn(C, C, 12, null)), 'gold', 'đống vàng lấy lại từ pool');
});

test('AC-7: ngọc và nguyên liệu rơi xuống đất hiện đúng lưới riêng', async () => {
  const { matArt, prop } = await loadMeshes(), drops = new Drops(await table());
  for (const id of [...KINDS.flatMap((k) => [1, 2, 3].map((n) => k + n)), ...MATS]) {
    const d = drops.spawn(C, C, 0, null, matDrop(id, 1));
    assertMesh(land(d), matArt(id), prop, id);
    drops.remove(d);
  }
});

test('AC-15: vật nhiệm vụ, món tên lạ, mã không có lưới và nơi gọi cũ thiếu tham số đều ra hình cũ', async () => {
  const { artOf, prop } = await loadMeshes(), g = await table(), drops = new Drops(g), helm = make('helm', 0);
  const again = () => { const d = drops.spawn(C, C, 0, helm); assertMesh(land(d), artOf(helm), prop, 'mũ quen'); drops.remove(d); };
  again();
  // Vật nhiệm vụ trùng id nguyên liệu vẫn là vật nhiệm vụ.
  for (const relic of [{ id: 'fang', name: 'Răng Xác Sống', color: '#ffe9a8', n: 1, quest: 1 }, { id: 'shard', name: 'Huyết Tinh', color: '#ff9aa4', n: 1, quest: 'moon' }, { id: 'bone', name: 'Xương Thề', color: '#ffffff', n: 1, quest: 2 }]) {
    const d = drops.spawn(C, C, 0, null, relic);
    assertOld(land(d), 'mat', relic.name);
    drops.remove(d);
    again();
  }
  for (const rarity of [0, 3]) {
    const d = drops.spawn(C, C, 0, { ...make('weapon', rarity), name: 'Kiếm Của Người Lạ' });
    assertOld(land(d), rarity ? 'weapon+' : 'weapon', `món tên lạ bậc ${rarity}`);
    drops.remove(d);
    again();
  }
  const v = createDropVisual(), code = artOf(helm);
  for (const key in OLD) {
    if (key.startsWith('tay-')) continue;
    const kind = key.replace('+', '');
    for (const missing of [[], [null], ['khong-co-luoi-nay']]) {
      v.set('helm', '#ffffff', 0, code);
      assertMesh(v.group, code, prop, 'trước đó');
      v.set(kind, '#ffffff', key.endsWith('+') ? 3 : 1, ...missing);
      assertOld(v.group, key, `${key} gọi với ${JSON.stringify(missing)}`);
    }
  }
});

test('AC-20: món tay trái nào thì cạnh vai là đúng lưới món đó, ở cả năm lớp; đổi thì đổi theo, tháo hoặc gục thì ẩn', async () => {
  const { artOf, prop } = await loadMeshes(), list = catalog().filter((o) => o.slot === 'offhand'), was = hero.id;
  assert.equal(list.length, 19);
  try {
    for (const cls in CLASSES) {
      hero.id = cls;
      const g = { time: 0, scene: new Scene(), puffs: 0, particles: { emit() { g.puffs++; } }, player: { x: 0, z: 0, yaw: 0, girth: 1, alive: true, inventory: { equipment: { offhand: null } } } };
      const f = new Familiar(g), { player: p } = g, { equipment } = p.inventory, run = (n = 60) => { for (let i = 0; i < n; i++) { g.time += 1 / 60; f.update(1 / 60); } };
      run();
      assert.equal(f.group.visible, false, `${cls}: chưa mặc gì`);
      for (const item of list) {
        equipment.offhand = item;
        g.puffs = 0;
        run();
        assertMesh(f.group, artOf(item), prop, `${cls} «${item.name}»`);
        if (item.name.startsWith('Lư Hương')) assert.ok(g.puffs > 0, 'lư hương vẫn tỏa khói');
      }
      p.alive = false;
      run();
      assert.equal(f.group.visible, false, `${cls}: gục`);
      p.alive = true;
      run();
      assertMesh(f.group, artOf(list.at(-1)), prop, `${cls}: đứng dậy`);
      equipment.offhand = null;
      run();
      assert.equal(f.group.visible, false, `${cls}: tháo ra`);
    }
  } finally { hero.id = was; }
});
