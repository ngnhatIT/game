import { cellAt, toCell, toWorld } from '../world/dungeon.js';

// Mảnh thư rải trong các vùng, đặt manh mối trước khi người trong thành chịu nói. `sets` xếp theo thứ tự trong Sổ Truyện.
export const SETS_OF_PAGES = {
  diary: { name: 'Sổ Tay Người Gác Mộ', hand: 'Chữ to, nắn nót, viết bằng than.', reward: { gold: 500, mats: { soul: 4 } } },
  births: { name: 'Sổ Đỡ Đẻ', hand: 'Giấy phồng nước, mùi bùn.', reward: { gold: 300, mats: { cloth: 10, soul: 2 } } },
  gate: { name: 'Thư Người Ở Ngoài Cổng', hand: 'Viết trên mặt sau một tờ hóa đơn.', reward: { gold: 300, mats: { bone: 14, soul: 2 } } },
  kiln: { name: 'Sổ Lò Của Gorrim', hand: 'Ám khói, một góc cháy.', reward: { gold: 300, mats: { steel: 12, ruby1: 1 } } },
  psalm: { name: 'Kinh Tối Của Isolde', hand: 'Chữ in, bên lề có chữ viết tay rất nhỏ.', reward: { gold: 400, mats: { soul: 3, sapphire1: 1 } } },
  light: { name: 'Sổ Hải Đăng Của Orsel', hand: 'Chữ nghiêng, mỗi hàng ghi giờ thắp và giờ tắt.', reward: { gold: 1200, mats: { soul: 6, topaz2: 1 } } },
  manifest: { name: 'Sổ Hành Khách Tàu Hi Vọng', hand: 'Mực nhòe vì nước mặn, kẻ cột cẩn thận.', reward: { gold: 1400, mats: { soul: 8, ruby2: 1 } } },
  tally: { name: 'Sổ Đếm Của Người Lái Đò', hand: 'Không có chữ, chỉ có vạch. Vậy mà ngươi đọc được.', reward: { gold: 1600, mats: { soul: 10, onyx2: 1 } } },
  reap: { name: 'Thư Của Cô Thợ Gặt', hand: 'Viết trên giấy bao bột, chữ nhỏ và đều như đường kim.', reward: { gold: 300, mats: { cloth: 8, soul: 2 } } },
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
  // Hầm phụ và Hồi Hai. Đừng thêm trang vào vùng đang có trang: chỗ của trang cũ sẽ dời.
  { id: 'light1', set: 'light', region: 'foundry', name: 'Bản sao một tờ lệnh', text: ['Chi ba đồng cho người giữ đèn biển, tắt đèn từ chập tối tới sáng. Tàu bị ảnh hưởng: một chiếc. Ký tên: Gorrim.', 'Mặt sau có người viết thêm: đã giao tận tay. Ông ta hỏi một chiếc là bao nhiêu người. Không ai biết trả lời.'] },
  { id: 'light2', set: 'light', region: 'salt', name: 'Đêm mười bảy', text: ['Thắp lúc chập tối. Tắt lúc canh một. Lý do tắt: để trống.', 'Canh hai, ngoài khơi có chuông tàu, đánh dồn. Xen vào giữa có tiếng gõ gỗ rất nhỏ, đều, đi ngang mặt nước. Không phải của tàu.'] },
  { id: 'light3', set: 'light', region: 'salt', name: 'Đêm mười tám', text: ['Sáng nay mua dầu, đầy bình. Trèo lên tới nơi thì thấy ngoài kia không còn gì để soi.', 'Tháo ba miếng kính, gói lại. Ai hỏi thì bảo bão.'] },
  { id: 'manifest1', set: 'manifest', region: 'icehall', name: 'Vé không dùng', text: ['Vé hạng bét, hai người lớn, một trẻ con. Mặt sau: tàu nhổ neo sớm mất nửa ngày, nhà mình đi đường đèo vậy.', 'Con hỏi biển có xa không. Mình bảo qua đèo là thấy.'] },
  { id: 'manifest2', set: 'manifest', region: 'harbor', name: 'Lời dặn của thuyền trưởng', text: ['Ai trả đủ tiền thì lên. Ai không đủ cũng lên, ghi là đã trả. Hành lý để lại bờ, người thì không.', 'Dưới cùng, nét bút khác: hai trăm chỗ mà chở ba trăm mười hai. Vorr bảo cứ nhích vào.'] },
  { id: 'manifest3', set: 'manifest', region: 'wreck', name: 'Khoang bét, trang mười', text: ['Bế theo một con gà, xin tính nửa vé. Thuyền trưởng phê: gà đẻ thì chia trứng, miễn tiền.', 'Bà cụ giường chín hỏi bao giờ tới. Trả lời: thấy đèn là tới.'] },
  { id: 'manifest4', set: 'manifest', region: 'wreck', name: 'Trang cuối', text: ['Canh một. Đèn biển tắt. Thuyền trưởng cho đánh chuông, bảo người giữ đèn chắc ngủ quên, nghe chuông thì dậy.', 'Canh ba. Bà vẫn bảo đánh tiếp. Ông ta sắp dậy rồi.'] },
  { id: 'tally1', set: 'tally', region: 'sunken', name: 'Mười bốn vạch ngắn', text: ['Mười bốn vạch, thấp, sát nhau. Bên cạnh có vẽ một ổ bánh.', 'Dưới đó là một hàng dài: bảy mươi ba vạch, rồi một khoảng trống vừa đúng một vạch.'] },
  { id: 'tally2', set: 'tally', region: 'ossuary', name: 'Trang toàn khoảng trống', text: ['Đêm nào cũng một hàng. Bảy mươi ba vạch, một khoảng trống. Hàng nào cũng thẳng.', 'Khoảng trống mỗi năm một rộng thêm. Người vẽ chừa chỗ cho một đứa trẻ đang lớn.'] },
  { id: 'tally3', set: 'tally', region: 'coral', name: 'Trang gạch', text: ['Ba trăm mười hai vạch, gạch đi, ghi lại, gạch đi. Chuyến sau, chuyến sau, chuyến sau.', 'Mép giấy có vết mái chèo miết. Người vẽ đã tì lên đây đứng nhìn rất lâu.'] },
  { id: 'tally4', set: 'tally', region: 'ferry', name: 'Trang cuối', text: ['Bảy mươi ba vạch. Khoảng trống có vẽ một cái mặt nhỏ, đang ngủ, miệng há ra.', 'Dưới cùng là phép trừ: số xu đã nhận, trừ số xu phải trả. Còn lại một.'] },
  { id: 'reap1', set: 'reap', region: 'mill', name: 'Công thứ mười hai', text: ['Mười hai công rồi mẹ ạ. Ông chủ cối tính sòng phẳng, trưa nào con cũng chừa ông một phần cơm.', 'Đứng ngoài đồi trông thấy đèn nhà mình.'] },
  { id: 'reap2', set: 'reap', region: 'mill', name: 'Viết vội', text: ['Mấy hôm nay cả đội ho. Chắc tại bụi lúa.', 'Ông chủ cho nằm riêng ngoài kho, ôm chăn ra tận nơi. Ông bảo mai đỡ thì gặt tiếp.'] },
  { id: 'reap3', set: 'reap', region: 'mill', name: 'Thư chưa gửi', text: ['Mẹ đừng ra đây. Ngày nào mẹ nhìn lên đồi mà còn thấy con đứng gặt, thì là con vẫn khỏe.', 'Con ký tên: Lysa.'] },
];
for (const p of PAGES) Object.assign(p, { n: PAGES.filter((o) => o.set === p.set).indexOf(p) + 1 });
export const pagesOf = (set) => PAGES.filter((p) => p.set === set);

