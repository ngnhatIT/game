import test from 'node:test';
import assert from 'node:assert/strict';
import { Combat } from '../src/combat/combat.js';
import { ENCOUNTERS, lineOf } from '../src/rpg/encounters.js';
import { rumorsOf } from '../src/rpg/rumors.js';
import { CHAPTERS } from '../src/rpg/story.js';
import { REGIONS } from '../src/world/regions.js';
import { makeGame } from './cr-001-world.js';

// Ván gần thật: quái, bản đồ, luật thật; chỉ hình và tiếng là giả.
async function field(zone = 'wild', seed = 7) {
  const g = await makeGame({ chapter: 'end', zone, seed }), loot = [], xp = [], said = [], { events } = g;
  Object.assign(g.ui, { toast: (t) => said.push(t), chat: { event() {}, system() {} }, modal: (cls, title, text, o) => { g.asked = { title, text, ...o }; } });
  Object.assign(g.player, { earn: (n) => xp.push(n), gold: 1e4 });
  g.drops = { spawn: (x, z, gold, item, mat) => loot.push({ gold, item, mat }), fromMonster() {} };
  const killAll = () => { const { band } = events.current; for (const m of [...g.monsters.active]) if (m.alive && m.room === band) { m.byPlayer = true; m.die(g.player); } };
  const choose = (i) => { events.current.use(); const was = g.asked, b = was.buttons.at(i); assert.ok(g.paused, 'đang đọc thì trận phải dừng'); b.run(); assert.equal(g.paused, g.asked !== was, 'đóng hộp thì trận chạy tiếp, trừ khi mở ván sau'); };
  return { g, events, loot, xp, said, killAll, choose };
}
const sane = ({ loot, xp }) => { assert.ok(loot.length); assert.ok([...xp, ...loot.map((l) => l.gold)].every((n) => Number.isFinite(n) && n >= 0)); };

test('gặp gỡ: mỗi vùng ngoài trời đều có câu, đoàn xe có câu riêng cho từng vùng', () => {
  for (const id in REGIONS) if (REGIONS[id].gen === 'wild') {
    for (const kind in ENCOUNTERS) assert.ok(lineOf(kind, id), `${kind}/${id}`);
    assert.ok(ENCOUNTERS.convoy.lines[id] && ENCOUNTERS.hanged.letters[id], id);
  }
});

test('đoàn xe bị vây: hạ hết mới nói chuyện được, chọn ngả nào cũng có thưởng', async () => {
  for (const pick of [0, 1]) {
    const s = await field();
    s.g.shop ??= { potionMax: () => 5 };
    s.g.player.potions = 4;
    s.events.start('convoy');
    assert.equal(s.events.current.phase, 'fight');
    s.killAll();
    assert.equal(s.events.current.phase, 'find');
    s.choose(pick);
    assert.equal(s.events.current, null);
    assert.ok(s.events.clock >= 75);
    assert.equal(s.g.player.potions, pick ? 5 : 4, 'bình không vượt sức chứa của đai');
    assert.ok(s.events.view, 'xe đổ còn nằm lại');
    sane(s);
    s.g.zones.enter('town');
    assert.equal(s.events.view, null, 'đổi vùng thì dọn hình');
  }
});

test('nấm mồ gõ, thây treo, bàn cược: lựa chọn nào cũng khép được chuyện, bỏ đi thì chuyện còn đó', async () => {
  for (const [kind, n] of [['knocking', 2], ['hanged', 2]]) for (let pick = 0; pick < n; pick++) for (const lucky of [true, false]) {
    const s = await field();
    s.g.rng.chance = () => lucky;
    s.events.start(kind);
    s.choose(-1);
    assert.ok(s.events.current, `${kind}: đi tiếp thì chưa mất`);
    s.choose(pick);
    if (s.events.current) s.killAll();
    assert.equal(s.events.current, null, `${kind}/${pick}/${lucky}`);
    sane(s);
  }
  const s = await field();
  s.events.start('wager');
  s.g.player.gold = 0;
  s.choose(0);
  assert.equal(s.g.player.gold, 0, 'không đủ vàng thì không đặt được');
  assert.equal(s.loot.length, 0);
  for (let i = 0; i < 3; i++) s.choose(1);
  assert.equal(s.events.current, null, 'ba ván là hết');
  assert.ok(s.g.player.hp >= 1, 'cược máu không giết người');
});

