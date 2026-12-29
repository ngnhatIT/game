// CR-002: tra tên món ra mã hình. Tên lấy từ chính bộ sinh đồ nên thêm món mà quên hình thì đỏ.
import test from 'node:test';
import assert from 'node:assert/strict';
import { apart, art, bytes, catalog, KINDS, load, masks, MATS, meshes, PACKS, TIERS } from './cr-002-kit.js';
// Nạp động: móc nạp trong cr-002-dom.js phải chạy trước mọi mã nguồn của game.
const { CLASSES, hero } = await import('../src/classes/index.js');
const { SLOTS } = await import('../src/loot/items.js');

const sheets = async () => Object.fromEntries(await Promise.all(Object.keys(PACKS).map(async (p) => [p, (await load(`src/loot/sheets/${p}.js`, 'default')).default])));

test('AC-1: 204 món ra 204 mã hình khác nhau, mã nào cũng có ô trong ảnh và có lưới', async () => {
  const { artOf, ART } = await art(), seen = new Map(), table = await sheets();
  for (const item of catalog()) {
    const code = artOf(item);
    assert.equal(typeof code, 'string', `«${item.name}» chưa có hình`);
    assert.ok(!seen.has(code), `«${item.name}» dùng chung hình ${code} với «${seen.get(code)}»`);
    seen.set(code, item.name);
    assert.equal(ART[code]?.slot, item.slot, `«${item.name}»: ${code} ghi sai ô đồ`);
    assert.ok(table[ART[code].pack]?.ids.includes(code), `«${item.name}»: ${code} không có ô trong ảnh ${ART[code].pack}`);
  }
  assert.equal(seen.size, 204);
  for (const pack in PACKS) {
    assert.equal(bytes(`public/items/${pack}.webp`).toString('latin1', 8, 12), 'WEBP', `ảnh ${pack} phải là WebP`);
    const nets = meshes(pack);
    for (const [code] of seen) if (ART[code].pack === pack) assert.ok(nets[`item_${code}`] > 0, `gói ${pack} thiếu lưới item_${code}`);
  }
});

test('AC-1: đồ bộ có tên bắt đầu bằng tên loại thường vẫn ra hình đồ bộ, và lớp nào nhặt cũng thế', async () => {
  const { artOf, ART } = await art(), was = hero.id;
  for (const [set, base] of [['Đại Hái Canh Mộ', 'Đại Hái'], ['Lưỡi Hái Huyết Nguyệt', 'Lưỡi Hái']]) {
    const code = artOf({ name: set });
    assert.equal(ART[code]?.pack, 'relics', `«${set}»`);
    for (const tier of TIERS) assert.notEqual(artOf({ name: `${base} ${tier}` }), code, `«${set}» nhầm sang «${base} ${tier}»`);
  }
  try {
    const codes = Object.keys(CLASSES).map((id) => { hero.id = id; return catalog().map(artOf).join(); });
    assert.equal(new Set(codes).size, 1, 'mã hình chỉ theo tên, không theo lớp đang chơi');
  } finally { hero.id = was; }
});

test('AC-5: «Trường Kiếm» ba bậc là ba dáng; ở cả tám ô, Huyền Thoại và Thần Thoại khác dáng món Hiếm chứ không chỉ đổi màu', async () => {
  const { artOf } = await art(), blades = TIERS.map((t) => artOf({ name: `Trường Kiếm ${t}` }));
  assert.ok(blades.every(Boolean) && new Set(blades).size === 3, `ba bậc kiếm: ${blades}`);
  const mask = masks(), differ = (a, b, what) => assert.ok(apart(mask[a], mask[b]) >= 0.08, `${what}: chỉ lệch ${(apart(mask[a], mask[b]) * 100).toFixed(1)}%`);
  for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) differ(blades[i], blades[j], `Trường Kiếm ${TIERS[i]} và ${TIERS[j]}`);
  for (const slot in SLOTS) {
    const here = catalog().filter((o) => o.slot === slot && o.from !== 'set' && o.from !== 'boss'), rare = here.filter((o) => o.name.endsWith(TIERS[2])), high = here.filter((o) => o.rarity >= 3);
    assert.ok(rare.length >= 4 && high.length >= 3, slot);
    for (const a of high) for (const b of rare) differ(artOf(a), artOf(b), `«${a.name}» và «${b.name}»`);
  }
});

