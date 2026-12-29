// CR-002: màn «Đang nhóm lửa» chờ mọi hình tải xong hoặc báo hỏng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { BASE, net } from './cr-002-dom.js';
import { load, PACKS, text, wire } from './cr-002-kit.js';

test('AC-15: main.js chờ loadItemArt() cùng model và đạo cụ ở màn «Đang nhóm lửa», trước khi dựng game', () => {
  const src = text('src/main.js').replace(/^\s*\/\/.*$/gm, ''), from = src.indexOf('Đang nhóm lửa'), veil = src.slice(from, src.indexOf('new THREE.WebGLRenderer', from));
  const lists = [...veil.matchAll(/await\s+Promise\.all\(\s*\[([^\]]*)\]/g)].map((m) => m[1]).join();
  assert.match(lists, /\bloadProps\(\)/);
  assert.match(lists, /\bloadItemArt\(\)/);
});

test('AC-15: loadItemArt và loadProps chỉ xong khi tệp hình cuối cùng tải xong hoặc báo hỏng, đường dẫn ghép với địa chỉ gốc', async () => {
  const { loadItemArt } = await load('src/ui/itemArt.js', 'loadItemArt'), { loadProps } = await import('../src/world/propModels.js');
  wire();
  const { read } = net, open = {};
  net.read = async (path) => { if (/gear|trinkets|arms|relics/.test(path)) await new Promise((go) => { open[path] = go; }); return path.includes('relics') ? null : read(path); };
  for (const [what, run, path] of [['ảnh', loadItemArt, (p) => `items/${p}.webp`], ['lưới', loadProps, (p) => `models/props/${p}.glb`]]) {
    let done = false;
    const job = run().then(() => { done = true; });
    await wait(50);
    for (const pack of Object.keys(PACKS)) {
      assert.ok(net.asked.includes(BASE + path(pack)), `${what} ${pack} phải tải từ ${BASE + path(pack)}`);
      assert.ok(!done, `${what}: xong trong khi ${pack} chưa về`);
      open[path(pack)]();
      await wait(50);
    }
    await job; // gói cuối hỏng mà không ném lỗi
    assert.ok(done);
  }
});
