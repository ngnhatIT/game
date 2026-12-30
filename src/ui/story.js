import './story.css';
import { artOf as artFor, CHAPTERS, INTRO, intro, nameOf, ROMAN, VERDICTS, whereIs } from '../rpg/story.js';
import { FATES } from '../rpg/story2.js';
import { SETTLERS } from '../town/settlers.js';
import { origin } from '../rpg/origins.js';
import { PAGES, pagesOf, SETS_OF_PAGES } from '../rpg/pages.js';
import { REGION } from '../rpg/scenes.js';
import { RARITIES } from '../loot/items.js';
import { OUTFITS } from '../loot/outfits.js';
import { REGIONS } from '../world/regions.js';
import { el, flag, put, rewardList } from './dom.js';
import { ICONS } from './icons.js';
import { plate, PLATE_IDS, setBeat } from './plates.js';
import { calm } from './settings.js';
import { Sheet } from './sheet.js';

const TITLES = { smith: 'Thợ Rèn', merchant: 'Thương Nhân', seer: 'Bà Đồng' };
const TOLLS = { knock: 2, bells: 1, debt: 2, 'own-paladin': 1 }; // tranh nào có chuông rung ở câu thứ mấy
/** Tranh của một câu; chương chưa có tranh thì chỉ có lời. */
const artOf = (text) => { const art = artFor(text); return art && PLATE_IDS.includes(art.id) ? art : null; };
const KEEP = 4, RUN = 7; // lời giao việc dài hơn chừng này câu thì phần sau nói với theo; hai chuyện liền nhau quá số trang này thì để người nghe tự bấm tiếp
const EARLY = 350; // ms: đang đánh dở mà cảnh hiện ra thì cú bấm ấy là đánh, không phải qua câu
const NEXT = ['Enter', ' ', 'f', 'F', 'ArrowRight'];
const spoils = ({ item, outfit, ...rest }) => [
  ...rewardList(rest), ...(item ? [{ text: `1 món ${RARITIES[item].name}`, color: RARITIES[item].color }] : []),
  ...(outfit ? [{ text: `trang phục ${OUTFITS[outfit].name}`, color: '#d9b8ff' }] : []),
];

/** Đặt câu thành từng chữ hiện nối nhau, nghỉ lâu hơn sau dấu câu. */
function speak(node, text) {
  node.replaceChildren();
  let at = 0;
  for (const word of text.split(' ')) {
    const w = el('span', 'w', node, word);
    w.style.animationDelay = `${at}ms`;
    node.append(' ');
    at += 42 + (/[.?!:]$/.test(word) ? 240 : word.endsWith(',') ? 110 : 0);
  }
}

/** Cảnh thoại: từng câu một, bấm đâu cũng qua câu, Esc bỏ qua cả cảnh. Ký ức có tranh, lời thoại thì máy quay tiến vào người nói. */
export class Tale {
  constructor(game, root) {
    this.game = game;
    this.root = root;
    this.node = this.view = this.leave = null;
  }

  /** Góc máy cảnh thoại đang mượn, main.js đưa cho CameraRig mỗi khung; null là trả lại cho nhân vật. */
  get shot() { return this.node?.isConnected ? this.view : null; }

