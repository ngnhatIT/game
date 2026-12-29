import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { makeRng } from '../src/core/rng.js';
import { CELL } from '../src/core/config.js';
import { LOOKS, LOOKS_AFTER, lookOf } from '../src/fx/looks.js';
import { cellAt, toCell, toWorld } from '../src/world/dungeon.js';
import { heed, omens } from '../src/world/omens.js';
import { canStand, findPath } from '../src/world/pathfinding.js';
import { Builder, DECOR } from '../src/world/props.js';
import { REGIONS } from '../src/world/regions.js';
import model from '../src/world/themes/frost.js';
import salt from '../src/world/themes/salt.js';
import harbor from '../src/world/themes/harbor.js';
import coral, { thin } from '../src/world/themes/coral.js';
import ash from '../src/world/themes/ash.js';
import mill from '../src/world/themes/mill.js';
import { generateWild } from '../src/world/wild.js';
import { cliffs, landmarkSite } from '../src/world/wildProps.js';

const THEMES = { salt, harbor, coral, mill }, SEEDS = Array.from({ length: 30 }, (_, i) => i * 7 + 1);
const make = (id, seed) => generateWild(seed, { ...REGIONS[id], region: id });
const each = (fn) => { for (const [id, theme] of Object.entries(THEMES)) fn(id, theme); };
const draw = (fn, seed, o) => {
  const extra = { cloth: new Builder(), glow: new Builder(), flames: [], smokes: [] }, b = new Builder();
  fn(b, makeRng(seed), extra, o);
  return [b, extra.glow, extra.cloth].flatMap(({ p }) => Array.from({ length: p.length / 3 }, (_, i) => p.slice(i * 3, i * 3 + 3)));
};

test('ba vùng ven biển và đồi cối xay: đủ khóa, đủ hàm vẽ, tên bãi không trùng', () => {
  const names = [];
  each((id, t) => {
    for (const k of Object.keys(model)) assert.ok(k in t, `${id} thiếu ${k}`);
    for (const m of [t.mood, t.after].filter(Boolean)) assert.deepEqual(Object.keys(m).sort(), Object.keys(model.mood).sort(), id);
    const biomes = Object.values(t.biomes);
    assert.equal(biomes.length, 3, id);
    for (const b of biomes) {
      names.push(...b.names);
      for (const k of [...b.big, b.fire, ...b.edge, ...b.stray]) assert.ok(t.props[k] && t.make[k], `${id}: ${k}`);
      for (const k of b.small) assert.ok(t.scatter[k] || DECOR[k], `${id}: ${k}`);
      assert.ok(t.props[b.fire].lights.length, id);
    }
    for (const k in t.props) assert.ok(t.make[k], `${id}: ${k}`);
  });
  assert.equal(new Set(names).size, names.length);
});

test('ba vùng ven biển và đồi cối xay: 30 hạt giống đều ra bản đồ đi được, có vật mốc, có chỉ dẫn dọc đường', () => {
  const guide = { salt: 'waymark', harbor: 'pierLamp', coral: 'queue', mill: 'scare' };
  each((id) => {
    for (const seed of SEEDS) {
      const d = make(id, seed), at = `${id}/${seed}`, go = (x, z) => findPath(d, toWorld(d.start.cx), toWorld(d.start.cz), toWorld(x), toWorld(z), 0.8).length;
      for (const e of d.exits.slice(1)) assert.ok(go(e.x, e.z), `${at}: lối ${e.to}`);
      for (const r of d.rooms.slice(1)) assert.ok(go(r.cx, r.cz), `${at}: ${r.name}`);
      assert.ok(landmarkSite(d), `${at}: thiếu vật mốc`);
      assert.ok(d.route.length > 60 && d.route.every((p) => Number.isFinite(p.nx) && cellAt(d, toCell(p.x), toCell(p.z))), `${at}: lối chính ra khỏi đất`);
      assert.ok(d.obstacles.filter((o) => o.kind === guide[id]).length >= 3, `${at}: thiếu chỉ dẫn`);
      if (d.arena) for (let a = 0; a < 6.28; a += 0.3) assert.ok(canStand(d, d.arena.x + Math.cos(a) * 9, d.arena.z + Math.sin(a) * 9, 0.8), at);
    }
  });
});

test('ba vùng ven biển và đồi cối xay: hình không cao hơn `top`, không tràn khỏi ô', () => {
  each((id, t) => {
    for (const [kind, o] of Object.entries(t.props)) for (let seed = 1; seed < 10; seed++) {
      if (kind === 'deadTree') continue; // cây mượn nguyên của Hoang Dã, cành xòe trên cao
      const { w = 1, h = 1, top, slim } = o;
      for (const [x, y, z] of draw(t.make[kind], seed, { w, h })) {
        const at = `${id}/${kind}/${seed} (${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)})`, spill = y < 0.45 ? 0.6 : slim ? 0.75 : 0.35;
        assert.ok(y <= top, `${at} cao hơn ${top}`);
        assert.ok(Math.abs(x) <= w + spill && Math.abs(z) <= h + spill, `${at} tràn ô`);
      }
    }
    for (const k in t.scatter) for (let seed = 1; seed < 20; seed++) for (const [, y] of draw(t.scatter[k], seed)) assert.ok(y < 0.75, `${id}/${k}: ${y}`);
  });
});

