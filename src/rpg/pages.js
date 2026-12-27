import { cellAt, toCell, toWorld } from '../world/dungeon.js';

// Mảnh thư rải trong các vùng, đặt manh mối trước khi người trong thành chịu nói. `sets` xếp theo thứ tự trong Sổ Truyện.
export const SETS_OF_PAGES = {
  diary: { name: 'Sổ Tay Người Gác Mộ', hand: 'Chữ to, nắn nót, viết bằng than.', reward: { gold: 500, mats: { soul: 4 } } },
  births: { name: 'Sổ Đỡ Đẻ', hand: 'Giấy phồng nước, mùi bùn.', reward: { gold: 300, mats: { cloth: 10, soul: 2 } } },
  gate: { name: 'Thư Người Ở Ngoài Cổng', hand: 'Viết trên mặt sau một tờ hóa đơn.', reward: { gold: 300, mats: { bone: 14, soul: 2 } } },
  kiln: { name: 'Sổ Lò Của Gorrim', hand: 'Ám khói, một góc cháy.', reward: { gold: 300, mats: { steel: 12, ruby1: 1 } } },
  psalm: { name: 'Kinh Tối Của Isolde', hand: 'Chữ in, bên lề có chữ viết tay rất nhỏ.', reward: { gold: 400, mats: { soul: 3, sapphire1: 1 } } },
};

export const PAGES = [
  { id: 'diary1', set: 'diary', region: 'wild', name: 'Mười một tháng Chạp', text: ['Chôn bảy người. Đất cứng, gãy một cán xẻng.', 'Hàng cuối còn một chỗ sát tường, ngắn, họ bảo để dành cho trẻ con. Ta đào dài thêm một gang. Lỡ nó còn lớn.'] },
  { id: 'diary2', set: 'diary', region: 'crypt1', name: 'Khoản chi tháng Giêng', text: ['Một cái lược xương, hai đồng. Người bán hỏi mua cho con trai hay con gái.', 'Ta bảo mua cho ta. Hắn nhìn cái đầu hói của ta, rồi gói lại, không hỏi nữa.'] },
  { id: 'diary3', set: 'diary', region: 'crypt2', name: 'Năm thứ chín', text: ['Năm nay là mộ ông giáo. Ta đọc tên ông ba lần, xin lỗi ba lần, rồi mới đào.', 'Về tới nhà thấy nó đang tập viết. Chữ đẹp. Ông giáo mà thấy chắc cũng bớt giận.'] },
  { id: 'diary4', set: 'diary', region: 'crypt3', name: 'Trang cuối', text: ['Đưa nó đi rồi. Ba ngày đường. Nó không hỏi khi nào về, vì ta đã làm cho nó quên mình từ đâu tới.', 'Về nhà, ta lại dọn ra hai cái bát.'] },
  { id: 'births1', set: 'births', region: 'wild', name: 'Trang bốn mươi', text: ['Nhà thợ rèn: một đứa, khóc to. Nhà hàng xén: một đứa, khóc to, đặt tên Selvane.', 'Nhà sát tường bắc: một đứa, không khóc. Vỗ ba cái, vẫn không. Tới lúc ta đặt xuống thì nó khóc.'] },
  { id: 'births2', set: 'births', region: 'swamp', name: 'Mùa dịch', text: ['Hôm nay không đón đứa nào. Gạch tên bốn đứa.', 'Ván hết rồi. Họ bảo mang ra đầm. Ta đi theo để đọc tên, chứ mấy người khiêng có biết đứa nào với đứa nào.'] },
  { id: 'births3', set: 'births', region: 'swamp', name: 'Trang cuối', text: ['Đứa sát tường bắc mất đêm qua. Nó được một cái hòm, cái cuối cùng. Morwen buộc dây cho nó.', 'Trước khi đậy nắp, ta vỗ ba cái. Ta đợi thêm một lúc.'] },
  { id: 'gate1', set: 'gate', region: 'wild', name: 'Gửi người giữ chìa', text: ['Chúng tôi còn sáu mươi mốt người. Bọn tôi thôi gõ rồi, sợ làm trẻ con trong ấy thức giấc.', 'Khi nào tiện thì mở.'] },
  { id: 'gate2', set: 'gate', region: 'den', name: 'Đêm thứ hai', text: ['Có một ông già vác xẻng đi ngang. Mười ngón tay không còn cái móng nào.', 'Ông bẻ cho con Mận nửa ổ bánh. Ông hỏi nó có lạnh không. Rồi ông đi về phía nghĩa địa, ngược chiều với mọi người.'] },
  { id: 'gate3', set: 'gate', region: 'den', name: 'Đêm thứ tư', text: ['Con Mận rơi một chiếc giày xuống khe đá. Tôi bảo để sáng mai lấy.', 'Sáng mai cổng mở mà.'] },
  { id: 'kiln1', set: 'kiln', region: 'ash', name: 'Lời dặn khi đúc', text: ['Dặn nó ba điều, khắc vào mặt trong ngực. Bế nhẹ tay. Đừng để rơi. Còn xác thì chưa được nghỉ.', 'Quên chưa dặn thế nào là xác.'] },
  { id: 'kiln2', set: 'kiln', region: 'ash', name: 'Đêm mười bảy', text: ['Đập búa từ canh hai tới sáng. Hết hai bao than.', 'Không rèn ra thứ gì. Không biết ghi vào cột nào.'] },
  { id: 'kiln3', set: 'kiln', region: 'ash', name: 'Khoản thu', text: ['Ba đồng, tiền mượn xẻng một đêm. Ta không lấy. Ông ta để lại trên đe.', 'Xẻng trả lại thì cán có vết máu, còn lưỡi thì sạch. Ông ta đào bằng tay.'] },
  { id: 'psalm1', set: 'psalm', region: 'abbey', name: 'Bài đọc giờ Kinh Tối', text: ['Xin cho chúng con được yên lặng.', 'Bên lề: đêm mười bảy đánh chuông lớn từ canh hai tới sáng. Dây cứa đứt tay sơ Agna. Đã dặn các sơ đừng hỏi vì sao.'] },
  { id: 'psalm2', set: 'psalm', region: 'abbey', name: 'Bài giảng bị gạch', text: ['Có người hỏi chuông đêm ấy gọi ai. Ta bảo gọi Chúa. Câu này bị gạch.', 'Ta bảo gọi các linh hồn. Câu này cũng bị gạch. Dưới cùng: để không phải nghe.'] },
  { id: 'psalm3', set: 'psalm', region: 'frost', name: 'Trang viết trên đèo', text: ['Đánh to mấy ta vẫn nghe. Nhỏ, đều, hết bảy mươi tư tiếng lại bắt đầu lại.', 'Người ta nói trên này gió to lắm.'] },
];
for (const p of PAGES) Object.assign(p, { n: PAGES.filter((o) => o.set === p.set).indexOf(p) + 1 });
export const pagesOf = (set) => PAGES.filter((p) => p.set === set);

