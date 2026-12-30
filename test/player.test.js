import { Wardrobe } from '../src/rpg/wardrobe.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { SkillTree } from '../src/rpg/tree.js';
import { Paragon } from '../src/rpg/paragon.js';
import { SKILLS } from '../src/combat/skills.js';
import { Color, Object3D } from 'three';
import { Player } from '../src/entities/player.js';
import { SkinnedRig } from '../src/entities/skinnedRig.js';
import { Inventory, RARITIES } from '../src/loot/items.js';

function thirsty(fields) {
  const said = [], p = Object.create(Player.prototype);
  const game = { time: 10, audio: { play() {} }, particles: { emit() {} }, ui: { toast: (t) => said.push(t) }, combat: { heal: (h, n) => { h.hp = Math.min(h.maxHp, h.hp + n); } } };
  return Object.assign(p, { game, said, deniedAt: -9, hp: 20, maxHp: 200, potions: 2, potion: { cooldown: 6, cd: 0 } }, fields);
}

test('uống bình: hồi 45% máu, trừ một bình, vào hồi chiêu', () => {
  const p = thirsty();
  p.drink();
  assert.deepEqual([p.hp, p.potions, p.potion.cd], [110, 1, 6]);
});

test('uống bình: không mất bình khi đang hồi, hết bình hoặc đầy máu', () => {
  for (const fields of [{ potion: { cooldown: 6, cd: 2 } }, { potions: 0 }, { hp: 200 }]) {
    const p = thirsty(fields), before = [p.hp, p.potions, p.potion.cd];
    p.drink();
    assert.deepEqual([p.hp, p.potions, p.potion.cd], before);
    assert.equal(p.said.length, 1);
  }
});

test('lên cấp khi đã gục: giữ máu bằng 0, chờ hồi sinh', () => {
  const p = thirsty({ alive: false, hp: 0, level: 1, xp: 0, xpNext: 10, x: 0, z: 0, rig: { setOutfit() {} }, inventory: { equipment: {} }, tree: new SkillTree(), wardrobe: new Wardrobe(), paragon: new Paragon(), book: Object.fromEntries(SKILLS.map((s) => [s.id, { ...s, cd: 0 }])) });
  const quiet = new Proxy({}, { get: () => () => {} });
  Object.assign(p.game, { ui: quiet, effects: quiet, particles: quiet });
  p.earn(20);
  assert.equal(p.level, 2);
  assert.equal(p.tree.points, 3);
  assert.equal(p.hp, 0);
});

// Người chơi tối thiểu để thử luật bấm chiêu.
function caster(slots, fields) {
  const p = thirsty({ tree: new SkillTree(), wardrobe: new Wardrobe(), paragon: new Paragon(), alive: true, energy: 100, maxEnergy: 100, mistUntil: 0, x: 0, z: 0, aim: { x: 0, z: 1 }, combo: {}, ...fields });
  p.tree.slots = slots;
  p.book = Object.fromEntries(SKILLS.map((s) => [s.id, { ...s, cd: 0, cast: () => { p.act = {}; } }]));
  p.stats = { regen: 0 };
  return p;
}

test('ô trống: bấm không lỗi, chỉ nhắc học chiêu', () => {
  const p = caster(['cleave', null, null, null]);
  p.tryCast(1, true);
  assert.equal(p.said.length, 1);
  assert.equal(p.act, undefined);
});

test('chiêu báo lý do thì không mất năng lượng, không vào hồi chiêu', () => {
  const p = caster(['burst', null, null, null]);
  p.book.burst.cast = () => 'Không có xác';
  p.tryCast(0, true);
  assert.deepEqual([p.energy, p.book.burst.cd, p.said], [100, 0, ['Không có xác']]);
});