test('ba vùng ven biển và đồi cối xay: miệng cổng thoáng, trụ không chạm trần khung', () => {
  each((id, t) => {
    for (const side of [-1, 1]) for (let seed = 1; seed < 8; seed++) for (const [x, y, z] of draw(t.gate.post, seed, { side })) {
      assert.ok(y < 7.2, `${id}: trụ cao ${y}`);
      if (y > 0.6 && y < 1.9) assert.ok(Math.abs(x) < 2.35 && Math.abs(z) < 1.75, `${id}: trụ phình ${x}, ${z}`);
    }
    for (const [x, y] of draw(t.gate.ring, 3)) assert.ok(y < 0.4 || y > 4 || Math.hypot(x, (y - 2.15) * 0.72) > 1.38, `${id}: vòng bít lối ${x}, ${y}`);
  });
});

test('ba vùng ven biển và đồi cối xay: vật to và bờ không che người chơi', () => {
  each((id) => {
    for (const seed of [1, 7, 12, 512]) {
      const d = make(id, seed), roof = new Map(), { height } = cliffs(d);
      for (const o of d.obstacles) for (let j = 0; j < o.h; j++) for (let i = 0; i < o.w; i++) roof.set((o.z + j) * d.size + o.x + i, o.slim ? 0 : o.top);
      for (let i = 0; i < d.cells.length; i++) for (let k = 0.2; d.cells[i] === 1 && k < 9; k += 0.2) {
        const x = toWorld(i % d.size) + k * Math.SQRT1_2, z = toWorld(Math.floor(i / d.size)) + k * Math.SQRT1_2;
        const top = Math.max(roof.get(toCell(z) * d.size + toCell(x)) ?? 0, cellAt(d, toCell(x), toCell(z)) ? 0 : height(x, z));
        assert.ok(top < 1.1 + k + CELL * 0.2, `${id}/${seed}: ô ${i % d.size},${Math.floor(i / d.size)} bị che ở độ cao ${top}`);
      }
    }
  });
});

test('trời đổi theo truyện: vào bản lưu là đúng ngay, đang chơi thì chuyển êm, đèn và thời tiết chỉ đặt lại một lần', () => {
  let calls = 0;
  const d = { region: 'ash', theme: ash, mood: ash.mood }, story = { at: 3, lit: false, fate: null };
  const game = { story, dungeon: d, zones: { look: 'ash' }, lighting: { setMap: () => calls++ }, weather: { set() {} }, postfx: { setRegion() {} } };
  try {
    heed(game, 0.016);
    assert.deepEqual([calls, lookOf('ash'), omens.lit.value], [0, LOOKS.ash, 0]);
    Object.assign(story, { at: 4, lit: true });
    for (let i = 0; i < 5; i++) heed(game, 0.016);
    assert.deepEqual([calls, d.mood, lookOf('ash'), lookOf('harbor')], [1, ash.after, LOOKS_AFTER.ash, LOOKS.harbor]);
    assert.ok(omens.lit.value > 0 && omens.lit.value < 0.1);
    omens.at = -1; // mở bản lưu khác
    Object.assign(story, { at: 13, fate: 'x' });
    heed(game, 0.016);
    assert.deepEqual([omens.calm.value, omens.fate.value, lookOf('harbor')], [1, 1, LOOKS_AFTER.harbor]);
  } finally { omens.at = -1; for (const k of ['lit', 'fate', 'calm']) omens[k].value = 0; }
});

test('hình nướng của vật mốc nằm trong chỗ trống đã xét che khuất', () => {
  const tall = { salt: ['salt_tower0', 1.5, -0.12], harbor: ['harbor_ship0', 2.1, -0.7], coral: ['coral_mother0', 2.05, -0.15], mill: ['mill_tower0', 1.2, -2.1] };
  each((id, t) => {
    const file = readFileSync(new URL(`../public/models/props/${id}.glb`, import.meta.url)), json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString());
    const [name, k, y] = tall[id], mesh = json.meshes.find((m) => m.name === name), { max } = json.accessors[mesh.primitives[0].attributes.POSITION];
    assert.ok(max, `${id}: tệp không ghi khung bao`);
    assert.ok(max[1] * k + y <= t.landmark.high, `${id}: ${max[1] * k + y}`);
    for (const need of [`${t.pebble}0`, `${t.pebble}1`]) assert.ok(json.meshes.some((m) => m.name === need), need);
  });
});

test('đò sang sông: phần lớn người chờ biến mất cả hình lẫn chỗ đứng, lối đi vẫn thông', () => {
  const d = make('coral', 7), crowd = () => d.obstacles.filter((o) => ['queue', 'loner'].includes(o.kind)), before = crowd(), others = d.obstacles.length - before.length;
  const mesh = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.Material(), before.length), scene = new THREE.Scene().add(mesh);
  mesh.name = 'coral_person0';
  before.forEach((o, i) => mesh.setMatrixAt(i, new THREE.Matrix4().setPosition(toWorld(o.x), 0, toWorld(o.z))));
  thin(scene, d);
  const left = crowd(), m = new THREE.Matrix4();
  assert.ok(left.length > 0 && left.length < before.length * 0.35, `${left.length}/${before.length}`);
  assert.equal(d.obstacles.length - left.length, others);
  before.forEach((o, i) => { mesh.getMatrixAt(i, m); assert.equal(m.determinant() > 0, left.includes(o)); assert.equal(cellAt(d, o.x, o.z), left.includes(o) ? 2 : 1); });
});
