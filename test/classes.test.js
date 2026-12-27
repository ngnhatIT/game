// Luật chung cho mọi lớp đã làm xong: đủ nút, đủ chữ, đủ quyền năng, chiêu nào cũng tung được với mọi nâng cấp.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CLASSES, hero as playing } from '../src/classes/index.js';
import { SKILLS, SKILLS_OF } from '../src/combat/skills.js';
import { PAIRS_OF } from '../src/combat/resonance.js';
import { NODES } from '../src/rpg/tree.js';
import { POWERS, rollPower } from '../src/loot/powers.js';
import { UNIQUES } from '../src/loot/uniques.js';
import { SaveSlot } from '../src/core/save.js';
import { makeRng } from '../src/core/rng.js';
import { READY, hero } from './hero.js';
import { C } from './world.js';

test('id nút, chiêu, quyền năng không trùng giữa các lớp', () => {
  const nodes = Object.values(CLASSES).flatMap((c) => Object.values(c.layout).flatMap((b) => [...b.skills.map(([id]) => id), ...b.passives.map(([id]) => id), b.key[0]]).concat(Object.values(c.upgrades).flat().map(([id]) => id)));
  for (const list of [nodes, SKILLS.map((s) => s.id), POWERS.map((p) => p.id)]) assert.equal(new Set(list).size, list.length);
});

test('mỗi lớp một ô lưu riêng; Tử Linh Sư giữ khóa cũ', () => {
  const disk = {}, store = { getItem: (k) => disk[k] ?? null, setItem: (k, v) => { disk[k] = v; }, removeItem: (k) => { delete disk[k]; } };
  disk['ham-mo-malgrath'] = '{"v":1}';
  assert.ok(new SaveSlot(store).data);
  assert.equal(new SaveSlot(store, 'barbarian').data, null);
});

for (const id of READY.filter((c) => c !== 'necromancer')) {
  const cls = CLASSES[id], skills = SKILLS_OF[id], own = POWERS.filter((p) => p.cls === id), dir = new URL(`../src/classes/${id}/`, import.meta.url);
  const code = readdirSync(dir).filter((f) => f !== 'data.js').map((f) => readFileSync(new URL(f, dir), 'utf8')).join('');

  test(`${cls.name}: 18 chiêu, mỗi nhánh 6 chiêu, 4 nội tại, 1 chủ chốt; chiêu nào cũng có hai nâng cấp, một quyền năng`, () => {
    assert.deepEqual(Object.values(cls.layout).flatMap((b) => b.skills.map(([s]) => s)).sort(), skills.map((s) => s.id).sort());
    for (const b in cls.branches) {
      assert.deepEqual([cls.layout[b].skills.length, cls.layout[b].passives.length], [6, 4], b);
      assert.ok(cls.colors[b]);
    }
    for (const s of skills) {
      assert.equal(cls.upgrades[s.id].length, 2, s.id);
      assert.ok(own.some((p) => p.skill === s.id && p.id.startsWith(s.id)), s.id);
      assert.ok(s.name && s.desc(s.nums(1)) !== s.desc(s.nums(5)), s.id);
    }
    for (const n of Object.values(NODES)) if (n.cls === id && n.kind !== 'skill') assert.ok(n.name && n.desc.length > 10, n.id);
    // Nút và quyền năng nào cũng phải có nơi thi hành; nội tại cộng thẳng chỉ số thì nằm ngay trong data.js.
    const data = readFileSync(new URL('data.js', dir), 'utf8'), rules = data.slice(data.search(/\n {2}(bonus|might|strike)\b/));
    for (const n of Object.values(NODES)) if (n.cls === id && n.kind !== 'skill') assert.ok(code.includes(`'${n.id}'`) || rules.includes(`'${n.id}'`), `${n.id} chưa làm gì`);
    for (const p of own) assert.ok(code.includes(`'${p.id}'`), `${p.id} chưa làm gì`);
  });

  test(`${cls.name}: ba cặp Cộng Hưởng, đồ boss và quyền năng rơi đúng lớp`, () => {
    assert.equal(PAIRS_OF()[id].length, 3);
    for (const boss in UNIQUES) assert.ok(cls.uniques[boss].length === UNIQUES[boss].length && cls.uniques[boss].every((x) => own.some((p) => p.id === x)), boss);
    playing.id = id;
    const rng = makeRng(3);
    for (let i = 0; i < 200; i++) assert.ok(own.map((p) => p.id).includes(rollPower(rng))); // gieo một lần mỗi vòng
    playing.id = 'necromancer';
  });

  test(`${cls.name}: mọi chiêu tung được với từng nâng cấp và đủ quyền năng, không văng lỗi`, () => {
    for (const s of skills) for (const up of [null, ...cls.upgrades[s.id].map(([u]) => u)]) for (const powers of [[], own.map((p) => p.id)]) {
      const { g, p, tick } = hero(powers, [[0, 3], [2, 5], [-3, 6], [1, 1.5, { heavy: true }]], { [cls.free]: 1, [s.id]: 5, ...(up && { [up]: 1 }) }, [s.id], id);
      g.corpses.add(C, C + 4);
      p.tryCast(0, true);
      assert.equal(p.act?.skill?.id, s.id, `${s.id} ${up}`);
      tick(8);
      for (const m of g.list) assert.ok(Number.isFinite(m.hp) && Number.isFinite(m.x), s.id);
      assert.ok(Number.isFinite(p.hp) && Number.isFinite(p.x), s.id);
    }
  });
}

test('bốn lớp mới đi, đánh, lướt được dù còn là khung', () => {
  for (const id of Object.keys(CLASSES)) {
    const { g, p, tick } = hero([], [[0, 2]], {}, [], id);
    p.target = g.list[0];
    g.input.mouse.down = true;
    tick(2);
    assert.ok(g.hits.length || g.shots.length, id);
    p.tryDash(1, 0);
    p.buff('thử', 0.5, { might: 0.5, armor: 40, pace: 0.2 });
    const { armor } = p.stats;
    tick(1);
    assert.equal(p.stats.armor, armor - 40);
    assert.equal(p.sum('might'), 0);
  }
});
