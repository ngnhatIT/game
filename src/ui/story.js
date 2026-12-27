import './story.css';
import { CHAPTERS, FOLK, ROMAN } from '../rpg/story.js';
import { RARITIES } from '../loot/items.js';
import { OUTFITS } from '../loot/outfits.js';
import { el, flag, put, rewardList } from './dom.js';
import { ICONS } from './icons.js';
import { Sheet } from './sheet.js';

const TITLES = { smith: 'Thợ Rèn', merchant: 'Thương Nhân', seer: 'Bà Đồng' };
const spoils = ({ item, outfit, ...rest }) => [
  ...rewardList(rest), { text: `1 món ${RARITIES[item].name}`, color: RARITIES[item].color },
  ...(outfit ? [{ text: `trang phục ${OUTFITS[outfit].name}`, color: '#d9b8ff' }] : []),
];

/** Cảnh thoại: từng câu một ở nửa dưới màn hình, bấm đâu cũng qua câu, Esc bỏ qua cả cảnh. */
export class Tale {
  constructor(game, root) {
    this.game = game;
    this.root = root;
  }

  /** `lines`: chuỗi là lời kể, `[ai, câu]` là lời thoại. `then` gọi đúng một lần, kể cả khi bỏ qua. */
  play(lines, then, cls = '') {
    this.root.querySelector('.modal')?.remove();
    this.game.ui.bannerNode?.remove();
    this.game.input?.reset(); // phím đang giữ không được kẹt sau khi đóng
    const m = el('div', `modal tale ${cls}`, this.root); // lớp `modal` khóa điều khiển nhân vật
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', 'Cốt truyện');
    const box = el('div', 'tale-box', m), face = el('span', 'tale-face', box), body = el('div', 'tale-body', box);
    const name = el('b', 'tale-name', body), text = el('p', 'tale-text', body);
    text.setAttribute('aria-live', 'polite');
    const foot = el('div', 'tale-foot', body), pips = el('span', 'tale-pips', foot), skip = el('button', 'tale-skip', foot, 'Bỏ qua (Esc)'), next = el('button', 'tale-next', foot);
    for (const _ of lines) el('i', '', pips);
    let at = -1;
    const end = () => { m.remove(); then?.(); };
    const step = () => {
      if (++at >= lines.length) return end();
      const line = lines[at], [who, said] = Array.isArray(line) ? line : [null, line];
      flag(m, 'told', !who);
      face.innerHTML = who ? ICONS[who] : '';
      name.textContent = who ? `${FOLK[who]}, ${TITLES[who]}` : '';
      text.textContent = said;
      text.classList.remove('in');
      void text.offsetWidth; // chạy lại hoạt ảnh hiện chữ
      text.classList.add('in');
      [...pips.children].forEach((n, i) => flag(n, 'on', i <= at));
      put(next, at === lines.length - 1 ? 'Xong' : 'Tiếp');
      if (at) this.game.audio.play('ui');
    };
    m.addEventListener('mousedown', (e) => e.preventDefault()); // không rơi focus khỏi nút
    m.addEventListener('click', (e) => (e.target === skip ? end() : step()));
    m.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === next ? skip : next).focus(); return; }
      if (e.key === 'Escape') { e.preventDefault(); if (!e.repeat) end(); return; }
      if (e.target === skip && (e.key === 'Enter' || e.key === ' ')) return; // để nút tự bấm
      if (!['Enter', ' ', 'f', 'F', 'ArrowRight'].includes(e.key)) return;
      e.preventDefault();
      if (!e.repeat) step();
    });
    step();
    next.focus({ preventScroll: true });
  }

  /** Nói chuyện với `npc`; false nếu người này chưa có gì để kể (mở cửa hàng như thường). */
  talk(npc) {
    const { game: g } = this, { story, ui } = g;
    if (!story.waits(npc)) return false;
    if (story.blocked) { ui.toast(story.blocked, '#ff8a6a'); return false; }
    this.play(story.scene(), () => {
      const over = story.hear();
      if (!over) return void ui.feat('tale', `${ROMAN[story.at]}: ${story.chapter.name}`, story.chapter.aim.text);
      g.player.refreshStats();
      ui.inventory.refresh();
      g.audio.play('legendary', g.player);
      ui.feat('tale', `${ROMAN[CHAPTERS.indexOf(over.chapter)]} đã khép`, over.reward ? `Nhận ${spoils(over.reward).map((r) => r.text).join(', ')}` : 'Việc này ngươi đã làm từ trước');
      if (story.waits(npc)) this.talk(npc); // cùng người kể tiếp chương sau
    });
    return true;
  }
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
    quests.list.before(card);
  }

  update() {
    const { story } = this.game, { chapter: c, phase } = story;
    flag(this.row, 'on', Boolean(c));
    flag(this.row, 'done', phase === 'close');
    const title = c ? `${ROMAN[story.at]}: ${c.name}` : 'Truyện đã khép', { line } = story;
    put(this.title, title);
    put(this.aim, line);
    put(this.name, title);
    put(this.text, line || 'Bảy ký ức nằm lại trong sổ.');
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
    this.page = Math.min(story.at, CHAPTERS.length - 1);
    if (story.phase === 'open' && story.at) this.page--; // chương mới chưa có gì để đọc
    super.open();
  }

  stamp() { const { story } = this.game; return `${this.page}|${story.at}|${story.phase}|${story.line}`; }

  fill(body) {
    const { story } = this.game, c = CHAPTERS[this.page], past = this.page < story.at, now = this.page === story.at;
    const seen = CHAPTERS.filter((_, i) => i < story.at || (i === story.at && story.done)).length;
    put(this.sub, seen ? `${seen} trên ${CHAPTERS.length} ký ức đã trở lại` : 'Chưa nhớ ra điều gì');
    const tabs = el('div', 'tabs', body);
    tabs.setAttribute('role', 'group');
    CHAPTERS.forEach((_, i) => {
      const b = el('button', 'tab', tabs, ROMAN[i].replace('Chương ', '')), shut = i > story.at;
      b.setAttribute('aria-selected', String(i === this.page));
      b.setAttribute('aria-label', ROMAN[i]);
      b.disabled = shut;
      b.addEventListener('click', () => { this.page = i; this.game.audio.play('ui'); this.refresh(); });
    });
    const page = el('div', 'tale-page', body);
    el('small', '', page, ROMAN[this.page]);
    el('h3', '', page, c.name);
    const said = (lines) => { for (const [who, text] of lines) { const p = el('p', 'said', page); el('b', '', p, `${FOLK[who]}. `); p.append(text); } };
    if (past || (now && story.met)) said(c.open);
    else el('p', 'said', page, `${FOLK[c.giver]} có chuyện muốn nói. Tìm ở trong thành.`);
    if (now && story.phase === 'quest') el('p', 'todo', page, story.line);
    if (past || (now && story.done)) {
      const memory = el('blockquote', '', page);
      el('small', '', memory, 'Ký ức');
      for (const text of c.memory) el('p', '', memory, text);
    }
    if (past) said(c.close);
    else if (now && story.done) el('p', 'todo', page, story.line);
  }
}