const GAP = 3; // ô, tới mọi thứ bấm F được khác
const open = (map, x, z) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (cellAt(map, x + i, z + j) !== 1) return false; return true; };
const cache = new WeakMap();

/** Chỗ đặt mảnh thư, cái huyệt nhỏ và vật của cảnh (`stage`, xem scenes.js): suy từ bản đồ đã sinh nên không đổi địa hình của ván cũ, và lần nào vào cũng ở đúng chỗ. */
export function spotsOf(map) {
  if (cache.has(map)) return cache.get(map);
  const taken = [...(map.exits ?? []), map.waypoint, map.chest, ...(map.shrines ?? [])].filter(Boolean), lair = map.arena;
  const clear = (x, z, gap) => open(map, x, z) && taken.every((k) => Math.hypot(k.x - x, k.z - z) >= gap)
    && !(lair && Math.hypot(toCell(lair.x) - x, toCell(lair.z) - z) < lair.radius / 2 + 2);
  // Ô trống gần điểm cho trước nhất, trong `room` nếu có. Bản đồ chật thì nới dần khoảng cách: thiếu vật là kẹt chương.
  const near = (cx, cz, room = { x: 2, z: 2, w: map.size - 4, h: map.size - 4 }) => {
    let best = null, bestD = Infinity;
    for (let gap = GAP; !best && gap >= 0; gap--) for (let z = room.z; z < room.z + room.h; z++) for (let x = room.x; x < room.x + room.w; x++) {
      const d = Math.hypot(x - cx, z - cz);
      if (d < bestD && clear(x, z, gap)) { best = { x, z }; bestD = d; }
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
  // Xếp sau cùng để huyệt và mảnh thư không dời chỗ. Ba phòng gần, giữa, xa tính từ lối vào.
  const far = (r) => Math.hypot(r.cx - start.cx, r.cz - start.cz), ranked = [...rooms].sort((a, b) => far(a) - far(b));
  const three = () => [0, 1, 2].map((i) => ranked[Math.floor(((i + 0.5) * ranked.length) / 3)]), [gate] = map.exits ?? [];
  spots.stage = { wild: () => [near(gate.x + 2, gate.z + 1)], den: () => three().map((r) => near(r.cx, r.cz, r)), swamp: () => three().map((r) => near(r.cx, r.cz)) }[map.region]?.() ?? [];
  cache.set(map, spots);
  return spots;
}
