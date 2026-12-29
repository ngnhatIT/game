// Đêm Huyết Nguyệt: lịch, mốc rương, Sứ Giả, bỏ dở. Quái và luật đánh thật, hình và tiếng giả.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Object3D, Scene } from 'three';
import { makeRng } from '../src/core/rng.js';
import { Combat } from '../src/combat/combat.js';
import { Actor } from '../src/entities/actor.js';
import { Monsters } from '../src/entities/monsters.js';
import { Wardrobe } from '../src/rpg/wardrobe.js';
import { AGAIN, BloodMoon, CHEST, FIRST, goalsFor, lateTier, MIN_LEVEL, NIGHT, RETRY } from '../src/rpg/bloodMoon.js';
import { Deeds } from '../src/rpg/deeds.js';
import { WildEvents } from '../src/rpg/events.js';
import { REGIONS } from '../src/world/regions.js';
import { toWorld } from '../src/world/dungeon.js';
import { generateWild } from '../src/world/wild.js';

const noop = () => {}, quiet = () => new Proxy({}, { get: () => noop }), STEP = 0.1;
const makeRig = () => ({ group: new Object3D(), height: 2, update: noop, flash: noop, setGlow: noop, setTint: noop, reset: noop, weaponBase: new Object3D(), weaponTip: new Object3D() });

function makeGame({ level = 10, seed = 4 } = {}) {
  const map = generateWild(seed, { ...REGIONS.wild, region: 'wild' }), sky = [];
  const g = {
    time: 0, scene: new Scene(), rng: makeRng(seed), dungeon: map, enemyList: [], bots: [], toasts: [], banners: [], sky,
    zones: { id: 'wild', depth: 1, inWild: true, dungeon: { map }, wild: null }, boss: { alive: false }, activeBoss: null,
    camera: { shake: noop }, audio: quiet(), particles: quiet(), decals: quiet(), debris: quiet(), projectiles: quiet(), postfx: { stain: noop }, weather: { stain: noop },
    lighting: { flash: noop, stain: (k) => sky.push(k) },
    effects: { shockwave: noop, slash: noop, beam: noop, telegraph: () => ({ cancel: noop }), createAura: () => new Object3D() },
    ui: { toast: (t) => g.toasts.push(t), banner: (t) => g.banners.push(t), damageNumber: noop, chat: { event: noop } },
  };
  const active = [];
  g.drops = {
    active, all: [], fromMonster: noop, loot: (power, min) => ({ rarity: min }),
    spawn(x, z, gold, item, mat = null) { const d = { x, z, gold, item, mat, born: g.time }; active.push(d); this.all.push(d); },
    remove(d) { active.splice(active.indexOf(d), 1); },
  };
  g.enemies = () => g.enemyList;
  g.combat = new Combat(g);
  g.combat.hurtHero = noop;
  const p = (g.player = Object.assign(new Actor(g, makeRig(), 0.5), { level, xp: 0, hp: 1e9, maxHp: 1e9, wardrobe: new Wardrobe(), earn(n) { this.xp += n; }, deny: (t) => g.toasts.push(t) }));
  p.place(toWorld(map.start.cx), toWorld(map.start.cz));
  g.heroes = [p];
  g.monsters = new Monsters(g, makeRig, { map });
  g.monsters.dismiss(() => true);
  for (const r of g.monsters.rooms) r.left = 1;
  g.zones.wild = { monsters: g.monsters };
  g.events = new WildEvents(g);
  g.moon = new BloodMoon(g);
  g.onKill = (m) => { g.events.kill(m); g.moon.kill(m); };
  return g;
}
function run(g, seconds, each) {
  for (const end = g.time + seconds; g.time < end;) {
    g.time += STEP;
    if (g.zones.inWild) g.events.update(STEP);
    g.monsters.update(STEP);
    g.moon.update(STEP);
    g.combat.update();
    each?.();
  }
}
const slay = (g, m) => { m.byPlayer = true; m.die(g.player); };
const living = (g) => g.monsters.active.filter((m) => m.alive);
const night = (g) => { g.moon.start(); run(g, NIGHT.omen + 0.3); assert.equal(g.moon.run.phase, 'find'); return g.moon.run; };
const fill = (g, n) => { for (let i = 0; i < n; i++) g.moon.gather(); };

