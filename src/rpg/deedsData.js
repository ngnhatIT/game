// Việc phụ viết tay. Dạng của việc và của bước: docs/superpowers/specs/2026-12-29-hoi-hai-design.md.
// Quà vĩnh viễn chỉ nằm ở `reward.gift`, không nằm ở lựa chọn, để chọn ngả nào cũng không hụt. Phần trăm ghi bằng số lẻ (0.06 là 6%).

/**
 * Người giao việc phụ, gộp vào bảng chung ở town/settlers.js (trang phục `look` cũng xem ở đó). Không khai `region`: khách, chỉ hiện ra ở bước nào gọi tên.
 * `hush`: câu bâng quơ lúc không có việc, chuỗi hoặc hàm của game. Ai có việc còn khóa thì câu này phải nghe được cả trước lẫn sau.
 */
const end = () => 'end';
/** Việc `id` đã khép, theo ngả `pick` nếu có hỏi. */
const over = (g, id, pick) => g.deeds.closed.includes(id) && (!pick || g.deeds.choice[id] === pick);
/** Đã theo ngả `pick` và làm xong phần việc của ngả ấy, trả việc hay chưa cũng tính. */
const moved = (g, id, pick) => g.deeds.choice?.[id] === pick && ['ready', 'done'].includes(g.deeds.state(id));
const told = (id, now, was, pick) => (g) => (over(g, id, pick) ? now : was); // câu bâng quơ đổi theo việc đã khép
export const SETTLERS = {
  wend: { name: 'Wend', title: 'Người Bán Nến', region: 'wild', look: { type: 'sorceress', cloth: 0x5a4a5e, trim: 0xc9b27a, hair: 0x4a3428, hood: true, girth: 0.95, held: 'lantern' }, hush: 'Đêm nay tôi chỉ thắp một ngọn, trong nhà.' },
  pell: { name: 'Pell', title: 'Người Bán Đồ Cũ', region: 'wild', look: { type: 'sorceress', cloth: 0x6d5a34, trim: 0x8a3f2a, hair: 0x5a3a20, head: 'cap', beard: 0.06, pack: true, girth: 1.1, held: 'cane' }, hush: told('rings', 'Quầy mở rồi đấy. Mua nhanh lên, đừng đứng lâu trước quầy tôi.', 'Hàng tốt, người dùng trước không phàn nàn gì.', 'give') },
  ansel: { name: 'Ansel', title: 'Người Giữ Đồ Lễ', region: 'swamp', look: { type: 'cultist', cloth: 0x3f4a3a, trim: 0x9a9070, hair: 0xb8b4a8, head: 'cap', beard: 0.08, old: true, girth: 0.9, held: 'basket' }, hush: told('fifteenth', 'Hôm nay tôi dọn đủ mười lăm bát. Bát của tôi để cuối, tôi ăn sau.', 'Tôi vẫn nấu mười lăm suất. Quen tay rồi.') },
  mosk: { name: 'Mosk', title: 'Người Đánh Lươn', region: 'swamp', at: (g) => (moved(g, 'stakes', 'exile') ? 'start' : 'end'), when: (g) => !over(g, 'stakes', 'exile'), look: { type: 'sorceress', cloth: 0x37504a, trim: 0x5e4a30, hair: 0x2a221a, head: 'hat', beard: 0.1, girth: 1.15, held: 'pole' }, hush: told('stakes', 'Đủ ba mươi. Bạn đếm từ đầu kia ấy, đếm từ đầu này hay thiếu một.', 'Đi theo cọc thì khỏi lạc. Tôi thề đấy.') },
  hale: { name: 'Hale', title: 'Thợ Khắc Khuôn', region: 'ash', at: end, look: { type: 'sorceress', cloth: 0x4a3a34, trim: 0xb0622e, hair: 0x9a948a, head: 'cap', beard: 0.08, old: true, apron: 0x3a2a20, held: 'hammer' }, hush: 'Giờ tôi khắc bia mộ. Khắc xong là đọc lại ba lần.' },
  nila: { name: 'Nila', title: 'Người Gánh Nước', region: 'ash', look: { type: 'cultist', cloth: 0x7a5a48, trim: 0x4f6a72, hair: 0xa8a49a, head: 'bun', old: true, girth: 1.05, held: 'pole' }, hush: 'Gánh có một thùng, vai cứ lệch. Rồi cũng quen.' },
  odo: { name: 'Odo', title: 'Em Trai Của Nila', look: { type: 'sorceress', cloth: 0x6a6258, trim: 0x8a7a50, hair: 0x8a8478, head: 'cap', beard: 0.12, old: true }, hush: ['Chị vẫn gửi nước sang. Tôi ra tận giữa đường đón, bảo là có người gánh hộ.', 'Hôm qua tôi đi ngang hàng rào nhà chị. Chị vẫy tay. Tôi quên khập khiễng.'] },
  veil: { name: 'Sơ Áo Xám', title: 'Người Tìm Bạn', region: 'abbey', when: (g) => !over(g, 'emptyslot', 'dead'), look: { type: 'cultist', cloth: 0x6f7078, trim: 0x3a3a42, hair: 0xb0aca4, hood: true, old: true, girth: 0.9, beads: true }, hush: told('emptyslot', 'Bảng tên nặng hơn tôi tưởng. Ai gọi Agna thì tôi quay lại đấy.', 'Có gió là tôi bịt tai. Quen thôi.') },
  tobin: { name: 'Tobin', title: 'Người Chép Kinh', region: 'abbey', at: end, look: { type: 'cultist', cloth: 0x4a3f34, trim: 0xd0c09a, hair: 0x6a5a44, beard: 0.05, girth: 0.95, held: 'basket' }, hush: 'Hết mực thì tôi viết bằng than. Tên người thì không được viết tắt.' },
  ragn: { name: 'Ragn', title: 'Người Dẫn Đường', region: 'frost', look: { type: 'barbarian', cloth: 0x5c6f80, trim: 0xd8d2c4, hair: 0x9a6a3a, hood: true, beard: 0.16, pack: true, girth: 1.2, held: 'cane' }, hush: 'Giờ tôi buộc dây vào cả hai đầu, rồi mới dắt người đi.' },
  wulf: { name: 'Wulf', title: 'Lính Gác Đèo', region: 'frost', at: end, when: (g) => !over(g, 'relief', 'came'), look: { type: 'paladin', cloth: 0x3c4658, trim: 0x9a8a5c, hair: 0xc8c4bc, beard: 0.18, old: true, girth: 1.1, held: 'halberd' }, hush: (g) => (over(g, 'relief', 'came') ? 'Ta tháo giày rồi. Gác thành thì đứng chân trần cũng được, ngói ở đây ấm.' : over(g, 'relief', 'none') ? 'Có gục trên đèo thì ta kéo về đây. Bếp lúc nào cũng đỏ.' : 'Đèo thông. Không có gì để báo.') },
  bram: { name: 'Bram', title: 'Người Mất Thuyền', region: 'salt', at: end, look: { type: 'sorceress', cloth: 0x7a6e58, trim: 0x3f6470, hair: 0xd0ccc0, head: 'hat', beard: 0.12, old: true, girth: 1.05, held: 'cane' }, hush: 'Sáng nay tôi ra chào bốn câu. Một câu chào thuyền.' },
  ines: { name: 'Ines', title: 'Người Đợi Tàu', region: 'harbor', at: (g) => (moved(g, 'letters', 'tell') ? 'start' : 'end'), look: { type: 'sorceress', cloth: 0x6a3f4a, trim: 0xc8b48a, hair: 0x7a6a5a, head: 'bun', girth: 0.95, apron: 0xb7a688, held: 'basket' }, hush: told('letters', 'Ông ấy vẫn chưa quay mặt lại. Kệ. Cá thì tôi bán cả ở phía này.', 'Sạp cá tôi để ở đây. Nhìn được cả hai phía.', 'tell') },
  marta: { name: 'Marta', title: 'Chủ Quán Neo Gãy', region: 'harbor', look: { type: 'sorceress', cloth: 0x5e3a2a, trim: 0xd0a860, hair: 0x74371c, head: 'bun', girth: 1.3, apron: 0xc8bca0 }, hush: 'Quán mở. Khách nhỏ nước thì ngồi ghế gỗ.' },
  corvin: { name: 'Thầy Corvin', title: 'Người Dạy Chữ', region: 'coral', look: { type: 'cultist', cloth: 0x4a4a5e, trim: 0xe0a0a0, hair: 0xd8d4cc, head: 'hat', beard: 0.14, old: true, held: 'cane', glow: 0xffb0c8 }, hush: 'Đứng thẳng. Đứng đợi cũng phải đứng thẳng.' },
  hobb: { name: 'Hobb', title: 'Người Xay Thuê', region: 'mill', look: { type: 'sorceress', cloth: 0x8a8068, trim: 0x6a4a2c, hair: 0xb8b0a0, head: 'cap', beard: 0.1, old: true, girth: 1.2, apron: 0xd8d0bc, held: 'pole' }, hush: told('nobody', 'Tối qua tôi hãm cối lại, ngủ một mạch. Lần đầu sau hai mươi lăm năm.', 'Cối đang quay. Bạn nghe thì nghe, đừng vào.') },
  // Người chỉ có mặt sau khi việc đã khép, xem `stay` của từng việc.
  // Khách của một bước: hồn người đốn củi đi theo đèn, xem `latehome`.
  woodman: { name: 'Người Đốn Củi', title: 'Đi Theo Đèn', look: { type: 'barbarian', cloth: 0x5a4a34, trim: 0x8a7a50, hair: 0x4a3a28, head: 'cap', beard: 0.14, girth: 1.15, ghost: 0.55, glow: 0xffd9a0 }, hush: 'Tối quá. Đèn đâu rồi?' },
  ada: { name: 'Ada', title: 'Đeo Nhẫn Quấn Chỉ', look: { type: 'cultist', cloth: 0x8a5a4a, trim: 0xc9b27a, hair: 0x4a2f1c, scale: 0.62 }, hush: ['Chú Pell cho em cái nhẫn. Rộng quá, em quấn chỉ.', 'Trong nhẫn có chữ. Em chưa biết đọc.'] },
  jory: { name: 'Jory', title: 'Cầm Muôi', look: { type: 'sorceress', cloth: 0x5a6a4a, trim: 0x8a7a50, hair: 0x7a4a24, head: 'cap', scale: 0.7 }, hush: ['Mỗi đứa một muôi. Em chia, em đếm.', 'Bốn đứa kia đi rửa bát rồi. Thật đấy, bảy đứa.'] },
  mina: { name: 'Mina', title: 'Đứa Bé Nhất', look: { type: 'cultist', cloth: 0x6a6a8a, trim: 0xb8a890, hair: 0x2a1a14, head: 'bun', scale: 0.52 }, hush: ['Cháo có thịt.', 'Bạn ăn chưa?'] },
  shift: { name: 'Lính Tổ Hai', title: 'Lên Đổi Gác', look: { type: 'paladin', cloth: 0x4a5a6c, trim: 0x9ab0c0, hair: 0x6a6258, beard: 0.06, held: 'halberd', ghost: 0.55, glow: 0x9fd8ff }, hush: ['Ca này của tôi. Ông Wulf cứ về.', 'Tôi tới trễ hai mươi lăm năm. Ông ấy chỉ hỏi đường có trơn không.'] },
  elsbet: { name: 'Elsbet', title: 'Trang Thứ Ba, Dòng Đầu', look: { type: 'cultist', cloth: 0x7a8288, trim: 0xb8b2a2, hair: 0x9a948a, head: 'bun', ghost: 0.5, glow: 0xc8d8ff }, hush: ['Ông ấy đọc tên tôi hai lần. Lần sau đúng dấu.'] },
  joren: { name: 'Joren', title: 'Trang Thứ Năm, Dòng Cuối', look: { type: 'sorceress', cloth: 0x6b6f62, trim: 0x8a8a7a, hair: 0x4a4440, head: 'cap', beard: 0.08, ghost: 0.5, glow: 0xc8d8ff }, hush: ['Tôi ở dòng cuối. Tôi đợi được, có người đọc là được.'] },
  hanna: { name: 'Hanna', title: 'Còn Nhớ Tên Mình', look: { type: 'cultist', cloth: 0x9a5f6c, trim: 0xe0b0b8, hair: 0x3a2a24, ghost: 0.75, glow: 0xffb0c8 }, hush: ['Hanna. Hai chữ N. Tôi vẫn còn viết được.'] },
  berta: { name: 'Bà Berta', title: 'Đang Mềm Lại', look: { type: 'cultist', cloth: 0x6a5a7a, trim: 0xc8a8c0, hair: 0xd8d4cc, head: 'bun', old: true, held: 'cane', ghost: 0.75, glow: 0xffb0c8 }, hush: ['Con trai tôi thắp đèn rồi. Đứng đây nhìn thấy đấy.', 'Tôi đọc được tên tôi. Đọc được cả tên bà bên cạnh, bà ấy viết sai.'] },
};

