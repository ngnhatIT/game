import assert from 'node:assert/strict';
import test from 'node:test';
import { alive, makeGame, press, run, slay } from './cr-001-world.js';
import { DEEDS, SETTLERS as OWN } from '../src/rpg/deedsData.js';
import { DEED_PROPS } from '../src/town/deedProps.js';
import { SETTLERS } from '../src/town/settlers.js';
import { REGIONS } from '../src/world/regions.js';

const shut = (g, id, pick) => { g.deeds.closed.push(id); if (pick) g.deeds.choice[id] = pick; g.deeds.rev++; };
const wire = (o) => JSON.parse(JSON.stringify(o));

test('việc nào khép rồi cũng để lại thứ nhìn thấy được, ngả nào cũng có, còn nguyên sau khi tải lại', async () => {
  for (const d of DEEDS) {
    assert.ok(d.stay?.length, `${d.id} không để lại gì`);
    const picks = d.steps.find((s) => s.do === 'choose')?.options.map((o) => o.id) ?? [undefined];
    for (const s of d.stay) {
      assert.ok(!s.pick || picks.includes(s.pick), `${d.id}: ngả ${s.pick}`);
      assert.ok(REGIONS[s.region] && (s.npc ? SETTLERS[s.npc]?.hush : DEED_PROPS[s.prop] && s.say.length), d.id);
      if (s.on != null) assert.equal(s.say.length, d.steps[s.on].n);
    }
    for (const pick of picks) {
      const g = await makeGame({ chapter: 'end', deeds: {} }), mine = d.stay.filter((s) => !s.pick || s.pick === pick);
      assert.ok(mine.length || d.id === 'emptyslot' || d.id === 'letters', `${d.id} ngả ${pick} không đổi gì`);
      shut(g, d.id, pick);
      g.deeds.load(wire(g.deeds.save()));
      for (const s of mine) {
        if (g.zones.id !== s.region) g.zones.enter(s.region);
        run(g, 0.2);
        if (s.npc) assert.ok(g.deeds.folk().includes(s.npc) && g.deeds.stand(s.npc), `${d.id}: ${s.npc} vắng mặt`);
        else assert.ok(g.deeds.things().some((t) => t.name === s.name && t.say), `${d.id}: thiếu ${s.name}`);
      }
    }
  }
});

test('hệ quả bấm F đọc được, đọc lại bao lần cũng được, không động tới bước nào', async () => {
  const g = await makeGame({ chapter: 'end', zone: 'wild', deeds: {} });
  shut(g, 'rings', 'bury');
  run(g, 0.2);
  const graves = g.zones.current.site.targets.filter((o) => o.name === 'Mộ có tên');
  assert.equal(graves.length, 3);
  for (let i = 0; i < 2; i++) { press(g, graves[1]); assert.match(g.tales.at(-1)[0], /^Osric/); g.closeTale(); }
});

test('Mosk và Sơ Áo Xám đi hẳn theo đúng ngả, Ines sang đứng cạnh Brannoc khi việc đã khép', async () => {
  for (const [id, pick, npc, zone] of [['stakes', 'exile', 'mosk', 'swamp'], ['emptyslot', 'dead', 'veil', 'abbey']]) {
    const g = await makeGame({ chapter: 'end', zone, deeds: {} });
    g.deeds.choice[id] = pick; // đã chọn mà chưa trả việc thì người ấy còn phải đứng đó
    assert.ok(g.deeds.folk().includes(npc));
    shut(g, id, pick);
    assert.ok(!g.deeds.folk().includes(npc), `${npc} vẫn còn`);
  }
  const g = await makeGame({ chapter: 'end', zone: 'harbor', deeds: {} }), far = g.deeds.stand('ines'), pal = g.deeds.stand('brannoc');
  g.deeds.choice.letters = 'tell';
  assert.deepEqual(g.deeds.stand('ines'), far, 'chưa trả việc thì chưa dời đi trước mặt người chơi');
  shut(g, 'letters', 'tell');
  const now = g.deeds.stand('ines');
  assert.ok(Math.hypot(now.x - pal.x, now.z - pal.z) < 20 && Math.hypot(far.x - pal.x, far.z - pal.z) > 60);
  for (const id in OWN) { const { hush } = OWN[id]; if (typeof hush === 'function') assert.equal(typeof hush(g), 'string', id); }
});

