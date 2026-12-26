import { RARITIES } from '../loot/items.js';
import { el } from './dom.js';

const pick = (a) => a[(Math.random() * a.length) | 0];
const nameOf = (v) => v?.name ?? v ?? '';
const CROWD = [['Huyết Nguyệt', '#b98a7a'], ['LãoTam_1987', '#8fa08a'], ['Mèo Mun', '#a59ab0'], ['Dạ Hành', '#8aa0a8'], ['xThiênSầux', '#b3a070'], ['BánhMìPhápSư', '#a8967a'], ['Cô Độc Kiếm', '#9a9a8c']];
const BANTER = [
  'Có ai bán Nhẫn Ấn chí mạng cao không, mua giá tốt', 'cần 1 paladin đi hầm mộ, còn 2 slot', 'Đánh cả tối chưa ra món cam nào…', 'Liềm Xương có nên giữ không mọi người?',
  'mới bị Hiệp Sĩ hồi sinh đấm bay màu, ai cứu', 'Mẹo: né vòng đỏ trước rồi hãy đánh', 'server hôm nay mượt ghê', 'Bán Áo Choàng Tang, inbox', 'build cho Necromancer nên lên máu hay chí mạng?',
  'đi ăn cơm tí, giữ slot giúp nhé', 'Ai nghe tiếng gì sau bức tường phòng cuối không?', 'Hút Máu gom quái xong bấm Tân Tinh là đẹp', 'nhạc hầm này nghe lạnh gáy thật',
];
const REPLIES = [
  [/xin chào|chào|hello|\bhi\b|alo/i, ['Chào bạn, đi cùng cho vui!', 'Chào nhé, theo sát tôi.', 'Hế lô!']],
  [/boss|malgrath/i, ['Đợi đủ người rồi hãy vào phòng boss.', 'Nó qua nửa máu là điên lên đấy, giữ chiêu lướt.', 'Vòng đỏ hiện là phải chạy ngay.']],
  [/cứu|giúp|help|chết/i, ['Tôi tới ngay!', 'Lùi lại đi, để tôi chắn.', 'Giữ khoảng cách, tôi đang qua.']],
  [/đồ|vũ khí|giáp|nhẫn|loot|cam/i, ['Món cam cột sáng cao nhất, đừng bỏ sót.', 'Đồ thừa cứ bán lấy vàng.', 'So chỉ số trong túi trước khi mặc nhé.']],
  [/cảm ơn|thanks|\bty\b|tks/i, ['Không có gì!', 'Có gì đâu bạn.']],
  [/\?/, ['Tôi cũng không chắc nữa.', 'Để xem đã.', 'Chắc là được đấy.']],
];
const DEFAULT = ['Đồng ý.', 'Đi tiếp thôi.', 'Haha.', 'Ok bạn, để ý bên phải.', 'Nghe lạnh gáy thật.'];
const REACT = {
  legendary: ['gz!!', 'ghen tị quá', 'Vía xịn, cho xin tí may', 'cam kìa trời'],
  bossAggro: ['Vào rồi! Tản ra!', 'Đừng đứng chụm một chỗ!'],
  bossPhase: ['Nó điên lên rồi, cẩn thận!', 'Giữ chiêu lướt để né!'],
  bossDead: ['GG!', 'Hạ được rồi, đỉnh quá!', 'Nhặt đồ thôi anh em'],
  playerDeath: ['Đứng dậy đi bạn ơi', 'Khổ, giẫm trúng vòng đỏ rồi'],
  eliteDead: ['Ngon, một con Elite.', 'Con đó trâu thật.'],
};

