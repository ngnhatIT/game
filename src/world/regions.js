import abbey from './themes/abbey.js';
import ash from './themes/ash.js';
import coral from './themes/coral.js';
import frost from './themes/frost.js';
import harbor from './themes/harbor.js';
import mill from './themes/mill.js';
import salt from './themes/salt.js';
import swamp from './themes/swamp.js';
import wild from './themes/wild.js';

// Bảng vùng. `links[0]` là lối về. `slot` là ô cảnh: mỗi ô chỉ dựng một vùng một lúc để bộ nhớ không tăng theo số vùng.
// `late`: số lối ở cuối `links` được mở thêm sau này, đặt sau cùng để địa hình cũ của vùng giữ nguyên.
// `lair`: bãi đấu của boss vùng, bán kính tính bằng đơn vị world.
// `side`: hầm phụ. Dọn xong thì im tới vòng sau, có chủ hầm ở phòng cuối. `act`: hồi của truyện, thiếu là hồi một.
// `ring`: phòng xếp thành vòng quanh hầm, có kho khuất và một đường ray hay dải thảm chạy theo nửa vòng.
const outdoor = (name, sub, tier, theme, links, lair) => ({ name, sub, gen: 'wild', slot: 'wild', size: 72, tier, theme, links, waypoint: true, lair });
const side = (name, sub, tier, from, more) => ({ name, sub, gen: 'dungeon', slot: 'wild', size: 48, tier, links: [from], rooms: 6, waypoint: false, respawn: Infinity, side: true, ...more });
const crypt = (n, size, tier, links, more) => ({ name: `Hầm Mộ Malgrath, tầng ${n}`, gen: 'dungeon', slot: 'dungeon', size, tier, links, waypoint: false, ...more });

