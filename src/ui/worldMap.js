import { WARDENS } from '../rpg/wardens.js';
import { toWorld } from '../world/dungeon.js';
import { REGIONS } from '../world/regions.js';
import { roomLevel } from '../entities/monsters.js';
import { roster } from '../entities/packs.js';
import { TYPES } from '../entities/types.js';
import { nextStop } from '../rpg/guide.js';
import { PAGES } from '../rpg/pages.js';
import { CHAPTERS, ROMAN } from '../rpg/story.js';
import { el, flag, put } from './dom.js';
import { chartArt, fogArt, H, labelBox, picture, PLACES, W } from './worldChart.js';

const IDS = Object.keys(PLACES), REACH = 3.2; // bước, đứng gần trụ chừng này thì đi được
const BOSSES = { matron: 'Mẹ Đầm Lầy', colossus: 'Khổng Lồ Tro', abbess: 'Nữ Tu Viện Trưởng Isolde', captain: 'Thuyền Trưởng Ysmay Vorr', ferryman: 'Người Lái Đò', boss: 'Malgrath, Chúa Tể Hài Cốt' };
const NORTH = CHAPTERS.findIndex((c) => c.id === 'sleep') + 1; // khép chương này thì đèo thông sang Hồi Hai
const late = (id) => REGIONS[id].act === 2;
const bossOf = (id) => REGIONS[id].lair?.boss ?? (REGIONS[id].boss ? 'boss' : null);
const slain = ({ zones, boss, feats }, id) => (id === 'boss' ? zones.depth > 1 || boss?.alive === false : (feats?.n[`boss:${id}`] ?? 0) > (feats?.n[`rift:${id}`] ?? 0));

/**
 * Những vùng đã từng đặt chân tới. `game.been` ghi từ khi có hải đồ; bản lưu cũ hơn thì suy từ trụ, bãi săn, mảnh thư, boss và chương đã qua.
 * Hoang Dã và tầng 1 luôn có sẵn trong `quests.camps` và `zones.records` nên hai chỗ đó không chứng minh được gì cho chúng.
 */
export function seenOf(game) {
  const { been, waypoints, quests, story, zones, den, rift, feats } = game, seen = new Set(['town', ...(been ?? []), ...(waypoints?.open ?? [])]);
  for (const c of quests?.camps ?? []) if (c.region !== 'wild') seen.add(c.region);
  for (const p of PAGES) if (story?.pages.includes(p.id)) seen.add(p.region);
  for (const c of CHAPTERS.slice(0, story?.at ?? 0)) if (c.aim) seen.add(c.aim.region);
  for (const id of IDS) if (Object.keys(zones.records?.[id]?.memo ?? {}).length || (bossOf(id) && slain({ zones, boss: game.boss, feats }, bossOf(id)))) seen.add(id);
  if (den?.rewarded) seen.add('den');
  if (rift?.best) seen.add('rift');
  // Tới được đâu thì đã đi qua mọi chỗ dọc đường từ thành, trừ hầm có hai cửa: có thể đã vào bằng cửa kia.
  for (const id of seen) if (REGIONS[id] && id !== 'town' && !(REGIONS[id].side && REGIONS[id].links[1])) seen.add(REGIONS[id].links[0]);
  return new Set(IDS.filter((id) => seen.has(id)));
}

/** Đang đứng chỗ mở được trụ: trong thành, hoặc cạnh một trụ đã thức. */
export function byStone({ zones, player, waypoints }) {
  const w = zones.current?.map?.waypoint;
  return zones.id === 'town' || Boolean(w && waypoints.open.has(zones.id) && Math.hypot(toWorld(w.x) - player.x, toWorld(w.z) - player.z) <= REACH);
}

/** Đi tới `id` bằng trụ được không; `reason` là câu hiện dưới thẻ. */
export function tripTo(game, id) {
  if (id !== game.zones.id && !REGIONS[id].waypoint) return { ok: false, reason: 'Nơi này không có trụ, phải đi bộ tới' };
  const r = game.waypoints.check(id);
  return r.ok && !byStone(game) ? { ok: false, reason: 'Trụ đã mở. Đứng cạnh trụ hoặc về thành rồi hãy đi' } : r;
}

