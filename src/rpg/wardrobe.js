import { DYES, lookOf, OUTFITS } from '../loot/outfits.js';
import { pay, shortage } from './materials.js';

const BOSS_LOOK = { matron: 'plague', colossus: 'ember', abbess: 'frost' };

// Giá mở một màu, trả một lần rồi dùng mãi: màu thì tốn vàng, màu thì tốn nguyên liệu, để ai cũng có thứ vừa túi.
export const DYE_COST = {
  ash: { gold: 150, mats: {} }, crimson: { gold: 400, mats: {} }, gold: { gold: 900, mats: {} },
  moss: { gold: 0, mats: { cloth: 6 } }, bone: { gold: 0, mats: { bone: 14 } }, abyss: { gold: 0, mats: { steel: 8 } },
  violet: { gold: 0, mats: { cloth: 14 } }, teal: { gold: 0, mats: { soul: 2 } },
};

/** Tủ Trang Phục: hình đã mở, hình đang chọn cho giáp và vũ khí (null là theo món đang mặc), màu đã mở và màu đang nhuộm. */
export class Wardrobe {
  constructor() {
    this.owned = new Set(['tang']);
    this.dyes = new Set();
    this.armor = this.weapon = this.dye = null;
  }

  /** Trả về true nếu vừa mở thêm một bộ. */
  unlock(id) {
    if (!OUTFITS[id] || this.owned.has(id)) return false;
    this.owned.add(id);
    return true;
  }

  /** Mở những hình mà đồ đang mặc mang theo; trả về danh sách id vừa mở. */
  learn(equipment) {
    const seen = Object.values(equipment).filter(Boolean).map((i) => i.set ?? (i.rarity >= 4 ? 'myth' : i.rarity === 3 && (i.slot === 'weapon' || i.slot === 'armor') ? 'king' : null));
    return seen.filter((id) => id && this.unlock(id));
  }

  slew(boss) { return this.unlock(BOSS_LOOK[boss.type]) ? BOSS_LOOK[boss.type] : null; }

  /** `slot`: 'armor' hoặc 'weapon'; id null là trả về hình của món đang mặc. */
  wear(slot, id) {
    if (id !== null && !this.owned.has(id)) return false;
    this[slot] = id;
    return true;
  }

  /** Mở hẳn một màu nhuộm, trừ vào túi của `player`. */
  buyDye(player, id) {
    if (!DYES[id] || this.dyes.has(id)) return { ok: false, reason: 'Màu này đã mở rồi' };
    const reason = shortage(player, DYE_COST[id]);
    if (reason) return { ok: false, reason };
    pay(player, DYE_COST[id]);
    this.dyes.add(id);
    return { ok: true };
  }

  /** null là không nhuộm; màu chưa mở thì không nhận. */
  paint(id) {
    if (id !== null && !this.dyes.has(id)) return false;
    this.dye = id;
    return true;
  }

  look(equipment, counts) {
    return { armor: this.armor ?? lookOf(equipment.armor, counts), weapon: this.weapon ?? lookOf(equipment.weapon, counts), dye: this.dye };
  }

  save() { return { owned: [...this.owned], dyes: [...this.dyes], armor: this.armor, weapon: this.weapon, dye: this.dye }; }

  load({ owned = [], dyes = [], armor = null, weapon = null, dye = null } = {}) {
    this.owned = new Set(['tang', ...owned.filter((id) => OUTFITS[id])]);
    this.wear('armor', this.owned.has(armor) ? armor : null);
    this.wear('weapon', this.owned.has(weapon) ? weapon : null);
    this.dyes = new Set([...dyes, dye].filter((id) => DYES[id])); // bản lưu trước khi thuốc nhuộm có giá: màu đang nhuộm coi như đã mở
    this.paint(this.dyes.has(dye) ? dye : null);
  }
}
