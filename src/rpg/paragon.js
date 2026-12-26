import { STAT_LABELS, formatStat } from '../loot/items.js';

// Tinh Hoa: từ cấp tối đa, kinh nghiệm thành điểm không giới hạn. Mỗi chỉ số `[mỗi điểm, số điểm tối đa]`; con số trong mô tả là hợp đồng với code bên dưới.
export const KEY_AT = 25; // điểm trong nhóm để mở mốc lớn
const EXECUTE = 0.12, REFUSE = { heal: 0.35, every: 120 }, REAP = 0.3;
export const PARAGON = {
  attack: { name: 'Sát Phạt', color: '#ff8a5c', stats: { damage: [2, 50], crit: [0.003, 30], critDamage: [0.015, 40], elite: [0.01, 40] },
    key: { name: 'Lưỡi Hành Quyết', desc: `Tinh anh còn dưới ${EXECUTE * 100}% máu chết ngay khi trúng đòn của bạn hoặc lính.` } },
  defense: { name: 'Bất Diệt', color: '#9fb4d0', stats: { lifeShare: [0.006, 50], armor: [4, 50], energy: [1, 40] },
    key: { name: 'Từ Chối Cái Chết', desc: `Đòn chí tử không giết được bạn mà hồi ${REFUSE.heal * 100}% máu. Hồi lại sau ${REFUSE.every} giây.` } },
  legion: { name: 'Quân Đoàn', color: '#4dffc0', stats: { minion: [0.015, 50], minionLife: [0.02, 50] },
    key: { name: 'Mộ Không Đáy', desc: 'Giữ thêm được 2 Lính Xương và 1 Pháp Sư Xương.' } },
  craft: { name: 'Bí Thuật', color: '#c78bff', stats: { speed: [0.002, 40], cdr: [0.002, 40], luck: [0.01, 50], regen: [0.05, 40] },
    key: { name: 'Gặt Thời Gian', desc: `Mỗi quái bạn hạ rút ${String(REAP).replace('.', ',')} giây hồi chiêu của mọi chiêu.` } },
};
const LABELS = { ...STAT_LABELS, lifeShare: 'Máu tối đa', minionLife: 'Máu của lính' };
const SHARES = new Set(['lifeShare', 'minionLife']);
const RULES = Object.fromEntries(Object.entries(PARAGON).flatMap(([group, g]) => Object.entries(g.stats).map(([stat, [step, cap]]) => [stat, { group, step, cap }])));

/** Kinh nghiệm cho điểm thứ `n + 1`: đắt dần nhưng không bao giờ dựng tường. */
export const paragonNeed = (n) => Math.round(3000 * (1 + 0.08 * n + 0.002 * n * n));
export const lineOf = (stat, rank) => ({ label: LABELS[stat], cap: RULES[stat].cap, value: `+${SHARES.has(stat) ? `${Math.round(RULES[stat].step * rank * 1000) / 10}%`.replace('.', ',') : formatStat(stat, RULES[stat].step * rank)}` });

export class Paragon {
  constructor() {
    this.level = this.xp = 0; // tổng số điểm từng nhận, và phần dở của điểm kế tiếp
    this.ranks = {};
    this.readyAt = 0;
  }

  get xpNext() { return paragonNeed(this.level); }
  get points() { return this.level - Object.values(this.ranks).reduce((a, b) => a + b, 0); }
  rank(stat) { return this.ranks[stat] ?? 0; }
  spent(group) { return Object.keys(PARAGON[group].stats).reduce((n, stat) => n + this.rank(stat), 0); }
  has(group) { return this.spent(group) >= KEY_AT; }

  /** Trả về số điểm vừa nhận. */
  gain(xp) {
    if (!Number.isFinite(xp)) return 0; // như gainXp: NaN lọt vào là hỏng bản lưu mãi mãi
    const from = this.level;
    for (this.xp += xp; this.xp >= this.xpNext; this.level++) this.xp -= this.xpNext;
    return this.level - from;
  }

  /** Cộng tối đa `n` điểm. */
  add(stat, n = 1) {
    const rule = RULES[stat], k = rule ? Math.min(n, this.points, rule.cap - this.rank(stat)) : 0;
    if (k <= 0) return { ok: false, reason: this.points > 0 ? 'Chỉ số này đã tới trần' : 'Hết điểm Tinh Hoa' };
    this.ranks[stat] = this.rank(stat) + k;
    return { ok: true };
  }

  reset() { this.ranks = {}; }

  /** Điểm nối duy nhất vào `refreshStats`: gộp Tinh Hoa vào phần cộng của cây kỹ năng. */
  extend(bonus) {
    const out = { ...bonus };
    for (const stat in this.ranks) out[stat] = (out[stat] ?? 0) + this.ranks[stat] * RULES[stat].step;
    return out;
  }

  // ---- Bốn mốc lớn, player.js và minions.js gọi.
  struck(m) { if (m.elite && !m.boss && m.hp < m.maxHp * EXECUTE && this.has('attack')) m.hp = 0; }

  refuse(p) {
    const g = p.game;
    if (!this.has('defense') || g.time < this.readyAt) return false;
    this.readyAt = g.time + REFUSE.every;
    p.hp = p.maxHp * REFUSE.heal;
    g.effects.shockwave(p.x, p.z, { radius: 6, color: 0xbfd4ff, duration: 0.7 });
    g.audio.play('reveal', p);
    g.ui.toast('Bạn từ chối cái chết', '#bfd4ff');
    return true;
  }

  slew(p) { if (this.has('craft')) for (const id in p.book) p.book[id].cd = Math.max(0, p.book[id].cd - REAP); }

  save() { return { level: this.level, xp: this.xp, ranks: this.ranks }; }

  // Bản lưu cũ chưa có phần này; chỉ số đã bỏ hoặc trần đã hạ thì điểm dư trở về.
  load({ level = 0, xp = 0, ranks = {} } = {}) {
    Object.assign(this, { level, xp, ranks: {} });
    for (const stat in ranks) if (RULES[stat]) this.ranks[stat] = Math.min(ranks[stat], RULES[stat].cap);
  }
}