/** Trạng thái của mọi vùng trên hải đồ: `seen` đã tới, `near` kế bên chỗ đã tới, `far` còn trong sương, `shut` bên kia đèo khi Hồi Hai chưa mở. */
export function atlasOf(game) {
  const seen = seenOf(game).add(game.zones.id), north = (game.story?.at ?? 0) >= NORTH || [...seen].some(late), state = {};
  for (const id of IDS) state[id] = seen.has(id) ? 'seen' : late(id) && !north ? 'shut' : REGIONS[id].links.some((to) => seen.has(to)) ? 'near' : 'far';
  return { state, north, seen: IDS.filter((id) => state[id] === 'seen'), near: IDS.filter((id) => state[id] === 'near') };
}

/** Việc đang làm, mỗi việc kèm vùng cuối cùng phải tới. */
export function flagsOf(game) {
  const { story, quests, deeds, scenes } = game, out = [], add = (kind, name, line, stop) => { if (stop?.region) out.push({ kind, name, line, region: stop.region }); };
  if (story?.chapter || scenes?.replaying) add('tale', story.chapter ? `${ROMAN[story.at]}: ${story.chapter.name}` : 'Chơi lại cảnh', story.chapter ? story.line : scenes.line, nextStop(game, 'story'));
  for (const d of deeds?.active ?? []) { const id = d.id ?? d; add('deed', d.name ?? deeds.def?.(id)?.name ?? '', deeds.line(id), deeds.stop(id)); }
  for (const q of quests?.active ?? []) add('errand', q.title, q.done ? 'Về trả việc' : '', nextStop(game, q));
  return out;
}

/** Nội dung thẻ của một vùng, đủ để vẽ mà không hỏi lại game. */
/** Bốn dấu tiến độ của vùng: trụ, hầm phụ, boss, mảnh thư. Vùng không có thứ nào thì bỏ dấu ấy. `all`: đã xong trọn. */
export function marksOf(game, id) {
  const def = REGIONS[id], n = game.feats?.n ?? {}, boss = bossOf(id), out = [];
  const caves = def.links.filter((to) => WARDENS[to] && to !== def.links[0]), pages = PAGES.filter((p) => p.region === id);
  const put = (key, name, have, all) => all && out.push({ key, name, have, all });
  if (id !== 'town') put('stone', 'Trụ', Number(Boolean(game.waypoints?.open.has(id))), Number(Boolean(def.waypoint)));
  put('cave', 'Hầm phụ', caves.filter((to) => n[`warden:${to}`]).length, caves.length);
  put('boss', 'Boss', Number(Boolean(boss && slain(game, boss))), Number(Boolean(boss)));
  put('page', 'Mảnh thư', pages.filter((p) => game.story.pages.includes(p.id)).length, pages.length);
  return out;
}
const caveLine = (game, to, state) => {
  if (state !== 'seen') return state === 'near' ? `${REGIONS[to].name} (chưa vào)` : 'còn một lối chưa rõ';
  const n = game.feats?.n ?? {}, w = WARDENS[to];
  return `${REGIONS[to].name}${w && n[`warden:${to}`] ? ` (đã hạ ${w.name})` : w && n[`met:${to}`] ? ` (${w.name} còn giữ)` : ''}`;
};
export function cardOf(game, id, atlas = atlasOf(game), flags = flagsOf(game)) {
  const def = REGIONS[id], state = atlas.state[id], { depth } = game.zones, level = (far) => Math.max(1, Math.round(roomLevel(far, depth, def.tier)));
  if (state === 'far' || state === 'shut') return { state, name: 'Chưa rõ', sub: 'Sương còn che kín. Đi tiếp từ một nơi đã tới thì nét mực mới hiện ra.', rows: [], jobs: [] };
  const rows = [], seen = state === 'seen', boss = bossOf(id), caves = def.links.filter((to) => REGIONS[to].side && to !== def.links[0]), pages = PAGES.filter((p) => p.region === id);
  const jobs = flags.filter((f) => f.region === id);
  if (id !== 'town' && id !== 'rift') rows.push(['Độ khó', `${level(33)} đến ${level(def.size * 1.85)}`]);
  if (id === 'rift') rows.push(['Độ khó', game.rift?.best ? `đã khép tới bậc ${game.rift.best}` : 'tăng theo từng bậc']);
  if (seen) {
    if (id !== 'town') rows.push(['Hay gặp', id === 'rift' ? 'đủ mọi loài' : roster(id).slice(0, 4).map((t) => TYPES[t].name).join(', ')]);
    if (boss) rows.push(['Kẻ giữ đất', `${BOSSES[boss]}${slain(game, boss) ? ', đã từng hạ' : ''}`]);
    const keeper = WARDENS[id], n = game.feats?.n ?? {};
    if (keeper) rows.push(['Kẻ giữ hầm', n[`met:${id}`] || n[`warden:${id}`] ? `${keeper.name}, ${keeper.title}${n[`warden:${id}`] ? ', đã từng hạ' : ''}` : 'chưa gặp']);
    if (caves.length) rows.push([def.side ? 'Thông sang' : 'Hầm phụ', caves.map((to) => caveLine(game, to, atlas.state[to])).join(', ')]);
    if (pages.length) rows.push(['Mảnh thư', `${pages.filter((p) => game.story.pages.includes(p.id)).length} trên ${pages.length}`]);
    const offers = [...(game.deeds?.defs ?? []).filter((d) => d.region === id && game.deeds.state(d.id) === 'offer').map((d) => ({ kind: 'offer', name: d.name, line: 'Có người đang đợi để nhờ' }))];
    if (id === 'town') {
      const n = Object.keys(game.quests?.board ?? {}).filter((npc) => game.quests.state(npc) === 'offer').length;
      if (n) offers.push({ kind: 'offer', name: 'Việc vặt', line: `${n} người trong thành có việc cần nhờ` });
    }
    jobs.push(...offers);
  } else rows.push(['Lối tới', `từ ${REGIONS[def.links.find((to) => atlas.state[to] === 'seen')].name}`]);
  return { state, name: def.name, sub: def.sub, rows, jobs, marks: seen ? marksOf(game, id) : [] };
}

