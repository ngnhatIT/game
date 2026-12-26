import { LIMIT, MODS, TOLL, leap, spoils, toll } from '../rpg/rift.js';
import { clock, cssVar, el, flag, num, put, rewardList } from './dom.js';
import { Sheet } from './sheet.js';

const draw = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;
const TEAR = draw('<path d="M34 4 24 24 34 30 22 60 44 32 34 26 44 8Z" fill="currentColor" fill-opacity=".35"/><path d="M12 18 6 24M52 40l6 6M14 44l-6 4M50 16l6-5" opacity=".6"/>');
const GLYPHS = {
  embers: draw('<path d="M32 8c3 11 15 16 15 30a15 15 0 0 1-30 0c0-7 4-11 7-16 1 5 4 7 6 7 2-7-2-13 2-21Z"/><path d="M8 57h48"/>'),
  hunted: draw('<path d="M6 32c10-16 42-16 52 0-10 16-42 16-52 0Z"/><path d="M32 22v20" stroke-width="6"/><path d="M14 12l6 5M50 12l-6 5M32 6v7"/>'),
  frenzy: draw('<path d="M10 54 26 10M24 56 40 8M38 54 54 12"/><path d="M8 34l8-4M48 36l8-4"/>'),
  brood: draw('<circle cx="32" cy="22" r="13"/><circle cx="18" cy="48" r="8"/><circle cx="46" cy="48" r="8"/><path d="M27 21v3M37 21v3"/>'),
  oath: draw('<path d="M32 6 52 14v16c0 14-10 23-20 28C22 53 12 44 12 30V14Z"/><path d="M32 20c6 8 8 11 8 15a8 8 0 0 1-16 0c0-4 2-7 8-15Z" fill="currentColor"/>'),
  thirst: draw('<path d="M18 8h28l-4 22a10 10 0 0 1-20 0ZM32 40v14M20 56h24"/><path d="M12 6 52 50" stroke-width="4"/>'),
  sky: draw('<circle cx="24" cy="42" r="13"/><path d="M34 32 56 8M28 26 42 10M38 40l18-14"/>'),
  glass: draw('<path d="M32 5 54 24 32 59 10 24Z"/><path d="M10 24h44M32 5l-6 19 8 12-6 10"/>'),
  still: draw('<path d="M6 54h52M14 54l5-26 6 26M27 54l6-40 7 40M42 54l5-22 5 22"/>'),
};

const GUIDE = 'Mũi tên và Enter để chọn, Esc để đóng.';
const LEAVE = 3.4;

/** Bảng của Vết Nứt trong thành: chọn bậc, chọn một trong ba thẻ, bước vào. */
export class RiftPanel extends Sheet {
  constructor(game, root) {
    super(game, root, { cls: 'rift', title: 'Khe Nứt Hư Vô', icon: TEAR, label: 'bảng Khe Nứt' });
    this.tier = 1;
    this.pick = null;
    this.from = { x: 0, z: 0 };
  }

  open() {
    const { rift, player, ui, audio } = this.game;
    if (!rift.open) {
      audio.play('deny');
      return ui.toast('Vết nứt còn ngủ. Hạ Malgrath để đánh thức nó.', '#d3a2ff');
    }
    if (this.isOpen) return;
    this.tier = rift.top;
    this.pick = null;
    Object.assign(this.from, { x: player.x, z: player.z });
    super.open();
    this.say(GUIDE);
  }

  update() {
    const { player: p } = this.game;
    if (this.isOpen && Math.hypot(p.x - this.from.x, p.z - this.from.z) > LEAVE) return this.close();
    super.update();
  }

  stamp() { const { rift } = this.game; return `${this.tier}|${this.pick}|${rift.offer}|${rift.top}|${rift.left.length}`; }

