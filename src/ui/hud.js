import { el, put, flag, cssVar, xpShare } from './dom.js';
import { ICONS } from './icons.js';
import { Globe } from './globe.js';
import { activeBoss } from '../entities/boss.js';

const KEYS = { click: ['Q', 'W', 'E', 'R'], wasd: ['1', '2', '3', '4'] };
const POTION = 5;
const num = (v) => Math.max(0, Math.round(v)).toLocaleString('vi-VN');
const seconds = (v) => (v < 1 ? v.toFixed(1).replace('.', ',') : String(Math.ceil(v)));

export class Hud {
  constructor(game, root, tip) {
    this.game = game;
    this.tip = tip;
    this.hp = new Globe(root, 'hp', { top: '#a5160f', deep: '#2b0403', glow: [255, 70, 38], edge: '#e2664a' });
    this.shield = el('div', 'globe-shield', this.hp.node);
    this.energy = new Globe(root, 'energy', { top: '#1f5c96', deep: '#050f24', glow: [70, 150, 215], edge: '#8fc3dd' });

    const bar = el('div', 'skillbar iron', root);
    this.slots = [0, 1, 2, 3, 4, POTION].map((i) => {
      const slot = el('div', i === 4 ? 'skill dash' : i === POTION ? 'skill elixir' : 'skill', bar);
      slot.dataset.tip = 'above';
      const icon = el('div', 'icon', slot);
      el('div', 'sweep', slot);
      const cd = el('div', 'cd', slot), key = el('kbd', '', slot), cost = el('div', 'cost', slot);
      slot.addEventListener('mouseenter', () => this.skillTip(i));
      slot.addEventListener('mouseleave', () => tip.hide());
      return { slot, icon, cd, key, cost, id: null, busy: false };
    });

    this.xp = el('div', 'xp', bar);
    this.xp.dataset.tip = 'above';
    this.xpFill = el('i', '', el('div', 'xp-track', this.xp));
    this.level = el('span', 'xp-level', this.xp);
    this.xp.addEventListener('mouseenter', () => this.xpTip());
    this.xp.addEventListener('mouseleave', () => tip.hide());

    const hints = el('div', 'hints', root);
    const hint = (key, text) => { const n = el('span', '', hints); el('kbd', '', n, key); return el('span', '', n, text); };
    hint('I', 'túi đồ');
    this.treeHint = hint('K', '');
    hint('J', 'nhiệm vụ');
    this.useHint = hint('F', '');
    this.portalHint = hint('T', 'về thành');
    hint('Enter', 'chat');
    this.modeHint = hint('Tab', '');
    hint('M', 'bản đồ');
    this.muteHint = hint('N', '');

    this.boss = el('div', 'boss', root);
    this.bossName = el('div', 'boss-name', this.boss);
    const track = el('div', 'boss-track iron', this.boss);
    this.bossLag = el('div', 'fill lag', track);
    this.bossFill = el('div', 'fill', track);
    el('div', 'phase-mark', track);
    this.bossHp = el('div', 'boss-hp', track);
    this.bossPhase = el('div', 'boss-phase', this.boss);

    this.party = el('div', 'party', root);
    this.frames = [];
    this.gold = el('div', 'gold', root);
    this.boon = el('div', 'boon', root);
    this.modeChanged(game.controlMode);
  }

  resize(dpr) {
    this.hp.resize(dpr);
    this.energy.resize(dpr);
  }

  modeChanged(mode) {
    const keys = KEYS[mode] ?? KEYS.click;
    this.slots.forEach((s, i) => put(s.key, keys[i] ?? (i === POTION ? 'G' : 'Space')));
    put(this.modeHint, mode === 'wasd' ? 'đổi sang chuột' : 'đổi sang WASD');
  }

  skillTip(i) {
    if (i === POTION) {
      return this.tip.show(this.slots[i].slot, (n) => {
        el('h3', '', n, 'Bình Máu');
        el('p', '', n, 'Hồi 45% máu tối đa. Mua thêm ở Thương Nhân trong thành.');
        el('div', 'meta', n, 'hồi chiêu 6 giây');
      });
    }
    const p = this.game.player, s = i === 4 ? p?.dash : p?.skills[i];
    if (!s) {
      return this.tip.show(this.slots[i].slot, (n) => {
        el('h3', '', n, 'Ô trống');
        el('p', '', n, 'Bấm K để học chiêu và gán vào ô này.');
      });
    }
    this.tip.show(this.slots[i].slot, (n) => {
      el('h3', '', n, i === 4 ? 'Lướt Bóng' : s.name);
      el('p', '', n, i === 4 ? 'Lao nhanh theo hướng di chuyển, thoát khỏi vùng nguy hiểm.' : s.desc);
      el('div', 'meta', n, `${s.cost ? `${s.cost} năng lượng, ` : ''}hồi chiêu ${String(s.cooldown).replace('.', ',')} giây`);
    });
  }

  xpTip() {
    const { level, xp, xpNext } = this.game.player;
    this.tip.show(this.xp, (n) => {
      el('h3', '', n, `Cấp ${level}`);
      el('p', '', n, xpNext > 0 && xpNext < Infinity ? `Kinh nghiệm: ${num(xp)} / ${num(xpNext)}` : 'Đã đạt cấp tối đa.');
    });
  }

