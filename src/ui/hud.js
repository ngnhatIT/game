import { el, put, flag, cssVar, xpShare } from './dom.js';
import { MAX_LEVEL } from '../rpg/level.js';
import { ICONS } from './icons.js';
import { Globe } from './globe.js';
import { EchoMark } from './tree.js';

const MOUSE = 'chuột phải', KEYS = { click: ['Q', 'W', 'E', 'R', MOUSE, 'A'], wasd: ['1', '2', '3', '4', MOUSE, 'E'] };
const MOUSE_ICON = '<svg viewBox="0 0 16 20" role="img" aria-label="Chuột phải"><rect x="1.5" y="1.5" width="13" height="17" rx="6.5" fill="#0b0908" stroke="currentColor" stroke-width="1.6"/><path d="M8 1.5A6.5 6.5 0 0 1 14.5 8V9H8Z" fill="currentColor"/></svg>';
const HALF = [0.5], NONE = [];
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V'];
const STREAK_TIERS = ['#e6d7b0', '#ffd84a', '#ffab3d', '#ff7a36', '#ff4a3a']; // bậc 0 là chưa chạm mốc nào

// Boss đang giao chiến. Vạch pha là các tỉ lệ máu ở `boss.phases`; Malgrath đổi pha ở nửa máu.
export const bossOf = (g) => {
  const foe = g.events?.current?.foe;
  return ('activeBoss' in g ? g.activeBoss : g.boss?.engaged && g.boss.alive ? g.boss : null) ?? (foe?.hp > 0 ? foe : null) ?? g.wardens?.here ?? null;
};
export const phasesOf = (g, b) => b.phases ?? (b === g.boss ? HALF : NONE);
const num = (v) => Math.max(0, Math.round(v)).toLocaleString('vi-VN');
const seconds = (v) => (v < 1 ? v.toFixed(1).replace('.', ',') : String(Math.ceil(v)));

export class Hud {
  constructor(game, root, tip) {
    this.game = game;
    this.root = root;
    this.fightUntil = 0;
    this.tip = tip;
    this.hp = new Globe(root, 'hp', { top: '#a5160f', deep: '#2b0403', glow: [255, 70, 38], edge: '#e2664a' });
    this.shield = el('div', 'globe-shield', this.hp.node);
    this.energy = new Globe(root, 'energy', { top: '#1f5c96', deep: '#050f24', glow: [70, 150, 215], edge: '#8fc3dd' });

    const bar = el('div', 'skillbar iron', root);
    this.skillBox = el('div', 'skillset', bar);
    this.echo = new EchoMark(bar);
    this.skills = [];
    this.dash = this.addSlot(bar, 'dash', () => this.showTip(this.dash.slot, 'Lướt Bóng', 'Lao nhanh theo hướng di chuyển, thoát khỏi vùng nguy hiểm.', this.game.player.dash));
    this.pips = el('div', 'pips', this.dash.slot);
    this.potion = this.addSlot(bar, 'elixir', () => this.showTip(this.potion.slot, 'Bình Máu', 'Hồi 45% máu tối đa. Mua thêm ở Thương Nhân trong thành.', this.game.player.potion));
    this.ether = this.addSlot(bar, 'ether', () => this.showTip(this.ether.slot, 'Bình Năng Lượng', 'Hồi 45% năng lượng tối đa. Mua thêm ở Thương Nhân trong thành.', this.game.player.energyPotion));

    this.xp = el('div', 'xp', bar);
    this.xp.dataset.tip = 'above';
    this.xpFill = el('i', '', el('div', 'xp-track', this.xp));
    this.level = el('span', 'xp-level', this.xp);
    this.xp.addEventListener('mouseenter', () => this.xpTip());
    this.xp.addEventListener('mouseleave', () => tip.hide());

    // Chỉ nhắc thứ đang cần; danh sách phím đầy đủ nằm trong bảng tạm dừng.
    const hints = el('div', 'hints', root);
    const hint = (key, text) => { const n = el('span', '', hints); el('kbd', '', n, key); el('span', '', n, text); return n; };
    this.treeHint = hint('K', '');
    this.essenceHint = hint('P', '');
    this.featHint = hint('B', '');
    this.bagHint = hint('I', '');
    this.muteHint = hint('N', 'đang tắt tiếng');
    hint('Esc', 'phím tắt, cài đặt');

    this.streak = el('div', 'streak', root);
    this.streakCount = el('b', '', this.streak);
    el('span', '', this.streak, 'hạ gục liên tiếp');
    this.streakBar = el('i', '', this.streak);

    this.boss = el('div', 'boss', root);
    this.bossName = el('div', 'boss-name', this.boss);
    const track = el('div', 'boss-track iron', this.boss);
    this.bossLag = el('div', 'fill lag', track);
    this.bossFill = el('div', 'fill', track);
    this.track = track;
    this.marks = [];
    this.bossHp = el('div', 'boss-hp', track);
    this.bossPhase = el('div', 'boss-phase', this.boss);
    this.bossRule = el('div', 'boss-rule', this.boss);

    this.party = el('div', 'party', root);
    this.frames = [];
    this.gold = el('div', 'gold', root);
    this.boon = el('div', 'boon', root);
    this.buffs = el('div', 'buffs', root);
    this.modeChanged(game.controlMode);
  }