const pct = (v, all) => `${(v / all) * 100}%`;
const GUIDE = 'Mũi tên để chọn, Esc để đóng';

/** Hải đồ toàn màn hình, cũng là bảng của trụ dịch chuyển. Ngoài bãi thì game dừng trong lúc xem. */
export class WorldMap {
  constructor(game, root) {
    Object.assign(this, { game, isOpen: false, at: 'town', places: {}, hold: false });
    const node = (this.node = el('section', 'atlas', root));
    node.tabIndex = -1;
    node.inert = true;
    node.setAttribute('role', 'dialog');
    node.setAttribute('aria-modal', 'true');
    node.setAttribute('aria-label', 'Bản đồ thế giới');
    const view = (this.view = el('div', 'atlas-view', node)), sheet = (this.sheet = el('div', 'atlas-sheet', view));
    this.land = el('img', 'atlas-land', sheet);
    this.fog = el('img', 'atlas-fog', sheet);
    for (const n of [this.land, this.fog]) n.alt = '';
    this.sealed = el('p', 'atlas-sealed', sheet, 'Đèo còn kín tuyết. Selvane chưa mở cổng bắc.');
    const group = el('div', 'atlas-places', sheet);
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Các vùng');
    for (const id of IDS) this.places[id] = this.#place(group, id);
    const card = (this.card = el('aside', 'atlas-card', node)), close = el('button', 'close', card, '×');
    close.setAttribute('aria-label', 'Đóng bản đồ thế giới');
    close.addEventListener('click', () => this.close());
    this.count = el('p', 'atlas-count', card);
    this.slip = el('div', 'atlas-slip', card);
    this.slip.setAttribute('aria-live', 'polite');
    this.note = el('p', 'atlas-note', card);
    this.note.setAttribute('role', 'status');
    el('p', 'atlas-guide', card, GUIDE);

    const opener = el('button', 'atlas-open', root);
    opener.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l2.6 8.400L23 12l-8.400 2.600L12 23l-2.600-8.400L1 12l8.400-2.600Z" fill="currentColor"/><circle cx="12" cy="12" r="2" fill="#14110e"/></svg><kbd>O</kbd>';
    opener.title = 'Bản đồ thế giới (O)';
    opener.setAttribute('aria-label', 'Mở bản đồ thế giới');
    opener.addEventListener('click', () => { opener.blur(); this.open(); });
    root.querySelector('.minimap')?.after(opener); // cùng lớp với bản đồ góc: bảng nào mở ra cũng phủ lên nút

    node.addEventListener('mousedown', (e) => e.preventDefault()); // giữ focus trong bản đồ để phím không câm
    node.addEventListener('keydown', (e) => this.#key(e));
    // Focus lỡ rơi ra ngoài thì vẫn phải đóng được.
    addEventListener('keydown', (e) => { if (this.isOpen && !e.repeat && (e.key === 'Escape' || e.code === 'KeyO')) this.close(); });
  }

  #place(group, id) {
    const p = PLACES[id], b = el('button', `place${p.side ? ' beside' : ''}`, group);
    Object.assign(b.style, { left: pct(p.x - p.r, W), top: pct(p.y - p.h, H), width: pct(p.r * 2, W), height: pct(p.h, H) });
    const label = el('span', 'place-name', b), box = labelBox(id);
    Object.assign(label.style, p.side ? { left: pct(box.x - p.x + p.r, p.r * 2) } : {});
    el('i', 'place-stone', label).setAttribute('aria-hidden', 'true');
    el('span', '', label, p.name ?? REGIONS[id].name);
    const pins = el('span', 'place-pins', b);
    pins.setAttribute('aria-hidden', 'true');
    b.addEventListener('pointerenter', () => this.show(id));
    b.addEventListener('focus', () => this.show(id));
    b.addEventListener('click', () => this.go(id));
    return { b, pins };
  }