test('lịch: ai từ cấp 5 cũng gặp trong 25 phút ngoài trời; dưới cấp 5, có sự kiện khác hay cạnh boss thì đợi', () => {
  assert.ok(FIRST[1] < 25 * 60 && FIRST[0] >= 5 * 60 && AGAIN[0] > FIRST[1]);
  const g = makeGame({ level: MIN_LEVEL - 1 });
  g.moon.clock = 1;
  g.events.clock = 1e9;
  run(g, 3);
  assert.equal(g.moon.run, null, 'người mới chưa gặp');
  g.player.level = MIN_LEVEL;
  g.events.start('chest');
  run(g, 1);
  assert.equal(g.moon.run, null, 'không chồng lên rương nguyền rủa');
  g.events.clear();
  g.bosses = { here: { alive: true, x: g.player.x + 10, z: g.player.z } };
  run(g, 1);
  assert.equal(g.moon.run, null, 'không nổi lên cạnh bãi boss');
  g.bosses.here.alive = false;
  run(g, 32); // boss vừa gục thì còn yên nửa phút
  assert.equal(g.events.current, g.moon.run);
  assert.equal(g.moon.run.kind, 'moon');
});

test('quái dày dần, không quá trần; con nào ngã cũng cho Huyết Tinh, tinh anh cho nhiều hơn', () => {
  const g = makeGame(), e = night(g);
  let most = 0;
  run(g, 60, () => { most = Math.max(most, living(g).length); });
  assert.ok(most >= 20 && most <= 31, `đông nhất ${most}`);
  const n = g.drops.active.length, plain = living(g).find((m) => !m.elite), lord = living(g).find((m) => m.elite);
  slay(g, plain);
  assert.equal(g.drops.active.length, n + 1);
  slay(g, lord);
  assert.equal(g.drops.active.length, n + 6);
  assert.equal(e.have, 0, 'chỉ tính khi nhặt');
});

test('người chơi dọn đều tay chạm được bậc ba nhưng không phải lúc nào cũng dư', () => {
  for (const level of [5, 10]) {
    const g = makeGame({ level }), e = night(g);
    let kills = 0;
    run(g, NIGHT.time - 1, () => { const m = living(g)[0]; if (m && g.rng.chance(STEP * 0.9)) { kills++; slay(g, m); fill(g, m.elite ? 5 : 1); } });
    assert.ok(e.tier >= 2, `cấp ${level}: ${kills} mạng, ${e.have}/${goalsFor(level)[2]}`);
    assert.ok(e.have < goalsFor(level)[2] * 1.9);
  }
});

test('rương: đói thì không mở, mở ở bậc nào trả bậc đó, mở xong Sứ Giả tới', () => {
  const g = makeGame(), e = night(g), [one, two] = goalsFor(10);
  e.use();
  assert.equal(e.phase, 'find');
  assert.match(g.toasts.at(-1), /thiếu 18/);
  fill(g, one);
  assert.equal(e.tier, 1);
  fill(g, two - one);
  assert.equal(e.tier, 2);
  e.use();
  assert.equal(e.opened, 2);
  assert.equal(g.drops.all.filter((d) => d.item?.rarity === 2 && !d.item.set).length, CHEST[1].rares);
  assert.ok(!g.drops.active.some((d) => d.mat?.quest === 'moon'), 'Huyết Tinh thừa không nằm lại');
  run(g, NIGHT.call + 1);
  assert.equal(e.foe.name, 'Sứ Giả Huyết Nguyệt');
  assert.ok(e.foe.maxHp > 1000);
});

test('hết giờ chưa mở: tụt một bậc; chưa đủ bậc nào thì không có gì, Sứ Giả vẫn tới', () => {
  assert.deepEqual([0, 1, 2, 3].map(lateTier), [0, 0, 1, 2]);
  for (const [n, paid] of [[0, undefined], [18, undefined], [75, 2]]) {
    const g = makeGame(), e = night(g);
    fill(g, n);
    e.left = 0.05;
    run(g, 0.2);
    assert.equal(e.phase, 'herald');
    assert.equal(e.opened, paid, `${n} viên`);
  }
});