test('Huyết Ước: thiếu năng lượng trả bằng máu, không bao giờ tự giết mình', () => {
  const p = caster(['nova', null, null, null], { energy: 12, hp: 100 });
  p.tryCast(0, true);
  assert.equal(p.act, undefined, 'chưa có chủ chốt thì không tung được');
  p.tree.ranks.blood_key = 1;
  p.deniedAt = -9;
  p.tryCast(0, true);
  assert.deepEqual([p.energy, p.hp], [0, 84]); // thiếu 20 x 0,4% x 200
  p.book.nova.cd = 0;
  p.hp = 20;
  p.tryCast(0, true);
  assert.equal(p.hp, 20);
});

test('đổi ô không xóa hồi chiêu; đang trong Sương Máu thì không bị thương', () => {
  const p = caster(['cleave', null, null, null]);
  p.book.cleave.cd = 0.5;
  p.tree.assign(2, 'cleave');
  assert.equal(p.skills[2].cd, 0.5);
  p.dash = { time: 0 };
  p.mistUntil = 11;
  assert.equal(p.invulnerable, true);
});

test('đổi đồ: rig nhận đúng độ hiếm, quầng nhẫn bật theo màu và tắt khi tháo', () => {
  const worn = [], ring = { visible: false, material: { color: new Color() } };
  const rig = Object.assign(Object.create(SkinnedRig.prototype), { def: { blades: { 0: [[0, 0, 0], [0, 0, 0]] } }, parts: {}, weaponBase: new Object3D(), weaponTip: new Object3D(), ring });
  const p = thirsty({ level: 1, inventory: new Inventory(), tree: new SkillTree(), wardrobe: new Wardrobe(), paragon: new Paragon(), book: Object.fromEntries(SKILLS.map((s) => [s.id, { ...s, cd: 0 }])) });
  p.rig = { setOutfit(o) { worn.push(o); rig.setOutfit(o); } };
  for (const rarity of [0, 3]) {
    p.inventory.bag[0] = { slot: 'ring', rarity, stats: {} };
    p.inventory.equip(0);
    p.refreshStats();
    assert.deepEqual(worn.at(-1), { armor: 'tang', weapon: 'tang', dye: null, ring: rarity });
    assert.equal(ring.visible, true);
    assert.equal(ring.material.color.getHexString(), RARITIES[rarity].color.slice(1));
  }
  p.inventory.bag[0] = null;
  p.inventory.unequip('ring');
  p.refreshStats();
  assert.equal(worn.at(-1).ring, null);
  assert.equal(ring.visible, false);
});

test('nhấp nhãn đồ nằm đè cầu thang: đi nhặt đồ, không đi cầu thang', () => {
  const stairs = { to: 'crypt1', kind: 'stairs', x: 1, z: 1 }, drop = { item: {}, x: 1.5, z: 1.5 };
  const p = caster([null, null, null, null], { inventory: { bag: [null] } });
  Object.assign(p.game, {
    controlMode: 'click', hovered: null, interactAt: () => stairs,
    input: { held: new Set(), pressed: new Set(), mouse: { x: 0, y: 0, down: true, clicked: true }, ground: { x: 1, z: 1 }, pointAt: (_, out) => Object.assign(out, { x: 1, z: 1 }) },
  });
  p.game.ui.dropAt = () => drop;
  p.setDest = (at) => { p.dest = at; };
  p.readInput();
  assert.ok(p.loot === drop && !p.visit);
  Object.assign(p.game.input.mouse, { down: true, clicked: true });
  p.game.ui.dropAt = () => null;
  p.readInput();
  assert.equal(p.visit, stairs);

  // Giữa đám quái: biển chỉ đường không ăn cú bấm, cầu thang thì vẫn đi được.
  const sign = { kind: 'sign', x: 1, z: 1 }, click = (at) => {
    p.visit = null;
    p.game.interactAt = () => at;
    Object.assign(p.game.input.mouse, { down: true, clicked: true });
    p.readInput();
    return p.visit;
  };
  assert.equal(click(sign), sign);
  p.game.enemyList = [{ alive: true, x: 2, z: 2 }];
  assert.equal(click(sign), null);
  assert.equal(click(stairs), stairs);
});