  toggle() { if (this.isOpen) this.close(); else this.open(); }

  /** `lift`: vẽ lại lớp sương lúc Hồi Hai còn đóng rồi cho nó tan, dùng ngay sau màn chuyển hồi. */
  open(lift = false) {
    if (this.isOpen) return;
    const { game: g } = this;
    for (const p of g.ui.panels) if (p !== this && p.isOpen) (p.close ?? p.toggle).call(p);
    this.isOpen = true;
    this.hold = g.running && !g.paused && !g.zones.inTown; // ngoài bãi thì dừng game, tấm da che kín màn hình
    if (this.hold) g.paused = true;
    g.input?.reset();
    if (!this.land.src) this.land.src = chartArt();
    this.refresh(lift);
    this.node.classList.add('on');
    this.node.inert = false;
    g.audio?.play('ui');
    this.at = g.zones.id;
    this.show(this.at);
    this.node.focus({ preventScroll: true });
    this.places[this.at].b.scrollIntoView({ block: 'center', inline: 'center' }); // cửa sổ hẹp thì tấm da rộng hơn khung
  }

  close() {
    if (!this.isOpen) return;
    const { game: g } = this;
    this.isOpen = false;
    if (this.hold) g.paused = this.hold = false;
    this.node.classList.remove('on');
    if (this.node.contains(document.activeElement)) document.activeElement.blur();
    this.node.inert = true;
    g.input?.reset();
    g.audio?.play('ui');
  }

  refresh(lift) {
    const { game: g } = this, atlas = (this.atlas = atlasOf(g)), { state, north, seen, near } = atlas;
    this.flags = flagsOf(g);
    this.moving = byStone(g);
    const old = lift ? fogArt(new Set(seen.filter((id) => !late(id))), new Set(near.filter((id) => !late(id)))) : this.fog.src, now = fogArt(new Set(seen), new Set(near));
    this.fog.src = now;
    if (old && old !== now) { // vừa đi thêm được: sương cũ tan ra trước mắt
      const gone = el('img', 'atlas-fog lift');
      gone.alt = '';
      gone.src = old;
      gone.addEventListener('animationend', () => gone.remove());
      this.fog.after(gone);
    }
    this.sealed.hidden = north;
    flag(this.node, 'moving', this.moving);
    const all = IDS.filter((id) => state[id] !== 'shut').length;
    put(this.count, `Đã tới ${seen.length} trên ${all} nơi`);
    for (const id of IDS) {
      const { b, pins } = this.places[id], open = g.waypoints.open.has(id), here = id === g.zones.id, mine = this.flags.filter((f) => f.region === id), known = state[id] === 'seen' || state[id] === 'near';
      b.hidden = state[id] === 'shut';
      for (const s of ['seen', 'near', 'far']) flag(b, s, state[id] === s);
      flag(b, 'open', open);
      flag(b, 'here', here);
      if (here) b.setAttribute('aria-current', 'location');
      else b.removeAttribute('aria-current');
      b.setAttribute('aria-disabled', String(!tripTo(g, id).ok)); // vẫn focus được để đọc thẻ nên không dùng `disabled`
      b.setAttribute('aria-label', [known ? REGIONS[id].name : 'Nơi chưa rõ', here && 'bạn đang ở đây', state[id] === 'near' && 'chưa tới', open && !here && 'trụ đã mở', mine.length && `${mine.length} việc đang làm`].filter(Boolean).join(', '));
      pins.replaceChildren();
      if (here) el('i', 'pin-here', pins);
      for (const kind of ['tale', 'deed', 'errand']) if (mine.some((f) => f.kind === kind)) el('i', `pin-flag ${kind}`, pins);
    }
  }

