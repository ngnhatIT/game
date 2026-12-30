import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASSES } from '../src/classes/index.js';
import { TYPES } from '../src/entities/types.js';
import { DEEDS, SETTLERS as GIVERS } from '../src/rpg/deedsData.js';
import { noMaterials } from '../src/rpg/materials.js';
import { PAGES, SETS_OF_PAGES } from '../src/rpg/pages.js';
import { CHAPTERS, FOLK, VERDICTS } from '../src/rpg/story.js';
import { ACT2, CHAPTER_STEPS, FAREWELL, FATE_ASK, FATES, WEAVE2 } from '../src/rpg/story2.js';
import { REGIONS } from '../src/world/regions.js';

const PROPS = 'coinheap lens beacon ledger bunk shoe cage bell openGrave footprint snowprint shavings lantern crate altar statue well chest bones herb wreckage nameplate grave bowls stakes saltman scare mooring handlamp hatch namedGrave smallGrave sack valve forge stall'.split(' ');
const FOES = [...Object.keys(TYPES), 'drowned', 'salter', 'siren'];
const LAIRS = { boss: 'crypt3', ...Object.fromEntries(Object.values(REGIONS).filter((r) => r.lair).map((r) => [r.lair.boss, r.id])) };
// Người của truyện chính khai ở town/settlers.js; ai không có vùng là khách chỉ tới khi một bước mời.
const SETTLERS = { ...GIVERS, orsel: { region: 'salt' }, brannoc: { region: 'harbor' }, man: { region: 'coral' }, malgrath: {}, ferryman: {} };
const CAST = { ...FOLK, ...Object.fromEntries(Object.entries(SETTLERS).map(([id, s]) => [id, s.name ?? id])) };
const SIDES = ['sunken', 'foundry', 'ossuary', 'icehall', 'wreck'];
const NEEDS = {
  use: ['prop', 'name', 'n'], slay: ['name', 'type'], gather: ['item', 'n'], guard: ['prop', 'name', 'waves', 'foes', 'size'], moor: ['prop', 'name', 'n', 'waves', 'foes', 'size'], escort: ['npc', 'to', 'foes'],
  bear: ['prop', 'name', 'n', 'rule', 'ambush'], chase: ['prop', 'name', 'type', 'path', 'n', 'bolt'], trail: ['prop', 'name', 'n', 'rule', 'slip'],
  talk: ['npc', 'lines'], reach: [], boss: ['boss'], clear: [], choose: ['npc', 'lines', 'options'], dig: ['prop', 'name', 'n'],
};
const MODES = ['lamp', 'load', 'heavy', 'items', 'last', 'noise', 'still', 'beat', 'weak', 'drain', 'glyphs', 'hail'];
/** Động tác của một bước: kiểu bước cộng lối chơi riêng. */
const act = (s) => [s.do, ...MODES.filter((k) => s[k]), ...(s.do === 'bear' && s.npc ? ['dẫn người'] : [])].join('+');
/** Các đường đi của một việc: mỗi ngả một đường, không có lựa chọn thì một đường. */
const paths = (d) => (d.steps.find((s) => s.do === 'choose')?.options.map((o) => o.id) ?? [undefined]).map((pick) => d.steps.filter((s) => !s.pick || s.pick === pick));
const chapterIds = [...CHAPTERS, ...ACT2].map((c) => c.id);