test('Tobin đứng cạnh bàn thờ đọc tên, quái gần đó dừng tay lại nghe; dẫn đường vẫn chỉ vào bàn thờ', async () => {
  const g = await makeGame({ chapter: 'end', zone: 'abbey', deeds: {} }), { deeds } = g;
  deeds.accept('readnames');
  const j = deeds.active[0];
  Object.assign(j, { at: 2 });
  deeds.rev++;
  const [altar] = deeds.spots(j), at = deeds.stand('tobin'), l = Math.hypot(at.x - altar.x, at.z - altar.z);
  assert.ok(l > 2.7 && l < 9, `đứng cách ${l}`);
  assert.equal(deeds.stop('readnames').kind, 'stage');
  run(g, 0.2);
  g.player.place(at.x + 1, at.z + 1);
  assert.ok(deeds.speak('tobin'), 'bấm vào Tobin cũng là bắt đầu giữ bàn thờ');
  assert.ok(deeds.held);
  assert.equal(deeds.speak('tobin'), false, 'đang giữ rồi thì không gọi lại');
  assert.ok(deeds.folk().includes('tobin'));
  let still = false;
  run(g, 25, () => { still ||= alive(g).some((m) => m.room?.deed && m.stunUntil > g.time + 2); return still; });
  assert.ok(still, 'không con nào dừng lại');
  assert.ok(g.says.some((s) => s.name === 'Tobin'));
  for (let i = 0; i < 400 && deeds.held; i++) { for (const m of deeds.foes()) slay(g, m); run(g, 0.5); }
  assert.equal(deeds.state('readnames'), 'ready');
});

test('mười phút đầu không dồn: ván mới chỉ có việc của Wend, chuyện bất ngờ đợi khép chương đầu hoặc cấp 4', async () => {
  const g = await makeGame({ chapter: 'knock', zone: 'wild', deeds: {} }), offers = () => DEEDS.filter((d) => d.region === 'wild' && g.deeds.state(d.id) === 'offer').map((d) => d.id);
  assert.deepEqual(offers(), ['latehome']);
  g.events.clock = 0;
  g.events.update(0.1);
  assert.equal(g.events.current, null);
  g.player.level = 4;
  g.events.update(0.1);
  assert.ok(g.events.current);
  g.story.at = 1;
  assert.deepEqual(offers(), ['latehome', 'rings']);
});

test('gặp gỡ chưa ai đụng nhường chỗ cho việc phụ; đang đánh dở thì vẫn phải đợi', async () => {
  for (const [kind, ok] of [['wager', true], ['convoy', false]]) {
    const g = await makeGame({ chapter: 'end', zone: 'abbey', deeds: {} }), { deeds, events } = g;
    deeds.accept('readnames');
    deeds.active[0].at = 2;
    deeds.rev++;
    run(g, 0.2);
    events.start(kind);
    press(g, g.zones.current.site.targets.find((o) => o.kind === 'deed' && o.name === 'Bàn thờ ngoài trời'));
    assert.equal(Boolean(deeds.held), ok, kind);
  }
});

test('kẻ có tên của việc phụ không đứng chung phòng với kẻ giữ hầm', async () => {
  for (const seed of [7, 21, 99]) {
    const g = await makeGame({ chapter: 'end', zone: 'icehall', seed, deeds: {} }), { map } = g.zones.current, { far, end } = g.deeds.places.marks;
    assert.ok(Math.hypot(far.x - end.x, far.z - end.z) > 12, `hạt ${seed}`);
    assert.ok(map.end);
  }
});
