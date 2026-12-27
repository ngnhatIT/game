import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { DYES, lookOf, OUTFITS } from '../src/loot/outfits.js';
import { Wardrobe } from '../src/rpg/wardrobe.js';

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

test('lưu rồi mở lại; bản lưu cũ hoặc có id lạ vẫn mặc được', () => {
  const w = new Wardrobe(), again = new Wardrobe();
  w.unlock('myth');
  w.wear('weapon', 'myth');
  w.paint(Object.keys(DYES)[0]);
  again.load(JSON.parse(JSON.stringify(w.save())));
  assert.deepEqual(again.save(), w.save());
  again.load(undefined);
  assert.deepEqual(again.save(), { owned: ['tang'], armor: null, weapon: null, dye: null });
  again.load({ owned: ['xyz'], armor: 'xyz', weapon: 'king', dye: 'xyz' });
  assert.deepEqual(again.save(), { owned: ['tang'], armor: null, weapon: null, dye: null });
});