const lineOk = (line) => {
  const [who, text] = Array.isArray(line) ? line : [null, line];
  if (who) assert.ok(CAST[who], `không ai tên ${who}`);
  assert.ok(text.length < (who ? 170 : 190), `dài quá: ${text}`);
};
const mats = (r) => { for (const id in r?.mats) assert.ok(id in noMaterials(), id); };
function stepOk(s, where) {
  assert.ok(NEEDS[s.do], `${where}: ${s.do}`);
  for (const key of NEEDS[s.do]) assert.ok(s[key], `${where}: ${s.do} thiếu ${key}`);
  assert.ok(REGIONS[s.region] && s.region !== 'town', `${where}: ${s.region}`);
  assert.ok(s.text && s.text.length < 60, `${where}: ${s.text}`);
  if (s.prop) assert.ok(PROPS.includes(s.prop), `${where}: ${s.prop}`);
  if (s.name) assert.ok(s.name.length <= 26, `${where}: ${s.name}`);
  if (s.npc) assert.ok(SETTLERS[s.npc], `${where}: ${s.npc}`);
  for (const type of [s.type, ...(s.foes ?? []), ...(s.ambush?.foes ?? []), s.from].filter(Boolean)) assert.ok(FOES.includes(type), `${where}: ${type}`);
  if (s.at) assert.ok(['start', 'mid', 'far', 'end'].includes(s.at), `${where}: ${s.at}`);
  if (s.to) assert.ok(['start', 'far', 'end'].includes(s.to), `${where}: ${s.to}`);
  if (s.do === 'use' && s.say) assert.equal(s.say.length, s.items?.length ?? s.n, `${where}: mỗi vật một câu`);
  if (s.do === 'boss') assert.equal(LAIRS[s.boss], s.region, `${where}: ${s.boss}`);
  if (s.do === 'clear') assert.ok(REGIONS[s.region].side, where);
  // Người đứng ngoài bãi chỉ nói chuyện ở chỗ mình đứng; ai không có chỗ thì hiện ra tại bước.
  if (s.npc) assert.ok([undefined, s.region].includes(SETTLERS[s.npc].region), `${where}: ${s.npc} không đứng ở ${s.region}`);
  if (s.names) assert.ok(s.names.length === s.n && s.names.every((n) => n.length < 20), where);
  if (s.do === 'dig') { for (const k in s.say) { assert.ok(k > 0 && k < s.n, where); lineOk(s.say[k][1]); } return; }
  if (s.who) assert.equal(s.who.length, s.n, where);
  if (s.within) assert.ok(s.lapse, where);
  if (s.right != null) assert.ok(s.right < s.n, where);
  if (s.calls) assert.equal(s.calls.length, s.waves, where);
  if (s.turn) { // phần thay theo lựa chọn vẫn phải là một bước đúng hợp đồng, cùng chỗ và cùng kiểu
    const [by, ways] = s.turn, picks = by === 'verdict' ? Object.keys(VERDICTS) : DEEDS.find((d) => d.id === by).steps.find((o) => o.do === 'choose')?.options.map((o) => o.id) ?? ['done'];
    for (const id in ways) { assert.ok(picks.includes(id), `${where}: ${id}`); assert.ok(!['do', 'region', 'n', 'prop'].some((k) => k in ways[id]), where); stepOk({ ...s, ...ways[id], turn: null }, `${where} ${id}`); }
  }
  if (s.items) assert.ok(s.slots.length === s.n && s.items.every((v) => v.to < s.n && v.clue), where);
  for (const line of [].concat((s.say ?? []).flatMap?.((v) => (Array.isArray(v) && Array.isArray(v[0]) || (Array.isArray(v) && / /.test(v[0])) ? v : [v])) ?? s.say, Object.values(s.cues ?? {}), s.lines ?? [], ...(s.options ?? []).map((o) => o.lines ?? []))) lineOk(line);
  for (const o of s.options ?? []) { assert.ok(o.id && o.name && o.sub && o.reward, where); assert.ok(!o.reward.gift, `${where}: quà vĩnh viễn không nằm ở lựa chọn`); mats(o.reward); }
}

test('bước của mọi chương và mọi việc đúng hợp đồng', () => {
  for (const id in CHAPTER_STEPS) {
    assert.ok(chapterIds.includes(id), id);
    CHAPTER_STEPS[id].forEach((s, i) => stepOk(s, `${id}.${i}`));
  }
  for (const { id } of ACT2) assert.ok(CHAPTER_STEPS[id], `${id} thiếu bước`);
  for (const id of ['kiln', 'bells', 'malgrath', 'winter']) assert.equal(CHAPTER_STEPS[id].at(-1).do, 'boss', id);
  for (const id of ['malgrath', 'winter']) assert.ok(!CHAPTER_STEPS[id].at(-1).ever, 'hai chương này phải hạ thêm một lần');
  const shapes = Object.values(CHAPTER_STEPS).map((list) => list.map((s) => s.do + (s.prop ?? '')).join());
  assert.equal(new Set(shapes).size, shapes.length, 'hai chương trùng công thức');
  for (const d of DEEDS) d.steps.forEach((s, i) => stepOk(s, `${d.id}.${i}`));
});