test('hạ Sứ Giả: mở trang phục đúng một lần, trời trong lại, hẹn đêm sau', () => {
  const g = makeGame(), e = night(g);
  e.left = 0.05;
  run(g, NIGHT.call + 1);
  assert.equal(g.moon.k, 1);
  slay(g, e.foe);
  run(g, 0.2);
  assert.ok(g.player.wardrobe.owned.has('blood') && g.player.xp > 0);
  assert.equal(g.events.current, null);
  assert.equal(living(g).filter((m) => m.room === e.band).length, 0);
  assert.ok(g.moon.clock > AGAIN[0] - 5);
  run(g, NIGHT.dusk + 1);
  assert.equal(g.sky.at(-1), 0);
});

test('bỏ đi hoặc boss tỉnh giữa chừng: dọn sạch, trời tắt đỏ ngay ở vùng khác, hẹn lại sớm', () => {
  const g = makeGame();
  night(g);
  run(g, 20);
  slay(g, living(g)[0]);
  g.events.clear(); // Zones.enter và main.js gọi đúng hàm này
  g.zones.id = 'town';
  g.zones.inWild = false;
  run(g, 0.2);
  assert.equal(g.moon.run, null);
  assert.equal(g.sky.at(-1), 0);
  assert.equal(g.moon.clock, RETRY);
  assert.ok(!g.drops.active.some((d) => d.mat?.quest === 'moon'));
  assert.equal(living(g).length, 0);
});

test('không hạ kịp Sứ Giả thì nó tan, không có thưởng', () => {
  const g = makeGame(), e = night(g);
  e.left = 0.05;
  run(g, NIGHT.herald + 1);
  assert.equal(g.moon.run, null);
  assert.ok(!g.player.wardrobe.owned.has('blood'));
});

test('lưu giờ hẹn; bản lưu cũ không có thì giữ giờ của ván mới', () => {
  const g = makeGame(), { clock } = g.moon;
  g.moon.load(undefined);
  assert.equal(g.moon.clock, clock);
  g.moon.load({ clock: 77 });
  assert.deepEqual(g.moon.save(), { clock: 77 });
});

test('cảnh truyện, boss và đoạn kết: sự kiện lẫn Huyết Nguyệt đều đợi, xong rồi vẫn yên thêm một lát', () => {
  const steps = [{ do: 'use', region: 'wild' }, { do: 'guard', region: 'wild' }];
  const busy = {
    'đang giữ chỗ hay đưa người': { deeds: { quiet: true } },
    'sắp phải giữ chỗ ở vùng này': { deeds: Object.create(Deeds.prototype, { active: { value: [] }, tale: { value: { at: 0, steps: steps.map((s) => ({ ...s })), run: {} } } }) },
    'cạnh boss': { bosses: { here: { alive: true, x: 0, z: 0 } } },
    'Vĩ thanh': { story: { met: true, chapter: { id: 'sleep' } } },
    'Sang Sông': { story: { met: true, chapter: { id: 'crossing' } } },
  };
  for (const [name, more] of Object.entries(busy)) {
    const g = makeGame();
    if (more.bosses) Object.assign(more.bosses.here, { x: g.player.x + 5, z: g.player.z });
    if (more.deeds?.tale) more.deeds.game = g;
    Object.assign(g, more);
    g.events.clock = g.moon.clock = 0;
    run(g, 5);
    assert.equal(g.events.current, null, name);
    Object.assign(g, { deeds: null, bosses: null, story: null });
    run(g, 20);
    assert.equal(g.events.current, null, `${name}: vừa xong đã nổ`);
    run(g, 15);
    assert.ok(g.events.current, `${name}: xong hẳn thì phải có lại`);
  }
  const g = makeGame();
  g.deeds = Object.create(Deeds.prototype, { tale: { value: { at: 0, steps: [{ do: 'use', region: 'wild' }, { do: 'boss', region: 'ash' }], run: {} } }, active: { value: [] }, game: { value: g } });
  assert.ok(!g.events.barred, 'cảnh lớn ở vùng khác thì vùng này vẫn bình thường');
});
