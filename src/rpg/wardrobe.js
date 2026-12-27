import { DYES, lookOf, OUTFITS } from '../loot/outfits.js';

const BOSS_LOOK = { matron: 'plague', colossus: 'ember', abbess: 'frost' };

/** Tủ Trang Phục: hình đã mở, hình đang chọn cho giáp và vũ khí (null là theo món đang mặc), thuốc nhuộm. */
export class Wardrobe {
  constructor() {
    this.owned = new Set(['tang']);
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

  paint(id) { this.dye = DYES[id] ? id : null; }

  look(equipment, counts) {
    return { armor: this.armor ?? lookOf(equipment.armor, counts), weapon: this.weapon ?? lookOf(equipment.weapon, counts), dye: this.dye };
  }

  save() { return { owned: [...this.owned], armor: this.armor, weapon: this.weapon, dye: this.dye }; }

  load({ owned = [], armor = null, weapon = null, dye = null } = {}) {
    this.owned = new Set(['tang', ...owned.filter((id) => OUTFITS[id])]);
    this.wear('armor', this.owned.has(armor) ? armor : null);
    this.wear('weapon', this.owned.has(weapon) ? weapon : null);
    this.paint(dye);
  }
}