export const REGIONS = {
  town: { name: 'Thành Valdrak', sub: 'Nơi trú ẩn cuối cùng trên miệng hầm mộ', gen: 'town', slot: 'town', size: 72, tier: 1, links: ['crypt1', 'wild', 'rift'], waypoint: true },
  wild: { ...outdoor('Hoang Dã Valdrak', 'Quái vật kéo về không dứt. Săn, nhặt, và giữ mạng.', 1, wild, ['town', 'swamp', 'den', 'mill']), late: 1 },
  swamp: { ...outdoor('Đầm Lầy Sương Độc', 'Nước đen nuốt tiếng chân. Đừng rời đường mòn quá lâu.', 1.6, swamp, ['wild', 'ash', 'sunken'], { boss: 'matron', name: 'Ổ Mẹ Đầm Lầy', radius: 12 }), late: 1 },
  ash: { ...outdoor('Cao Nguyên Tro Tàn', 'Đất còn ấm từ trận thiêu cuối cùng.', 2.2, ash, ['swamp', 'abbey', 'foundry', 'mill'], { boss: 'colossus', name: 'Lò Nung Khổng Lồ', radius: 13 }), late: 2 },
  abbey: { ...outdoor('Tu Viện Đổ Nát', 'Chuông đã rơi, lời cầu nguyện thì chưa dứt.', 2.8, abbey, ['ash', 'frost', 'ossuary']), late: 2 },
  crypt1: crypt(1, 48, 1, ['town', 'crypt2'], { rooms: 6, sub: 'Tìm cầu thang xuống tầng sâu hơn' }),
  crypt2: crypt(2, 48, 1.4, ['crypt1', 'crypt3'], { rooms: 6, waypoint: true, sub: 'Tiếng xiềng vọng lên từ dưới chân' }),
  crypt3: crypt(3, 56, 1.8, ['crypt2'], { rooms: 6, boss: true, sub: 'Tìm và hạ Chúa Tể Hài Cốt' }),
  den: { name: 'Hang Quỷ Đói', sub: 'Diệt sạch lũ quỷ bên trong', gen: 'dungeon', slot: 'wild', size: 40, tier: 1.4, links: ['wild'], rooms: 5, waypoint: false, respawn: Infinity, side: true },
  frost: { ...outdoor('Đèo Băng Khóc', 'Gió mang tiếng ai khóc. Trên mặt băng, bạn chạy nhanh hơn và lướt xa hơn.', 3.4, frost, ['abbey', 'icehall', 'salt'], { boss: 'abbess', name: 'Nhà Nguyện Băng Khóc', radius: 13 }), late: 2 },
  sunken: side('Nhà Thờ Chìm', 'Nước ngang gối. Có người vẫn ngồi đủ các hàng ghế.', 1.9, 'swamp', { links: ['swamp', 'ossuary'] }), // thông sang Hầm Cốt: đường tắt vòng qua Tro Tàn
  foundry: side('Xưởng Đúc Bỏ Hoang', 'Khuôn còn nóng, thợ thì không còn ai.', 2.5, 'ash', { links: ['ash', 'icehall'] }), // hầm lò thông sang hang gió: đường tắt vòng qua Tu Viện
  ossuary: side('Hầm Cốt Nữ Tu', 'Xương xếp theo vần. Có một ngăn để trống.', 3.1, 'abbey', { links: ['abbey', 'sunken'] }),
  icehall: side('Hang Gió Khóc', 'Gió lùa qua đâu là chỗ ấy có tiếng người.', 3.7, 'frost', { links: ['frost', 'foundry'] }),
  salt: { ...outdoor('Đồng Muối Trắng', 'Biển đã rút đi hai mươi lăm năm. Muối thì ở lại.', 4, salt, ['frost', 'harbor', 'mine']), late: 1, act: 2 },
  harbor: { ...outdoor('Cảng Chuông Chìm', 'Chuông dưới nước vẫn đánh giờ. Tàu dưới nước vẫn đợi giờ.', 4.5, harbor, ['salt', 'coral', 'wreck'], { boss: 'captain', name: 'Cầu Tàu Số Chín', radius: 13 }), late: 1, act: 2 },
  coral: { ...outdoor('Rừng Người Chờ', 'San hô mọc thành hàng, hàng nào cũng quay mặt ra bến.', 5, coral, ['harbor', 'ferry', 'bridal']), late: 1, act: 2 },
  wreck: side('Xác Tàu Hi Vọng', 'Ba trăm mười hai hành khách. Chưa ai xuống tàu.', 4.8, 'harbor', { act: 2 }),
  ferry: side('Bến Đò Vong', 'Con đò đậu giữa dòng, còn trống đúng một chỗ.', 5.5, 'coral', { size: 56, rooms: 7, act: 2, lair: { boss: 'ferryman', name: 'Giữa Dòng', radius: 13 } }),
  mill: outdoor('Đồi Cối Xay', 'Lúa không ai gặt. Cối vẫn quay, không ai biết nó đang xay gì.', 1.6, mill, ['wild', 'ash']), // đường thứ hai từ Hoang Dã tới Tro Tàn
  // Hai hầm thông nhau: đường tắt từ Đồng Muối sang Rừng Người Chờ, không qua Cảng.
  mine: side('Mỏ Muối Số Bốn', 'Goòng vẫn chạy đúng ca. Người đẩy goòng thì không.', 4.3, 'salt', { links: ['salt', 'bridal'], size: 52, ring: true, act: 2 }),
  bridal: side('Nhà May Khăn Cưới', 'Khăn may xong đã lâu. Chưa cô dâu nào tới lấy.', 5.2, 'coral', { links: ['coral', 'mine'], size: 52, ring: true, act: 2 }),
  // Luôn đứng cuối: hạt giống của vùng khác tính theo thứ tự trong bảng. Bản đồ thật do zones.openRift định mỗi lượt.
  rift: { name: 'Khe Nứt Hư Vô', sub: 'Lấp đầy hư không trước khi vết nứt khép lại', gen: 'dungeon', slot: 'wild', size: 56, tier: 1, links: ['town'], rooms: 8, waypoint: false, respawn: 30 },
};
for (const id in REGIONS) REGIONS[id].id = id;
export const CRYPTS = Object.keys(REGIONS).filter((id) => REGIONS[id].slot === 'dungeon');

/** Vùng kế tiếp phải bước vào để đi từ `from` tới `to`; null nếu đang ở đó. Không dẫn xuyên qua hầm phụ: lối tắt ấy khó hơn đường thường, ai muốn thì tự vào. */
export function nextRegion(from, to) {
  const back = { [to]: to }, queue = [to];
  for (const id of queue) for (const n of REGIONS[id].links) {
    if (back[n] || (REGIONS[id].side && id !== to)) continue;
    back[n] = id;
    queue.push(n);
  }
  return from === to ? null : back[from] ?? null;
}
