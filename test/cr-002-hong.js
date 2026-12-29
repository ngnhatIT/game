// Ba cảnh mạng hỏng của AC-15 dùng chung các bước này; mỗi cảnh một file vì ảnh và lưới chỉ nạp một lần trong một tiến trình.
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { assertIcon, assertMesh, assertOld, boot, codeIn, make, table, warned } from './cr-002-kit.js';
// Nạp động: móc nạp trong cr-002-dom.js phải chạy trước mọi mã nguồn của game.
const { Familiar } = await import('../src/entities/familiar.js');
const { Drops, matDrop } = await import('../src/loot/drops.js');
const { C } = await import('./world.js');

const BAD = ['gear', 'trinkets'];

/** Hỏng hai gói giáp mũ và tay trái ở ảnh (`images`) và hoặc ở lưới (`models`); hai gói kia tải được. */
export async function broken({ images, models }) {
  const { artOf, matArt, prop } = await boot({ images: images ? BAD : [], models: models ? BAD : [] });
  for (const pack of BAD) assert.ok(warned.some((w) => w.includes(pack)), `gói ${pack} hỏng phải có cảnh báo`);
  const g = await table('paladin'), drops = new Drops(g);
  const helm = make('helm', 0), sword = make('weapon', 0, { cls: 'paladin' }), lamp = make('offhand', 0, { name: 'Đèn Hồn' });
  const list = [helm, sword, lamp];
  assert.ok(list.every(artOf) && matArt('ruby1') && matArt('bone'), 'mã hình tra được, chỉ tệp là hỏng');

  list.forEach((item, i) => { g.bag[i] = item; });
  g.show();
  for (const [i, slot] of [[0, 'helm'], [2, 'offhand']]) {
    if (images) await assertIcon(g.cell(i), slot, `trong túi «${list[i].name}»`);
    else assert.equal(codeIn(g.cell(i)), artOf(list[i]), `trong túi «${list[i].name}»`);
  }
  assert.equal(codeIn(g.cell(1)), artOf(sword), 'gói vũ khí tải được thì vẫn hình mới');

  const fall = (item, mat) => { const d = drops.spawn(C, C, 0, item, mat); d.visual.update(0); d.visual.update(2); return d.visual.group; };
  for (const [group, key, code] of [[fall(helm), 'helm', artOf(helm)], [fall(lamp), 'offhand', artOf(lamp)], [fall(null, matDrop('ruby1', 1)), 'mat', matArt('ruby1')]]) {
    if (models) assertOld(group, key, `dưới đất ${key}`);
    else assertMesh(group, code, prop, `dưới đất ${key}`);
  }
  assertMesh(fall(sword), artOf(sword), prop, 'vũ khí dưới đất');

  // Mặc tay trái: cạnh vai theo lưới, ô Tay Trái theo ảnh.
  g.cell(2).click();
  assert.equal(g.worn.offhand, lamp);
  if (images) await assertIcon(g.gear('offhand'), 'offhand', 'ô Tay Trái');
  else assert.equal(codeIn(g.gear('offhand')), artOf(lamp), 'ô Tay Trái');
  const f = new Familiar({ time: 0, scene: new Scene(), particles: { emit() {} }, player: { ...g.player, yaw: 0, girth: 1 } });
  for (let i = 0; i < 60; i++) f.update(1 / 60);
  if (models) assertOld(f.group, 'tay-lamp', 'cạnh vai');
  else assertMesh(f.group, artOf(lamp), prop, 'cạnh vai');

  // Bảng Thợ Rèn và Sổ Nhiệm Vụ vẫn mở được.
  g.player.mats.ruby1 = 1;
  g.ui.shop.open('smith');
  g.ui.shop.panel.querySelectorAll('.tab').find((b) => b.textContent.startsWith('Khắc')).click();
  const gem = g.rows('.rack-row').find((r) => r.textContent.includes('Hồng Ngọc'));
  if (images) await assertIcon(gem, 'gem', 'dòng Hồng Ngọc');
  else assert.equal(codeIn(gem), matArt('ruby1'), 'dòng Hồng Ngọc');
  g.ui.quests.toggle();
  const store = g.ui.quests.panel.querySelector('.store');
  assert.ok(store.textContent.includes('Xương Vụn') && !store.innerHTML.includes('undefined'));
  assert.equal(store.querySelectorAll('.art').length, images ? 0 : 4);
}
