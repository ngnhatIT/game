import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { cellAt } from '../src/world/dungeon.js';
import { REGIONS } from '../src/world/regions.js';
import { generateDungeon } from '../src/world/dungeon.js';
import { generateWild } from '../src/world/wild.js';

// Địa hình của ván đang chơi sinh lại từ seed: đổi địa hình vùng cũ là bản lưu cũ lệch chỗ.
const make = (id, seed, more) => {
  const def = { ...REGIONS[id], region: id, caves: REGIONS[id].links.filter((to) => REGIONS[to].side), ...more };
  return (def.gen === 'wild' ? generateWild : generateDungeon)(seed, def);
};
const hash = (map) => createHash('sha1').update(map.cells).digest('hex').slice(0, 12);
// Lối của vùng trước khi mở thêm.
const before = { wild: { links: ['town', 'swamp', 'den'], late: 0 }, swamp: { links: ['wild', 'ash'], late: 0 }, ash: { links: ['swamp', 'abbey'], late: 0 }, abbey: { links: ['ash', 'frost'], late: 1 }, frost: { links: ['abbey'], late: 0 }, salt: { links: ['frost', 'harbor'], late: 0 }, coral: { links: ['harbor', 'ferry'], late: 0 } };

test('vùng có từ trước Hồi Hai giữ nguyên địa hình', () => {
  const same = { wild: 'c484e800443e', crypt1: '844fa6c24f70', crypt2: '844fa6c24f70', crypt3: '03f4119b3cb9', den: '689b3a5bf4c4' };
  // Hoang Dã nay có thêm lối lên đồi: băm phần đất trước khi mở lối, test dưới canh phần lối mới đụng tới.
  for (const id in same) assert.equal(hash(make(id, 4242, before[id])), same[id], id);
});

test('lối mở thêm chỉ đổi đất quanh nó: bãi, cổng cũ, trụ, bàn thờ và bãi boss đứng yên', () => {
  for (const id in before) for (let seed = 1; seed <= 12; seed++) {
    const old = make(id, seed, before[id]), now = make(id, seed), at = `${id} ${seed}`;
    assert.deepEqual(now.rooms.map((r) => [r.x, r.z, r.name]), old.rooms.map((r) => [r.x, r.z, r.name]), at);
    assert.deepEqual(now.exits.slice(0, old.exits.length), old.exits, at);
    assert.deepEqual([now.waypoint, now.shrines, now.chest, now.arena], [old.waypoint, old.shrines, old.chest, old.arena], at);
    const far = now.cells.reduce((n, c, i) => n + Number(c !== old.cells[i] && now.exits.slice(old.exits.length).every((e) => Math.hypot(e.x - (i % now.size), e.z - ((i / now.size) | 0)) > 26)), 0);
    assert.ok(far < 40, `${at}: ${far} ô xa lối mới bị đổi`);
    if (['salt', 'coral'].includes(id)) assert.equal(now.cells.findIndex((c, i) => c !== old.cells[i] && Math.hypot(now.exits.at(-1).x - (i % now.size), now.exits.at(-1).z - ((i / now.size) | 0)) > 8), -1, `${at}: hàng người, cọc mốc xa lối mới bị dời`);
  }
});

test('Xưởng Đúc và Hang Gió Khóc thêm cổng thông nhau: hầm cũ không đổi một ô, một vật cản, một ngọn đuốc nào', () => {
  for (const [id, home] of [['foundry', 'ash'], ['icehall', 'frost']]) for (let seed = 1; seed <= 40; seed++) {
    const { exits: was, ...old } = make(id, seed, { links: [home] }), { exits, ...now } = make(id, seed);
    assert.deepEqual(now, old, `${id} ${seed}`);
    assert.deepEqual([exits[0], exits[1].x, exits[1].z], [was[0], now.end.cx, now.end.cz], `${id} ${seed}`);
  }
});

test('mọi vùng: mọi lối ra đều đi bộ tới được từ điểm xuất phát', () => {
  for (const id in REGIONS) if (!['town', 'rift'].includes(id)) for (let seed = 1; seed <= 10; seed++) {
    const d = make(id, seed), seen = new Set([d.start.cz * d.size + d.start.cx]);
    for (const i of seen) for (const n of [i + 1, i - 1, i + d.size, i - d.size]) if (!seen.has(n) && cellAt(d, n % d.size, (n / d.size) | 0) === 1) seen.add(n);
    assert.equal(d.exits.length, REGIONS[id].links.length, `${id} ${seed}`);
    for (const e of d.exits) assert.ok([-1, 0, 1].some((j) => [-1, 0, 1].some((i) => seen.has((e.z + j) * d.size + e.x + i))), `${id} ${seed}: không tới được ${e.to}`);
    if (d.arena) assert.ok(seen.has(d.arena.cz * d.size + d.arena.cx), `${id} ${seed}: bãi boss`);
  }
});
