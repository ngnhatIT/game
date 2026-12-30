import { RARITIES } from '../loot/items.js';
import { rumorsOf } from '../rpg/rumors.js';
import { el } from './dom.js';

const nameOf = (v) => v?.name ?? v ?? '';
const LIFE = 14;        // giây một dòng còn hiện khi không mở sổ
const NEAR = 16;        // còn quái trong tầm này thì người ta không ngồi kể chuyện
const RUMOR = [50, 45]; // giãn cách giữa hai lời đồn: ít nhất, cộng thêm ngẫu nhiên
// Bạn đồng hành nói trong vai; vắng họ thì không ai nói thay.
const REACT = {
  bossAggro: ['Nó dậy rồi. Tản ra.', 'Đừng đứng chụm một chỗ.'],
  bossPhase: ['Nó đứng thẳng lên rồi. Lùi lại.', 'Giữ sức mà né.'],
  bossDead: ['Nằm xuống rồi. Đừng quay lưng vội.', 'Xong. Ai còn đứng thì lên tiếng.'],
  playerDeath: ['Dậy đi. Chưa tới lượt ngươi.', 'Giữ lấy chỗ đó, tôi qua kéo về.'],
  eliteDead: ['Con này có người đặt tên cho. Giờ thì thôi.', 'Bớt được một con dữ.'],
  botDeath: ['Để tôi nằm một lát.', 'Đi trước đi. Tôi theo sau.'],
};

/** Nhật ký ở góc trái: đồ quý nhặt được, chuyện vừa xảy ra, lời đồn trong thành. Enter mở lại những dòng cũ. */
export class Chat {
  constructor(game, root) {
    this.game = game;
    this.isTyping = false; // không còn ô nhập; bảng nhãn vẫn hỏi để biết sổ có đang mở không
    this.pending = [];
    this.fresh = [];
    this.next = 25;
    this.told = new Set();
    this.box = el('div', 'chat', root);
    this.log = el('div', 'chat-log', this.box);
    this.log.setAttribute('role', 'log');
    this.log.setAttribute('aria-label', 'Nhật ký');
    addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.repeat || e.defaultPrevented || root.querySelector('.modal')) return;
      e.preventDefault();
      this.box.classList.toggle('open');
    });
  }

  close() { this.box.classList.remove('open'); }

  later(t, name, text, color) { this.pending.push({ t, name, text, color }); }

  add(cls, name, text, color) {
    const line = el('div', cls);
    if (name) el('b', '', line, `${name}: `).style.color = color ?? '';
    el('span', '', line, text);
    if (!name && color) line.style.color = color;
    this.log.prepend(line); // column-reverse: dòng mới ở đáy mà không cần đọc scrollHeight
    this.fresh.push({ t: LIFE, line });
    if (this.log.childElementCount > 40) this.log.lastChild.remove();
  }

  say(name, text, color) { this.add('line', name, text, color); }
  system(text, color) { this.add('line system', '', text, color); }

  event(type, data = {}) {
    const who = nameOf(data.who), mates = (this.game.bots ?? []).filter((b) => b.alive && b.name !== who && this.game.zones?.name === 'dungeon');
    if (type === 'legendary') {
      if (who === 'Bạn') this.system(`Nhặt được ${nameOf(data.item)}.`, RARITIES[data.item?.rarity ?? 3].color);
      return; // đồ của bạn đồng hành không phải chuyện để khoe
    }
    if (type === 'bossAggro' && !data.text) this.system('Mặt đất rung chuyển. Chúa Tể Hài Cốt đã thức giấc.', '#d98a72'); // boss vùng tự cất tiếng (voices.js), in thêm ở đây là lặp câu
    if (type === 'bossPhase') this.system(data.text ?? 'Chúa Tể Hài Cốt nổi cơn cuồng nộ!', '#d98a72');
    if (type === 'bossDead') this.system(data.text ?? 'Chúa Tể Hài Cốt đã gục ngã.', '#d8b45a');
    if (type.startsWith('boss') && data.text) return; // boss vùng đánh một mình, không có đồng đội bàn ra tán vào
    if (type === 'playerDeath') this.system('Ngươi gục xuống.', '#d98a72');
    if (type === 'eliteDead') this.system(who === 'Bạn' ? `Hạ được ${data.victim}.` : `${who} hạ được ${data.victim}.`);
    if (type === 'botDeath') this.system(`${who} gục xuống.`);
    if (!REACT[type] || (type === 'eliteDead' && Math.random() < 0.6)) return;
    const bot = type === 'botDeath' ? this.game.bots?.find((b) => b.name === who) : mates[(Math.random() * mates.length) | 0];
    if (bot) this.later(0.8 + Math.random() * 1.6, bot.name, REACT[type][(Math.random() * REACT[type].length) | 0], bot.color);
  }

  // Mỗi lời đồn chỉ nghe một lần trong một phiên chơi, theo đúng thứ tự viết.
  rumor() {
    const g = this.game, p = g.player;
    if (!g.running || g.paused || g.scenes?.quiet || g.moon?.run || g.enemyList?.some((m) => m.alive && Math.hypot(m.x - p.x, m.z - p.z) < NEAR)) return false;
    const line = rumorsOf(g.story?.chapter?.id, g.story?.choice, g.story?.fate).find((r) => !this.told.has(r[1]));
    if (!line) return true;
    this.told.add(line[1]);
    this.say(line[0], line[1], '#d8bf8c');
    return true;
  }

  update(dt) {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const m = this.pending[i];
      if ((m.t -= dt) > 0) continue;
      this.pending.splice(i, 1);
      this.say(m.name, m.text, m.color);
    }
    for (let i = this.fresh.length - 1; i >= 0; i--) {
      const f = this.fresh[i];
      if ((f.t -= dt) > 0) continue;
      this.fresh.splice(i, 1);
      f.line.classList.add('old');
    }
    if ((this.next -= dt) > 0) return;
    this.next = this.rumor() ? RUMOR[0] + Math.random() * RUMOR[1] : 6;
  }
}