test('cảnh tiễn: khóa việc phụ và ngả chọn đều có thật, không quá một mạch thoại', () => {
  assert.ok(FAREWELL.length < 6);
  for (const [npc, id, ways] of FAREWELL) {
    const d = DEEDS.find((o) => o.id === id), picks = d.steps.find((s) => s.do === 'choose')?.options.map((o) => o.id) ?? ['done'];
    assert.equal(d.giver, npc);
    assert.deepEqual(Object.keys(ways).sort(), [...picks].sort(), id);
    Object.values(ways).forEach(lineOk);
  }
});

test('việc phụ: đủ mười hai, phủ mọi vùng, dẫn vào mọi hầm, ba kiểu bước trở lên', () => {
  assert.ok(DEEDS.length >= 12);
  assert.equal(new Set(DEEDS.map((d) => d.id)).size, DEEDS.length);
  assert.ok(!DEEDS.some((d) => chapterIds.includes(d.id)));
  for (const d of DEEDS) {
    assert.ok(d.name && d.why && d.hush && d.open.length && d.close.length, d.id);
    assert.equal(SETTLERS[d.giver]?.region, d.region, d.id);
    assert.ok(d.after === null || chapterIds.includes(d.after), d.id);
    for (const list of paths(d)) assert.ok(list.length >= 3 && list.length <= 4 && new Set(list.map(act)).size >= 3, d.id);
    [...d.open, ...d.close].forEach(lineOk);
    mats(d.reward);
    assert.ok(d.reward.gold && d.reward.xp && d.reward.gift, d.id);
  }
  assert.equal(new Set(DEEDS.map((d) => d.giver)).size, DEEDS.length);
  for (const id in REGIONS) if (REGIONS[id].gen === 'wild') assert.ok(DEEDS.some((d) => d.region === id), id);
  for (const id of SIDES) assert.ok(DEEDS.some((d) => d.steps.some((s) => s.region === id)), id);
  assert.ok(DEEDS.filter((d) => d.steps.some((s) => s.do === 'choose')).length >= 3);
  const items = DEEDS.flatMap((d) => d.steps).filter((s) => s.item).map((s) => s.item.id);
  assert.equal(new Set(items).size, items.length);
  assert.ok(!items.some((id) => Object.values(TYPES).some((t) => t.relic?.id === id)), 'trùng vật của việc vặt');
});

test('việc phụ không lặp khuôn: không trình tự nào quá hai lần, việc nào cũng có động tác riêng, mỗi ngả một bước khác', () => {
  const seen = {};
  for (const d of DEEDS) for (const key of new Set(paths(d).map((list) => list.map((s) => s.do).join()))) (seen[key] ??= []).push(d.id);
  for (const key in seen) assert.ok(seen[key].length <= 2, `${key}: ${seen[key]}`);
  for (const d of DEEDS) {
    assert.ok(d.steps.some((s) => ['bear', 'chase', 'trail', 'moor', 'escort'].includes(s.do) || MODES.some((k) => s[k])), `${d.id} chỉ có động tác chung`);
    const o = d.steps.find((s) => s.do === 'choose')?.options;
    if (!o) continue;
    const own = o.map((v) => d.steps.filter((s) => s.pick === v.id).map(act).join());
    assert.ok(own.every(Boolean) && new Set(own).size === o.length, d.id);
    for (const v of o) assert.ok(d.stay.some((s) => s.pick === v.id), `${d.id}: ngả ${v.id} không để lại gì`);
  }
});

test('hai việc đầu game: Wend nhờ ngay, Pell đợi khép chương I cho người mới khỏi ngợp; thưởng điểm kỹ năng và máu', () => {
  const near = DEEDS.filter((d) => d.region === 'wild');
  assert.ok(near.length === 2 && near.every((d) => d.after === { wend: null, pell: 'knock' }[d.giver] && d.steps.every((s) => s.region === 'wild')));
  assert.deepEqual(near.map((d) => Object.keys(d.reward.gift)[0]).sort(), ['life', 'points']);
});