test('hai bầy đánh nhau: đứng xa thì chúng tự giết nhau, tới gần thì quay sang người chơi', async () => {
  const s = await field('wild', 8); // chỗ đứng cách 13 đơn vị phải thoáng, không bầy nào đuổi nhau tràn tới
  s.events.start('feud');
  const e = s.events.current, mine = () => s.g.monsters.active.filter((m) => m.alive && m.room === e.band);
  assert.equal(mine().length, 10);
  s.g.player.place(e.x + 13, e.z);
  const from = mine().map((m) => [m, m.x, m.z]);
  for (let i = 0; i < 200 && mine().length > 8; i++) { s.g.time += 0.05; s.events.update(0.05); s.g.monsters.update(0.05); }
  assert.ok(from.some(([m, x, z]) => Math.hypot(m.x - x, m.z - z) > 0.3), 'chúng phải tự bước tới nhau');
  assert.equal(s.events.current.have, 0, 'con chết vì đồng loại không tính công người chơi');
  assert.ok(mine().length < 10, 'phải có con gục');
  assert.ok(!e.joined, 'người chơi đứng xa thì chưa bị để ý');
  assert.equal(new Combat(s.g).hurtHero(mine()[0], 10, mine()[1]), 0, 'cú vung trúng quái bầy kia không được làm sập vòng lặp');
  s.g.player.place(e.x, e.z);
  s.events.update(0.1);
  assert.ok(mine().every((m) => m.target === s.g.player));
  s.killAll();
  s.events.update(0.1);
  assert.equal(s.events.current, null);
  sane(s);
});

test('hai bầy đánh nhau: cú vung trúng đồng loại không tính như đánh người, trước đây làm game đứng hẳn', async () => {
  const s = await field();
  s.events.start('feud');
  const [[m], [o]] = s.events.current.sides, { hp } = o;
  assert.equal(Combat.prototype.hurtHero.call({ game: s.g }, o, 50, m), 0);
  assert.equal(o.hp, hp);
});

test('hai bầy đánh nhau tới cùng ở vùng nào cũng không vỡ ván: đòn quái trúng quái không đi qua luật của người chơi', async () => {
  for (const zone of ['wild', 'swamp', 'ash', 'abbey', 'frost', 'salt', 'harbor', 'coral', 'mill']) {
    const s = await field(zone), { g, events } = s;
    events.start('feud');
    const e = events.current, spot = { x: g.player.x, z: g.player.z };
    for (let i = 0; i < 900 && events.current === e; i++) { g.player.place(spot.x, spot.z); g.player.hp = g.player.maxHp; g.time += 0.05; events.update(0.05); g.monsters.update(0.05); g.combat.update(0.05); g.projectiles?.update?.(0.05); }
    if (events.current === e) assert.ok(e.sides.flat().length < 10, zone);
  }
});

test('gặp gỡ không chen khi đang có việc truyện, hết giờ thì tan êm, không lặp trong bốn lần gần nhất', async () => {
  const s = await field();
  s.events.clock = 0;
  for (const busy of [{ scenes: { quiet: true } }, { deeds: { quiet: true } }]) {
    Object.assign(s.g, { scenes: null, deeds: null }, busy);
    s.events.update(1);
    assert.equal(s.events.current, null);
  }
  const seen = [];
  for (let i = 0; i < 40; i++) {
    s.events.start();
    const { kind } = s.events.current;
    assert.ok(kind === 'boss' || !seen.slice(-3).includes(kind), `${kind} lặp sau ${seen.slice(-3)}`);
    seen.push(kind);
    s.events.lose();
    assert.equal(s.events.current, null);
  }
  assert.ok(Object.keys(ENCOUNTERS).every((k) => seen.includes(k)));
});

test('lời đồn: chương nào của hồi một cũng có, câu ngắn, không gạch ngang dài', () => {
  const any = rumorsOf('không có chương này');
  for (const { id } of CHAPTERS) assert.notEqual(rumorsOf(id), any, id);
  const all = [...CHAPTERS.map((c) => rumorsOf(c.id)), any].flat();
  assert.equal(new Set(all.map((r) => r[1])).size, all.length);
  for (const [who, text] of all) assert.ok(who && text.length < 120 && !/[—–]/.test(text), text);
});