  resize(dpr) {
    this.hp.resize(dpr);
    this.energy.resize(dpr);
  }

  addSlot(parent, cls, enter) {
    const slot = el('div', `skill ${cls}`, parent);
    slot.dataset.tip = 'above';
    const icon = el('div', 'icon', slot);
    el('div', 'sweep', slot);
    const cd = el('div', 'cd', slot), key = el('kbd', '', slot), cost = el('div', 'cost', slot);
    slot.addEventListener('mouseenter', enter);
    slot.addEventListener('mouseleave', () => this.tip.hide());
    return { slot, icon, cd, key, cost, id: null, busy: false };
  }

  modeChanged(mode = this.game.controlMode) {
    const keys = KEYS[mode] ?? KEYS.click;
    this.skills.forEach((s, i) => {
      if (keys[i] === MOUSE) s.key.innerHTML = MOUSE_ICON;
      else s.key.textContent = keys[i] ?? '';
    });
    put(this.dash.key, 'Space');
    put(this.potion.key, 'G');
    put(this.ether.key, 'C');
  }

  showTip(slot, name, text, s) {
    this.tip.show(slot, (n) => {
      el('h3', '', n, name);
      el('p', '', n, text);
      if (s) el('div', 'meta', n, `${s.cost ? `${s.cost} năng lượng, ` : ''}hồi chiêu ${String(+s.cooldown.toFixed(1)).replace('.', ',')} giây`);
    });
  }

  skillTip(i) {
    const s = this.game.player.skills[i], { slot } = this.skills[i];
    if (s) this.showTip(slot, s.name, s.desc, s);
    else this.showTip(slot, 'Ô trống', 'Bấm K để học chiêu và gán vào ô này.');
  }

  xpTip() {
    const p = this.game.player, { level } = p, { xp, xpNext } = level >= MAX_LEVEL ? p.paragon : p;
    this.tip.show(this.xp, (n) => {
      el('h3', '', n, `Cấp ${level}`);
      el('p', '', n, `${level >= MAX_LEVEL ? `Đã đạt cấp tối đa. Điểm Tinh Hoa kế tiếp` : 'Kinh nghiệm'}: ${num(xp)} / ${num(xpNext)}`);
    });
  }

  /** Ô bị từ chối thì giật và đỏ viền: thấy ngay tại chỗ vừa bấm, không cần dòng chữ. */
  balk(spot) {
    const { slot } = this.skills[spot] ?? this[spot];
    slot.classList.remove('balk');
    void slot.offsetWidth;
    slot.classList.add('balk');
  }

  levelUp() {
    this.xp.classList.remove('up');
    void this.xp.offsetWidth; // chạy lại hoạt ảnh khi lên hai cấp liền
    this.xp.classList.add('up');
  }

  /** Trạng thái tạm do chiêu: tên kèm số giây; hào quang bật mãi thì chỉ có tên. */
  showBuffs(p) {
    let i = 0;
    for (const id in p.buffs) {
      const b = p.buffs[id];
      if (!b.name) continue;
      const row = this.buffs.children[i++] ?? el('span', '', this.buffs), left = b.until - this.game.time;
      put(row, Number.isFinite(left) ? `${b.name} ${Math.ceil(left)}` : b.name);
      cssVar(row, 'color', b.color ?? '');
    }
    while (this.buffs.children.length > i) this.buffs.lastChild.remove();
  }

  // Đang đánh: còn quái vừa trúng đòn quanh đây. Giữ thêm hai giây rưỡi để giao diện không chớp tắt giữa hai nhát.
  watchFight(g, p) {
    let n = 0, chased = false;
    for (const m of g.enemyList ?? []) {
      if (m.alive && m.target === p && Math.abs(m.x - p.x) < 14 && Math.abs(m.z - p.z) < 14) chased = true;
      if (m.alive && g.time - m.lastHit < 3 && Math.abs(m.x - p.x) < 14 && Math.abs(m.z - p.z) < 14) n++;
    }
    this.chased = chased;
    flag(this.root, 'chased', chased); // có con đang đuổi: biển tên vùng nép lại
    if (n >= 3 || this.foe) this.fightUntil = g.time + 2.5;
    this.fighting = g.time < this.fightUntil;
    flag(this.root, 'fighting', this.fighting);
  }