export class Chat {
  constructor(game, root) {
    this.game = game;
    this.isTyping = false;
    this.pending = [];
    this.next = 6;
    const box = (this.box = el('div', 'chat', root));
    this.log = el('div', 'chat-log', box);
    this.log.setAttribute('role', 'log');
    this.input = el('input', 'chat-input', box);
    this.input.maxLength = 120;
    this.input.placeholder = 'Nhập lời nhắn, Enter để gửi';
    this.input.setAttribute('aria-label', 'Chat thế giới');
    this.input.autocomplete = 'off';
    this.input.spellcheck = false;

    this.input.addEventListener('focus', () => { this.isTyping = true; box.classList.add('typing'); });
    this.input.addEventListener('blur', () => { this.isTyping = false; box.classList.remove('typing'); });
    // Chỉ chặn keydown; keyup phải lọt ra để game nhả phím di chuyển đang giữ.
    this.input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Tab') e.preventDefault();
      if (e.isComposing || e.keyCode === 229) return; // Enter chốt chữ của bộ gõ tiếng Việt
      if (e.key === 'Enter') this.send();
      if (e.key === 'Escape') this.close();
    });
    addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.repeat || e.defaultPrevented || root.querySelector('.modal')) return;
      e.preventDefault();
      this.input.focus();
    });
  }

  close() {
    this.input.value = '';
    this.input.blur();
  }

  send() {
    const text = this.input.value.trim();
    this.close();
    if (!text) return;
    const title = this.game.feats?.title;
    this.say(title ? `Bạn, ${title}` : 'Bạn', text, '#e6d7b0');
    const bots = (this.game.bots ?? []).filter((b) => b.alive);
    const lines = REPLIES.find(([re]) => re.test(text))?.[1] ?? DEFAULT;
    const bot = bots.length ? pick(bots) : null;
    const [name, color] = bot ? [bot.name, bot.color] : pick(CROWD);
    this.later(1 + Math.random() * 1.8, name, pick(lines), color);
  }

  later(t, name, text, color) {
    this.pending.push({ t, name, text, color });
  }

  add(cls, name, text, color) {
    const line = el('div', cls);
    if (name) el('b', '', line, `${name}: `).style.color = color ?? '';
    el('span', '', line, text);
    if (!name && color) line.style.color = color;
    this.log.prepend(line); // column-reverse: dòng mới ở đáy mà không cần đọc scrollHeight
    if (this.log.childElementCount > 40) this.log.lastChild.remove();
  }

  say(name, text, color) { this.add('line', name, text, color); }
  system(text, color) { this.add('line system', '', text, color); }

  event(type, data = {}) {
    const who = nameOf(data.who);
    if (type === 'legendary') this.system(`${who} nhặt được ${nameOf(data.item)}`, RARITIES[data.item?.rarity ?? 3].color);
    if (type === 'bossAggro') this.system(data.text ?? 'Mặt đất rung chuyển. Chúa Tể Hài Cốt đã thức giấc.', '#c65343');
    if (type === 'bossPhase') this.system(data.text ?? 'Chúa Tể Hài Cốt nổi cơn cuồng nộ!', '#c65343');
    if (type === 'bossDead') this.system(data.text ?? 'Chúa Tể Hài Cốt đã gục ngã.', '#d8b45a');
    if (type.startsWith('boss') && data.text) return; // boss vùng đánh một mình, không có đồng đội bàn ra tán vào
    if (type === 'playerDeath') this.system('Bạn đã gục ngã.', '#c65343');
    if (type === 'eliteDead') this.system(`${who} đã hạ gục ${data.victim}.`);
    if (type === 'botDeath') { this.system(`${who} đã gục ngã.`); this.later(1.5, who, pick(['Đau thế!', 'Chờ tôi hồi sinh với', 'Tôi tham quá rồi…']), this.game.bots?.find((b) => b.name === who)?.color); return; }
    if (!REACT[type] || (type === 'eliteDead' && Math.random() < 0.6)) return;
    const bots = (this.game.bots ?? []).filter((b) => b.alive && b.name !== who);
    const bot = bots.length ? pick(bots) : null;
    const [name, color] = bot ? [bot.name, bot.color] : pick(CROWD);
    this.later(0.8 + Math.random() * 1.6, name, pick(REACT[type]), color);
  }

  update(dt) {
    for (let i = this.pending.length - 1; i >= 0; i--) {
      const m = this.pending[i];
      if ((m.t -= dt) > 0) continue;
      this.pending.splice(i, 1);
      this.say(m.name, m.text, m.color);
    }
    if ((this.next -= dt) > 0) return;
    this.next = 14 + Math.random() * 20;
    const [name, color] = pick(CROWD);
    let line = pick(BANTER);
    if (line === this.lastLine) line = pick(BANTER);
    this.say(name, (this.lastLine = line), color);
  }
}