const GAP = 3; // ô, tới mọi thứ bấm F được khác
const open = (map, x, z) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (cellAt(map, x + i, z + j) !== 1) return false; return true; };
const cache = new WeakMap();

/** Chỗ đặt mảnh thư và cái huyệt nhỏ: suy từ bản đồ đã sinh nên không đổi địa hình của ván cũ, và lần nào vào cũng ở đúng chỗ. */
export function spotsOf(map) {
  if (cache.has(map)) return cache.get(map);
  const taken = [...(map.exits ?? []), map.waypoint, map.chest, ...(map.shrines ?? [])].filter(Boolean), lair = map.arena;
  const clear = (x, z) => open(map, x, z) && taken.every((k) => Math.hypot(k.x - x, k.z - z) >= GAP)
    && !(lair && Math.hypot(toCell(lair.x) - x, toCell(lair.z) - z) < lair.radius / 2 + 2);
  const near = (cx, cz) => { // ô trống gần điểm cho trước nhất
    let best = null, bestD = Infinity;
    for (let z = 2; z < map.size - 2; z++) for (let x = 2; x < map.size - 2; x++) {
      const d = Math.hypot(x - cx, z - cz);
      if (d < bestD && clear(x, z)) { best = { x, z }; bestD = d; }
    }
    taken.push(best);
    return { x: toWorld(best.x), z: toWorld(best.z) };
  };
  const { start } = map, here = PAGES.filter((p) => p.region === map.region), rooms = map.rooms.filter((r) => r.kind === 'normal');
  const spots = {
    grave: map.region === 'wild' ? near(start.x + 1, start.z + 2) : null, // sát tường thành
    // Góc bãi phía xa camera: thấy từ giữa bãi, không nằm giữa chỗ đánh nhau.
    pages: here.map((page, i) => { const r = rooms[Math.floor(((i + 0.5) * rooms.length) / here.length)]; return { page, ...near(r.x + 1, r.z + 1) }; }),
  };
  cache.set(map, spots);
  return spots;
}