  /** Vẽ thẻ của vùng `id`. */
  show(id) {
    const { game: g, slip } = this, card = cardOf(g, id, this.atlas, this.flags);
    this.at = id;
    for (const o of IDS) flag(this.places[o].b, 'picked', o === id);
    slip.replaceChildren();
    if (card.state === 'seen' || card.state === 'near') {
      const art = el('img', `slip-art ${card.state}`, slip);
      art.alt = '';
      art.src = picture(id);
    }
    el('h2', '', slip, card.name);
    el('p', 'slip-sub', slip, card.sub);
    if (card.marks?.length) {
      const strip = el('ul', 'slip-marks', slip);
      for (const { key, name, have, all } of card.marks) {
        const m = el('li', `mark-${key}${have >= all ? ' full' : ''}`, strip);
        el('i', '', m).setAttribute('aria-hidden', 'true');
        el('span', '', m, name);
        el('b', '', m, all > 1 ? `${have}/${all}` : have ? 'xong' : 'chưa');
      }
    }
    if (card.rows.length) {
      const list = el('dl', '', slip);
      for (const [k, v] of card.rows) { const row = el('div', '', list); el('dt', '', row, k); el('dd', '', row, v); }
    }
    for (const job of card.jobs) {
      const row = el('div', `slip-job ${job.kind}`, slip);
      el('i', `pin-flag ${job.kind}`, row).setAttribute('aria-hidden', 'true');
      const text = el('p', '', row);
      el('b', '', text, job.name);
      if (job.line) el('span', '', text, job.line);
    }
    const { ok, reason } = tripTo(g, id);
    this.say(card.state === 'far' ? '' : ok ? 'Bấm để dịch chuyển tới đây' : reason, ok ? 'go' : '');
  }

  say(text, cls = '') {
    put(this.note, text);
    flag(this.note, 'go', cls === 'go');
    flag(this.note, 'bad', cls === 'bad');
  }

  go(id) {
    const { game: g } = this;
    this.show(id);
    const r = tripTo(g, id);
    if (r.ok) {
      this.close(); // trước khi đi: game đang dừng thì màn tối không chạy
      return void g.waypoints.travel(id);
    }
    if (!this.moving || this.atlas.state[id] === 'far' || id === g.zones.id) return; // chỉ đang xem, thẻ đã nói đủ
    this.say(r.reason, 'bad');
    g.audio?.play('deny');
  }

  #key(e) {
    e.stopPropagation();
    if (e.key === 'Escape' || e.code === 'KeyO') { e.preventDefault(); if (!e.repeat) this.close(); return; }
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key], all = [...this.node.querySelectorAll('button')].filter((b) => !b.hidden);
    if (e.key === 'Tab') {
      e.preventDefault();
      const at = all.indexOf(document.activeElement);
      return void all[at < 0 ? (e.shiftKey ? all.length - 1 : 0) : (at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
    }
    if (dir) {
      e.preventDefault();
      const to = beside(this.at, dir, IDS.filter((id) => !this.places[id].b.hidden));
      return void (to && this.places[to].b.focus());
    }
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
  }
}

/** Vùng gần nhất về một phía, để phím mũi tên đi theo mắt nhìn chứ không theo thứ tự trong bảng. */
export function beside(from, [dx, dy], ids = IDS) {
  const a = PLACES[from];
  let best = null, least = Infinity;
  for (const id of ids) {
    const x = PLACES[id].x - a.x, y = PLACES[id].y - a.y, along = x * dx + y * dy, off = Math.abs(x * dy) + Math.abs(y * dx);
    if (id === from || along < 20 || off > along * 2.2) continue;
    if (along + off * 2 < least) { best = id; least = along + off * 2; }
  }
  return best;
}