  /** Khung chung của mọi cảnh. Ngoài thành thì dừng game, quái không đánh người đang đọc. `leave` tháo khung rồi gọi `then`. */
  #stage(cls, label) {
    const { game: g, root } = this;
    root.querySelector('.modal')?.remove();
    g.ui.bannerNode?.remove();
    g.input?.reset(); // phím đang giữ không được kẹt sau khi đóng
    const m = (this.node = el('div', `modal tale ${cls}`, root)); // lớp `modal` khóa điều khiển nhân vật
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', label);
    m.addEventListener('mousedown', (e) => e.preventDefault()); // không rơi focus khỏi nút
    this.view = null;
    const hold = g.running && !g.paused && !g.zones?.inTown;
    if (hold) g.paused = true;
    const leave = (this.leave = (then) => {
      this.leave = null;
      if (this.actor) this.actor.facing = this.actor = null;
      m.remove();
      if (hold) { g.paused = false; g.input?.reset(); }
      then?.();
    });
    return { m, leave };
  }

  /** Hộp thoại khác thế chỗ khung đang mở, ví dụ gục đúng khung hình bấm F: trả lại game, không chạy `then` vì chưa ai đọc xong. */
  drop() { this.leave?.(); }

  #look(who) {
    const { deeds, player: p } = this.game, n = deeds?.target(who);
    if (this.actor) this.actor.facing = this.actor = null;
    if (!n || calm()) return (this.view = null);
    // Người chơi đứng chắn giữa máy và người nói thì lệch máy để họ nằm bên phải khung: vũ khí ở tay phải, đứng bên trái sẽ che mặt người nói.
    const a = Math.atan2(p.x - n.x, p.z - n.z) - Math.PI / 4, off = Math.atan2(Math.sin(a), Math.cos(a));
    const turn = Math.abs(off) < 1.6 ? Math.max(-0.8, Math.min(0.6, off - 0.8)) : 0, d = off - turn;
    // Người chơi đứng phía sau người nói thì họ chỉ xoay nửa người, để máy còn thấy mặt.
    if (n.kind === 'npc') {
      n.facing = Math.PI / 4 + turn + Math.max(-1, Math.min(1, Math.atan2(Math.sin(d), Math.cos(d))));
      if (this.game.paused) n.yaw = n.facing; // ngoài bãi thời gian đứng, không ai tự xoay được
      this.actor = n;
    }
    return (this.view = { x: n.x, z: n.z, turn });
  }

  /** `lines`: chuỗi là lời kể, `[ai, câu]` là lời thoại. `then` gọi đúng một lần, kể cả khi bỏ qua. */
  play(lines, then, cls = '') {
    if (lines === INTRO) lines = intro();
    const { m, leave } = this.#stage(cls, 'Cốt truyện'), { game: g } = this;
    const stage = el('div', 'tale-stage', m), box = el('div', 'tale-box', m);
    const name = el('b', 'tale-name', box), text = el('p', 'tale-text', box);
    text.setAttribute('aria-live', 'polite');
    const foot = el('div', 'tale-foot', box), pips = el('span', 'tale-pips', foot), skip = el('button', 'tale-skip', foot, 'Bỏ qua (Esc)'), next = el('button', 'tale-next', foot);
    for (const _ of lines) el('i', '', pips);
    let at = -1, shown = null;
    const born = performance.now(), early = (e) => at === 0 && e.timeStamp - born < EARLY;
    const end = () => leave(then);
    const paint = (art) => {
      if (art?.id !== shown) {
        for (const old of stage.children) { old.classList.add('gone'); setTimeout(() => old.remove(), 1000); }
        if (art) { const f = el('div', 'tale-plate', stage); f.innerHTML = plate(art.id); }
        shown = art?.id;
      }
      if (art) setBeat(stage.lastChild, art.beat, [g.story?.choice, g.story?.fate]);
      flag(m, 'dream', Boolean(art));
    };
    const step = () => {
      if (++at >= lines.length) return end();
      const line = lines[at], [who, said] = Array.isArray(line) ? line : [null, line], art = who ? null : artOf(said);
      flag(m, 'told', !who);
      paint(art);
      if (who) this.#look(who);
      put(name, who ? [nameOf(who), TITLES[who] ?? SETTLERS[who]?.title].filter(Boolean).join(', ') : art && !/^(intro|coda)/.test(art.id) ? 'Ký ức' : '');
      speak(text, said);
      [...pips.children].forEach((n, i) => flag(n, 'on', i <= at));
      put(next, at === lines.length - 1 ? 'Xong' : 'Tiếp');
      if (art && TOLLS[art.id] === art.beat) g.audio.play('bell', { volume: 0.5 });
      else if (at) g.audio.play('ui');
    };
    m.addEventListener('click', (e) => { if (!early(e)) e.target === skip ? end() : step(); });
    m.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === next ? skip : next).focus(); return; }
      if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) end(); return; }
      if (e.target === skip && (e.key === 'Enter' || e.key === ' ')) return; // để nút tự bấm
      if (!NEXT.includes(e.key)) return;
      e.preventDefault();
      if (!e.repeat && !early(e)) step();
    });
    step();
    next.focus({ preventScroll: true });
  }

  /** Nghe `lines` rồi chọn một trong `options` `[{id, name, sub}]`; `then(id)`. */
  ask(lines, options, npc, then) { this.play(lines, () => this.#choose(npc, options, then)); }

  /** Vài ngả, phải chọn một; Esc không bỏ qua được. */
  #choose(who, options, then) {
    const { m, leave } = this.#stage('choice', 'Lựa chọn'), row = el('div', 'tale-choices', m);
    this.#look(who);
    const born = performance.now();
    for (const { id, ...v } of options) {
      const b = el('button', '', row);
      el('b', '', b, v.name);
      if (v.sub) el('span', '', b, v.sub);
      b.addEventListener('click', (e) => { if (!(e.timeStamp - born < EARLY)) leave(() => then(id)); }); // chọn rồi không đổi được: cú bấm qua câu không được trúng nút
    }
    const all = [...row.children];
    m.addEventListener('keydown', (e) => {
      e.stopPropagation();
      const step = { Tab: e.shiftKey ? -1 : 1, ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
      if (step) { e.preventDefault(); all[(all.indexOf(document.activeElement) + step + all.length) % all.length].focus(); }
    });
    // Người đang bấm Space liên tục để qua thoại không được lỡ tay chọn: phải tự đưa focus vào nút.
    m.tabIndex = -1;
    m.focus({ preventScroll: true });
  }

  /** Nói chuyện với `npc`; false nếu người này chưa có gì để kể (mở cửa hàng như thường). */
  talk(npc, then) {
    const { game: g } = this, { story, ui, deeds } = g;
    if (!story.waits(npc)) return deeds?.speak(npc) || this.#errand(npc); // chuyện chính chờ kể thì đi trước mọi việc khác
    if (story.asks) {
      this.ask(story.before(), Object.entries(story.asks).map(([id, v]) => ({ id, ...v })), npc, (id) => {
        const v = story.choose(id);
        g.audio.play(id === 'bell' ? 'bell' : 'reveal', g.player);
        this.talk(npc, () => ui.feat('tale', `Danh hiệu: ${v.title}`, `${v.told} Nhận ${rewardList(v).map((r) => r.text).join(', ')}`));
      });
      return true;
    }
    const lines = [...story.scene(), ...(story.done ? story.coda() : [])], tail = story.done ? [] : lines.splice(KEEP);
    this.play(lines, () => {
      const over = story.hear();
      if (tail.length) story.voice.tail(tail.map((o) => (Array.isArray(o) ? [nameOf(o[0]), o[1]] : ['', o])));
      then?.();
      if (!over) return void ui.feat('tale', `${ROMAN[story.at]}: ${story.chapter.name}`, story.chapter.aim.text);
      g.player.refreshStats();
      ui.inventory.refresh();
      g.audio.play('legendary', g.player);
      ui.feat('tale', `${ROMAN[CHAPTERS.indexOf(over.chapter)]} đã khép`, over.reward ? `Nhận ${spoils(over.reward).map((r) => r.text).join(', ')}` : 'Việc này ngươi đã làm từ trước');
      if (story.waits(npc) && lines.length + Math.min(KEEP, story.scene().length) <= RUN) this.talk(npc); // cùng người kể tiếp chương sau
    });
    return true;
  }

  // Người này không có chuyện chính: trả việc đã xong, nhận việc mới, không thì vài câu bâng quơ. Người trong thành thì mở quầy.
  #errand(npc) {
    const { game: g } = this, { ui, deeds, story } = g, find = (state) => deeds?.defs.find((d) => d.giver === npc && deeds.state(d.id) === state);
    const ready = find('ready'), offer = !ready && find('offer');
    if (ready) this.play(ready.close, () => {
      const r = deeds.claim(ready.id);
      if (r.ok && ready.stay) ui.blink?.(); // người và vật đổi chỗ trong một cái chớp mắt
      if (!r.ok) return ui.toast(r.reason, '#ff8a6a');
      ui.inventory.refresh();
      g.audio.play('legendary', g.player);
      ui.feat('tale', `Đã khép: ${ready.name}`, `Nhận ${rewardList(ready.reward).map((o) => o.text).join(', ')}`);
    });
    else if (offer) this.play(offer.open, () => {
      if (!deeds.accept(offer.id).ok) return;
      g.audio.play('reveal', g.player);
      ui.feat('tale', offer.name, deeds.line(offer.id));
    });
    else if (SETTLERS[npc]) {
      const own = deeds?.defs.find((d) => d.giver === npc && deeds.state(d.id) === 'active')?.hush ?? story.hush(npc) ?? SETTLERS[npc].hush ?? '...', list = [typeof own === 'function' ? own(g) : own].flat();
      this.play([[npc, list[(this.turn = (this.turn ?? -1) + 1) % list.length]]]);
    } else return false;
    return true;
  }

  /** Lấp cái huyệt nhỏ: ký ức cuối diễn ngay tại chỗ. */
  bury() {
    const { story, audio } = this.game;
    this.play(story.telling(CHAPTERS.find((c) => c.id === 'sleep')).memory, () => {
      story.buried = story.heard = true;
      audio.play('reveal');
    });
  }

  /** Nhặt mảnh thư và đọc; đóng lại thì báo còn thiếu mấy mảnh hoặc phát thưởng đủ bộ. */
  read(id) {
    const { game: g } = this, got = g.story.take(id);
    if (!got) return;
    const { page, set, reward } = got, { m, leave } = this.#stage('letter', set.name);
    letter(m, page);
    const b = el('button', 'tale-next', m, 'Gấp lại (F)');
    const end = () => leave(() => {
      if (!reward) return g.ui.feat('tale', set.name, `Mảnh ${pagesOf(page.set).filter((p) => g.story.pages.includes(p.id)).length} trên ${pagesOf(page.set).length}, đọc lại trong Sổ Truyện (H)`);
      g.audio.play('legendary', g.player);
      g.ui.feat('tale', `Đủ bộ: ${set.name}`, `Nhận ${rewardList(reward).map((r) => r.text).join(', ')}`);
    });
    m.addEventListener('click', end);
    m.addEventListener('keydown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (!e.repeat && (e.key === 'Escape' || NEXT.includes(e.key))) end();
    });
    g.audio.play('equip');
    b.focus({ preventScroll: true });
  }

  /** Phụ đề lời boss, không dừng game; `text` rỗng thì tắt. */
  say(name, text) {
    const n = (this.saying ??= el('div', 'saying', this.root));
    flag(n, 'on', Boolean(text));
    if (!text) return;
    n.replaceChildren();
    el('b', '', n, name);
    speak(el('span', '', n), text);
    this.game.ui.chat?.say?.(name, text);
  }
}