  update(dt) {
    const g = this.game, p = g.player;
    if (!p) return;
    this.watchFight(g, p);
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
    this.showBuffs(p);
    flag(this.xp, 'on', Boolean(p.level));
    if (p.level) {
      const peak = p.level >= MAX_LEVEL, title = g.feats?.title;
      put(this.level, `${title ? `${title}, cấp` : 'Cấp'} ${p.level}${peak && p.paragon.level ? `, Tinh Hoa ${p.paragon.level}` : ''}`);
      cssVar(this.xpFill, '--v', xpShare(peak ? p.paragon : p).toFixed(3));
      flag(this.xp, 'essence', peak);
    }
    put(this.treeHint.lastChild, `${p.tree.points} điểm kỹ năng chưa cộng`);
    flag(this.treeHint, 'fresh', p.tree.points > 0);
    put(this.essenceHint.lastChild, `${p.paragon.points} điểm Tinh Hoa chưa cộng`);
    flag(this.essenceHint, 'fresh', p.paragon.points > 0);
    put(this.featHint.lastChild, `${g.feats?.ready ?? 0} phần thưởng thử thách`);
    flag(this.featHint, 'fresh', g.feats?.ready > 0);
    const owed = p.owed?.length ?? 0, full = !p.inventory.bag.includes(null);
    flag(this.bagHint, 'full', full);
    if (full) put(this.bagHint.lastChild, owed ? `túi đầy, ${owed} món đang chờ` : 'túi đầy');
    flag(this.muteHint, 'on', Boolean(g.audio?.muted));

    const { skills } = p;
    if (this.skills.length !== skills.length) {
      this.skillBox.replaceChildren();
      this.skills = skills.map((_, i) => this.addSlot(this.skillBox, '', () => this.skillTip(i)));
      this.modeChanged();
    }
    this.echo.update(p, g.time);
    const blood = p.tree.has('blood_key');
    for (let i = 0; i < skills.length; i++) {
      const s = skills[i];
      this.drawSlot(this.skills[i], s, s?.id ?? 'empty', Boolean(s?.cost) && p.energy < s.cost && !blood);
      put(this.skills[i].cost, s?.cost ? String(s.cost) : '');
    }
    const { dash } = p, many = dash.max > 1;
    this.drawSlot(this.dash, dash, 'dash', false, many && dash.charges > 0);
    if (many) {
      while (this.pips.childElementCount < dash.max) el('i', '', this.pips);
      for (let i = 0; i < dash.max; i++) flag(this.pips.children[i], 'on', i < dash.charges);
    }
    this.drawSlot(this.potion, p.potion, 'potion', !p.potions);
    put(this.potion.cost, String(p.potions));
    this.drawSlot(this.ether, p.energyPotion, 'ether', !p.energyPotions || p.parched);
    put(this.ether.cost, String(p.energyPotions));
    this.drawStreak(g, p.streak);
    this.drawBoss(g);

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

  // `spare`: còn lượt dùng được dù lượt sau đang hồi.
  drawSlot(ui, s, id, poor, spare = false) {
    if (ui.id !== id) { ui.id = id; ui.icon.innerHTML = ICONS[id] ?? ''; }
    flag(ui.slot, 'empty', !s);
    const cooling = s?.cd > 0.01, busy = cooling && !spare;
    put(ui.cd, busy ? seconds(s.cd) : '');
    if (cooling) cssVar(ui.slot, '--cd', `${Math.min(360, Math.round((s.cd / s.cooldown) * 180) * 2)}deg`);
    flag(ui.slot, 'busy', busy);
    flag(ui.slot, 'refill', cooling && spare);
    flag(ui.slot, 'ready', ui.busy && !busy);
    if (busy) ui.busy = true;
    flag(ui.slot, 'poor', poor);
  }

  drawStreak(g, streak) {
    const left = streak ? streak.until - g.time : 0, on = left > 0 && streak.count > 1;
    flag(this.streak, 'on', on);
    if (!on) { this.streakSpan = 0; return; }
    if (this.streakSeen !== streak.count) { this.streakSeen = streak.count; this.streakSpan = left; }
    this.streakSpan = Math.max(this.streakSpan, left);
    put(this.streakCount, `x${streak.count}`);
    cssVar(this.streak, 'color', STREAK_TIERS[Math.min(streak.tier ?? 0, STREAK_TIERS.length - 1)]);
    cssVar(this.streakBar, '--v', (left / this.streakSpan).toFixed(2));
  }

  drawBoss(g) {
    const b = bossOf(g);
    this.foe = b;
    this.bossOn = Boolean(b);
    flag(this.boss, 'on', this.bossOn);
    if (!b) return;
    const k = `scaleX(${Math.max(0, b.hp / b.maxHp).toFixed(3)})`, phases = phasesOf(g, b);
    if (this.bossScale !== k) this.bossFill.style.transform = this.bossLag.style.transform = this.bossScale = k;
    put(this.bossName, b.name);
    put(this.bossHp, `${num(b.hp)} / ${num(b.maxHp)}`);
    if (this.phases !== phases.join()) {
      this.phases = phases.join();
      for (const n of this.marks) n.remove();
      this.marks = phases.map((at) => { const n = el('div', 'phase-mark', this.track); n.style.left = `${at * 100}%`; return n; });
    }
    this.marks.forEach((n, i) => flag(n, 'past', b.hp / b.maxHp <= phases[i]));
    put(this.bossPhase, b.phase ? `Giai đoạn ${ROMAN[b.phase] ?? b.phase}${phases.length ? ` / ${ROMAN[phases.length + 1]}` : ''}` : '');
    put(this.bossRule, b.rule ?? '');
    flag(this.bossRule, 'open', Boolean(b.opening?.visible));
    flag(this.boss, 'rage', phases.length > 0 && b.phase > phases.length);
  }
}