test('AC-6: mỗi lớp có đủ 15 hình vũ khí của riêng mình, không mượn hình lớp khác', async () => {
  const { artOf, ART } = await art(), owner = new Map();
  for (const [cls, { weapons }] of Object.entries(CLASSES)) {
    const names = [...weapons.bases.flatMap((b) => TIERS.map((t) => `${b} ${t}`)), ...weapons.legends.map(([n]) => n), weapons.myth[0]];
    assert.equal(names.length, 15);
    for (const name of names) {
      const code = artOf({ name });
      assert.deepEqual(ART[code], { pack: 'arms', slot: 'weapon' }, `${cls}: «${name}»`);
      assert.ok(!owner.has(code), `${cls} «${name}» trùng hình với ${owner.get(code)}`);
      owner.set(code, `${cls} «${name}»`);
    }
  }
  assert.equal(owner.size, 75);
});

test('AC-7: năm loại ngọc và bốn nguyên liệu ra chín mã hình khác nhau', async () => {
  const { matArt, ART } = await art(), ids = [...KINDS.map((k) => `${k}1`), ...MATS], codes = ids.map(matArt);
  codes.forEach((code, i) => assert.deepEqual(ART[code], { pack: 'trinkets', slot: i < 5 ? 'gem' : 'mat' }, ids[i]));
  assert.equal(new Set(codes).size, 9, `${codes}`);
});

test('AC-18: ba cấp của một loại ngọc dùng chung hình, hai loại khác nhau thì khác hình', async () => {
  const { matArt } = await art(), codes = KINDS.map((k) => {
    const [a, b, c] = [1, 2, 3].map((n) => matArt(`${k}${n}`));
    assert.ok(a, `${k} chưa có hình`);
    assert.deepEqual([b, c], [a, a], k);
    return a;
  });
  assert.equal(new Set(codes).size, 5, `${codes}`);
});

test('AC-19: bảng hình đúng 213 mã, đúng từng món một, chia đúng bốn gói; ảnh và lưới không thừa không thiếu', async () => {
  const { artOf, matArt, ART } = await art(), table = await sheets();
  const want = [...catalog().map(artOf), ...KINDS.map((k) => matArt(`${k}1`)), ...MATS.map(matArt)].sort();
  assert.deepEqual(Object.keys(ART).sort(), want);
  assert.equal(want.length, 213);
  for (const [pack, n] of Object.entries(PACKS)) {
    const mine = want.filter((c) => ART[c].pack === pack), { ids, cols, rows, src } = table[pack];
    assert.equal(mine.length, n, pack);
    assert.deepEqual([...ids].sort(), mine, `ảnh ${pack}`);
    assert.ok(cols > 0 && rows > 0 && cols * rows >= n, `ảnh ${pack}: ${cols}×${rows} không đủ ${n} ô`);
    assert.equal(src, `items/${pack}.webp`);
    assert.deepEqual(Object.keys(meshes(pack)).sort(), mine.map((c) => `item_${c}`).sort(), `lưới ${pack}`);
  }
  for (const o of catalog()) assert.equal(ART[artOf(o)].pack, ['set', 'boss'].includes(o.from) ? 'relics' : o.slot === 'weapon' ? 'arms' : ['offhand', 'amulet', 'ring'].includes(o.slot) ? 'trinkets' : 'gear', o.name);
});

test('AC-15: tên lạ, tên nửa quen và vật nhiệm vụ không có mã hình, món quen thì có', async () => {
  const { artOf, matArt } = await art();
  assert.ok(artOf({ name: 'Trường Kiếm Gỉ Sét' }) && matArt('bone'), 'món quen phải có hình');
  for (const name of ['Kiếm Của Người Lạ', 'Trường Kiếm của Ai Đó', 'của Bóng Đêm', 'Gỉ Sét', '', 'constructor', 'toString', '__proto__']) assert.equal(artOf({ name }), null, `«${name}»`);
  for (const id of ['fang', 'shard', 'ruby9', '', 'constructor', 'toString', '__proto__']) assert.equal(matArt(id), null, `«${id}»`);
});
