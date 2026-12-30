import { crowdedOut, el, rewardList, Tooltip } from './dom.js';
import { thanksOf } from '../rpg/errands.js';
import { TOLL } from '../rpg/rift.js';
import { CLASSES, hero } from '../classes/index.js';
import { ICONS } from './icons.js';
import { Hud } from './hud.js';
import { Minimap } from './minimap.js';
import { Inventory } from './inventory.js';
import { ShopPanel } from './shop.js';
import { Chat } from './chat.js';
import { QuestBook } from './quests.js';
import { WorldMap } from './worldMap.js';
import { ActWatch, placeSign } from './actCard.js';
import { TreePanel } from './tree.js';
import { Overlay } from './overlay.js';
import { Hints, deathReport } from './hints.js';
import { RiftHud, RiftPanel } from './rift.js';
import { ParagonPanel } from './paragon.js';
import { FeatBook } from './feats.js';
import { WardrobePanel } from './wardrobe.js';
import { StoryBook, StoryTrack, Tale } from './story.js';
import { MoonBar } from './bloodMoon.js';
import { keyTable, settingRows } from './settings.js';

/** Hộp thoại, cài đặt và phím tắt cho màn chọn nhân vật, lúc game chưa dựng nên chưa có bảng nào khác. */
export const lobby = (game) => Object.assign(Object.create(UI.prototype), { game, root: document.getElementById('ui'), tip: { hide() {} }, chat: { close() {} }, panels: [] });

