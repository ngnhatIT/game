import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { DYES, lookOf, OUTFITS } from '../src/loot/outfits.js';
import { MATERIALS } from '../src/rpg/materials.js';
import { DYE_COST, Wardrobe } from '../src/rpg/wardrobe.js';

const glb = (path) => {
  const file = readFileSync(new URL(`../public/models/${path}.glb`, import.meta.url));
  return { size: file.length, ...JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12))) };
};
const joints = (g) => g.skins[0].joints.map((j) => g.nodes[j].name).join();
const url = (id) => new URL(`../public/models/outfits/${id}.glb`, import.meta.url);

for (const id of Object.keys(OUTFITS).filter((k) => OUTFITS[k].file && existsSync(url(k)))) {
  test(`trang phục ${id}: chung bộ xương với Tử Linh Sư, đúng hạn mức`, () => {
    const g = glb(`outfits/${id}`);
    assert.equal(joints(g), joints(glb('necromancer')));
    let tris = 0;
    for (const name of ['armorX', 'weaponX']) {
      const mesh = g.meshes[g.nodes.find((n) => n.name === name).mesh];
      const n = mesh.primitives.reduce((sum, p) => sum + g.accessors[p.indices].count / 3, 0);
      assert.ok(n > 400, `${name}: ${n} tam giác`);
      tris += n;
    }
    assert.ok(tris < 24000, `${tris} tam giác`);
    assert.ok(g.size < 1.9e6, `${g.size} byte`);
  });
}

test('hình theo món: bộ đồ, trọn bộ không có ô giáp, độ hiếm', () => {
  assert.equal(lookOf(null), 'tang');
  assert.equal(lookOf({ rarity: 3 }), 'king');
  assert.equal(lookOf({ rarity: 4 }), 'myth');
  assert.equal(lookOf({ rarity: 2, set: 'grave' }), 'grave');
  assert.equal(lookOf({ rarity: 3 }, { legion: 3 }), 'king');
  assert.equal(lookOf({ rarity: 3 }, { legion: 4 }), 'legion');
});

test('mở, chọn, nhuộm; chưa mở thì không mặc được; mặc lại theo món bằng null', () => {
  const w = new Wardrobe();
  assert.equal(w.wear('armor', 'blood'), false);
  assert.deepEqual(w.learn({ ring: { slot: 'ring', rarity: 2, set: 'blood' }, weapon: null }), ['blood']);
  assert.deepEqual(w.learn({ ring: { slot: 'ring', rarity: 2, set: 'blood' } }), []);
  assert.equal(w.wear('armor', 'blood'), true);
  assert.equal(w.look({}, {}).armor, 'blood');
  assert.equal(w.look({}, {}).weapon, 'tang');
  w.wear('armor', null);
  assert.equal(w.look({}, {}).armor, 'tang');
  assert.equal(w.slew({ type: 'matron' }), 'plague');
  assert.equal(w.slew({ type: 'matron' }), null);
  assert.equal(w.slew({ type: 'boss' }), null);
});

test('thuốc nhuộm: màu nào cũng có giá; trả một lần rồi dùng mãi; thiếu thì không mất gì', () => {
  assert.deepEqual(Object.keys(DYE_COST).sort(), Object.keys(DYES).sort());
  for (const { gold, mats } of Object.values(DYE_COST)) {
    assert.ok(gold > 0 || Object.keys(mats).length);
    for (const m in mats) assert.ok(MATERIALS[m], m);
  }
  const w = new Wardrobe(), p = { gold: 500, mats: { soul: 1 } };
  assert.equal(w.paint('crimson'), false);
  assert.equal(w.dye, null);
  assert.ok(w.buyDye(p, 'crimson').ok && w.paint('crimson'));
  assert.equal(p.gold, 100);
  assert.equal(w.buyDye(p, 'crimson').ok, false);
  assert.match(w.buyDye(p, 'teal').reason, /Hồn Thạch/);
  assert.equal(w.buyDye(p, 'xyz').ok, false);
  assert.deepEqual(p, { gold: 100, mats: { soul: 1 } });
  assert.equal(w.dye, 'crimson');
  assert.equal(w.paint(null), true);
  assert.equal(w.dye, null);
});

test('lưu rồi mở lại; bản lưu cũ hoặc có id lạ vẫn mặc được', () => {
  const w = new Wardrobe(), again = new Wardrobe();
  w.unlock('myth');
  w.wear('weapon', 'myth');
  w.buyDye({ gold: 999, mats: {} }, 'crimson');
  assert.equal(w.paint('crimson'), true);
  again.load(JSON.parse(JSON.stringify(w.save())));
  assert.deepEqual(again.save(), w.save());
  again.load(undefined);
  assert.deepEqual(again.save(), { owned: ['tang'], dyes: [], armor: null, weapon: null, dye: null });
  again.load({ owned: ['xyz'], armor: 'xyz', weapon: 'king', dye: 'xyz' });
  assert.deepEqual(again.save(), { owned: ['tang'], dyes: [], armor: null, weapon: null, dye: null });
  again.load({ owned: ['king'], dye: 'moss' }); // bản lưu trước khi thuốc nhuộm có giá
  assert.deepEqual([again.dye, [...again.dyes]], ['moss', ['moss']]);
});