  fill(body) {
    const { rift } = this.game, { tier, pick } = this, t = toll(tier);
    put(this.sub, rift.best ? `Bậc cao nhất đã khép: ${rift.best}. Khép kịp giờ ${rift.wins} lần.` : 'Lấp đầy thanh tiến độ, hạ kẻ gác khe, ra trước khi hết giờ.');
    const row = el('div', 'tier', body);
    const step = (by, text, label) => {
      const b = el('button', 'deal drop', row, text), to = Math.max(1, Math.min(rift.top, tier + by));
      b.setAttribute('aria-label', label);
      b.setAttribute('aria-disabled', String(to === tier));
      b.addEventListener('click', () => { this.tier = to; this.game.audio.play('ui'); this.refresh(); });
      return b;
    };
    step(-5, '−5', 'Giảm năm bậc');
    step(-1, '−', 'Giảm một bậc');
    const mid = el('div', 'tier-now', row);
    el('b', '', mid, `Bậc ${tier}`);
    el('span', '', mid, tier === rift.top ? 'cao nhất đang mở' : `đang mở tới bậc ${rift.top}`);
    step(1, '+', 'Tăng một bậc');
    step(5, '+5', 'Tăng năm bậc');

    const base = toll(1), power = (v) => `x${(Math.round(v * 10) / 10).toString().replace('.', ',')}`, facts = el('div', 'facts', body);
    for (const [label, value] of [['Máu quái', power((t.hp * t.level) / (base.hp * base.level))], ['Sát thương quái', power((t.damage * (0.7 + 0.3 * t.level)) / (base.damage * (0.7 + 0.3 * base.level)))], ['Thời gian', `${LIMIT / 60} phút`], ['Mỗi lần gục', `mất ${TOLL} giây`]]) {
      const f = el('div', '', facts);
      el('span', '', f, label);
      el('b', '', f, value);
    }

    el('h3', 'shelf-title', body, 'Chọn một lời nguyền');
    const cards = el('div', 'pacts', body);
    for (const id of rift.offer) {
      const m = MODS[id], b = el('button', 'pact', cards);
      b.setAttribute('aria-pressed', String(id === pick));
      el('span', 'pact-glyph', b).innerHTML = GLYPHS[id];
      el('b', '', b, m.name);
      el('span', 'bad', b, m.bad);
      el('span', 'good', b, m.good);
      b.addEventListener('click', () => { this.pick = id; this.say(''); this.game.audio.play('ui'); this.refresh(); });
    }

    const s = spoils(tier, MODS[pick]), foot = el('div', 'rift-foot', body), info = el('div', 'info', foot);
    const chips = el('div', 'chips', info);
    el('span', 'chip-head', chips, 'Kịp giờ:');
    el('span', '', chips, `${s.items + s.rares} món`).style.color = '#ffd84a';
    for (const r of rewardList({ gold: s.gold, mats: { soul: s.soul } })) el('span', '', chips, r.text).style.color = r.color;
    el('span', '', chips, `${s.gems} ngọc`).style.color = '#7fe0c0';
    el('span', '', chips, `${Math.round(s.legend * 100)}% thêm Huyền Thoại`).style.color = '#ff9a4a';
    el('p', 'meta', info, `Khép khi còn hơn ${LIMIT / 120} phút thì mở thêm ${leap(LIMIT)} bậc. Quá giờ vẫn được một phần.`);
    const go = el('button', 'deal', foot);
    el('span', '', go, 'Bước vào');
    go.setAttribute('aria-disabled', String(!pick));
    go.addEventListener('click', () => { if (this.told(rift.start(tier, pick), '', 'portal')) this.close(); });

    if (!rift.left.length) return;
    const lost = el('div', 'rift-left', body);
    el('span', '', lost, `${rift.left.length} món hiếm còn gửi lại ở đây`);
    el('button', 'deal drop', lost, 'Nhận lại').addEventListener('click', () => {
      const r = rift.reclaim();
      if (this.told(r, `Đã nhận lại ${r.n} món`, 'equip')) this.game.ui.inventory.refresh();
    });
  }
}

/** Lượt vừa khép ra sao, còn đọc được trong lúc nhặt đồ. */
export const recap = ({ time, falls, up, prize }) => [
  `${time > 0 ? `Mất ${clock(LIMIT - time)}` : `Quá giờ ${clock(-time)}`}${falls ? `, gục ${falls} lần` : ', không gục lần nào'}`,
  up ? `Mở thêm ${up} bậc` : '', prize ? `Đồ tốt nhất: ${prize.name}` : '',
].filter(Boolean).join('. ');

/** Tiến độ và đồng hồ, chỗ khung tổ đội vì trong khe chỉ có một mình. */
export class RiftHud {
  constructor(game, root) {
    this.game = game;
    const box = (this.box = el('div', 'rift-hud', root)), head = el('div', 'rift-head', box);
    this.name = el('b', '', head);
    this.time = el('span', 'rift-clock', head);
    const track = el('div', 'rift-track', box);
    this.fill = el('i', '', track);
    this.pace = el('em', '', track); // chỗ thanh đáng lẽ phải tới nếu đi đúng giờ
    this.text = el('div', 'rift-text', box);
    this.pact = el('div', 'rift-pact', box);
  }

  update() {
    const { rift } = this.game, { run, inside } = rift;
    flag(this.box, 'on', inside);
    if (!inside) return;
    const share = run.points / run.goal;
    put(this.name, `Khe Nứt bậc ${run.tier}`);
    put(this.time, run.late ? 'Quá giờ' : clock(run.time));
    flag(this.time, 'soon', run.late || run.time < 60);
    cssVar(this.fill, '--v', share.toFixed(3));
    cssVar(this.pace, '--at', `${(Math.min(1, 1 - run.time / LIMIT) * 100).toFixed(1)}%`);
    flag(this.box, 'full', run.called);
    put(this.text, run.done ? 'Đã khép. Bấm T để về thành' : run.called ? 'Hạ kẻ gác khe' : rift.trail() ? `Tiến độ ${num(Math.floor(share * 100))}%, theo dấu tím trên bản đồ` : `Tiến độ ${num(Math.floor(share * 100))}%`);
    flag(this.box, 'won', run.done);
    put(this.pact, run.done ? recap(run) : `${rift.mod.name}: ${rift.mod.bad}`);
  }
}