export const NAG = 60; // giây giữa hai lần nhắc cùng một loại
export class UI {
  nags = {};
  constructor(game) {
    this.game = game;
    const root = (this.root = document.getElementById('ui'));
    addEventListener('keydown', (e) => this.escape(e), true); // phải đăng ký trước các bảng
    this.toasts = el('div', 'toasts', root);
    this.toasts.setAttribute('role', 'status');
    this.tip = new Tooltip(root);
    this.hud = new Hud(game, root, this.tip);
    this.minimap = new Minimap(game, root);
    this.chat = new Chat(game, root);
    this.inventory = new Inventory(game, root, this.tip);
    this.shop = new ShopPanel(game, root);
    this.quests = new QuestBook(game, root);
    this.tree = new TreePanel(game, root, this.tip);
    this.waypoints = new WorldMap(game, root); // hải đồ cũng là bảng của trụ dịch chuyển
    this.rift = new RiftPanel(game, root);
    this.riftHud = new RiftHud(game, root);
    this.paragon = new ParagonPanel(game, root);
    this.featBook = new FeatBook(game, root);
    this.wardrobe = new WardrobePanel(game, root);
    this.tale = new Tale(game, root);
    this.storyTrack = new StoryTrack(game, this.quests);
    this.storyBook = new StoryBook(game, root);
    this.moonBar = new MoonBar(game, root);
    this.acts = new ActWatch(game, root);
    this.panels = [this.shop, this.quests, this.tree, this.waypoints, this.rift, this.paragon, this.featBook, this.storyBook, this.wardrobe, this.inventory]; // túi đồ sau cùng: cửa hàng đóng thì tự đóng túi nó đã mở
    this.hints = new Hints(game.settings, root);
    this.feats = el('div', 'feats', root);
    this.later = [];
    this.feats.setAttribute('role', 'status');
    this.gains = el('div', 'gains', root);
    this.overlay = new Overlay(game);
    this.curtain = el('div', 'curtain', root);
    root.append(this.tip.node); // luôn nằm trên các bảng

    // #ui không nhận chuột, nên sự kiện tới đây chắc chắn từ một bảng. Thả chuột vẫn cho lọt để game không kẹt nút.
    for (const t of ['pointerdown', 'mousedown', 'click', 'dblclick', 'contextmenu', 'wheel']) {
      root.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'contextmenu') e.preventDefault(); }, { passive: t === 'wheel' });
    }
    this.resize(innerWidth, innerHeight);
  }

  get hasModal() { return Boolean(this.root.querySelector('.modal')) || Boolean(this.waypoints?.isOpen); }
  get isTyping() { return this.chat.isTyping; }

  resize(w, h) {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.overlay.resize(w, h);
    this.hud.resize(dpr);
    this.minimap.resize(dpr);
  }

  update(dt) {
    this.hud.update(dt);
    this.minimap.update(dt);
    this.chat.update(dt);
    this.quests.update(dt);
    this.storyTrack.update();
    this.storyBook.update(dt);
    this.moonBar.update();
    this.tree.update(dt);
    this.overlay.update(dt);
    this.shop.update();
    this.acts.update(dt);
    for (const p of [this.rift, this.riftHud, this.paragon, this.featBook, this.wardrobe]) p.update(dt);
    if (this.game.running && !this.game.paused && !this.hasModal) this.hints.update(dt, this.game);
  }

  // Vào vùng khác thì hầm đã hạ boss coi như xong, nút qua hầm không còn nghĩa.
  zoneChanged() {
    this.shop.close();
    this.waypoints.close();
    this.rift.close();
    this.tree.refresh(); // tẩy điểm chỉ mở trong thành
    this.restart?.remove();
    this.restart = null;
  }

  /** Màn tối khi dựng vùng mới. */
  fade(on) { this.curtain.classList.toggle('on', on); }
  /** Tối rồi sáng lại ngay, che lúc cảnh đổi. */
  blink() { this.curtain.animate?.([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], 900); }

  modeChanged(mode) { this.hud.modeChanged(mode); }
  /** `target`: thứ trúng đòn, để các số dồn dập trên cùng một mục tiêu gộp làm một. */
  damageNumber(x, y, z, amount, kind, target) { this.overlay.number(x, y, z, amount, kind, target); }
  dropAt(mx, my) { return this.overlay.dropAt(mx, my); }

  /** `slot`: các dòng cùng tên này thay chỗ nhau (tự đi bật rồi dừng chỉ là một dòng), và nhường chỗ trước khi chật. */
  // `kind`: lời nhắc hay lặp (túi đầy, hết bình, chiêu đang hồi). Dấu trên thanh dưới lo phần báo liên tục, chữ chỉ hiện mỗi phút một lần và nhường lời thoại.
  toast(text, color, slot, kind) {
    if (kind) {
      const { time } = this.game;
      if (time < (this.nags[kind] ?? 0) || this.root.querySelector('.saying.on')) return;
      this.nags[kind] = time + NAG;
    }
    this.pop(this.toasts, 'toast', 3, text, color, slot);
  }

  // Cột riêng ở mép phải: nhặt đồ liên tục không được đẩy mất lời nhắn quan trọng, cũng không che trận.
  gained(text, color) {
    const twin = [...this.gains.children].find((n) => n.said === text), times = (twin?.times ?? 0) + 1, n = this.pop(this.gains, 'gain', 5, text, color);
    n.times = times;
    if (times > 1) n.textContent = `${text} ×${times}`;
  }

  pop(box, cls, max, text, color, slot) {
    for (const old of crowdedOut([...box.children], text, slot, max)) old.remove();
    const n = Object.assign(el('div', cls, box, text), { said: text, slot });
    if (color) n.style.color = color;
    n.addEventListener('animationend', (e) => e.target === n && n.remove());
    return n;
  }

  // Ăn mừng ở mép trên, chừa giữa màn hình cho trận đánh.
  // Hai tin một lúc, tin sau xếp hàng: trả ba bốn việc liền thì vẫn đọc được từng việc.
  feat(cls, title, sub) {
    if (this.feats.childElementCount >= 2) return void this.later.push([cls, title, sub]);
    const n = this.pop(this.feats, `feat ${cls}${this.later.length ? ' quick' : ''}`, 2);
    n.addEventListener('animationend', (e) => e.target === n && this.later.length && this.feat(...this.later.shift()));
    el('b', '', n, title);
    el('span', '', n, sub);
  }

  levelUp(level, points) {
    this.feat('level', `Lên cấp ${level}`, `+${points} điểm kỹ năng (K), sát thương và máu gốc tăng ${4 * points}%`);
    this.hud.levelUp();
  }

  questDone(quest) {
    const said = thanksOf(quest);
    this.feat('deed', quest.title, `Nhận ${rewardList(quest.reward).map((r) => r.text).join(', ')}`);
    if (said) this.game.scenes?.say(said.name, said.text);
  }

  /** `again`: vùng đã quen, chỉ một dòng nhỏ rồi tắt. */
  banner(title, sub, again = false) {
    this.bannerNode?.remove();
    const n = (this.bannerNode = el('div', again ? 'banner again' : 'banner'));
    this.root.prepend(n); // nằm dưới các bảng
    el('div', 'banner-title', n, title);
    if (sub) el('div', 'banner-sub', n, sub);
    n.addEventListener('animationend', (e) => e.target === n && n.remove());
  }

  /** Lần đầu đặt chân tới một vùng: biển tên lớn thay cho `banner`. */
  arrival(id, sub) {
    this.bannerNode?.remove();
    this.bannerNode = placeSign(this.root, id, sub);
  }

  /**
   * Hộp thoại phủ màn hình, mỗi lúc một cái. `buttons`: [{label, run, cls?, focus?}]; `body(box)` thêm nội dung trước hàng nút.
   * `onEscape` thiếu thì Esc không làm gì.
   */
  modal(cls, title, text, { buttons, body, onEscape, crest = true }) {
    this.root.querySelector('.modal')?.remove();
    this.bannerNode?.remove();
    this.tip.hide();
    this.chat.close();
    for (const p of this.panels) if (p.isOpen) (p.close ?? p.toggle).call(p);
    this.game.input?.reset(); // phím đang giữ không được kẹt sau khi đóng
    const m = el('div', `modal ${cls}`, this.root);
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', title);
    const box = el('div', 'modal-box', m);
    if (crest) el('div', 'crest', box).innerHTML = ICONS.crest;
    el('h1', '', box, title);
    if (text) el('p', '', box, text);
    body?.(box);
    const row = el('div', 'choices', box), leave = (run) => { m.remove(); this.game.audio?.play('ui'); run?.(); };
    let first = null;
    for (const { label, run, cls: kind = 'iron-button', focus } of buttons) {
      const b = el('button', kind, row, label);
      b.addEventListener('click', () => leave(run));
      if (!first || focus) first = b;
    }
    m.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Escape' && onEscape && !e.repeat) return leave(onEscape);
      // Focus chỉ đi vòng trong hộp thoại; mũi tên đi qua các nút, trừ khi đang chỉnh thanh trượt hoặc danh sách.
      const step = e.key === 'Tab' ? (e.shiftKey ? -1 : 1) : e.target.tagName === 'BUTTON' ? { ArrowDown: 1, ArrowUp: -1 }[e.key] : 0;
      if (!step) return;
      e.preventDefault();
      const all = [...m.querySelectorAll('button, input, select')], at = all.indexOf(document.activeElement);
      all[(at + step + all.length) % all.length].focus();
    });
    // Bấm chuột ra ngoài nút không được làm rơi focus, nếu không Esc và mũi tên sẽ câm.
    m.addEventListener('mousedown', (e) => { if (!e.target.closest('input, select, label')) e.preventDefault(); });
    first.focus();
    return box;
  }

  // `saved`: {level, depth} của tiến trình đang có, null nếu chưa chơi lần nào. `broken`: có bản lưu mà không đọc được.
  showStart(onStart, saved, onNew, broken) {
    const again = () => this.showStart(onStart, saved, onNew, broken);
    const text = saved ? `${CLASSES[hero.id].name} cấp ${saved.level} đang đợi ở thành Valdrak. Vòng ${saved.depth}.` : broken ? 'Không đọc được tiến trình cũ nên phải bắt đầu ván mới. Bản cũ vẫn được cất trong trình duyệt.' : 'Xuống tầng mộ cuối cùng và kết liễu kẻ đang ngủ ở đó.';
    const start = () => { this.hints.welcome(saved); onStart(); };
    this.modal('start', 'Hầm Mộ Malgrath', text, { crest: false, buttons: [
      { label: saved ? 'Chơi tiếp' : 'Bắt đầu', run: start },
      ...(saved ? [{ label: 'Chơi mới từ đầu', cls: 'plain-button', run: () => this.confirmWipe(hero.id, saved.level, again, onNew) }] : []),
      { label: 'Cài đặt', cls: 'plain-button', run: () => this.showSettings('start', again) },
      { label: 'Phím tắt', cls: 'plain-button', run: () => this.showKeys('start', again) },
    ] });
  }

  /** Hỏi lại trước khi xóa ván của lớp đang chọn. */
  confirmWipe(id, level, keep, wipe) {
    this.modal('start', 'Bỏ Tiến Trình?', `${CLASSES[id].name} cấp ${level} cùng toàn bộ đồ, vàng và nhiệm vụ sẽ mất hẳn.`, {
      crest: false, onEscape: keep,
      // Nút an toàn nhận focus: người chơi đang bấm Space liên tục không được lỡ tay bỏ ván.
      buttons: [{ label: 'Giữ lại', run: keep, focus: true }, { label: 'Xóa và chơi mới', cls: 'plain-button', run: wipe }],
    });
  }

  showSettings(cls, back) {
    this.modal(`${cls} sheet`, 'Cài Đặt', '', { crest: false, onEscape: back, body: (box) => settingRows(box, this.game.settings, (key) => {
      this.game.applySettings();
      if (key === 'sfx' || key === 'master') this.game.audio.play('ui');
    }), buttons: [{ label: 'Xong', run: back }] });
  }

  showKeys(cls, back) {
    this.modal(`${cls} sheet`, 'Phím Tắt', '', { crest: false, onEscape: back, body: keyTable, buttons: [{ label: 'Xong', run: back }] });
  }

  /** Game dừng hẳn cho tới khi rời bảng này. */
  pause() {
    const { game } = this, again = () => this.pause(), play = () => { game.input.reset(); game.paused = false; };
    game.paused = true;
    game.audio.setIntensity(0);
    this.modal('pause', 'Tạm Dừng', '', { crest: false, onEscape: play, buttons: [
      { label: 'Chơi tiếp', run: play },
      { label: 'Cài đặt', cls: 'plain-button', run: () => this.showSettings('pause', again) },
      { label: 'Phím tắt', cls: 'plain-button', run: () => this.showKeys('pause', again) },
      { label: 'Đổi nhân vật', cls: 'plain-button', run: () => game.leave() || this.modal('pause', 'Chưa Lưu Được', 'Từ lần lưu cuối tới giờ có gì mới thì sẽ mất nếu rời đi lúc này.', {
        crest: false, onEscape: again, buttons: [{ label: 'Ở lại', run: again }, { label: 'Cứ rời đi', cls: 'plain-button', run: () => game.leave(true) }],
      }) },
    ] });
  }

  // Bắt ở pha capture, trước mọi bảng: tới lượt bubble thì bảng đã tự đóng và một lần Esc sẽ vừa đóng bảng vừa dừng game.
  escape(e) {
    const { game } = this;
    if (e.key !== 'Escape' || e.repeat || !game.running || this.isTyping || this.hasModal || this.curtain.classList.contains('on') || this.panels.some((p) => p.isOpen)) return;
    e.stopImmediatePropagation();
    if (this.minimap.isOpen) this.minimap.toggle();
    else this.pause();
  }

  showDeath(onRevive) {
    const { cause, tip } = deathReport(this.game, this.game.lastFoe);
    this.modal('death', 'Bạn Đã Gục Ngã', cause, { body: (box) => el('p', 'advice', box, tip), buttons: [{ label: this.game.rift?.inside ? `Đứng dậy, mất ${TOLL} giây` : this.game.deeds?.refuge ? 'Tỉnh dậy bên bếp của Wulf' : 'Hồi sinh ở thành', run: onRevive }] });
  }

  showVictory(onRestart) {
    // Nút này ở lại sau khi đóng bảng, nếu không sẽ hết cách sang hầm mới.
    this.restart ??= el('button', 'iron-button restart', this.root, 'Về thành Valdrak');
    this.restart.onclick = onRestart;
    const first = this.game.zones.depth === 1;
    this.modal('victory', 'Hầm Mộ Đã Lặng', `Malgrath nằm lại dưới đá. ${first ? 'Trong thành, cổng tím Vết Nứt Hư Vô vừa thức giấc, và' : 'Về thành sắm sửa, rồi'} hầm mộ sâu hơn sẽ mở ra.`, { onEscape() {}, buttons: [
      { label: 'Về thành Valdrak', run: onRestart }, { label: 'Ở lại nhặt đồ', focus: true },
    ] });
  }
}
