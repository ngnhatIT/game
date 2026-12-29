// CR-002: các ca thêm sau lượt soát: gói lưới thiếu vân, đúng ô trong ảnh gói, độ cao của món rơi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveObjectURL } from 'node:buffer';
import { Box3, Scene, ShaderLib } from 'three';
import { BASE, Elem, net } from './cr-002-dom.js';
import { boot, bytes, catalog, KINDS, loadMeshes, MATS, meshes, PACKS, solids, table, text, warned, wire } from './cr-002-kit.js';
// Nạp động: móc nạp trong cr-002-dom.js phải chạy trước mọi mã nguồn của game.
const { createDropVisual } = await import('../src/fx/visuals.js');

// Trang giả coi ảnh nào trong GLB cũng giải mã được; ở đây đọc đúng dữ liệu ảnh và từ chối ảnh đã bị xóa trắng.
const fetchFile = globalThis.fetch;
globalThis.fetch = async (what) => {
  const url = what.url ?? String(what);
  return url.startsWith('blob:') ? new Response(await resolveObjectURL(url).arrayBuffer()) : fetchFile(what);
};
globalThis.createImageBitmap = async (blob) => {
  if (await blob.slice(0, 4).text() !== 'RIFF') throw new Error('ảnh không giải mã được');
  return { width: 4, height: 4, close() {} };
};

/** Tệp GLB còn nguyên cấu trúc, chỉ một ảnh vân bị xóa trắng. */
function blank(pack, texture) {
  const file = bytes(`public/models/props/${pack}.glb`), size = file.readUInt32LE(12), gltf = JSON.parse(file.subarray(20, 20 + size));
  const [{ pbrMetallicRoughness: pbr, normalTexture, emissiveTexture }] = gltf.materials;
  const { index } = { map: pbr.baseColorTexture, roughnessMap: pbr.metallicRoughnessTexture, normalMap: normalTexture, emissiveMap: emissiveTexture }[texture];
  const { byteOffset = 0, byteLength } = gltf.bufferViews[gltf.images[gltf.textures[index].extensions.EXT_texture_webp.source].bufferView];
  return file.fill(0, 28 + size + byteOffset, 28 + size + byteOffset + byteLength);
}

test('AC-15: gói lưới có một vân không giải mã được thì cả gói lùi về hình cũ kèm cảnh báo, gói khác vẫn dùng', async () => {
  const { loadProps, prop } = await import('../src/world/propModels.js');
  wire();
  const good = net.read, lost = (pack) => warned.some((w) => w.startsWith(`Thiếu gói đạo cụ ${pack},`));
  // `gear` chưa lần nào nạp được nên lượt sau không thấy lưới sót của lượt trước. `town`: gói của vùng thiếu vân thì vẫn dùng như trước CR-002.
  for (const texture of ['normalMap', 'emissiveMap', 'roughnessMap', 'map']) {
    net.read = (path) => (path === 'models/props/gear.glb' ? blank('gear', texture) : path === 'models/props/town.glb' ? blank('town', 'normalMap') : good(path));
    warned.length = 0;
    await loadProps();
    assert.deepEqual(Object.keys(meshes('gear')).filter(prop), [], `hỏng ${texture}: không lưới nào của gói được dùng`);
    assert.ok(lost('gear'), `hỏng ${texture}: phải có cảnh báo`);
    for (const pack of ['trinkets', 'arms', 'relics', 'town']) {
      assert.ok(Object.keys(meshes(pack)).every(prop), `hỏng ${texture} ở gear: gói ${pack} vẫn dùng được`);
      assert.ok(!lost(pack), `${pack} không bị báo thiếu`);
    }
  }
});

