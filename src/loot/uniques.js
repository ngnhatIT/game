import { generateItem } from './items.js';
import { rollPower } from './powers.js';
import { CLASSES, hero } from '../classes/index.js';

// Đồ riêng của từng boss: chỉ rơi từ chính nó, khả năng cố định. Khóa là `type` của boss.
export const UNIQUE_CHANCE = 0.35;
export const UNIQUES = {
  boss: [
    { slot: 'helm', name: 'Vương Miện Chúa Tể Hài Cốt', flavor: 'Người chết vẫn đứng dậy khi thấy nó.', power: 'army_crypt' },
    { slot: 'weapon', name: 'Cột Sống Malgrath', flavor: 'Bẻ từ lưng hắn. Vẫn còn cựa quậy.', power: 'bonestorm_eye' },
  ],
  matron: [
    { slot: 'amulet', name: 'Dây Rốn Đầm Lầy', flavor: 'Đầu kia vẫn buộc vào thứ gì dưới bùn.', power: 'tendrils_self' },
    { slot: 'offhand', name: 'Bọc Trứng Chưa Nở', flavor: 'Ấm tay. Đừng lắc.', power: 'amplify_spread' },
  ],
  colossus: [
    { slot: 'gloves', name: 'Nắm Đấm Than Hồng', flavor: 'Đấm một lần, đất nhớ mãi.', power: 'golem_leap' },
    { slot: 'armor', name: 'Lõi Lò Nung', flavor: 'Lửa đã tắt từ lâu, hơi nóng thì chưa.', power: 'meteor_burn' },
  ],
  abbess: [
    { slot: 'helm', name: 'Mặt Nạ Khóc Của Isolde', flavor: 'Đeo vào thì nước mắt không phải của mình.', power: 'decrepify_thorns' },
    { slot: 'offhand', name: 'Chuông Nguyện Câm', flavor: 'Rung một lần, nghe hai tiếng.', power: 'nova_twice' },
  ],
  captain: [
    { slot: 'helm', name: 'Mũ Ba Góc Của Vorr', flavor: 'Lật ngược lên vẫn còn rỉ nước biển.', power: 'spear_hook' },
    { slot: 'offhand', name: 'Đèn Hiệu Cầu Tàu Số Chín', flavor: 'Có người trả ba đồng để nó tắt.', power: 'spirit_roam' },
  ],
  ferryman: [
    { slot: 'armor', name: 'Áo Tơi Người Chèo', flavor: 'Khô một bên vai. Bên ấy ông che cho khách.', power: 'mist_burst' },
    { slot: 'amulet', name: 'Ba Đồng Dưới Lưỡi', flavor: 'Trả đủ rồi. Ông vẫn đưa lại.', power: 'wave_ebb' },
  ],
};

/** Đồ riêng của boss `type` thay cho món Huyền Thoại thường, hoặc null khi không trúng. */
export function rollUnique(rng, type, power) {
  if (!rng.chance(UNIQUE_CHANCE)) return null;
  const pick = rng.pick(UNIQUES[type]), { slot, ...own } = pick, mine = CLASSES[hero.id].uniques?.[type]?.[UNIQUES[type].indexOf(pick)];
  if (hero.id !== 'necromancer') own.power = mine ?? rollPower(rng); // bảng trên ghi quyền năng của Tử Linh Sư
  return Object.assign(generateItem(rng, power, 0, { slot, rarity: 3 }), own);
}