/** Một tờ giấy: dùng chung cho lúc nhặt và lúc đọc lại. */
function letter(parent, page) {
  const { name, hand } = SETS_OF_PAGES[page.set], paper = el('article', `letter-paper ${page.set}`, parent);
  el('small', '', paper, `${name}, mảnh ${page.n}`);
  el('h3', '', paper, page.name);
  for (const text of page.text) el('p', '', paper, text);
  el('em', '', paper, hand);
}

/** Việc chính: dòng đầu khung theo dõi, thẻ đầu sổ nhiệm vụ, dấu trên đầu người đang chờ. */
export class StoryTrack {
  constructor(game, quests) {
    this.game = game;
    this.quests = quests;
    const row = (this.row = el('div', 'track tale-track'));
    this.title = el('b', '', row);
    this.aim = el('div', 'track-aim', row);
    quests.box.prepend(row);
    const card = (this.card = el('article', 'errand tale-card')), info = el('div', 'info', card);
    this.name = el('h4', '', info);
    this.text = el('div', 'aim', info);
    const b = el('button', 'deal', card, 'Sổ Truyện');
    b.addEventListener('click', () => game.ui.storyBook.open());
    quests.head.after(card);
  }

  update() {
    const { story, scenes } = this.game, { chapter: c, phase } = story, again = CHAPTERS.findIndex((o) => o.id === scenes.replaying);
    flag(this.row, 'on', Boolean(c) || again >= 0);
    flag(this.row, 'done', again < 0 && phase === 'close');
    const title = c ? `${ROMAN[story.at]}: ${c.name}` : 'Truyện đã khép', { line } = story;
    put(this.title, again < 0 ? title : `Chơi lại ${ROMAN[again]}: ${CHAPTERS[again].name}`);
    put(this.aim, again < 0 ? line : scenes.line);
    put(this.name, title);
    put(this.text, line || `${CHAPTERS.length} ký ức nằm lại trong sổ.`);
    if (c && phase !== 'quest') this.quests.marks[c.giver] = 'tale';
  }
}

