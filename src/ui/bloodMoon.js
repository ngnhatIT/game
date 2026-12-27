import { clock, cssVar, el, flag, put } from './dom.js';
import { NIGHT } from '../rpg/bloodMoon.js';

const SAY = { omen: 'Chuông rung dưới đất', herald: 'Sứ Giả đang tới' };

/** Thanh Đêm Huyết Nguyệt ở mép trên: mặt trăng là đồng hồ, ba giọt là ba mốc của Rương Máu. Sứ Giả ra thì nhường chỗ cho thanh boss. */
export class MoonBar {
  constructor(game, root) {
    this.game = game;
    const box = (this.box = el('div', 'moon-bar', root));
    this.disc = el('div', 'moon-disc', box);
    this.time = el('b', '', this.disc);
    const side = el('div', 'moon-side', box);
    this.text = el('div', 'moon-text', side);
    const track = el('div', 'moon-track', side);
    this.fill = el('i', '', track);
    this.drops = [0, 1, 2].map(() => { const n = el('span', '', track); return n; });
    this.count = el('div', 'moon-count', side);
  }

  update() {
    const e = this.game.moon?.run, on = Boolean(e) && !e.foe;
    flag(this.box, 'on', on);
    if (!on) return;
    const { phase, goals, have, tier } = e, most = goals[2], find = phase === 'find';
    put(this.time, find ? clock(e.left) : '');
    flag(this.time, 'soon', find && e.left < 20);
    cssVar(this.disc, '--red', this.game.moon.k.toFixed(2));
    cssVar(this.disc, '--left', find ? (e.left / NIGHT.time).toFixed(3) : 1);
    cssVar(this.fill, '--v', Math.min(1, have / most).toFixed(3));
    flag(this.box, 'find', find);
    this.drops.forEach((n, i) => { cssVar(n, 'left', `${(goals[i] / most) * 100}%`); flag(n, 'lit', tier > i); });
    put(this.text, !find ? SAY[phase] : tier === 3 ? 'Rương đã no: mở đi' : tier ? `Mở được bậc ${tier}, hoặc gom tiếp` : 'Hạ quái, nuôi Rương Máu');
    put(this.count, find ? `Huyết Tinh ${have}/${e.goal}${tier && e.left < 30 ? '. Hết giờ thì tụt một bậc' : ''}` : '');
  }
}
