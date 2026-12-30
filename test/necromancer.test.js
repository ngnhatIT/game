import { test } from 'node:test';
import assert from 'node:assert/strict';
import necromancer from '../src/classes/necromancer/data.js';
import { mults, world } from './world.js';

test('đòn thường Tử Linh Sư giữ vùng trúng, sát thương và năng lượng của đòn chung', () => {
  for (const [i, blow] of necromancer.hits.entries()) {
    // Một con sát mặt, một con ngoài tầm, một con sau lưng.
    const g = world(null, [[0, 1.5], [0, blow.radius + 1.5], [0, -1.5]], { cleave: 1 }), p = g.player;
    Object.assign(p, { yaw: 0, energy: 10, gleam: 0x4dffc0 });
    necromancer.strike(g, p, blow);
    assert.deepEqual(g.list.map((m) => mults(g, m).length), [1, 0, blow.arc >= Math.PI * 2 ? 1 : 0], `nhịp ${i + 1}`);
    assert.equal(mults(g, g.list[0])[0], blow.mult);
    assert.equal(p.energy, 10 + (blow.heavy ? 11 : 7));
  }
});
