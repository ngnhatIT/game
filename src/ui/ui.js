import { el, Tooltip } from './dom.js';
import { ICONS } from './icons.js';
import { Hud } from './hud.js';
import { Minimap } from './minimap.js';
import { Inventory } from './inventory.js';
import { ShopPanel } from './shop.js';
import { Chat } from './chat.js';
import { QuestBook } from './quests.js';
import { WaypointPanel } from './waypoints.js';
import { TreePanel } from './tree.js';
import { Overlay } from './overlay.js';

export class UI {
  constructor(game) {
    this.game = game;
    const root = (this.root = document.getElementById('ui'));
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
    this.waypoints = new WaypointPanel(game, root);
    this.feats = el('div', 'feats', root);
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

  get hasModal() { return Boolean(this.root.querySelector('.modal')); }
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
    this.tree.update(dt);
    this.overlay.update(dt);
    this.shop.update();
    this.waypoints.update(dt);
  }

  // Vào vùng khác thì hầm đã hạ boss coi như xong, nút qua hầm không còn nghĩa.
  zoneChanged() {
    this.shop.close();
    this.waypoints.close();
    this.tree.refresh(); // tẩy điểm chỉ mở trong thành
    this.restart?.remove();
    this.restart = null;
  }

  /** Màn tối khi dựng vùng mới. */
  fade(on) { this.curtain.classList.toggle('on', on); }

  modeChanged(mode) { this.hud.modeChanged(mode); }
  damageNumber(x, y, z, amount, kind) { this.overlay.number(x, y, z, amount, kind); }
  dropAt(mx, my) { return this.overlay.dropAt(mx, my); }

  toast(text, color) {
    this.pop(this.toasts, 'toast', 4, text, color);
  }

  // Chồng riêng: nhặt nguyên liệu liên tục không được đẩy mất lời nhắn quan trọng.
  gained(text, color) { this.pop(this.gains, 'gain', 5, text, color); }

  pop(box, cls, max, text, color) {
    const n = el('div', cls, box, text);
    if (color) n.style.color = color;
    n.addEventListener('animationend', (e) => e.target === n && n.remove());
    if (box.childElementCount > max) box.firstChild.remove();
    return n;
  }

  // Ăn mừng ở mép trên, chừa giữa màn hình cho trận đánh.
  feat(cls, title, sub) {
    const n = this.pop(this.feats, `feat ${cls}`, 2);
    el('b', '', n, title);
    el('span', '', n, sub);
  }

  levelUp(level, points) {
    this.feat('level', `Lên cấp ${level}`, `+${points} điểm kỹ năng (K), sát thương và máu gốc tăng ${4 * points}%`);
    this.hud.levelUp();
  }

  questDone(quest) {
    this.feat('deed', quest.title, 'Đã trả việc và nhận thưởng');
  }

  banner(title, sub) {
    this.bannerNode?.remove();
    const n = (this.bannerNode = el('div', 'banner'));
    this.root.prepend(n); // nằm dưới các bảng
    el('div', 'banner-title', n, title);
    if (sub) el('div', 'banner-sub', n, sub);
    n.addEventListener('animationend', (e) => e.target === n && n.remove());
  }

  modal(cls, title, text, label, onDone, body, dismissLabel, onStay) {
    this.root.querySelector('.modal')?.remove();
    this.bannerNode?.remove();
    this.chat.close();
    this.shop.close();
    this.quests.close();
    this.tree.close();
    this.waypoints.close();
    if (this.inventory.isOpen) this.inventory.toggle();
    this.game.input?.reset(); // phím đang giữ không được kẹt sau khi đóng
    const m = el('div', `modal ${cls}`, this.root);
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-label', title);
    const box = el('div', 'modal-box', m);
    el('div', 'crest', box).innerHTML = ICONS.crest;
    el('h1', '', box, title);
    el('p', '', box, text);
    body?.(box);
    const b = el('button', 'iron-button', box, label);
    m.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Tab' && m.querySelectorAll('button').length < 2) e.preventDefault(); });
    b.addEventListener('click', () => { m.remove(); this.game.audio?.play('ui'); onDone?.(); });
    if (!dismissLabel) {
      b.focus();
      return box;
    }
    // Nút an toàn nhận focus: người chơi đang bấm Space liên tục không được lỡ tay bỏ ván.
    const stay = el('button', 'iron-button', box, dismissLabel);
    stay.addEventListener('click', () => { m.remove(); this.game.audio?.play('ui'); onStay?.(); });
    stay.focus();
    return box;
  }

  // `saved`: {level, depth} của tiến trình đang có, null nếu chưa chơi lần nào. `broken`: có bản lưu mà không đọc được.
  showStart(onStart, saved, onNew, broken) {
    const text = saved ? `Tử linh sư cấp ${saved.level} đang đợi ở thành Valdrak. Vòng ${saved.depth}.` : broken ? 'Không đọc được tiến trình cũ nên phải bắt đầu ván mới. Bản cũ vẫn được cất trong trình duyệt.' : 'Đưa tử linh sư xuống tầng mộ cuối cùng và kết liễu kẻ đang ngủ ở đó.';
    const box = this.modal('start', 'Hầm Mộ Malgrath', text, saved ? 'Chơi tiếp' : 'Bắt đầu', onStart, (box) => {
      const list = el('dl', 'keys', box);
      for (const [key, what] of [['Chuột trái', 'di chuyển, tấn công, nhặt đồ'], ['Q W E R', 'kỹ năng (1 2 3 4 khi dùng WASD)'], ['Space', 'lướt né đòn'], ['F', 'nói chuyện, vào cổng, nhặt đồ'], ['G', 'uống bình máu'], ['T', 'mở cổng về thành'], ['K', 'cây kỹ năng'], ['J', 'sổ nhiệm vụ và nguyên liệu'], ['M', 'mở bản đồ lớn'], ['Tab', 'đổi giữa chuột và WASD']]) {
        el('dt', '', list, key);
        el('dd', '', list, what);
      }
    });
    if (!saved) return;
    el('button', 'start-over', box, 'Chơi mới từ đầu').addEventListener('click', () => {
      this.modal('start', 'Bỏ Tiến Trình?', `Nhân vật cấp ${saved.level} cùng toàn bộ đồ, vàng và nhiệm vụ sẽ mất hẳn.`, 'Xóa và chơi mới', onNew, null, 'Giữ lại', () => this.showStart(onStart, saved, onNew));
    });
  }

  showDeath(onRevive) {
    this.modal('death', 'Bạn Đã Gục Ngã', 'Đất này nhận thêm một bộ xương. Nhưng tử linh sư thì không nằm yên lâu.', 'Hồi sinh', onRevive);
  }

  showVictory(onRestart) {
    // Nút này ở lại sau khi đóng bảng, nếu không sẽ hết cách sang hầm mới.
    this.restart ??= el('button', 'iron-button restart', this.root, 'Về thành Valdrak');
    this.restart.onclick = onRestart;
    this.modal('victory', 'Hầm Mộ Đã Lặng', 'Malgrath nằm lại dưới đá. Về thành sắm sửa, rồi hầm mộ sâu hơn sẽ mở ra.', 'Về thành Valdrak', onRestart, null, 'Ở lại nhặt đồ');
  }
}
