import test from 'node:test';
import assert from 'node:assert/strict';
import { SkillTree } from '../src/rpg/tree.js';
import { makeRng } from '../src/core/rng.js';
import { gale } from '../src/fx/weather.js';
import { ICE, Player } from '../src/entities/player.js';
import { cellAt, toCell, toWorld } from '../src/world/dungeon.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { Builder, DECOR } from '../src/world/props.js';
import { REGIONS } from '../src/world/regions.js';
import theme from '../src/world/themes/frost.js';
import { generateWild } from '../src/world/wild.js';
import { cliffs } from '../src/world/wildProps.js';
import { riftMap } from '../src/world/zones.js';

const SEEDS = [1, 7, 12, 26, 33, 512, 99991, 2147480000];
const make = (id, seed, more) => generateWild(seed, { ...REGIONS[id], region: id, ...more });
const maps = SEEDS.map((s) => [`seed ${s}`, make('frost', s)]), biomes = Object.values(theme.biomes);
/** Dựng một vật quanh gốc tọa độ, trả các đỉnh theo từng bộ gom. */
const draw = (fn, seed, o) => {
  const extra = { cloth: new Builder(), glow: new Builder(), flames: [], smokes: [] }, b = new Builder();
  fn(b, makeRng(seed), extra, o);
  return [b, extra.glow, extra.cloth, extra.ice ?? new Builder()].map(({ p }) => Array.from({ length: p.length / 3 }, (_, i) => p.slice(i * 3, i * 3 + 3)));
};

test('đèo băng: dòng mới nằm giữa den và rift, hạt giống các vùng cũ không lệch', () => {
  const keys = Object.keys(REGIONS);
  assert.deepEqual(keys.slice(0, 10), ['town', 'wild', 'swamp', 'ash', 'abbey', 'crypt1', 'crypt2', 'crypt3', 'den', 'frost']);
  assert.equal(keys.at(-1), 'rift');
});

test('tu viện: lối sang đèo mở thêm sau cùng, bản lưu cũ gần như không thấy đổi', () => {
  for (const seed of SEEDS) {
    const old = make('abbey', seed, { links: ['ash'], late: 0 }), d = make('abbey', seed), diff = d.cells.reduce((n, c, i) => n + (c !== old.cells[i]), 0);
    assert.ok(diff <= 20, `seed ${seed}: đổi ${diff} ô`);
    assert.ok(old.obstacles.length - d.obstacles.length <= 5, `seed ${seed}`);
    for (const k of ['rooms', 'waypoint', 'shrines', 'chest']) assert.deepEqual(d[k], old[k], `seed ${seed}: ${k}`);
  }
});

test('đèo băng: vật nào cũng khai báo và có hàm vẽ, bãi boss đủ rộng', () => {
  const used = new Set(biomes.flatMap((b) => [...b.big, b.fire, ...b.edge, ...b.stray]));
  assert.deepEqual(Object.keys(theme.props).sort(), [...used].sort());
  for (const k of used) assert.ok(theme.make[k], k);
  for (const k of biomes.flatMap((b) => b.small)) assert.ok(theme.scatter[k] || DECOR[k], k);
  for (const [name, d] of maps) {
    assert.deepEqual([d.arena.boss, d.arena.radius], ['abbess', 13], name);
    // Bãi rơi sát mép bản đồ (seed 12) thì vòng 13 bị cắt một góc, như Đầm Lầy và Cao Nguyên Tro ở seed 1.
    for (let a = 0; a < 6.28; a += 0.3) assert.ok(canStand(d, d.arena.x + Math.cos(a) * 9, d.arena.z + Math.sin(a) * 9, 0.8), name);
  }
});

test('đèo băng: hình không cao hơn `top`, không tràn khỏi ô; vật rải nằm thấp', () => {
  for (const [kind, o] of Object.entries(theme.props)) for (let seed = 1; seed < 14; seed++) {
    const { w = 1, h = 1, top, slim } = o;
    for (const [x, y, z] of draw(theme.make[kind], seed, { w, h }).flat()) {
      const at = `${kind}/${seed} (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`;
      assert.ok(y <= top, `${at} cao hơn ${top}`);
      const spill = y < 0.45 ? 0.6 : slim ? 0.5 : 0.25; // tuyết đùn sát đất được lấn ra
      assert.ok(Math.abs(x) <= w + spill && Math.abs(z) <= h + spill, `${at} tràn ô`);
    }
  }
  for (const k in theme.scatter) for (let seed = 1; seed < 30; seed++) for (const [, y] of draw(theme.scatter[k], seed).flat()) assert.ok(y < 0.75, `${k}/${seed}: ${y}`);
});