  levelUp() {
    this.xp.classList.remove('up');
    void this.xp.offsetWidth; // chạy lại hoạt ảnh khi lên hai cấp liền
    this.xp.classList.add('up');
  }

  update(dt) {
    const g = this.game, p = g.player;
    if (!p) return;
    this.hp.update(dt, p.hp / p.stats.maxHp);
    this.energy.update(dt, p.energy / p.maxEnergy);
    const shield = g.time < p.shieldUntil ? p.shield : 0;
    put(this.hp.text, `${num(p.hp)} / ${num(p.stats.maxHp)}`);
    put(this.shield, shield ? `khiên ${num(shield)}` : '');
    flag(this.hp.node, 'shielded', shield > 0);
    put(this.energy.text, `${num(p.energy)} / ${num(p.maxEnergy)}`);
    flag(this.hp.node, 'low', p.alive && p.hp / p.stats.maxHp < 0.3);
    put(this.gold, `${num(p.gold)} vàng`);
    const blessed = p.blessing;
    put(this.boon, blessed ? `Phúc lành ${blessed.name}: ${Math.ceil(p.boon.until - g.time)} giây` : '');
    cssVar(this.boon, 'color', blessed?.color ?? '');
    flag(this.xp, 'on', Boolean(p.level));
    if (p.level) {
      put(this.level, `Cấp ${p.level}`);
      cssVar(this.xpFill, '--v', xpShare(p).toFixed(3));
    }
    const { inTown, inWild } = g.zones;
    put(this.useHint, inTown ? 'nói chuyện, vào cổng' : inWild || g.zones.id === 'den' ? 'nhặt đồ, mở rương, vào cổng' : 'nhặt đồ, đi cầu thang');
    flag(this.portalHint.parentNode, 'gone', inTown);
    put(this.treeHint, p.tree.points ? `kỹ năng (${p.tree.points} điểm)` : 'kỹ năng');
    flag(this.treeHint.parentNode, 'fresh', p.tree.points > 0);
    put(this.muteHint, g.audio?.muted ? 'bật tiếng' : 'tắt tiếng');

    for (let i = 0; i <= POTION; i++) {
      const ui = this.slots[i], s = i === 4 ? p.dash : i === POTION ? p.potion : p.skills[i], id = i === 4 ? 'dash' : i === POTION ? 'potion' : s?.id ?? 'empty';
      if (ui.id !== id) { ui.id = id; ui.icon.innerHTML = ICONS[id] ?? ''; put(ui.cost, s?.cost ? String(s.cost) : ''); }
      flag(ui.slot, 'empty', !s);
      const busy = s?.cd > 0.01;
      put(ui.cd, busy ? seconds(s.cd) : '');
      if (busy) cssVar(ui.slot, '--cd', `${Math.min(360, Math.round((s.cd / s.cooldown) * 180) * 2)}deg`);
      flag(ui.slot, 'busy', busy);
      flag(ui.slot, 'ready', ui.busy && !busy);
      if (busy) ui.busy = true;
      flag(ui.slot, 'poor', i === POTION ? !p.potions : !!s?.cost && p.energy < s.cost && !p.tree.has('blood_key'));
    }
    put(this.slots[POTION].cost, String(p.potions));

    const boss = activeBoss(g), foe = boss ? null : g.events?.current?.foe, b = boss ?? foe, show = !!b && b.hp > 0;
    this.bossOn = show;
    flag(this.boss, 'on', show);
    if (show) {
      const k = `scaleX(${Math.max(0, b.hp / b.maxHp).toFixed(3)})`;
      if (this.bossScale !== k) this.bossFill.style.transform = this.bossLag.style.transform = this.bossScale = k;
      put(this.bossName, b.name);
      put(this.bossHp, `${num(b.hp)} / ${num(b.maxHp)}`);
      flag(this.boss, 'plain', b === foe); // boss của sự kiện không có giai đoạn
      put(this.bossPhase, b === foe ? '' : b.def.stages[b.phase - 1]);
      flag(this.boss, 'rage', b !== foe && b.phase === b.def.stages.length);
    }

    const bots = g.zones.name === 'dungeon' ? g.bots ?? [] : [];
    while (this.frames.length < bots.length) {
      const f = el('div', 'member', this.party);
      this.frames.push({ f, name: el('div', 'member-name', f), cls: el('div', 'member-class', f), bar: el('i', '', el('div', 'member-bar', f)) });
    }
    this.frames.forEach((f, i) => {
      const bot = bots[i];
      flag(f.f, 'gone', !bot);
      if (!bot) return;
      put(f.name, bot.name);
      put(f.cls, bot.alive ? bot.className : 'Đã gục');
      cssVar(f.f, '--c', bot.color);
      cssVar(f.bar, '--v', Math.max(0, bot.alive ? bot.hp / bot.maxHp : 0).toFixed(2));
      flag(f.f, 'dead', !bot.alive);
    });
  }
}