const say = (id) => (text) => [id, text];
const [We, Pe, An, Mo, Ha, Ni, Od, Ve, To, Ra, Wu, Br, In, Bc, Ma, Co, Hb] = ['wend', 'pell', 'ansel', 'mosk', 'hale', 'nila', 'odo', 'veil', 'tobin', 'ragn', 'wulf', 'bram', 'ines', 'brannoc', 'marta', 'corvin', 'hobb'].map(say);
const G = say('smith');

/**
 * `stay`: hệ quả nhìn thấy sau khi khép việc, mỗi mục một người hay một vật bấm F đọc được; `pick`: chỉ ở ngả ấy; `at`: gần lối vào ('start', mặc định) hay cuối vùng; `on`: đúng chỗ các vật của bước ấy.
 * `after`: chương phải khép trước, để không việc nào nói ra chuyện mà truyện chính chưa kể.
 */
export const DEEDS = [
  {
    id: 'latehome', name: 'Đèn Cho Người Về Muộn', giver: 'wend', region: 'wild', after: null,
    why: 'Wend muốn treo đèn dọc đường cho chồng về.',
    open: [
      We('Chồng tôi đi đốn củi, tối nào cũng về muộn. Anh ấy sợ tối. Đàn ông to thế mà sợ tối.'),
      We('Tôi hay treo đèn cho anh ấy nhìn đường. Mà mấy đêm nay lũ xác cứ gỡ mất nến. Chúng ăn mỡ.'),
      We('Bạn đòi lại nến, rồi treo ba ngọn vào ba cái cọc tôi đóng sẵn. Đúng ba cọc ấy, đừng treo gần nhà hơn.'),
    ],
    steps: [
      { do: 'gather', region: 'wild', text: 'Đòi lại nến từ lũ Xác Sống', item: { id: 'candle', name: 'Khúc Nến', color: '#ffe0a0' }, from: 'ghoul', n: 4 },
      { do: 'bear', lamp: true, region: 'wild', text: 'Cầm đèn sống đi châm ba cọc của Wend', prop: 'handlamp', post: 'lantern', name: 'Đèn của Wend', verb: 'Cầm đèn', path: ['start', 'far', 0.62], n: 3, keep: true, rule: 'Trúng đòn là đèn tắt. Dứt đòn, đứng yên một nhịp thì thắp lại.', ambush: { foes: ['ghoul'], n: 2 }, say: [
        'Ngọn thứ nhất. Quanh cọc có dấu giày của một người, đi vòng vòng.', 'Ngọn thứ hai. Lại dấu giày ấy. Đứng ở đây không nhìn thấy nhà Wend.', 'Ngọn thứ ba bén. Ngoài bóng tối có người gọi, mừng rỡ: Wend ơi, anh thấy đèn rồi.',
      ] },
      { do: 'bear', lamp: true, back: 1, region: 'wild', text: 'Đi chậm, dẫn người vừa gọi về nhà', prop: 'handlamp', name: 'Đèn của Wend', verb: 'Cầm đèn', npc: 'woodman', n: 3, rule: 'Anh ấy chỉ đi theo chỗ có sáng. Đèn tắt là anh ấy đứng lại.', ambush: { foes: ['ghoul'], n: 3 }, say: [
        ['woodman', 'Em cầm đèn đấy à? Sao đi nhanh thế. Đợi anh với.'], ['woodman', 'Cây đổ một cái, anh chẳng kịp nghe thấy gì.'], ['woodman', 'Đèn nhà mình đây mà. Sao em treo xa thế?'],
      ] },
    ],
    close: [
      We('Bạn gặp anh ấy rồi. Vậy là tôi khỏi phải nói dối nữa.'),
      We('Anh ấy chết bốn hôm rồi, cây đổ. Tối đến anh ấy vẫn về, đứng ngoài cửa bảo tối quá. Mỗi đêm tôi treo đèn xa thêm một đoạn, cho anh ấy đi theo.'),
      We('Tôi không dám để anh ấy đứng một mình trong tối. Tôi cũng không dám mở cửa. Anh ấy có nói gì không?'),
      We('Thôi, đừng kể. Cái còi này anh ấy đẽo cho tôi, phòng khi lạc. Bạn cầm đi. Bạn hay đi xa.'),
    ],
    stay: [{ region: 'wild', prop: 'grave', name: 'Mộ Người Đốn Củi', say: ['Gỗ còn thơm nhựa. Trên bia Wend khắc bằng dao bếp: Đèn ở đây, đừng đi đâu nữa. Trên mộ có một ngọn đèn, chỉ cách cửa nhà bốn bước.'] }],
    hush: 'Treo chưa? Trời sắp tối rồi. Anh ấy đúng giờ lắm.',
    reward: { gold: 120, xp: 90, mats: { bone: 5 }, item: 1, gift: { points: 1 } },
  },
  {
    id: 'rings', name: 'Túi Nhẫn Của Pell', giver: 'pell', region: 'wild', after: 'knock',
    why: 'Pell bị chó xương tha mất túi hàng.',
    open: [
      Pe('Bạn ơi, khách ơi. Có con chó xương tha mất túi hàng của tôi. Cả gia tài đấy.'),
      Pe('Đồ gia truyền thôi. Bà tôi để lại. Bà tôi có nhiều ngón tay lắm.'),
      Pe('Lấy về đây, tôi chia phần. À, đừng mở ra xem. Bụi.'),
    ],
    was: [0, 0, 1],
    steps: [
      { do: 'chase', region: 'wild', text: 'Rượt con chó tha túi qua ba nấm mồ', name: 'Con Vện Tha Đồ', type: 'hound', guards: 4, prop: 'openGrave', path: ['start', 'mid'], n: 3, bolt: 'Nó ngoạm túi chạy sang chỗ khác. Đuổi theo!', ambush: { foes: ['ghoul'], n: 3 }, say: [
        'Trong túi toàn nhẫn, chiếc nào cũng buộc mẩu giấy ghi tên. Tên đầu tiên nằm ở đây. Nắp hòm bị cạy vội, gãy cả đinh.',
        'Hòm này trống. Pell cạy vào thì đã trống sẵn. Có người lấy xác đi từ lâu, rồi đóng nắp lại, đinh nào cũng ngay hàng.',
        'Hòm thứ ba cũng trống, cũng đinh ngay hàng. Huyệt này được lấp phẳng tới mức cỏ mọc lại đều.',
      ] },
      { do: 'choose', region: 'wild', text: 'Quyết định túi nhẫn về tay ai', npc: 'pell', lines: [
        Pe('Bạn mở ra xem rồi. Ừ thì tôi đào. Người chết đeo nhẫn làm gì.'),
        Pe('Tôi đổi mỗi chiếc lấy một bao bột. Có bảy đứa trẻ mất cha mẹ đang ăn chỗ bột ấy. Không tin thì hỏi trong chợ.'),
      ], options: [
        { id: 'give', name: 'Trả túi cho Pell.', sub: 'Người sống cần ăn.', lines: [Pe('Bảy đứa thật đấy nhé. Tôi có nói dối thì cũng không nói dối số.'), Pe('Bột tôi giấu ngoài bãi. Vác về giúp, rồi tôi mở quầy ngay đây. Hàng gì thì bạn đừng hỏi.')], reward: { gold: 160 } },
        { id: 'bury', name: 'Đem nhẫn về mộ.', sub: 'Tên ai trả người ấy.', lines: [Pe('Trả cho ai? Hòm trống mà. Bạn chôn nhẫn cho cái hòm à?')], reward: { item: 2 } },
      ] },
      { do: 'bear', load: 7, pick: 'give', region: 'wild', text: 'Vác bột về cho bảy đứa trẻ', prop: 'sack', name: 'Bao bột', verb: 'Vác lên', path: ['mid', 'start'], n: 2, rule: 'Bảy phần cho bảy đứa. Mỗi đòn trúng là đổ mất một phần.', spill: 'Bao rách, bột đổ. Còn {n} phần.', gone: 'Đổ hết rồi. Quay lại chỗ Pell giấu bột lấy bao khác.', ambush: { foes: ['hound', 'ghoul'], n: 4 }, say: [
        'Trong bao lẫn mấy hạt đậu khô. Có đứa nào đó sẽ nhặt riêng ra để dành.', 'Về sau ngươi thấy bảy đứa trẻ ngồi ăn trước cửa chợ. Một đứa đeo nhẫn, rộng quá, phải quấn chỉ.',
      ] },
      { do: 'use', pick: 'bury', on: 0, region: 'wild', text: 'Chôn trộm nhẫn về ba mộ, đừng để mộ dậy', prop: 'openGrave', name: 'Nấm mồ bị đào', verb: 'Chôn nhẫn', n: 3, hold: 5, noise: 2.6, rule: 'Đào lâu là mộ nghe thấy. Vòng đỏ thì bước ra, đợi đất lặng rồi đào tiếp.', hint: 'Đất động rồi. Bước ra xa, đợi lặng', caught: 'Mộ nghe thấy tiếng xẻng rồi!', ambush: { foes: ['ghoul', 'cultist'], n: 5 }, say: [
        'Hilde. Chiếc nhẫn rơi xuống đáy hòm, kêu một tiếng nhỏ. Dưới đất thôi cựa.', 'Osric. Ngươi lấp đất bằng tay, vì xẻng kêu to quá.', 'Ngươi thả nốt chiếc cuối xuống. Trong hòm thứ ba có sẵn một món đồ gói vải, đề: cho người còn nhớ.',
      ] },
    ],
    close: [
      Pe('Mà này. Tôi cạy sáu cái hòm, bốn cái trống không. Có người đào trước tôi. Đào xong còn lấp lại, phẳng phiu.'),
      Pe('Tôi ăn trộm mười năm, chưa thấy thằng trộm nào lịch sự thế. Tôi sợ đấy. Ngồi xuống ăn bát cháo đã.'),
    ],
    stay: [
      { region: 'town', pick: 'give', npc: 'jory' }, { region: 'town', pick: 'give', npc: 'ada' }, { region: 'town', pick: 'give', npc: 'mina' },
      { region: 'wild', pick: 'give', prop: 'stall', name: 'Quầy lậu của Pell', verb: 'Mua lậu', trade: true, say: ['Tấm vải dầu trải trên hai cái hòm, hòm úp nên không ai hỏi. Pell nhìn trước nhìn sau rồi mới lật hàng.'] },
      { region: 'wild', pick: 'bury', on: 0, prop: 'grave', name: 'Mộ có tên', say: ['Hilde Varn. Chiếc nhẫn đồng nằm dưới lớp đất mới. Có ai đã đặt thêm một nhánh cỏ khô.', 'Osric, thợ thuộc da. Hòm trống, nhưng giờ trên bia có tên và dưới đất có nhẫn.', 'Marga và Tolm, một nhẫn hai tên. Đất được vỗ phẳng, phẳng hơn chỗ ngươi vỗ.'] },
    ],
    hush: 'Túi da nâu, dây đỏ. Đừng lắc, nó kêu.',
    reward: { gold: 100, xp: 110, mats: { cloth: 4 }, gift: { life: 20 } },
  },
  {
    id: 'fifteenth', name: 'Suất Cơm Thứ Mười Lăm', giver: 'ansel', region: 'swamp', after: null,
    why: 'Ansel nhờ tìm cái chén lễ trong Nhà Thờ Chìm.',
    open: [
      An('Dưới kia là nhà thờ. Nước dâng năm dịch rồi không rút nữa. Trong đó còn một cái chén lễ bằng bạc.'),
      An('Tôi giữ đồ cho nhà thờ. Mất cái chén thì tôi mang tiếng. Lấy nó lên giúp tôi.'),
      An('Trong gian bên có mấy cái giường nhỏ. Bạn không cần nhìn chỗ đó. Chén để ở bàn thờ.'),
    ],
    was: [0, 2, 3],
    steps: [
      { do: 'reach', region: 'sunken', text: 'Xuống Nhà Thờ Chìm', at: 'mid', say: 'Nến cắm thành hàng trên mặt nước, cháy đều. Hàng nào cũng thấp, vừa tầm với của trẻ con.' },
      { do: 'moor', drain: true, region: 'sunken', text: 'Giữ ba bánh cống cho nước rút', prop: 'valve', name: 'Bánh cống', verb: 'Quay bánh cống', n: 3, tight: 5, waves: 3, size: 3, foes: ['drowned', 'ghoul'], rule: 'Ba bánh cống, bánh nào cũng tự trôi ngược. Còn mở thì nước còn rút.', keep: 'Bánh nào sắp khép thì chạy tới quay lại', word: 'Cống mở', lost: 'Cống khép', loose: 'Một bánh cống trôi khép lại rồi. Chạy tới quay lại!', linger: 'Đứng yên mà quay',
        calls: [['', 'Nước tụt được một gang. Trên tường hiện ra vạch đo chiều cao, mười bốn cái tên.'], ['', 'Một chiếc giày nhỏ trôi ra khỏi gian bên, rồi chiếc nữa.'], ['', 'Đầu những cái giường nhô lên khỏi mặt nước. Kê sát nhau, ngay ngắn.']] },
      { do: 'use', region: 'sunken', text: 'Tìm trong gian bên của nhà thờ', prop: 'bunk', name: 'Giường nhỏ', n: 3, hold: 2, ambush: { foes: ['ghoul', 'wraith'], n: 6 }, say: [
        'Mười bốn cái giường kê sát nhau. Trên tường có chữ than, tay người lớn: ai hỏi thì bảo ở đây không có trẻ con ốm.',
        'Dưới cửa sổ có cái giỏ mây buộc dây, thả từ ngoài vào. Đáy giỏ còn mẩu giấy: mai tôi lại đem cơm. Ansel.',
        'Nửa ổ bánh cắt mười lăm miếng, đều tăm tắp. Mười bốn miếng đã ăn. Miếng cuối gói trong khăn sạch, đề: phần chú Ansel.',
      ] },
    ],
    close: [
      An('Không có cái chén nào cả. Bạn biết rồi mà.'),
      An('Mười bốn đứa ốm. Chúng tôi giấu ở đấy, không thì người ta đem thả xuống đầm. Tối nào tôi cũng đưa cơm.'),
      An('Rồi một hôm tôi ho. Tôi sợ, tôi nằm nhà ba ngày. Hóa ra chỉ là cảm. Nước dâng ngày thứ hai.'),
      An('Tôi chỉ muốn biết hôm ấy chúng nó có đói không.'),
      'Ngươi đưa ông gói khăn. Ông mở ra, đứng ăn hết phần của mình, không để rơi một vụn.',
    ],
    stay: [{ region: 'swamp', prop: 'bowls', name: 'Mười lăm cái bát', say: ['Mười bốn cái bát nhỏ xếp ba hàng, cháo còn bốc khói. Cái thứ mười lăm lớn hơn, đặt cuối cùng, đã ăn sạch.'] }],
    hush: 'Cái chén ở bàn thờ. Bạn không vào gian bên đấy chứ?',
    reward: { gold: 280, xp: 240, mats: { soul: 2, emerald1: 1 }, item: 2, gift: { points: 1 } },
  },
  {
    id: 'stakes', name: 'Ba Mươi Cây Cọc', giver: 'mosk', region: 'swamp', after: null,
    why: 'Mosk kể có ma trơi dụ người đi lạc xuống bùn.', was: [0, 1, 1],
    open: [
      Mo('Đầm này có con ma cầm đèn. Ai theo nó là mất tích. Năm nay mười một người rồi.'),
      Mo('Tôi cắm ba mươi cây cọc chỉ lối, vậy mà vẫn có người bỏ cọc đi theo đèn.'),
      Mo('Lần theo dấu chân họ mà xem. Rồi đuổi con ma ấy đi giúp tôi, tôi còn phải làm ăn.'),
    ],
    steps: [
      { do: 'trail', region: 'swamp', text: 'Dò đường cứng theo giọt sáp nến', prop: 'footprint', name: 'Dấu chân trong bùn', verb: 'Lần theo', path: ['start', 'end', 0.55], n: 3, rule: 'Giọt sáp rơi trên đất cứng. Bước lệch ra ngoài là lún.', slip: 'Bùn kéo tới ngực. Ngươi bò ngược về giọt sáp gần nhất.', ambush: { foes: ['wraith'], n: 2 }, say: [
        'Dấu chân đi sát hàng cọc của Mosk, không lệch bước nào. Tới chỗ bùn sâu thì hết.',
        'Người này bỏ hàng cọc, rẽ theo những giọt sáp nến. Dấu chân nông dần. Đất cứng.',
        'Lại một người đi theo sáp nến, lại lên được đất cứng. Người ấy còn quay lại buộc dải vải: đừng theo cọc.',
      ] },
      { do: 'choose', region: 'swamp', text: 'Nói chuyện phải trái với Mosk', npc: 'mosk', lines: [
        'Chân cọc nào cũng có hai vết đất. Cọc đã bị nhổ lên, cắm sang chỗ khác.',
        Mo('Xe chìm thì hàng nổi. Tôi chỉ vớt. Tôi có đẩy ai xuống đâu.'),
        Mo('Bạn đuổi tôi thì ai đánh lươn cho phố nam? Hỏi xem mùa này phố nam ăn gì, ngoài lươn của tôi.'),
      ], options: [
        { id: 'exile', name: 'Đuổi Mosk khỏi đầm.', sub: 'Mười một người là đủ.', lines: [Mo('Được. Bạn tự nói với phố nam nhé.'), Mo('Nhưng đưa tôi ra tận đầu đầm. Mười một người ấy biết mặt tôi.')], reward: { mats: { soul: 4 } } },
        { id: 'stay', name: 'Bắt Mosk cắm lại cọc.', sub: 'Phố nam còn phải ăn.', lines: [Mo('Cắm lại, cắm lại. Bạn đứng đấy mà đếm.')], reward: { gold: 320 } },
      ] },
      { do: 'escort', pick: 'exile', region: 'swamp', text: 'Áp giải Mosk ra khỏi đầm', npc: 'mosk', to: 'start', foes: ['ghoul', 'wraith'], say: ['Thằng đi đầu kia đi ủng của tôi. Tôi bán lại cho nó đấy.', 'Họ có nói gì đâu. Họ chỉ đi theo tôi thôi. Như tôi dặn.', 'Từ hôm nay đầm không mất thêm ai. Mà phố nam thì để xem được mấy hôm.'] },
      { do: 'guard', pick: 'stay', region: 'swamp', text: 'Canh cho Mosk cắm lại cọc, đếm đủ ba mươi', prop: 'stakes', name: 'Hàng cọc dở', npc: 'mosk', waves: 3, foes: ['ghoul', 'wraith'], size: 6, at: 'mid' },
    ],
    close: [
      Mo('Còn cái đèn thì đừng hỏi tôi, tôi không biết của ai. Tôi thấy có một lần. Người cầm nó lội bùn tới ngực, giơ đèn cao hơn đầu.'),
      Mo('Bà ấy hỏi vọng sang: có mấy đứa? Tôi chạy. Lọ này bà ấy treo trên cọc nhà tôi. Bạn uống đi, tôi không dám.'),
    ],
    stay: [
      { region: 'swamp', pick: 'stay', prop: 'stakes', name: 'Lối cọc, đầu này', verb: 'Đi lối cọc', link: true, say: ['Ngươi bám cọc mà đi, đếm từng cây. Bên kia là lều của Mosk.'] },
      { region: 'swamp', at: 'end', pick: 'stay', prop: 'stakes', name: 'Lối cọc, đầu kia', verb: 'Đi lối cọc', link: true, say: ['Ngươi đếm. Hai mươi tám, hai mươi chín. Ngươi đếm lại từ đầu kia. Vẫn hai mươi chín.'] },
      { region: 'swamp', at: 'end', pick: 'exile', prop: 'lantern', name: 'Đèn treo trên cọc nhà Mosk', say: ['Lều của Mosk bỏ trống, nồi lươn đã nguội. Đêm nào cũng có người tới châm dầu cho ngọn đèn này. Dấu chân nhỏ, lội bùn tới ngực.'] },
      { region: 'town', pick: 'exile', prop: 'stall', name: 'Sạp lươn bỏ trống', say: ['Phố nam bốn hôm liền không nhóm bếp. Trên sạp còn vảy lươn khô. Bên cạnh người ta bán gì cũng đắt thêm mấy đồng.'] },
    ],
    hush: 'Theo dấu chân, đừng theo đèn. Tôi dặn rồi đấy.',
    reward: { gold: 220, xp: 220, mats: { cloth: 6 }, item: 2, gift: { life: 20 } },
  },
  {
    id: 'mould', name: 'Khuôn Thứ Hai', giver: 'hale', region: 'ash', after: 'mire',
    why: 'Hale muốn phá cái khuôn còn sót trong Xưởng Đúc.',
    open: [
      Ha('Thứ đi ngoài kia có người đúc, tên Gorrim. Ông ấy có kể là đúc hai cái khuôn không? Chắc không.'),
      Ha('Khuôn thứ hai còn trong xưởng, lò vẫn đỏ. Lũ thợ chết vẫn làm ca đêm. Xong một mẻ nữa là có hai thằng đi bế người.'),
      Ha('Tôi là thợ khắc chữ. Mấy lời dặn trong ngực nó là tay tôi khắc. Tôi chỉ khắc thôi, chữ của ông ấy.'),
    ],
    steps: [
      { do: 'use', region: 'foundry', text: 'Đọc chữ khắc trong ngực khuôn', prop: 'nameplate', name: 'Tấm khuôn ngực', n: 3, ambush: { foes: ['ghoul', 'brute'], n: 6 }, say: [
        'Bế nhẹ tay. Đừng để rơi. Chữ sâu, nét đều, thợ giỏi.',
        'Còn xác thì chưa được nghỉ. Nét chữ đến đây hơi run.',
        'Ở mép khuôn, chỗ không ai soi tới, có dòng cào bằng đinh: thưa thầy, thế nào là xác? Chữ cùng một tay.',
      ] },
      { do: 'slay', region: 'foundry', text: 'Hạ đốc công ca đêm', name: 'Đốc Công Brask', type: 'brute', guards: 4, at: 'mid', prop: 'forge', weak: 6, rule: 'Giáp hắn đúc từ khuôn, nguội thì chém không thủng. Dụ hắn về sát lò đỏ.', say: 'Chưa tới... giờ đổi ca.' },
      { do: 'guard', region: 'foundry', on: 1, text: 'Giữ lò cho tới khi khuôn chảy hết', prop: 'forge', name: 'Khuôn thứ hai', waves: 3, foes: ['ghoul', 'brute'], size: 7 },
    ],
    close: [
      Ha('Bạn thấy dòng ở mép khuôn rồi.'),
      Ha('Tôi nghĩ ra câu ấy trước khi đổ mẻ đầu. Tôi cào lên đó, định chờ ông ấy nhìn thấy. Ông ấy mà hỏi thì tôi sẽ nói.'),
      Ha('Ông ấy không nhìn thấy. Tôi cũng không nói. Tới hôm nó ra đường bế người, tôi vẫn còn nghĩ là để mai.'),
      Ha('Tấm này tôi rèn từ chỗ khuôn chảy ra. Trong lòng có khắc một chữ thôi: hỏi.'),
    ],
    stay: [{ region: 'ash', at: 'end', prop: 'grave', name: 'Bia Hale vừa khắc', say: ['Người thứ nhất nó bế. Không rõ tên, chưa hỏi được ai. Dưới chữ hỏi có chừa một khoảng trống, vừa một cái tên.'] }],
    hush: 'Khuôn ngực ấy. Mà bạn xem mặt chữ thôi, đừng xem mép.',
    reward: { gold: 420, xp: 380, mats: { steel: 10, soul: 2 }, item: 2, gift: { armor: 0.06 } },
  },
  {
    id: 'waterline', name: 'Hai Thùng Nước', giver: 'nila', region: 'ash', after: null,
    why: 'Nila nhờ đưa cậu em liệt chân qua cao nguyên.',
    open: [
      Ni('Em tôi liệt hai chân từ nhỏ. Thằng Sắt chỉ bế người còn đi được, nên nó sống. Nó ngồi ở chòi đằng kia, hai mươi lăm năm.'),
      Ni('Sáng nào tôi cũng gánh cho nó một thùng nước. Giờ vai tôi hết gánh nổi rồi.'),
      Ni('Bên lối sang Tu Viện có người chịu nuôi nó. Bạn múc giúp thùng nước, rồi đỡ nó qua đó. Nó nhẹ thôi.'),
    ],
    steps: [
      { do: 'use', region: 'ash', text: 'Múc một thùng nước ở giếng', prop: 'well', name: 'Giếng Ấm', n: 1, hold: 4, ambush: { foes: ['hound', 'ghoul'], n: 7 }, say: ['Nước ấm, có vị sắt. Từ giếng tới chòi, đất mòn thành một rãnh sâu tới mắt cá, vừa một bàn chân.'] },
      { do: 'talk', region: 'ash', text: 'Đem nước tới chòi của Odo', npc: 'odo', lines: [
        'Trong chòi không có ai ngồi. Có một người đàn ông đang chẻ củi. Thấy ngươi, ông ta ngồi thụp xuống.',
        Od('Bạn thấy rồi thì thôi. Tôi đi được. Hồi ấy Thằng Sắt tới, tôi ngồi im giả liệt, chị tôi nằm im giả chết.'),
        Od('Nó đi rồi, chị tôi ôm tôi khóc, bảo may mà em liệt. Tôi chưa kịp nói. Rồi hôm sau chị gánh nước tới.'),
        Od('Hai mươi lăm năm. Giờ tôi nói thế nào? Đi thôi. Bạn đừng kể với chị.'),
      ] },
      { do: 'escort', region: 'ash', text: 'Đi cùng Odo tới lối sang Tu Viện', npc: 'odo', to: 'end', foes: ['hound', 'brute'], say: [
        'Đi bộ thích thật. Tôi toàn đi ban đêm.', 'Mỗi tháng tôi lẻn ra sửa hàng rào cho chị. Chị tưởng hàng xóm.', 'Từ giờ chị khỏi gánh. Vậy là được rồi.',
      ] },
    ],
    close: [
      Ni('Nó đi khỏe chứ?'),
      Ni('Tôi biết từ năm thứ ba. Người liệt mà đế giày mòn vẹt, ai chẳng biết.'),
      Ni('Nó mà biết tôi biết thì nó xấu hổ, nó bỏ đi mất. Tôi gánh một thùng nước mà giữ được đứa em. Rẻ quá.'),
      Ni('Bình này của nó. Tôi nhét thêm quai rồi. Bạn đeo đi.'),
    ],
    stay: [
      { region: 'ash', at: 'end', npc: 'odo' },
      { region: 'ash', prop: 'well', name: 'Giếng Odo đào', say: ['Giếng mới, thành còn ướt vữa, cách cửa nhà Nila tám bước. Bà bảo chắc hàng xóm đào. Bên thành giếng có một đôi giày mòn đế, để quên.'] },
    ],
    hush: 'Bạn nhớ đỡ dưới nách. Nó hay ngượng.',
    reward: { gold: 380, xp: 360, mats: { bone: 12 }, item: 2, gift: { potions: 1 } },
  },
  {
    id: 'emptyslot', name: 'Ngăn Để Trống', giver: 'veil', region: 'abbey', after: 'bells',
    why: 'Sơ Áo Xám tìm hài cốt của một người bạn tên Agna.', was: [0, 1, 2],
    open: [
      Ve('Dưới này là hầm cốt. Các sơ chết đi thì xương được xếp vào ngăn, theo vần, có bảng tên.'),
      Ve('Tôi tìm một người bạn. Sơ Agna. Người kéo chuông. Tôi muốn biết sơ ấy có được nằm đúng ngăn không.'),
      Ve('Tay tôi yếu, không mở nổi cửa hầm. Bạn xuống xem giúp. Xem thôi, đừng đọc kinh.'),
    ],
    steps: [
      { do: 'use', region: 'ossuary', text: 'Xếp xương về ngăn', prop: 'nameplate', name: 'Ngăn xương', verb: 'Đặt xương vào', n: 4, tight: 4, ambush: { foes: ['cultist', 'archer'], n: 5 },
        slots: ['Bảng mờ: Ab…', 'Bảng mờ: Ad…', 'Bảng mờ: Ag…', 'Bảng mờ: Be…'], wrong: 'Xương gõ lách cách trong tay ngươi. Sai vần rồi.', items: [{ to: 1, clue: 'thẻ rách còn chữ «…ria»' }, { to: 3, clue: 'thẻ rách còn chữ «…ata»' }, { to: 0, clue: 'thẻ rách còn chữ «…ela»' }], say: [
        'Adria. Đủ xương, trừ ngón áp út. Bảng tên lau sạch.',
        'Beata. Xương to, khớp tay chai. Có người nhét vào ngăn một nhánh hương thảo.',
        ['Abela. Xương nhỏ, răng cửa sứt. Có người đặt bên cạnh một cái lược.', 'Còn đúng một ngăn. Agna. Ngăn trống. Trong ngăn không có bụi, chỉ có một đoạn dây chuông cũ, nâu sẫm ở chỗ tay cầm.'],
      ] },
      { do: 'slay', region: 'ossuary', text: 'Hạ kẻ đi tìm người lấp ngăn trống', name: 'Sơ Thủ Cốt Oda', type: 'wraith', guards: 6, at: 'mid', say: 'Thiếu một sơ. Đêm nào điểm danh cũng thiếu một sơ.' },
      { do: 'choose', region: 'abbey', text: 'Về nói với Sơ Áo Xám', npc: 'veil', lines: [
        'Ngươi kể về ngăn trống và đoạn dây. Bà rút hai bàn tay vào ống áo, nhưng ngươi đã thấy: hai vệt sẹo ngang lòng bàn tay.',
        Ve('Viện trưởng bảo kéo to lên. Tôi kéo từ canh hai tới sáng. Tôi biết là đang át tiếng gì. Sáng ra tôi bỏ trốn.'),
        Ve('Agna mà có xương trong ngăn thì chuyện ấy xong rồi. Bạn cứ bảo đã thấy xương đi.'),
      ], options: [
        { id: 'dead', name: 'Agna nằm đúng ngăn.', sub: 'Cho bà được chết.', lines: [Ve('Vậy là sơ ấy nghỉ rồi. Bạn treo bảng tên lên giúp. Đừng để các sơ dưới ấy thức dậy mà điểm danh.')], reward: { mats: { soul: 5, onyx1: 1 } } },
        { id: 'alive', name: 'Ngăn ấy vẫn trống.', sub: 'Bà còn sống thì còn phải nhớ.', lines: [Ve('Ừ. Tôi cũng sợ bạn sẽ nói thế.'), 'Bà gỡ tấm bảng tên, đeo vào cổ, chữ quay ra ngoài.'], reward: { item: 3 } },
      ] },
      { do: 'use', pick: 'dead', region: 'ossuary', text: 'Treo bảng tên Agna, đừng để ai nghe thấy', prop: 'nameplate', name: 'Ngăn của Agna', verb: 'Treo bảng tên', n: 1, at: 'mid', hold: 7, noise: 2.4, rule: 'Tiếng búa vọng trong hầm. Vòng đỏ thì bước ra, đợi lặng rồi đóng tiếp.', hint: 'Các sơ trở mình rồi. Bước ra, đợi lặng', caught: 'Dưới hầm có tiếng điểm danh. Thiếu một sơ!', ambush: { foes: ['wraith', 'cultist'], n: 5 }, say: [['Ngươi treo tấm bảng tên lại trước ngăn, đặt đoạn dây vào trong.', 'Có tiếng ai đếm lại từ đầu, chậm rãi. Lần này đủ.']] },
      { do: 'use', pick: 'alive', region: 'abbey', text: 'Kéo chuông nhỏ cùng bà', prop: 'bell', name: 'Chuông nhỏ', verb: 'Kéo dây', at: 'end', n: 1, beat: { n: 7, every: 1.7, sound: 'bell', miss: 'Giật mạnh quá, chuông lạc nhịp. Nắm lỏng thôi, đợi nó kéo mình.' }, rule: 'Đợi vòng khép kín thì bấm F. Đừng giật sớm.', ambush: { foes: ['wraith', 'cultist'], n: 5 },
        cues: { 2: Ve('Đêm ấy tôi kéo để không nghe thấy nó. Giờ tôi kéo nó.'), 4: Ve('Nhẹ tay. Nó nhỏ thôi, nó chỉ gọi được mấy người.'), 6: Ve('Agna. Tôi tên là Agna.') }, say: ['Tiếng thứ bảy tan rồi mà bà vẫn nắm dây. Tay bà run, nhưng lần này bà không bịt tai.'] },
    ],
    close: [
      Ve('Cái chuông nhỏ đêm ấy, giờ có gió tôi vẫn nghe. Tôi đếm được bảy mươi tư tiếng rồi mới bắt đầu kéo. Tôi đã đợi nó tự thôi.'),
      Ve('Kinh thì tôi quên cả. Chỉ còn nhớ cách nắm dây. Để tôi chỉ cho: nắm lỏng thôi, để nó kéo mình.'),
    ],
    stay: [{ region: 'abbey', pick: 'dead', prop: 'grave', name: 'Mộ Sơ Agna', say: ['Tên khắc đúng vần, không có xương. Đất còn dấu đầu gối ai vừa quỳ. Dấu chân đi ra phía cổng, không ngoái lại.'] }, { region: 'abbey', pick: 'alive', prop: 'bell', name: 'Chuông nhỏ của Agna', say: ['Dây chuông mới bện, chỗ tay cầm quấn vải mềm. Sáng nào bà cũng kéo bảy tiếng, rồi đứng nghe cho tới khi tan hẳn.'] }],
    hush: 'Ngăn chữ A, hàng đầu. Tôi đoán vậy, vì tên sơ ấy là Agna.',
    reward: { gold: 520, xp: 480, mats: { soul: 3 }, item: 2, gift: { points: 1 } },
  },
  {
    id: 'readnames', name: 'Trang Bị Gạch', giver: 'tobin', region: 'abbey', after: null,
    why: 'Tobin muốn gom lại sổ người chết của Tu Viện.',
    open: [
      To('Mùa dịch, Tu Viện có một quyển sổ ghi tên người chết. Có kẻ đã gạch đi mấy trang, rồi xé bỏ.'),
      To('Tà giáo đồ nhặt được, chúng tưởng là thần chú nên đọc suốt đêm. Đọc sai be bét.'),
      To('Lấy các trang về, tôi chép lại. Không biết ai nhẫn tâm mà gạch tên người ta như thế.'),
    ],
    steps: [
      { do: 'gather', region: 'abbey', text: 'Lấy lại trang sổ từ Tà Giáo Đồ', item: { id: 'struckpage', name: 'Trang Bị Gạch', color: '#e8dcc0' }, from: 'cultist', n: 5 },
      { do: 'use', region: 'abbey', text: 'So nét chữ với bàn chép kinh', prop: 'ledger', name: 'Bàn chép kinh', n: 1, hold: 3, say: ['Nét gạch kẻ bằng thước, mực nâu, hơi chếch về bên trái. Trên bàn chép có một cây thước mẻ, mẻ về bên trái. Trên thước khắc: Tobin.'] },
      { do: 'guard', region: 'abbey', text: 'Đứng canh cho Tobin đọc tên', prop: 'altar', name: 'Bàn thờ ngoài trời', npc: 'tobin', waves: 3, foes: ['ghoul', 'wraith', 'archer'], size: 7,
        hail: ['Elsbet, thợ nhuộm. Mùa dịch, ngày thứ ba.', 'Joren, gánh nước. Đọc lại: Joren.', 'Hai chị em nhà Pask. Cả hai tên.', 'Bà lão ở cửa nam. Bà tên Wynne.', 'Oswy, bốn tuổi.', 'Còn một dòng nữa. Tôi đọc được.'] },
    ],
    close: [
      To('Tay tôi gạch. Viện trưởng bảo sổ phải gọn, trên thành hỏi thì đưa ra ít tên thôi. Tôi có cái thước, nên bà giao cho tôi.'),
      To('Tôi gạch rất thẳng. Hồi ấy tôi còn hãnh diện vì gạch thẳng.'),
      To('Vừa rồi tôi đọc tên nào thì có kẻ dừng tay lại tên ấy, bạn có thấy không? Họ đến nghe gọi tên thôi. Lẽ ra tôi phải đọc to hơn.'),
    ],
    stay: [
      { region: 'abbey', at: 'end', prop: 'ledger', name: 'Sổ người chết', say: ['Năm trang chép lại bằng than, chữ to, đứng cách ba bước vẫn đọc được. Cây thước mẻ kẹp ở giữa, đã bẻ đôi.'] },
      { region: 'abbey', at: 'end', npc: 'elsbet' }, { region: 'abbey', at: 'end', npc: 'joren' },
    ],
    hush: 'Năm trang. Trang nào cũng có vết gạch, thẳng lắm. À, tôi đoán thế.',
    reward: { gold: 480, xp: 460, mats: { cloth: 12, sapphire1: 1 }, item: 2, gift: { energy: 20 } },
  },
  {
    id: 'rope', name: 'Người Đi Cuối Dây', giver: 'ragn', region: 'frost', after: null,
    why: 'Ragn muốn đem thẻ bài của đoàn về cho gia đình họ.', was: [0, 0, 2],
    open: [
      Ra('Tôi dẫn đoàn qua đèo, mười người, một sợi dây. Bão tới. Còn mình tôi xuống được.'),
      Ra('Dây đứt. Băng cứa thì dây nào chẳng đứt. Tôi kể với nhà họ như thế, ai cũng bảo không phải lỗi tôi.'),
      Ra('Họ vẫn đi quanh đây, đeo thẻ bài. Bạn lấy thẻ về giúp tôi. Nếu gặp Hild trong hang thì thôi, để cô ấy yên.'),
    ],
    steps: [
      { do: 'use', region: 'icehall', text: 'Xem dấu vết của đoàn trong hang', prop: 'wreckage', name: 'Đồ đạc đóng băng', n: 3, ambush: { foes: ['shard', 'revenant'], n: 6 }, say: [
        'Chín cái ba lô xếp tròn quanh một đống lửa tắt. Họ có vào được đây. Họ đã đợi.',
        'Trên vách băng, chữ khắc bằng mũi dao: Ragn, bọn tôi ở trong này, ấm hơn ngoài đó.',
        'Đầu sợi dây nằm trong băng. Vết đứt phẳng, gọn, một nhát.',
      ] },
      { do: 'use', region: 'icehall', text: 'Nối lại dây, kéo từng người lên', prop: 'mooring', name: 'Đầu dây bên vực', verb: 'Kéo dây', n: 1, beat: { n: 9, every: 1.6, cut: 'Cắt dây', miss: 'Kéo lúc gió giật, dây trượt mất một sải. Đợi vòng khép hãy kéo.' }, rule: 'Gió lặng lúc vòng khép kín. Đúng lúc ấy thì bấm F.', ambush: { foes: ['shard', 'revenant'], n: 5 },
        cues: { 1: 'Một tấm thẻ bài lên tới mép vực. Rồi một bàn tay, buông ra, nhẹ nhõm.', 4: 'Bốn người. Họ đứng phủi tuyết cho nhau.', 7: 'Bảy người. Có người đếm lại, vẫn thấy thiếu người đi đầu.', 8: 'Tám người đã lên. Đầu dây kia nhẹ bỗng: người cuối tự tháo nút rồi. Cắt đi.' }, say: ['Ngươi cắt, gọn một nhát, như nhát dao năm ấy. Lần này không còn ai treo ở đầu kia. Tám tấm thẻ nằm trong tay, thiếu thẻ của Hild.'] },
      { do: 'slay', region: 'icehall', text: 'Gặp người đi cuối dây', name: 'Hild, Người Đi Cuối', type: 'revenant', guards: 5, at: 'far', say: 'Dây nhẹ bỗng. Tôi cứ tưởng anh tới nơi rồi.' },
    ],
    close: [
      Ra('Cô ấy nói gì?'),
      Ra('Tôi cắt. Chín người phía sau trượt xuống vực, dây kéo tôi theo. Tôi nghĩ họ chết cả rồi. Tôi cắt, rồi tôi xuống núi.'),
      Ra('Họ leo lên được à. Họ còn đợi tôi à.'),
      Ra('Áo lót lông này Hild may, cho người đi đầu. Đi đầu thì gió nhiều nhất. Tôi mặc không được nữa.'),
    ],
    stay: [{ region: 'frost', prop: 'nameplate', name: 'Bảng chín cái tên', say: ['Chín tên, xếp theo thứ tự trên dây. Tên Hild ở cuối. Phía trên cùng có một cái tên bị cạo đi, vẫn đọc ra: Ragn.'] }],
    hush: 'Băng cứa đấy. Bạn xem đầu dây làm gì.',
    reward: { gold: 700, xp: 650, mats: { cloth: 14, soul: 3 }, item: 2, gift: { life: 20 } },
  },
  {
    id: 'relief', name: 'Đổi Gác', giver: 'wulf', region: 'frost', after: null,
    why: 'Wulf gác đèo từ mùa dịch, chưa ai lên thay.', was: [0, 1, 2],
    open: [
      Wu('Dừng lại. Ai qua đèo? Người sống à. Vậy thì qua.'),
      Wu('Ta gác ở đây từ mùa dịch. Lệnh là giữ tới khi có người lên đổi. Chưa ai lên.'),
      Wu('Luật là thắp ba đống lửa hiệu thì dưới kia phải cho người lên. Củi ta có, chân ta thì không. Thắp giúp ta.'),
    ],
    steps: [
      { do: 'use', region: 'frost', text: 'Giữ ba lửa hiệu cùng cháy', prop: 'beacon', name: 'Đống lửa hiệu', verb: 'Châm lửa', n: 3, hold: 1.8, last: 21, tight: 6, keep: true, rule: 'Tuyết dập lửa sau chừng hai mươi giây. Ba ngọn phải cùng cháy.', loose: 'Tuyết dập tắt một ngọn rồi. Châm lại!', ambush: { foes: ['shard', 'archer'], n: 3 }, say: [
        'Củi xếp gọn, che tuyết cẩn thận. Củi chuẩn bị cho hai mươi lăm mùa đông.', 'Khói lên thẳng. Dưới thung lũng không có gì động đậy.', 'Ngọn thứ ba bén. Từ dưới đèo, có tiếng một người bước đều, giáp kêu lách cách.',
      ] },
      { do: 'slay', region: 'frost', text: 'Chặn kẻ đang leo lên đèo', name: 'Kẻ Leo Đèo', type: 'knight', guards: 4, at: 'mid', say: 'Tổ hai, lên đổi gác. Đường kẹt tuyết. Xin lỗi, tôi tới trễ.' },
      { do: 'choose', region: 'frost', text: 'Báo lại với Wulf', npc: 'wulf', lines: [
        Wu('Lửa cháy đẹp lắm. Ta đứng đây ta thấy. Có ai lên không?'),
        'Trong tay ngươi là tấm lệnh đổi gác, cứng đơ vì lạnh. Người mang nó chết trên đường, từ hai mươi lăm năm trước.',
      ], options: [
        { id: 'came', name: 'Có. Người đổi gác tới rồi.', sub: 'Đưa ông tấm lệnh.', lines: [Wu('Ta biết mà. Dưới kia họ không quên đâu. Họ đâu? Kẹt tuyết à? Cầm đèn xuống đón họ lên giúp ta.')], reward: { gold: 700 } },
        { id: 'none', name: 'Không có ai lên cả.', sub: 'Giấu tấm lệnh đi.', lines: [Wu('Vậy ca này vẫn của ta. Tốt. Ta cũng chưa biết về đâu.'), Wu('Đêm nay gió xấu. Ngươi đứng với ta một ca.')], reward: { item: 3 } },
      ] },
      { do: 'bear', lamp: true, pick: 'came', region: 'frost', text: 'Soi đường đón tổ hai lên đèo', prop: 'handlamp', name: 'Đèn của Wulf', verb: 'Cầm đèn', npc: 'shift', path: ['mid', 'end'], n: 3, rule: 'Tổ hai chỉ thấy đường khi đèn còn cháy. Trúng đòn là đèn tắt.', ambush: { foes: ['shard', 'archer'], n: 4 }, say: [
        ['shift', 'Đường còn trơn không? Bọn tôi trượt ở đúng khúc này.'], ['shift', 'Ông ấy vẫn đứng à? Bọn tôi tưởng ông ấy bỏ về lâu rồi.'], 'Wulf đọc tấm lệnh hai lần, chào một cái về phía tổ hai, và lần này có người chào lại. Rồi ông ngồi xuống tháo giày.',
      ] },
      { do: 'guard', pick: 'none', region: 'frost', at: 'end', text: 'Đứng gác với Wulf một ca', prop: 'altar', name: 'Chỗ gác của Wulf', npc: 'wulf', waves: 3, foes: ['shard', 'archer', 'revenant'], size: 7, hail: ['Dừng lại. Ai qua đèo?', 'Đứng im đó mà xưng tên.', 'Ca này của ta.'] },
    ],
    close: [
      Wu('Đứng lâu thì học được một thứ: đừng nhìn cái đang động. Nhìn cái đáng lẽ phải động mà lại không.'),
      Wu('Mắt ngươi còn tốt. Tập đi.'),
    ],
    stay: [{ region: 'frost', at: 'end', pick: 'came', npc: 'shift' }, { region: 'town', pick: 'came', npc: 'wulf' }, { region: 'frost', at: 'end', pick: 'none', prop: 'altar', name: 'Chỗ gác của Wulf', say: ['Ba ngọn nến, một bát tuyết đun chảy, sổ gác mở sẵn. Dòng cuối ghi hôm nay: Đèo thông. Có một người qua, người ấy thêm củi. Ai gục trên đèo thì đem về đây.'] }],
    hush: 'Thấy khói là họ lên ngay. Ngày trước chỉ mất nửa buổi.',
    reward: { gold: 650, xp: 640, mats: { steel: 14, soul: 3 }, gift: { crit: 0.03 } },
  },
  {
    id: 'boat', name: 'Chiếc Thuyền Bị Lấy', giver: 'bram', region: 'salt', after: 'sleep',
    why: 'Bram muốn tìm ba người đã lấy thuyền của ông.',
    open: [
      Br('Đêm biển rút, ba thằng bạn chài lấy thuyền của tôi mà chạy. Bốn thằng góp tiền đóng, chúng bỏ tôi lại.'),
      Br('Lúc ấy tôi đang sốt. Tỉnh dậy thì bãi trống trơn. Tôi chửi chúng hai mươi lăm năm, sáng nào cũng chửi.'),
      Br('Chắc chúng cũng chẳng đi được xa. Tìm hộ xem chúng chết chỗ nào, để tôi ra đấy chửi cho tận mặt.'),
    ],
    steps: [
      { do: 'use', region: 'salt', text: 'Tìm ba người lấy thuyền', prop: 'saltman', name: 'Tượng muối', n: 3, ambush: { foes: ['salter'], n: 5 }, say: [
        'Một người đàn ông hóa muối, đang khom lưng kéo. Dây thừng vắt qua vai. Ông ta kéo về phía làng, ngược phía biển.',
        'Người thứ hai đẩy đằng đuôi. Trên lưng ông ta buộc một cái chăn và một ấm thuốc.',
        'Người thứ ba đi trước dò đường, tay khum quanh miệng. Đang gọi ai đó.',
      ] },
      { do: 'gather', region: 'salt', text: 'Lấy lại mái chèo từ lũ Xác Muối', item: { id: 'oarpiece', name: 'Mái Chèo Khắc Tên', color: '#d8c0a0' }, from: 'salter', n: 4 },
      { do: 'bear', heavy: true, region: 'salt', text: 'Kéo thuyền về làng cho Bram', prop: 'wreckage', name: 'Thuyền bốn chỗ', verb: 'Kéo thuyền', path: ['mid', 'end'], n: 3, rule: 'Kéo thì đi chậm. Trúng đòn là tuột dây, dẹp chúng rồi nhấc lên lại.', ambush: { foes: ['salter', 'hound'], n: 5 }, say: [
        'Sống thuyền cứa lên muối, thành một rãnh dài. Cạnh rãnh có vết cũ, ba đôi chân, cũng về phía này.', 'Dây kéo hằn đúng vào vết mòn cũ trên mạn. Đã có người kéo tới tận đây.', 'Bram chạy ra đỡ mũi thuyền. Ông không chửi câu nào.',
      ] },
    ],
    close: [
      Br('Bốn mái chèo. Cái thứ tư khắc tên tôi. Chúng nó chạy trốn thì đem theo mái chèo của tôi làm gì?'),
      Br('Chăn. Ấm thuốc. Chúng nó đi tìm nước để đẩy thuyền ra trước, rồi quay lại đón tôi. Muối đuổi kịp.'),
      Br('Hai mươi lăm năm, sáng nào tôi cũng chửi. Gió ở đây thổi ra đúng phía ấy.'),
      Br('Lưới này bốn thằng đan chung. Quăng xuống đâu cũng dính thứ gì đó. Bạn cầm lấy. Tôi phải ra ngồi với chúng nó.'),
    ],
    stay: [
      { region: 'salt', on: 0, prop: 'saltman', name: 'Tượng muối được phủ chăn', say: ['Có người đã gỡ sợi thừng khỏi vai ông ta, cuộn lại gọn gàng. Dưới chân có một bát cháo.', 'Cái chăn đã mở ra, phủ lên lưng tượng. Ấm thuốc còn nóng.', 'Trước mặt người dò đường, trên muối có dòng chữ viết bằng gậy: nghe thấy rồi.'] },
      { region: 'salt', at: 'end', prop: 'wreckage', name: 'Thuyền bốn chỗ', say: ['Bốn mái chèo gác ngang be thuyền. Ba cái bám muối, cái thứ tư vừa lau.'] },
    ],
    hush: 'Ba thằng. Một thằng cao, một thằng lùn, một thằng nói to. Thấy thằng nào thì đá giúp tôi một cái.',
    reward: { gold: 1200, xp: 1100, mats: { soul: 5, topaz1: 2 }, item: 3, gift: { find: 0.15 } },
  },
  {
    id: 'letters', name: 'Thư Gửi Tàu Hi Vọng', giver: 'ines', region: 'harbor', after: 'hope',
    why: 'Ines đợi tin một thủy thủ tên Tom trên tàu Hi Vọng.', was: [0, 1, 2],
    open: [
      In('Bạn xuống được dưới tàu à? Tôi có người quen ở dưới đó. Tom. Thủy thủ. Chúng tôi định cưới vào mùa xuân.'),
      In('Tôi gửi cho anh ấy bốn lá thư, nhờ tàu chuyển. Chẳng biết anh ấy có nhận được không.'),
      In('Tôi không đợi anh ấy về đâu. Tôi đâu có ngốc. Tôi chỉ muốn biết anh ấy đọc chưa.'),
    ],
    steps: [
      { do: 'gather', region: 'harbor', text: 'Tìm thư của Ines trên Kẻ Chết Đuối', item: { id: 'inesletter', name: 'Thư Của Ines', color: '#f0d8d0' }, from: 'drowned', n: 4 },
      { do: 'use', region: 'wreck', text: 'Giao thư', prop: 'bunk', name: 'Giường thủy thủ', verb: 'Đặt thư', n: 4, tight: 5, ambush: { foes: ['drowned', 'siren'], n: 5 },
        slots: ['Giường giấu thìa dưới gối', 'Giường chăn gấp vuông', 'Giường có thẻ tên T. B.', 'Giường treo dây thắt nút'], wrong: 'Ngươi đọc lại phong bì. Không phải người nằm đây.', items: [{ to: 0, clue: '«Gửi bác bếp, trả thìa cho quán đi»' }, { to: 1, clue: '«Gửi anh, người gấp buồm vuông nhất»' }, { to: 2, clue: '«Gửi Tom, viết đủ cả họ»' }], say: [
        'Giường người đầu bếp. Dưới gối có bốn cái thìa ăn trộm.',
        'Giường trống, chăn gấp vuông. Trên vách dán bốn phong bì, mở rất khéo, mép giấy mòn vì đọc nhiều lần.',
        'Tấm thẻ đầu giường ghi đủ họ tên: Tom Brannoc.',
      ] },
      { do: 'choose', region: 'harbor', text: 'Trả lời Ines', npc: 'ines', lines: [
        In('Sao rồi? Anh ấy đọc chưa?'),
        'Cách đó hai trăm bước, Brannoc đang nhặt ván. Ông ta quay lưng về phía này. Lúc nào ông ta cũng quay lưng về phía này.',
      ], options: [
        { id: 'tell', name: 'Anh ta còn sống. Kia kìa.', sub: 'Hai trăm bước thôi.', lines: [
          In('Cái ông mót ván ấy à? Ông ấy mua cá của tôi hai mươi năm nay. Lần nào cũng trả thừa một đồng.'), 'Bà phủi tạp dề, nhìn đám người ướt đứng dọc cầu tàu, rồi nhìn ngươi. Hai trăm bước mà hai mươi năm chưa ai đi.',
        ], reward: { item: 3 } },
        { id: 'keep', name: 'Đọc rồi. Đọc nhiều lần lắm.', sub: 'Phần còn lại để Tom tự nói.', lines: [
          In('Thế à. Chữ tôi xấu lắm, vậy mà cũng đọc.'), In('Còn lá thứ tư, tôi giữ lại chưa gửi. Bạn bỏ hộ vào gùi của cái ông mót ván kia. Đừng để ông ấy thấy, ông ấy hay ngượng.'),
        ], reward: { mats: { soul: 6, ruby1: 2 } } },
      ] },
      { do: 'escort', pick: 'tell', region: 'harbor', text: 'Đi cùng Ines hai trăm bước ra cầu tàu', npc: 'ines', to: 'start', foes: ['drowned', 'siren'], say: ['Lá thứ nhất tôi viết về con mèo. Tôi viết những hai trang về con mèo.', 'Ông ấy gầy đi. Hồi trước vai rộng thế này cơ.', 'Tới rồi. Bạn đứng đây. Cái tát này của tôi, để tôi tự đưa.'] },
      { do: 'use', pick: 'keep', region: 'harbor', text: 'Lén bỏ thư vào gùi của Brannoc', prop: 'crate', name: 'Đống ván của Brannoc', verb: 'Nhét thư', n: 1, at: 'start', hold: 5, noise: 1.9, rule: 'Ông hay ngoái lại. Vòng đỏ thì bước ra, đợi ông quay đi.', hint: 'Ông sắp ngoái lại. Bước ra ngay', caught: 'Brannoc ngoái lại. Ngươi giả vờ ngắm biển. Làm lại từ đầu.', say: [['Lá thư nằm gọn giữa hai tấm ván, chữ quay lên trên.', Bc('Bạn không nói gì với bà ấy, phải không? Cảm ơn. Không, tôi không biết tôi cảm ơn hay tôi trách bạn.')]] },
    ],
    close: [
      In('Lá thứ tư tôi viết là đừng đi chuyến này, tôi thấy sợ. Gửi xong thì tàu đã nhổ neo.'),
      In('Bốn lá đều có dấu tay người đọc. Vậy là được rồi. Quyển vở này tôi định chép công thức nấu ăn, bạn học được gì thì ghi vào.'),
    ],
    stay: [{ region: 'harbor', at: 'end', pick: 'keep', prop: 'crate', name: 'Phần cá để dành', say: ['Một xâu cá buộc sẵn, thừa đúng một con. Mẩu giấy ghi: cho ông mót ván, trả thừa tôi không nhận nữa. I.'] }, { region: 'harbor', pick: 'tell', prop: 'crate', name: 'Sạp cá dời chỗ', say: ['Sạp cá kê sát chỗ Brannoc nhặt ván. Trên thùng có hai cái cốc. Một cốc uống dở, một cốc chưa ai dám đụng.'] }],
    hush: 'Tom tóc đỏ, cười to. Mà giờ chắc cũng chẳng còn thế.',
    reward: { gold: 1400, xp: 1300, mats: { soul: 5 }, item: 3, gift: { points: 1 } },
  },
  {
    id: 'lastround', name: 'Chầu Rượu Trả Trước', giver: 'marta', region: 'harbor', after: 'sleep',
    why: 'Marta muốn đuổi đám khách chết đuối khỏi quán.',
    open: [
      Ma('Quán Neo Gãy, mời vào. Đừng ngồi ghế bọc nệm, khách tối hay ướt.'),
      Ma('Đêm nào chúng cũng tới, bốn mươi đứa, đứng đầy quán, gõ cốc xuống bàn. Nợ từ đời bà tôi còn chưa trả mà đòi uống tiếp.'),
      Ma('Đám ấy đánh đắm mất xe rượu của tôi ngoài cầu. Bạn lấy mấy thùng rượu về, rồi nói với thằng cầm đầu là quán không bán chịu.'),
    ],
    steps: [
      { do: 'use', region: 'harbor', text: 'Vớt thùng rượu ngoài cầu tàu', prop: 'crate', name: 'Thùng rượu', n: 3, ambush: { foes: ['drowned'], n: 4 }, say: [
        'Thùng còn nguyên. Có bàn tay ướt đã xếp nó ngay ngắn sát lan can.', 'Kẻ Chết Đuối quanh thùng này không uống trộm giọt nào. Chúng đứng canh.', 'Trên thùng cuối có buộc mảnh ván, chữ khắc: của quán, đừng đụng.',
      ] },
      { do: 'slay', region: 'harbor', text: 'Nói chuyện với kẻ cầm đầu', name: 'Thủy Thủ Trưởng Oswin', type: 'drowned', guards: 5, at: 'far', say: 'Chầu ấy... bọn này trả trước rồi mà.' },
      { do: 'use', region: 'harbor', text: 'Lật quyển sổ nợ cũ của quán', prop: 'ledger', name: 'Sổ nợ quán Neo Gãy', n: 1, hold: 2, say: ['Trang cuối, chữ của bà Marta: tàu nhổ neo sáng mai. Bốn mươi người trả trước một chầu, uống khi về. Nhớ rót.'] },
      { do: 'use', region: 'harbor', text: 'Rót bốn mươi cốc, mỗi lượt năm cốc', prop: 'bowls', name: 'Bàn bốn mươi cốc', verb: 'Ngừng rót', n: 1, beat: { n: 8, every: 2, spill: true, miss: 'Chưa đầy đã ngừng, hoặc tràn ra bàn. Khách gõ cốc đòi rót lại.' }, rule: 'Rượu dâng theo vòng. Gần đầy thì bấm F, để quá là tràn.', ambush: { foes: ['siren', 'hound'], n: 6 },
        cues: { 2: Ma('Mười cốc. Thằng kia, bỏ mũ ra.'), 4: Ma('Hai mươi. Đứa nào giành chỗ thì tôi đuổi thật đấy.'), 6: Ma('Ba mươi. Rót cho cả thằng đứng ngoài cửa, nó ngại.') }, say: ['Cốc thứ bốn mươi đầy tới miệng, không tràn một giọt. Không ai gõ bàn nữa.'] },
    ],
    close: [
      Ma('Hóa ra nhà tôi nợ họ. Bốn mươi cốc, tôi rót tràn, không thiếu cốc nào.'),
      Ma('Họ uống xong thì úp cốc xuống, xếp hàng ra cửa. Có thằng còn lau bàn.'),
      Ma('Còn dư một cốc. Tôi đếm mãi, bốn mươi mốt. Chắc rót nhầm. Bạn uống đi, cầm luôn cái bình, đừng trả tiền.'),
    ],
    stay: [{ region: 'harbor', prop: 'bowls', name: 'Bàn cốc úp', say: ['Bốn mươi cốc úp ngay hàng. Cốc thứ bốn mươi mốt để ngửa, rót đầy. Marta bảo đừng ai dọn.'] }],
    hush: 'Quán không bán chịu. Bạn cứ nói đúng câu ấy.',
    reward: { gold: 1300, xp: 1200, mats: { soul: 4, cloth: 14 }, item: 3, gift: { potions: 1 } },
  },
  {
    id: 'teacher', name: 'Học Trò Mùa Thứ Chín', giver: 'corvin', region: 'coral', after: 'sleep',
    why: 'Thầy Corvin muốn giữ tên cho những người đang hóa san hô.', was: [0, 1, 2],
    open: [
      Co('Đứng đợi lâu thì người ta cứng dần. Trước hết là chân, rồi tới tên. Quên tên là xong.'),
      Co('Ta dạy chữ bốn mươi năm. Ở đây ta viết tên họ lên bảng, họ nhìn thì còn nhớ. Mà phấn hết rồi.'),
      Co('San hô hát vỡ ra thì viết được. Đem về, rồi viết giúp ta. Tay ta không co lại được nữa.'),
    ],
    steps: [
      { do: 'gather', region: 'coral', text: 'Lấy phấn từ San Hô Hát', item: { id: 'chalk', name: 'Phấn San Hô', color: '#ffc0d0' }, from: 'siren', n: 5 },
      { do: 'trail', region: 'coral', text: 'Đi theo nét phấn, viết chữ đầu của từng tên', prop: 'nameplate', name: 'Tấm bảng nhỏ', verb: 'Viết', glyphs: ['H', 'B', 'N'], n: 3, keep: true, rule: 'Lấy chân làm phấn: đi đúng nét, đúng thứ tự. Lệch là chữ nhòe.', slip: 'Chữ nhòe rồi. Viết lại từ đầu nét.', ambush: { foes: ['siren', 'drowned'], n: 3 }, say: [
        'Ngươi viết: Hanna. Người đàn bà trước mặt chớp mắt. Một mảng san hô rơi khỏi má bà.',
        'Ngươi viết: Berta. Bà cụ nhìn chữ, nhìn ngươi, rồi hỏi con trai bà đã thắp đèn chưa.',
        'Thầy Corvin đứng sau lưng ngươi từ lúc nào. Ông nhìn nét chữ, không nhìn cái tên.',
      ] },
      { do: 'choose', region: 'coral', text: 'Trả lời Thầy Corvin', npc: 'corvin', lines: [
        Co('Nét móc hất lên thế này là chữ của ta. Cả đời ta chỉ có một quyển mẫu, họ chôn theo ta. Ngươi học ở đâu?'),
        Co('Mùa đông thứ chín sau dịch, có người lấy mất chỗ nằm của ta. Ông ta đọc tên ta ba lần, xin lỗi ba lần. Ta vẫn muốn hỏi: để cho ai?'),
      ], options: [
        { id: 'confess', name: 'Để cho ta, thưa thầy.', sub: 'Năm ấy ngươi tập viết.', lines: [
          Co('Vậy à.'), 'Ông xem lại ba cái tên trên bảng, lâu như chấm bài.', Co('Chữ đẹp. Hơi ẩu ở nét sổ. Ta mất chỗ nằm mà được một đứa học trò. Có thầy giáo còn lỗ hơn.'),
        ], reward: { mats: { soul: 8, sapphire2: 1 } } },
        { id: 'silent', name: 'Con học lỏm thôi, thưa thầy.', sub: 'Ông đứng đợi đã đủ khổ.', lines: [
          Co('Học lỏm mà được thế này à.'), 'Ông cầm tay ngươi, sửa lại nét sổ. Tay ông lạnh, và sửa rất nhẹ.', Co('Học trò của ta nói dối thì hay nhìn xuống chân. Không sao. Khi nào muốn nói thì nói.'),
        ], reward: { gold: 2200 } },
      ] },
      { do: 'guard', pick: 'confess', region: 'coral', text: 'Đứng lớp cho thầy đọc hết sổ tên', prop: 'ledger', name: 'Sổ gọi tên', npc: 'corvin', at: 'mid', waves: 3, foes: ['siren', 'drowned'], size: 7, hail: ['Hanna. Có mặt thì thưa.', 'Berta. Ngồi thẳng lên.', 'Im lặng. Đang gọi tên.', 'Còn một trò nữa. Trò này học muộn.'] },
      { do: 'trail', pick: 'silent', region: 'coral', text: 'Viết lại nét sổ, thầy cầm tay', prop: 'nameplate', name: 'Bảng của thầy Corvin', verb: 'Viết', glyphs: ['C'], n: 1, at: 'mid', width: 1, rule: 'Thầy cầm tay nên nét phải khít hơn. Đi chậm thôi.', slip: 'Thầy lắc đầu, xóa đi. Viết lại từ đầu nét.', say: [['Chữ C đầu tên thầy. Nét sổ lần này đứng thẳng.', Co('Đấy. Ẩu một nét thì cả đời người ta đọc nhầm.')]] },
    ],
    close: [
      Co('Mười mấy người đọc lại được tên mình rồi. Có người còn cãi ta viết sai dấu. Tốt. Cãi được là còn mềm.'),
      Co('Quyển mẫu thì ngươi cứ giữ. Trang cuối còn trống. Tự viết tên mình vào đó, nắn nót vào.'),
    ],
    stay: [{ region: 'coral', npc: 'hanna' }, { region: 'coral', npc: 'berta' }, { region: 'coral', pick: 'confess', prop: 'nameplate', name: 'Bảng điểm của lớp', say: ['Tên ngươi ở dòng cuối, chữ của thầy. Bên cạnh ghi: học muộn, có mặt. Dưới nữa: chỗ nằm, coi như học phí.'] }, { region: 'coral', pick: 'silent', prop: 'ledger', name: 'Quyển tập để ngỏ', say: ['Thầy để sẵn một trang trắng và mẩu phấn. Lề trang có dòng nhỏ: khi nào muốn nói thì viết vào đây.'] }],
    hush: 'Viết ngay hàng. Người ta đọc tên mình lần cuối thì đừng để chữ xiêu.',
    reward: { gold: 1800, xp: 1700, mats: { soul: 8, emerald2: 1 }, item: 3, gift: { points: 1, life: 30 } },
  },
  {
    id: 'nobody', name: 'Chín Người Đứng Gặt', giver: 'hobb', region: 'mill', after: null,
    why: 'Hobb bảo có bù nhìn đêm đêm bỏ cọc đi phá lúa.', was: [0, 1, 1, 2],
    open: [
      Hb('Đồi này tôi trông một mình. Cối vẫn quay đấy, bạn nghe không. Bột dưới thành ăn là bột nhà tôi.'),
      Hb('Mà lạ. Lúa chín, tối tôi đi ngủ, sáng ra thấy có người gặt dở một luống. Tôi ngờ mấy con bù nhìn.'),
      Hb('Bạn ra xem chúng nó giúp tôi. Có chín con. Đừng gỡ áo chúng xuống.'),
    ],
    steps: [
      { do: 'use', region: 'mill', text: 'Xem kỹ mấy con bù nhìn của Hobb', prop: 'scare', name: 'Bù nhìn mặc áo thợ', n: 3, hold: 2, ambush: { foes: ['ghoul', 'hound'], n: 6 }, say: [
        'Áo thợ gặt, vá vai ba lần, đường kim nhỏ. Trong cổ áo thêu một cái tên: Lysa.',
        'Túi áo còn nửa củ hành và một que gỗ khắc mười hai vạch. Bù nhìn thì tính công làm gì?',
        'Cả chín con đều quay mặt về phía tường thành. Quạ đậu kín vai, chẳng con nào sợ.',
      ] },
      { do: 'use', still: true, region: 'mill', text: 'Gõ kẻng báo bữa, đứng im như bù nhìn', prop: 'bell', name: 'Kẻng gọi thợ', verb: 'Gõ kẻng', n: 1, hold: 9, rule: 'Đứng im như bù nhìn: đừng bước, đừng đánh. Họ đi quanh nhìn mặt ngươi thôi.', caught: 'Ngươi nhúc nhích, họ nhận ra người sống. Dẹp đi rồi gõ lại.', ambush: { foes: ['ghoul', 'ghoul', 'archer'], n: 9 }, say: ['Chín cái bóng dừng lại trước mặt ngươi, nghiêng đầu, rồi thôi nhìn. Họ dựng liềm vào vách, để lại trên đất một nắm que tính công.'] },
      { do: 'choose', region: 'mill', text: 'Đem que tính công về cho Hobb', npc: 'hobb', lines: [
        'Nghe kẻng, họ bỏ liềm đi về, xếp hàng trước kho, chìa tay ra. Có người còn phủi áo trước khi vào.',
        Hb('Mùa dịch, chín người ấy ho. Tôi cho nằm riêng ngoài kho thóc. Sáng ra tôi mở cửa, không ai ngồi dậy.'),
        Hb('Trên thành đêm ngày trông ra đây. Mất người gặt là mất bánh, họ sẽ giẫm nhau mà chết. Nên tôi mắc áo lên cọc cho đủ chín người đứng.'),
        Hb('Còn cối thì có gì mà xay. Lúa này ăn vào là ốm. Tôi thả cho nó quay không, để dưới ấy nghe tiếng mà ngủ.'),
      ], options: [
        { id: 'down', name: 'Hạ áo xuống, chôn cho họ.', sub: 'Dưới thành rồi cũng phải biết.', lines: [Hb('Vậy từ mai trên tường nhìn ra sẽ thấy đồi trống. Bạn hạ áo xuống giúp, tôi đi đóng bia.')], reward: { mats: { soul: 4 } } },
        { id: 'stand', name: 'Cứ để họ đứng.', sub: 'Người dưới thành còn cần ngủ.', lines: [
          Hb('Ừ. Để tôi vá lại mấy cái áo. Sắp gió rồi. Bạn chạy ra giữ cọc hộ, tôi già rồi.'),
        ], reward: { gold: 320 } },
      ] },
      { do: 'bear', load: 9, pick: 'down', region: 'mill', text: 'Ôm chín cái áo về chỗ chôn', prop: 'sack', name: 'Áo thợ gặt', verb: 'Ôm áo', path: ['mid', 'start'], n: 2, rule: 'Chín cái áo, chín người. Mỗi đòn trúng là rơi mất một cái.', spill: 'Rơi mất một cái áo. Còn {n} cái.', gone: 'Rơi hết áo rồi. Quay lại nhặt cho đủ chín.', ambush: { foes: ['ghoul', 'hound'], n: 4 }, say: [
        'Áo nhẹ hơn ngươi tưởng. Trong một ống tay còn hạt lúa.', 'Hobb gấp vuông từng cái, để lên trên cùng cái que tính công. Tới áo Lysa thì ông ngồi xuống.',
      ] },
      { do: 'use', pick: 'stand', region: 'mill', text: 'Giữ ba cọc cùng đứng trong gió', prop: 'scare', name: 'Bù nhìn sắp đổ', verb: 'Dựng cọc', n: 3, hold: 1.4, last: 15, tight: 5, rule: 'Gió giật là cọc nghiêng. Ba con phải cùng đứng một lúc.', loose: 'Gió quật ngã một con rồi. Chạy lại dựng lên!', ambush: { foes: ['hound', 'ghoul'], n: 2 }, say: [
        'Con thứ nhất đứng lại được. Vành nón gõ vào vai ngươi, như cảm ơn.', 'Con thứ hai. Từ tường thành, có người giơ đèn lên nhìn.', 'Hobb xỏ kim ngay giữa gió, tay run mà mũi chỉ vẫn thẳng. Đường kim nhỏ, giống hệt đường vá trên vai áo Lysa.',
      ] },
    ],
    close: [
      Hb('Bột dưới thành là bột mấy xe phía nam chở lên. Tôi sang bao, đóng dấu nhà tôi. Bà hàng bánh biết. Bà ấy chưa hỏi bao giờ.'),
      Hb('Tiền công chín người, tôi để trong lu hai mươi lăm năm, đủ từng vạch. Không ai tới lấy.'),
      Hb('Bữa trưa họ hay chừa cho tôi một phần. Đây, cách nấu của Lysa. Bạn ăn cho chắc bụng.'),
    ],
    stay: [
      { region: 'mill', pick: 'down', on: 0, prop: 'grave', name: 'Mộ thợ gặt', say: [
        'Lysa. Dưới tên khắc mười hai vạch, vạch nào cũng đã gạch ngang: trả đủ.',
        'Không rõ tên, chỉ nhớ hay hát lúc bó lúa. Chín vạch, trả đủ.',
        'Mộ quay đầu về phía thành. Có người đã đem lên đây một ổ bánh, còn ấm.',
      ] },
      { region: 'mill', pick: 'stand', on: 0, prop: 'scare', name: 'Bù nhìn áo mới vá', say: [
        'Áo vá thêm một miếng ở khuỷu. Trong túi có củ hành mới.',
        'Con này được thay nón. Que tính công thêm một vạch, ghi ngày hôm qua.',
        'Từ đây trông thấy đèn trên tường thành. Có người trên ấy giơ tay chào. Áo rơm phất phơ, như chào lại.',
      ] },
    ],
    hush: 'Xem thì xem cho kỹ, đừng gỡ áo. Tối họ làm, tôi không ra.',
    reward: { gold: 240, xp: 220, mats: { cloth: 6 }, item: 2, gift: { life: 20 } },
  },
];