/** Sổ Truyện: đọc lại lời kể và ký ức của mọi chương đã qua. */
export class StoryBook extends Sheet {
  constructor(game, root) {
    super(game, root, { cls: 'story-book', title: 'Sổ Truyện', icon: ICONS.journal, label: 'sổ truyện' });
    this.page = 0;
  }

  open() {
    const { story } = this.game;
    this.page = Math.min(story.at, CHAPTERS.length - 1); // -1 là trang mảnh thư
    if (story.phase === 'open' && story.at) this.page--; // chương mới chưa có gì để đọc
    super.open();
  }

  stamp() { const { story, scenes } = this.game; return `${this.page}|${scenes.replaying}|${scenes.line}|${story.at}|${story.phase}|${story.line}|${story.pages.length}|${this.game.feats.title}`; }

  fill(body) {
    const { story } = this.game, c = CHAPTERS[Math.max(0, this.page)], past = this.page < story.at, now = this.page === story.at;
    const seen = CHAPTERS.filter((_, i) => i < story.at || (i === story.at && story.done)).length;
    put(this.sub, seen ? `${seen} trên ${CHAPTERS.length} ký ức đã trở lại` : 'Chưa nhớ ra điều gì');
    const tabs = el('div', 'tabs', body);
    tabs.setAttribute('role', 'group');
    CHAPTERS.forEach((_, i) => {
      if (CHAPTERS[i].act === 2 && CHAPTERS[i - 1].act !== 2) el('span', 'tab-act', tabs, 'Hồi Hai');
      const b = el('button', 'tab', tabs, ROMAN[i].replace(/^.*[Cc]hương /, '')), shut = i > story.at;
      b.setAttribute('aria-selected', String(i === this.page));
      b.setAttribute('aria-label', ROMAN[i]);
      b.disabled = shut;
      b.addEventListener('click', () => { this.page = i; this.game.audio.play('ui'); this.refresh(); });
    });
    const scraps = el('button', 'tab', tabs, `Mảnh Thư ${story.pages.length}/${PAGES.length}`);
    scraps.setAttribute('aria-selected', String(this.page < 0));
    scraps.addEventListener('click', () => { this.page = -1; this.game.audio.play('ui'); this.refresh(); });
    if (this.page < 0) return this.scraps(body);
    const page = el('div', 'tale-page', body), { open, memory, close } = story.telling(c);
    el('small', '', page, ROMAN[this.page]);
    el('h3', '', page, c.name);
    if (past && Object.hasOwn(REGION, c.id)) this.encore(page, c.id);
    const said = (lines) => { for (const [who, text] of lines) { const p = el('p', 'said', page); el('b', '', p, `${nameOf(who)}. `); p.append(text); } };
    const recall = (lines, name = 'Ký ức') => {
      if (!lines.length) return;
      const quote = el('blockquote', '', page), art = artOf(lines[0]);
      if (art) {
        const again = el('button', 'tale-again', quote);
        again.innerHTML = plate(art.id);
        setBeat(again, lines.length, [story.choice, story.fate]);
        again.setAttribute('aria-label', 'Xem lại ký ức này');
        again.addEventListener('click', () => { this.close(); this.game.ui.tale.play(lines); });
      }
      el('small', '', quote, name);
      for (const text of lines) el('p', '', quote, text);
    };
    if (past || (now && story.met)) said(open);
    else el('p', 'said', page, `${nameOf(c.giver)} có chuyện muốn nói. Tìm ${whereIs(c.giver).slice(nameOf(c.giver).length + 1).replace(/^trong/, 'ở trong')}.`);
    if (now && story.phase === 'quest') {
      const { deeds } = this.game, steps = deeds?.stepsOf(c.id);
      if (steps) deeds.tale?.steps.slice(0, deeds.tale.at).forEach((s) => el('p', 'past-step', page, s.text)); // bước đã qua, để biết mình đang ở đâu
      el('p', 'todo', page, story.line);
    }
    if (past || (now && story.done)) {
      const { own, from } = origin(), mine = memory.filter((text) => !own.includes(text));
      recall(mine);
      if (mine.length < memory.length) recall(own, from);
    }
    if (past) said(close);
    else if (now && story.done) el('p', 'todo', page, story.line);
    if (past) recall(story.coda(c), 'Đoạn kết');
    const v = c.id === 'debt' ? VERDICTS[story.choice] : c.id === 'crossing' && past && FATES[story.fate];
    if (!v) return;
    const { feats } = this.game, on = feats.title === v.title, row = el('p', 'verdict', page, `${v.name} ${v.told} `);
    const wear = el('button', 'deal', row, `${on ? 'Đang đeo' : 'Đeo'} danh hiệu ${v.title}`);
    wear.disabled = on;
    wear.addEventListener('click', () => { feats.title = v.title; this.game.audio.play('ui'); });
  }