test('đèo băng: vật to và vách không che người chơi', () => {
  for (const [name, d] of maps) {
    const roof = new Map(), { height } = cliffs(d);
    for (const o of d.obstacles) for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) roof.set((o.z + j) * d.size + o.x + i, o.slim ? 0 : o.top);
    for (let i = 0; i < d.cells.length; i++) for (let k = 0.2; d.cells[i] === 1 && k < 9; k += 0.2) {
      const x = toWorld(i % d.size) + k * Math.SQRT1_2, z = toWorld(Math.floor(i / d.size)) + k * Math.SQRT1_2;
      const top = Math.max(roof.get(toCell(z) * d.size + toCell(x)) ?? 0, cellAt(d, toCell(x), toCell(z)) ? 0 : height(x, z));
      assert.ok(top < 1.1 + k, `${name}: ô ${i % d.size},${Math.floor(i / d.size)} bị che ở độ cao ${top}`);
    }
  }
});

test('mặt băng: chỉ có ở Hồ Gương, tránh bãi boss, không bít đường tới bãi nào', () => {
  for (const [name, d] of maps) {
    assert.ok(d.lakes.length >= 3, name);
    for (const l of d.lakes) assert.ok(d.slick(l.x, l.z) && d.biomeAt(l.x, l.z) === 'mirror', name);
    assert.ok(!d.slick(toWorld(d.start.cx), toWorld(d.start.cz)) && !d.slick(d.arena.x, d.arena.z), name);
    for (const r of d.rooms.slice(1)) assert.ok(findPath(d, toWorld(d.start.cx), toWorld(d.start.cz), toWorld(r.cx), toWorld(r.cz), 0.8).length, `${name}: ${r.name}`);
  }
  assert.ok(riftMap({ seed: 11, look: 'frost', tier: 1, depth: 1 }).lakes.length, 'khe mượn chủ đề thì cũng có băng');
  assert.equal(make('abbey', 7).slick, undefined);
});

test('mặt băng: chạy nhanh hơn, lướt xa hơn, báo một lần; ra khỏi băng là như cũ', () => {
  const said = [], size = 40, cells = new Uint8Array(size * size).fill(1);
  const game = { time: 0, dungeon: { size, cells, slick: (x) => x > 40 }, particles: { emit() {} }, audio: { play() {} }, ui: { toast: (t) => said.push(t) } };
  const p = Object.assign(Object.create(Player.prototype), { game, tree: new SkillTree(), r: 0.5, x: 20, z: 40, stats: { speed: 0.1 }, anim: {}, stepAt: 0 });
  const dash = (x) => { Object.assign(p, { x, z: 20, dash: { time: 0.2, x: 0, z: 1 } }); while (p.dash.time > 0) p.move(0.01); return p.z - 20; };
  const [snow, ice] = [20, 60].map((x) => { p.x = x; return p.pace; });
  assert.ok(Math.abs(ice / snow - ICE.pace) < 1e-9);
  assert.ok(Math.abs(dash(60) / dash(20) - ICE.dash) < 0.05);
  for (const x of [20, 60, 60, 20]) { p.x = x; game.time += 1; p.footstep(); }
  assert.equal(said.length, 1);
  assert.match(said[0], new RegExp(`${Math.round((ICE.pace - 1) * 100)}%.*${Math.round((ICE.dash - 1) * 100)}%`));
  game.dungeon.slick = undefined; // vùng khác không có băng
  assert.equal(p.pace, snow);
});

test('gió đèo: có lúc lặng, có đợt mạnh, đổi êm', () => {
  const v = Array.from({ length: 1200 }, (_, i) => gale(i * 0.1));
  assert.ok(Math.min(...v) === 0 && Math.max(...v) > 0.95);
  assert.ok(v.every((k, i) => !i || Math.abs(k - v[i - 1]) < 0.1));
  const strong = v.filter((k) => k > 0.6).length / v.length;
  assert.ok(strong > 0.1 && strong < 0.4, `gió mạnh ${strong}`);
});