test('AC-8: mỗi món vẽ đúng ô của nó trong ảnh của gói, từ món đầu đến món cuối ở cả bốn gói', async () => {
  const { artOf, matArt, paintItem, paintMat } = await boot(), { SHEETS } = await import('../src/loot/art.js');
  // Vị trí lấy từ thứ tự trong tệp bóng do script dựng ghi ra, không từ bảng `ids` mà code đang tra.
  const order = Object.fromEntries(Object.keys(PACKS).map((pack) => [pack, Object.keys(JSON.parse(text(`tools/blender/masks/${pack}.json`)))])), left = new Set(Object.values(order).flat());
  const check = (code, draw) => {
    const node = new Elem('div');
    draw(node);
    const pack = Object.keys(order).find((p) => order[p].includes(code)), at = order[pack].indexOf(code), { cols, rows } = SHEETS[pack];
    const [, src, numbers] = /^drawImage\((.*?),(.*)\)$/.exec(node.querySelector('.art').getAttribute('data-drawn')), [x, y, w, h, ...to] = numbers.split(',').map(Number);
    assert.equal(src, `${BASE}items/${pack}.webp`, `${code}: sai ảnh`);
    assert.deepEqual([w * cols, h * rows, x / w, y / h].map((v) => Number(v.toFixed(3))), [1024, 1024, at % cols, Math.floor(at / cols)], `${code}: sai ô`); // trang giả cho mọi ảnh cỡ 1024
    assert.deepEqual(to, [0, 0, w, h], `${code}: phải phủ kín canvas`);
    left.delete(code);
  };
  for (const item of catalog()) check(artOf(item), (node) => paintItem(node, item, item.slot));
  for (const id of [...KINDS.map((k) => `${k}1`), ...MATS]) check(matArt(id), (node) => paintMat(node, id));
  assert.deepEqual([...left], [], 'ô chưa xét');
});

const LABEL = 1; // trên mép trên của nhãn tên: src/ui/overlay.js đặt nhãn từ độ cao 0,7 rồi vẽ chữ lên trên

test('AC-21: món có lưới riêng nằm hẳn trên độ cao nhãn tên ở mọi bậc, kể cả ngọc và nguyên liệu; món không có lưới riêng giữ độ cao như trước CR-002', async (t) => {
  const { artOf, matArt } = await loadMeshes(), v = createDropVisual();
  for (const [kind, rarity, code] of [...catalog().map((o) => [o.slot, o.rarity, artOf(o)]), ...[...KINDS.map((k) => `${k}1`), ...MATS].map((id) => ['mat', 0, matArt(id)])]) {
    v.set(kind, '#ffffff', rarity, code);
    v.update(0);
    for (let t = 3; t < 9; t += 0.4) { // đã bay lên hết, qua hơn một nhịp nhấp nhô và đung đưa
      v.update(t);
      v.group.updateMatrixWorld(true);
      const [mesh] = solids(v.group), { y } = new Box3().setFromObject(mesh, true).min;
      assert.ok(mesh.material.map, `${code}: phải là lưới riêng`);
      assert.ok(y > LABEL, `${code} bậc ${rarity}: đáy ở ${y.toFixed(2)}, bị nhãn che`);
    }
  }

  t.mock.method(Math, 'random', () => 0); // bỏ lệch pha nhấp nhô: ở bội số của π món nằm đúng độ cao gốc
  const plain = createDropVisual(), old = { gold: 0, weapon: 0.55, offhand: 0.42, helm: 0.42, armor: 0.42, gloves: 0.42, boots: 0.42, amulet: 0.5, ring: 0.42, mat: 0.2 };
  for (const kind in old) for (let rarity = 0; rarity < 5; rarity++) {
    plain.set(kind, '#ffffff', rarity, 'khong-co-luoi-nay');
    plain.update(0);
    plain.update(4 * Math.PI);
    const want = old[kind] + (kind !== 'gold' && rarity >= 3 ? 0.25 : 0), { y } = solids(plain.group)[0].position;
    assert.ok(Math.abs(y - want) < 1e-6, `${kind} bậc ${rarity}: ở ${y}, trước đây ${want}`);
  }
});