test('tổng quà vĩnh viễn đúng thiết kế', () => {
  const sum = {};
  for (const d of DEEDS) for (const k in d.reward.gift) sum[k] = Math.round(((sum[k] ?? 0) + d.reward.gift[k]) * 1000) / 1000;
  assert.deepEqual(sum, { points: 5, life: 110, potions: 2, armor: 0.06, energy: 20, crit: 0.03, find: 0.15 });
});

test('Hồi Hai: bảy chương, đủ lời, ai nói cũng có tên', () => {
  assert.deepEqual(ACT2.map((c) => c.id), ['coins', 'lamp', 'hope', 'vorr', 'shoe', 'seat', 'crossing']);
  for (const c of ACT2) {
    assert.ok(CAST[c.giver] && c.act === 2 && c.reward.gold && REGIONS[c.aim.region] && c.aim.goal === 1 && c.aim.text.length < 60, c.id);
    assert.equal(c.aim.region, CHAPTER_STEPS[c.id][0].region, c.id);
    for (const line of [...c.open, ...c.close]) { assert.ok(Array.isArray(line)); lineOk(line); }
    for (const text of c.memory) { assert.equal(typeof text, 'string'); lineOk(text); }
    assert.deepEqual(Object.keys(c.hush), ['smith', 'merchant', 'seer', 'orsel', 'brannoc', 'man'], c.id);
    mats(c.reward);
  }
  assert.deepEqual(Object.keys(FATES), ['father', 'ferry']);
  for (const v of Object.values(FATES)) {
    for (const key of ['name', 'sub', 'title', 'told', 'after']) assert.ok(v[key], key);
    assert.deepEqual(Object.keys(v.after), Object.keys(ACT2[0].hush));
    [...v.end, ...v.coda, ...FATE_ASK].forEach(lineOk);
    mats(v);
  }
});

test('lời riêng: chèn đúng chỗ có thật, lớp và lựa chọn không giẫm lên nhau', () => {
  assert.deepEqual(Object.keys(WEAVE2).sort(), [...Object.keys(CLASSES), ...Object.keys(VERDICTS)].sort());
  const taken = { hero: new Set(), choice: new Set() };
  for (const key in WEAVE2) for (const id in WEAVE2[key]) for (const part in WEAVE2[key][id]) {
    const base = ACT2.find((c) => c.id === id)[part];
    taken[key in VERDICTS ? 'choice' : 'hero'].add(`${id}.${part}`);
    if (key in VERDICTS) assert.notEqual(part, 'memory', 'tranh ký ức tìm theo lời của chương');
    for (const [i, line] of Object.entries(WEAVE2[key][id][part])) {
      assert.ok(i <= base.length, `${key} ${id} ${part} ${i}`);
      assert.equal(Array.isArray(line), part !== 'memory');
      lineOk(line);
    }
  }
  for (const spot of taken.choice) assert.ok(!taken.hero.has(spot), spot);
});

test('chữ: không gạch ngang dài, không lẫn nghề của lớp khác, id người giao khai đủ', () => {
  const { necromancer, ...rest } = WEAVE2, all = JSON.stringify([ACT2, CHAPTER_STEPS, FATES, FATE_ASK, rest, DEEDS, GIVERS, PAGES, SETS_OF_PAGES]);
  assert.ok(necromancer);
  assert.doesNotMatch(all, /[–—]| - |\.\.\.\.|tử linh sư|nói chuyện với xác/i);
  const fresh = { deeds: { closed: [], choice: {} } };
  for (const [id, s] of Object.entries(GIVERS)) {
    assert.ok(s.name && s.title && s.look.cloth && s.look.trim && s.look.hair, id);
    assert.ok(!s.region || (REGIONS[s.region] && s.hush), id);
    assert.ok([undefined, 'end'].includes(s.at?.(fresh)), id);
    assert.ok(!('id' in s) && !(id in FOLK), id);
  }
});

test('mảnh thư mới chỉ nằm ở vùng trước đây chưa có trang', () => {
  assert.equal(new Set(PAGES.map((p) => p.id)).size, PAGES.length);
  const old = new Set(PAGES.slice(0, 16).map((p) => p.region));
  for (const p of PAGES.slice(16)) assert.ok(!old.has(p.region) && ['light', 'manifest', 'tally', 'reap'].includes(p.set), p.id);
});