  /** Hàng nút chơi lại của chương có cảnh. Bị từ chối thì lý do hiện ở chân sổ. */
  encore(page, id) {
    const { scenes, ui } = this.game, on = scenes.replaying === id, row = el('div', 'encore', page), b = el('button', 'deal', row, on ? 'Dừng chơi lại' : 'Chơi lại cảnh');
    el('span', '', row, on ? scenes.line : 'Diễn lại từ đầu, không nhận thưởng chương lần hai');
    b.addEventListener('click', () => {
      if (!this.told(on ? scenes.stop() : scenes.replay(id), 'Đã dừng chơi lại') || on) return;
      this.close();
      ui.toast(scenes.line, '#f1e7cf');
    });
  }

  scraps(body) {
    const { pages } = this.game.story, box = el('div', 'tale-page scraps', body);
    for (const set in SETS_OF_PAGES) {
      const { name, reward } = SETS_OF_PAGES[set], list = pagesOf(set), have = list.filter((p) => pages.includes(p.id));
      el('h3', '', box, name);
      el('p', 'todo', box, have.length === list.length ? 'Đã đủ bộ' : `${have.length} trên ${list.length} mảnh. Đủ bộ nhận ${rewardList(reward).map((r) => r.text).join(', ')}`);
      const row = el('div', 'scrap-row', box);
      for (const p of list) if (have.includes(p)) letter(row, p); else el('article', 'letter-paper lost', row, `Còn thiếu. Tìm ở ${REGIONS[p.region].name}.`);
    }
  }
}