// Bộ dựng hình chỉ gọi onBeforeCompile một lần cho mỗi vật liệu rồi giữ các uniform đó, nên ở đây cũng vậy.
const compiled = new Map();
/** Màu viền mà shader của lưới này đang dùng, dạng #rrggbb; null khi không có viền. */
function edgeOf({ material }) {
  if (!compiled.has(material)) {
    const shader = { uniforms: {}, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    material.onBeforeCompile(shader);
    compiled.set(material, shader);
  }
  const { uniforms, fragmentShader } = compiled.get(material), [name, more] = Object.keys(uniforms).filter((k) => uniforms[k].value?.isColor);
  if (!name) return null;
  assert.ok(!more && fragmentShader.split(new RegExp(`\\b${name}\\b`)).length > 2, 'shader phải khai và dùng màu viền');
  return `#${uniforms[name].value.getHexString()}`;
}

test('AC-21: món rơi có viền đúng màu bậc của chính nó, khi nhiều món khác bậc nằm cùng lúc và khi lấy lại từ pool', async () => {
  const { prop, artOf } = await loadMeshes(), { Drops, matDrop } = await import('../src/loot/drops.js'), { RARITIES } = await import('../src/loot/items.js'), { C } = await import('./world.js');
  const drops = new Drops(await table()), hood = catalog().find((o) => o.name === 'Mũ Trùm Tang Gỉ Sét'), source = prop(`item_${artOf(hood)}`), kept = new Map();
  assert.ok(source, 'mũ trùm phải có lưới riêng');
  const mesh = (d) => { d.visual.update(0); d.visual.update(2); return solids(d.visual.group)[0]; };
  for (const tiers of [[0, 1, 2, 3, 4], [4, 3, 2, 1, 0], [2, 2, 0, 4, 1]]) {
    const list = tiers.map((rarity) => drops.spawn(C, C, 0, { ...hood, rarity })), gem = drops.spawn(C, C, 0, null, matDrop('ruby1', 1));
    list.forEach((d, i) => assert.equal(edgeOf(mesh(d)), RARITIES[tiers[i]].color, `bậc ${tiers[i]} trong lượt ${tiers}`));
    assert.equal(edgeOf(mesh(gem)), matDrop('ruby1', 1).color.toLowerCase(), 'ngọc viền theo màu của nó');
    for (const d of list) {
      const { material, geometry } = mesh(d);
      assert.ok(geometry === source.geometry && material.map === source.material.map && material.normalMap === source.material.normalMap, 'lưới và vân vẫn dùng chung');
      assert.equal(material.customProgramCacheKey(), mesh(list[0]).material.customProgramCacheKey(), 'mọi món rơi chung một chương trình shader');
      assert.notEqual(material.customProgramCacheKey(), source.material.customProgramCacheKey(), 'không lẫn với chương trình của món cạnh vai');
      assert.equal(kept.get(d.visual) ?? material, material, 'lấy lại từ pool thì dùng tiếp vật liệu cũ, không dựng thêm');
      kept.set(d.visual, material);
    }
    drops.clear();
  }
});

test('AC-20: món cạnh vai không viền, hệ số màu 0,7, và món rơi cùng loại không làm nó đổi', async () => {
  await loadMeshes();
  const { Familiar } = await import('../src/entities/familiar.js'), { Drops } = await import('../src/loot/drops.js'), { C } = await import('./world.js');
  const g = await table('paladin'), drops = new Drops(g), item = { ...catalog().find((o) => o.name === 'Kinh Không Lời'), stats: {} };
  const f = new Familiar({ time: 0, scene: new Scene(), particles: { emit() {} }, player: { x: 0, z: 0, yaw: 0, girth: 1, alive: true, inventory: { equipment: { offhand: item } } } });
  const check = (when) => {
    for (let i = 0; i < 60; i++) f.update(1 / 60);
    const [mesh] = solids(f.group);
    assert.ok(mesh.material.map, `${when}: phải là lưới riêng`);
    assert.deepEqual(mesh.material.color.toArray(), [0.7, 0.7, 0.7], `${when}: hệ số màu`);
    assert.equal(edgeOf(mesh), null, `${when}: không có viền`);
    return mesh.material;
  };
  const before = check('một mình');
  for (const rarity of [0, 3, 4]) {
    const d = drops.spawn(C, C, 0, { ...item, rarity });
    d.visual.update(0);
    d.visual.update(2);
    assert.notEqual(solids(d.visual.group)[0].material, before, 'món rơi phải có vật liệu riêng');
    assert.ok(edgeOf(solids(d.visual.group)[0]), 'món rơi có viền');
    assert.equal(check(`có món rơi bậc ${rarity}`), before);
  }
});
