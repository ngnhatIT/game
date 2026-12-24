import test from 'node:test';
import assert from 'node:assert/strict';
import { Player } from '../src/entities/player.js';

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
  const p = thirsty({ alive: false, hp: 0, level: 1, xp: 0, xpNext: 10, x: 0, z: 0, rig: { setOutfit() {} }, inventory: { equipment: {} } });
  const quiet = new Proxy({}, { get: () => () => {} });
  Object.assign(p.game, { ui: quiet, effects: quiet, particles: quiet });
  p.earn(20);
  assert.equal(p.level, 2);
  assert.equal(p.hp, 0);
});
