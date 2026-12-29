// Việc phụ viết tay. Dạng của việc và của bước: docs/superpowers/specs/2026-12-29-hoi-hai-design.md.
// Quà vĩnh viễn chỉ nằm ở `reward.gift`, không nằm ở lựa chọn, để chọn ngả nào cũng không hụt. Phần trăm ghi bằng số lẻ (0.06 là 6%).

/**
 * Người đứng ngoài bãi. `region: null`: chỉ hiện ra ở bước nào gọi tới tên. `after`: chương phải khép xong mới thấy người này.
 * `idle`: câu bâng quơ khi việc của người này đã xong, hoặc vốn không có việc. Việc còn khóa thì đừng dùng, nó nói hớ mất.
 */
export const SETTLERS = {
  wend: { name: 'Wend', title: 'Người Bán Nến', region: 'wild', at: 'near', wear: { cloth: 0x5a4a5e, trim: 0xc9b27a, head: 'hood', girth: 0.95, prop: 'lantern' }, idle: 'Đêm nay tôi chỉ thắp một ngọn, trong nhà.' },
  pell: { name: 'Pell', title: 'Người Bán Đồ Cũ', region: 'wild', at: 'mid', wear: { cloth: 0x6d5a34, trim: 0x8a3f2a, head: 'cap', beard: 0.06, pack: true, girth: 1.1, prop: 'cane' }, idle: 'Hàng tốt, người dùng trước không phàn nàn gì.' },
  ansel: { name: 'Ansel', title: 'Người Giữ Đồ Lễ', region: 'swamp', at: 'near', wear: { cloth: 0x3f4a3a, trim: 0x9a9070, head: 'bun', old: true, girth: 0.9, prop: 'basket' }, idle: 'Tôi vẫn nấu mười lăm suất. Quen tay rồi.' },
  mosk: { name: 'Mosk', title: 'Người Đánh Lươn', region: 'swamp', at: 'mid', wear: { cloth: 0x37504a, trim: 0x5e4a30, head: 'hat', beard: 0.1, girth: 1.15, prop: 'pole' }, idle: 'Đi theo cọc của tôi là khỏi lạc.' },
  hale: { name: 'Hale', title: 'Thợ Khắc Khuôn', region: 'ash', at: 'near', wear: { cloth: 0x4a3a34, trim: 0xb0622e, head: 'cap', beard: 0.08, old: true, prop: 'cane' }, idle: 'Giờ tôi khắc bia mộ. Khắc xong là đọc lại ba lần.' },
  nila: { name: 'Nila', title: 'Người Gánh Nước', region: 'ash', at: 'mid', wear: { cloth: 0x7a5a48, trim: 0x4f6a72, head: 'bun', old: true, girth: 1.05, prop: 'pole' }, idle: 'Gánh có một thùng, vai cứ lệch. Rồi cũng quen.' },
  odo: { name: 'Odo', title: 'Em Trai Của Nila', region: null, wear: { cloth: 0x6a6258, trim: 0x8a7a50, head: 'cap', beard: 0.12, old: true } },
  veil: { name: 'Sơ Áo Xám', title: 'Người Tìm Bạn', region: 'abbey', at: 'near', wear: { cloth: 0x6f7078, trim: 0x3a3a42, head: 'hood', old: true, girth: 0.9 }, idle: 'Hôm nay có gió mà không nghe chuông. Lần đầu đấy.' },
  tobin: { name: 'Tobin', title: 'Người Chép Kinh', region: 'abbey', at: 'mid', wear: { cloth: 0x4a3f34, trim: 0xd0c09a, head: 'bun', beard: 0.05, girth: 0.95, prop: 'basket' }, idle: 'Hết mực thì tôi viết bằng than. Tên người thì không được viết tắt.' },
  ragn: { name: 'Ragn', title: 'Người Dẫn Đường', region: 'frost', at: 'near', wear: { cloth: 0x5c6f80, trim: 0xd8d2c4, head: 'hood', beard: 0.16, pack: true, girth: 1.25, prop: 'cane' }, idle: 'Giờ tôi buộc dây vào cả hai đầu, rồi mới dắt người đi.' },
  wulf: { name: 'Wulf', title: 'Lính Gác Đèo', region: 'frost', at: 'mid', wear: { cloth: 0x3c4658, trim: 0x9a8a5c, head: 'cap', beard: 0.18, old: true, girth: 1.1, prop: 'pole' }, idle: 'Đèo thông. Không có gì để báo.' },
  orsel: { name: 'Orsel', title: 'Người Giữ Đèn', region: 'salt', at: 'end', wear: { cloth: 0x3e5262, trim: 0xd8c48a, head: 'hood', beard: 0.16, old: true, prop: 'lantern' }, idle: 'Đèn sáng thì mắt ta mờ cũng được.' },
  bram: { name: 'Bram', title: 'Người Mất Thuyền', region: 'salt', at: 'mid', wear: { cloth: 0x7a6e58, trim: 0x3f6470, head: 'hat', beard: 0.12, old: true, girth: 1.05, prop: 'cane' }, idle: 'Thuyền trên cạn thì cũng phải trét lại mỗi năm.' },
  brannoc: { name: 'Brannoc', title: 'Người Mót Đồ Trôi', region: 'harbor', at: 'near', wear: { cloth: 0x2f4654, trim: 0x8a6a42, head: 'cap', beard: 0.1, pack: true, girth: 1.12, prop: 'pole' }, idle: 'Ván sồi thì để riêng. Còn lại đem đốt.' },
  ines: { name: 'Ines', title: 'Người Đợi Tàu', region: 'harbor', at: 'mid', wear: { cloth: 0x6a3f4a, trim: 0xc8b48a, head: 'bun', girth: 0.95, prop: 'basket' }, idle: 'Tôi dọn sạp cá ra đầu cầu rồi. Chỗ ấy nhìn được cả hai phía.' },
  marta: { name: 'Marta', title: 'Chủ Quán Neo Gãy', region: 'harbor', at: 'far', wear: { cloth: 0x5e3a2a, trim: 0xd0a860, head: 'bun', girth: 1.3, prop: 'basket' }, idle: 'Quán mở. Khách nhỏ nước thì ngồi ghế gỗ.' },
  man: { name: 'Mận', title: 'Đứa Bé Một Chiếc Giày', region: 'coral', at: 'near', wear: { cloth: 0x8a4a5a, trim: 0xd8c8a0, head: 'bun', girth: 0.6 }, idle: 'Tớ đếm được tới hai mươi. Sau hai mươi là nhiều.' },
  corvin: { name: 'Thầy Corvin', title: 'Người Dạy Chữ', region: 'coral', at: 'mid', wear: { cloth: 0x4a4a5e, trim: 0xe0a0a0, head: 'hat', beard: 0.14, old: true, prop: 'cane' }, idle: 'Đứng thẳng. Đứng đợi cũng phải đứng thẳng.' },
  tilda: { name: 'Tilda', title: 'Người Từ Trong Lồng', region: 'town', at: 'mid', after: 'kiln', wear: { cloth: 0x7a7066, trim: 0x5a3a2e, head: 'bun', girth: 0.9 }, idle: 'Đêm tôi ngủ ngồi. Nằm xuống thì cứ tưởng sắp có người bế.' },
  ferryman: { name: 'Người Lái Đò', title: 'Người Đếm', region: null, wear: { cloth: 0x1e2430, trim: 0x6a7484, head: 'hood', old: true, girth: 1.1, prop: 'pole' } },
  malgrath: { name: 'Malgrath', title: 'Người Gác Mộ', region: null, wear: { cloth: 0x3a342e, trim: 0x6a5a40, beard: 0.1, old: true, prop: 'lantern' } },
};
for (const id in SETTLERS) SETTLERS[id].id = id;

const say = (id) => (text) => [id, text];
const [We, Pe, An, Mo, Ha, Ni, Od, Ve, To, Ra, Wu, Br, In, Bc, Ma, Co] = ['wend', 'pell', 'ansel', 'mosk', 'hale', 'nila', 'odo', 'veil', 'tobin', 'ragn', 'wulf', 'bram', 'ines', 'brannoc', 'marta', 'corvin'].map(say);
const G = say('smith');

/** `after`: chương phải khép trước, để không việc nào nói ra chuyện mà truyện chính chưa kể. */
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
      { do: 'use', region: 'wild', text: 'Treo đèn vào cọc của Wend', prop: 'lantern', name: 'Cọc treo đèn', n: 3, keep: true, say: [
        'Ngọn thứ nhất. Quanh cọc có dấu giày của một người, đi vòng vòng.', 'Ngọn thứ hai. Dấu giày theo tới đây. Cọc này xa nhà hơn cọc trước.', 'Ngọn thứ ba, tít cuối đường. Có người đã đứng sẵn dưới cọc, ngửa mặt, đợi ngươi thắp.',
      ] },
      { do: 'slay', region: 'wild', text: 'Hạ người đứng dưới ngọn đèn cuối', name: 'Người Đốn Củi', type: 'ghoul', guards: 4, at: 'far', say: 'Đèn nhà mình đây mà. Sao em treo xa thế?' },
    ],
    close: [
      We('Bạn gặp anh ấy rồi. Vậy là tôi khỏi phải nói dối nữa.'),
      We('Anh ấy chết bốn hôm rồi, cây đổ. Tối đến anh ấy vẫn về, đứng ngoài cửa bảo tối quá. Mỗi đêm tôi treo đèn xa thêm một đoạn, cho anh ấy đi theo.'),
      We('Tôi không dám để anh ấy đứng một mình trong tối. Tôi cũng không dám mở cửa. Anh ấy có nói gì không?'),
      We('Thôi, đừng kể. Cái còi này anh ấy đẽo cho tôi, phòng khi lạc. Bạn cầm đi. Bạn hay đi xa.'),
    ],
    hush: 'Treo chưa? Trời sắp tối rồi. Anh ấy đúng giờ lắm.',
    reward: { gold: 120, xp: 90, mats: { bone: 5 }, item: 1, gift: { points: 1 } },
  },
  {
    id: 'rings', name: 'Túi Nhẫn Của Pell', giver: 'pell', region: 'wild', after: null,
    why: 'Pell bị chó xương tha mất túi hàng.',
    open: [
      Pe('Bạn ơi, khách ơi. Có con chó xương tha mất túi hàng của tôi. Cả gia tài đấy.'),
      Pe('Đồ gia truyền thôi. Bà tôi để lại. Bà tôi có nhiều ngón tay lắm.'),
      Pe('Lấy về đây, tôi chia phần. À, đừng mở ra xem. Bụi.'),
    ],
    steps: [
      { do: 'slay', region: 'wild', text: 'Hạ con chó tha túi', name: 'Con Vện Tha Đồ', type: 'hound', guards: 5, at: 'mid' },
      { do: 'use', region: 'wild', text: 'Tìm ba nấm mồ có tên trên nhẫn', prop: 'openGrave', name: 'Nấm mồ bị đào', n: 3, ambush: { foes: ['ghoul'], n: 4 }, say: [
        'Trong túi toàn nhẫn, chiếc nào cũng buộc mẩu giấy ghi tên. Tên đầu tiên nằm ở đây. Nắp hòm bị cạy vội, gãy cả đinh.',
        'Hòm này trống. Pell cạy vào thì đã trống sẵn. Có người lấy xác đi từ lâu, rồi đóng nắp lại, đinh nào cũng ngay hàng.',
        'Hòm thứ ba cũng trống, cũng đinh ngay hàng. Huyệt này được lấp phẳng tới mức cỏ mọc lại đều.',
      ] },
      { do: 'choose', region: 'wild', text: 'Quyết định túi nhẫn về tay ai', npc: 'pell', lines: [
        Pe('Bạn mở ra xem rồi. Ừ thì tôi đào. Người chết đeo nhẫn làm gì.'),
        Pe('Tôi đổi mỗi chiếc lấy một bao bột. Có bảy đứa trẻ mất cha mẹ đang ăn chỗ bột ấy. Không tin thì hỏi trong chợ.'),
      ], options: [
        { id: 'give', name: 'Trả túi cho Pell.', sub: 'Người sống cần ăn.', lines: [Pe('Bảy đứa thật đấy nhé. Tôi có nói dối thì cũng không nói dối số.'), 'Về sau ngươi thấy bảy đứa trẻ ngồi ăn trước cửa chợ. Một đứa đeo nhẫn, rộng quá, phải quấn chỉ.'], reward: { gold: 160 } },
        { id: 'bury', name: 'Đem nhẫn về mộ.', sub: 'Tên ai trả người ấy.', lines: [Pe('Trả cho ai? Hòm trống mà. Bạn chôn nhẫn cho cái hòm à?'), 'Ngươi thả từng chiếc xuống. Trong hòm thứ ba có sẵn một món đồ gói vải, đề: cho người còn nhớ.'], reward: { item: 2 } },
      ] },
    ],
    close: [
      Pe('Mà này. Tôi cạy sáu cái hòm, bốn cái trống không. Có người đào trước tôi. Đào xong còn lấp lại, phẳng phiu.'),
      Pe('Tôi ăn trộm mười năm, chưa thấy thằng trộm nào lịch sự thế. Tôi sợ đấy. Ngồi xuống ăn bát cháo đã.'),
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
    steps: [
      { do: 'reach', region: 'sunken', text: 'Xuống Nhà Thờ Chìm', at: 'mid', say: 'Nến cắm thành hàng trên mặt nước, cháy đều. Hàng nào cũng thấp, vừa tầm với của trẻ con.' },
      { do: 'use', region: 'sunken', text: 'Tìm trong gian bên của nhà thờ', prop: 'bunk', name: 'Giường nhỏ', n: 3, hold: 2, ambush: { foes: ['ghoul', 'wraith'], n: 6 }, say: [
        'Mười bốn cái giường kê sát nhau. Trên tường có chữ than, tay người lớn: ai hỏi thì bảo ở đây không có trẻ con ốm.',
        'Dưới cửa sổ có cái giỏ mây buộc dây, thả từ ngoài vào. Đáy giỏ còn mẩu giấy: mai tôi lại đem cơm. Ansel.',
        'Nửa ổ bánh cắt mười lăm miếng, đều tăm tắp. Mười bốn miếng đã ăn. Miếng cuối gói trong khăn sạch, đề: phần chú Ansel.',
      ] },
      { do: 'clear', region: 'sunken', text: 'Dọn sạch Nhà Thờ Chìm' },
    ],
    close: [
      An('Không có cái chén nào cả. Bạn biết rồi mà.'),
      An('Mười bốn đứa ốm. Chúng tôi giấu ở đấy, không thì người ta đem thả xuống đầm. Tối nào tôi cũng đưa cơm.'),
      An('Rồi một hôm tôi ho. Tôi sợ, tôi nằm nhà ba ngày. Hóa ra chỉ là cảm. Nước dâng ngày thứ hai.'),
      An('Tôi chỉ muốn biết hôm ấy chúng nó có đói không.'),
      'Ngươi đưa ông gói khăn. Ông mở ra, đứng ăn hết phần của mình, không để rơi một vụn.',
    ],
    hush: 'Cái chén ở bàn thờ. Bạn không vào gian bên đấy chứ?',
    reward: { gold: 280, xp: 240, mats: { soul: 2, emerald1: 1 }, item: 2, gift: { points: 1 } },
  },
  {
    id: 'stakes', name: 'Ba Mươi Cây Cọc', giver: 'mosk', region: 'swamp', after: null,
    why: 'Mosk kể có ma trơi dụ người đi lạc xuống bùn.',
    open: [
      Mo('Đầm này có con ma cầm đèn. Ai theo nó là mất tích. Năm nay mười một người rồi.'),
      Mo('Tôi cắm ba mươi cây cọc chỉ lối, vậy mà vẫn có người bỏ cọc đi theo đèn.'),
      Mo('Lần theo dấu chân họ mà xem. Rồi đuổi con ma ấy đi giúp tôi, tôi còn phải làm ăn.'),
    ],
    steps: [
      { do: 'use', region: 'swamp', text: 'Lần theo dấu chân người mất tích', prop: 'footprint', name: 'Dấu chân trong bùn', n: 3, say: [
        'Dấu chân chạy dọc hàng cọc của Mosk, thẳng ra chỗ bùn sâu nhất. Tới cây cọc cuối thì hết.',
        'Một dấu chân khác, bỏ hàng cọc, rẽ theo vệt sáp nến. Dấu này không hết. Nó lên tới đất cứng.',
        'Lại một người theo vệt nến. Lại lên tới đất cứng. Người ấy có quay lại, để buộc dải vải đánh dấu.',
      ] },
      { do: 'gather', region: 'swamp', text: 'Nhổ cọc lũ xác vác theo, xem kỹ', item: { id: 'stake', name: 'Cọc Của Mosk', color: '#c8a878' }, from: 'ghoul', n: 4 },
      { do: 'choose', region: 'swamp', text: 'Nói chuyện phải trái với Mosk', npc: 'mosk', lines: [
        'Chân cọc nào cũng có hai vết đất. Cọc đã bị nhổ lên, cắm sang chỗ khác.',
        Mo('Xe chìm thì hàng nổi. Tôi chỉ vớt. Tôi có đẩy ai xuống đâu.'),
        Mo('Bạn đuổi tôi thì ai đánh lươn cho phố nam? Hỏi xem mùa này phố nam ăn gì, ngoài lươn của tôi.'),
      ], options: [
        { id: 'exile', name: 'Đuổi Mosk khỏi đầm.', sub: 'Mười một người là đủ.', lines: [Mo('Được. Bạn tự nói với phố nam nhé.'), 'Từ hôm ấy đầm không mất thêm ai. Chợ phố nam bốn hôm liền không nhóm bếp.'], reward: { mats: { soul: 4 } } },
        { id: 'stay', name: 'Bắt Mosk cắm lại cọc.', sub: 'Phố nam còn phải ăn.', lines: [Mo('Cắm lại, cắm lại. Bạn đứng đấy mà đếm.'), 'Ngươi đếm đủ ba mươi. Hôm sau đi qua, ngươi đếm lại. Hai mươi chín.'], reward: { gold: 320 } },
      ] },
    ],
    close: [
      Mo('Còn cái đèn thì đừng hỏi tôi, tôi không biết của ai. Tôi thấy có một lần. Người cầm nó lội bùn tới ngực, giơ đèn cao hơn đầu.'),
      Mo('Bà ấy hỏi vọng sang: có mấy đứa? Tôi chạy. Lọ này bà ấy treo trên cọc nhà tôi. Bạn uống đi, tôi không dám.'),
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
      { do: 'slay', region: 'foundry', text: 'Hạ người đốc công ca đêm', name: 'Đốc Công Brask', type: 'brute', guards: 6, at: 'mid', say: 'Chưa tới... giờ đổi ca.' },
      { do: 'guard', region: 'foundry', text: 'Giữ lò cho tới khi khuôn chảy hết', prop: 'crate', name: 'Khuôn thứ hai', waves: 3, foes: ['ghoul', 'brute'], size: 7 },
    ],
    close: [
      Ha('Bạn thấy dòng ở mép khuôn rồi.'),
      Ha('Tôi nghĩ ra câu ấy trước khi đổ mẻ đầu. Tôi cào lên đó, định chờ ông ấy nhìn thấy. Ông ấy mà hỏi thì tôi sẽ nói.'),
      Ha('Ông ấy không nhìn thấy. Tôi cũng không nói. Tới hôm nó ra đường bế người, tôi vẫn còn nghĩ là để mai.'),
      Ha('Tấm này tôi rèn từ chỗ khuôn chảy ra. Trong lòng có khắc một chữ thôi: hỏi.'),
    ],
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
    hush: 'Bạn nhớ đỡ dưới nách. Nó hay ngượng.',
    reward: { gold: 380, xp: 360, mats: { bone: 12 }, item: 2, gift: { potions: 1 } },
  },
  {
    id: 'emptyslot', name: 'Ngăn Để Trống', giver: 'veil', region: 'abbey', after: 'bells',
    why: 'Sơ Áo Xám tìm hài cốt của một người bạn tên Agna.',
    open: [
      Ve('Dưới này là hầm cốt. Các sơ chết đi thì xương được xếp vào ngăn, theo vần, có bảng tên.'),
      Ve('Tôi tìm một người bạn. Sơ Agna. Người kéo chuông. Tôi muốn biết sơ ấy có được nằm đúng ngăn không.'),
      Ve('Tay tôi yếu, không mở nổi cửa hầm. Bạn xuống xem giúp. Xem thôi, đừng đọc kinh.'),
    ],
    steps: [
      { do: 'use', region: 'ossuary', text: 'Tìm ngăn của sơ Agna', prop: 'nameplate', name: 'Bảng tên trên ngăn', n: 3, ambush: { foes: ['cultist', 'archer'], n: 6 }, say: [
        'Abela. Xương nhỏ, răng cửa sứt. Có người đặt bên cạnh một cái lược.',
        'Adria. Đủ xương, trừ ngón áp út. Bảng tên lau sạch.',
        'Agna. Ngăn trống. Trong ngăn không có bụi, chỉ có một đoạn dây chuông cũ, nâu sẫm ở chỗ tay cầm.',
      ] },
      { do: 'slay', region: 'ossuary', text: 'Hạ kẻ đi tìm người lấp ngăn trống', name: 'Sơ Thủ Cốt Oda', type: 'wraith', guards: 6, at: 'mid', say: 'Thiếu một sơ. Đêm nào điểm danh cũng thiếu một sơ.' },
      { do: 'choose', region: 'abbey', text: 'Về nói với Sơ Áo Xám', npc: 'veil', lines: [
        'Ngươi kể về ngăn trống và đoạn dây. Bà rút hai bàn tay vào ống áo, nhưng ngươi đã thấy: hai vệt sẹo ngang lòng bàn tay.',
        Ve('Viện trưởng bảo kéo to lên. Tôi kéo từ canh hai tới sáng. Tôi biết là đang át tiếng gì. Sáng ra tôi bỏ trốn.'),
        Ve('Agna mà có xương trong ngăn thì chuyện ấy xong rồi. Bạn cứ bảo đã thấy xương đi.'),
      ], options: [
        { id: 'dead', name: 'Agna nằm đúng ngăn.', sub: 'Cho bà được chết.', lines: ['Ngươi treo tấm bảng tên lại trước ngăn, đặt đoạn dây vào trong.', Ve('Vậy là sơ ấy nghỉ rồi. Tôi đi đây. Tôi chưa nghĩ ra tên mới.')], reward: { mats: { soul: 5, onyx1: 1 } } },
        { id: 'alive', name: 'Ngăn ấy vẫn trống.', sub: 'Bà còn sống thì còn phải nhớ.', lines: [Ve('Ừ. Tôi cũng sợ bạn sẽ nói thế.'), 'Bà gỡ tấm bảng tên, đeo vào cổ, chữ quay ra ngoài.'], reward: { item: 3 } },
      ] },
    ],
    close: [
      Ve('Cái chuông nhỏ đêm ấy, giờ có gió tôi vẫn nghe. Tôi đếm được bảy mươi tư tiếng rồi mới bắt đầu kéo. Tôi đã đợi nó tự thôi.'),
      Ve('Kinh thì tôi quên cả. Chỉ còn nhớ cách nắm dây. Để tôi chỉ cho: nắm lỏng thôi, để nó kéo mình.'),
    ],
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
      { do: 'guard', region: 'abbey', text: 'Đứng canh cho Tobin đọc tên', prop: 'altar', name: 'Bàn thờ ngoài trời', waves: 3, foes: ['ghoul', 'wraith', 'archer'], size: 7 },
    ],
    close: [
      To('Tay tôi gạch. Viện trưởng bảo sổ phải gọn, trên thành hỏi thì đưa ra ít tên thôi. Tôi có cái thước, nên bà giao cho tôi.'),
      To('Tôi gạch rất thẳng. Hồi ấy tôi còn hãnh diện vì gạch thẳng.'),
      To('Vừa rồi tôi đọc tên nào thì có kẻ dừng tay lại tên ấy, bạn có thấy không? Họ đến nghe gọi tên thôi. Lẽ ra tôi phải đọc to hơn.'),
    ],
    hush: 'Năm trang. Trang nào cũng có vết gạch, thẳng lắm. À, tôi đoán thế.',
    reward: { gold: 480, xp: 460, mats: { cloth: 12, sapphire1: 1 }, item: 2, gift: { energy: 20 } },
  },
  {
    id: 'rope', name: 'Người Đi Cuối Dây', giver: 'ragn', region: 'frost', after: null,
    why: 'Ragn muốn đem thẻ bài của đoàn về cho gia đình họ.',
    open: [
      Ra('Tôi dẫn đoàn qua đèo, mười người, một sợi dây. Bão tới. Còn mình tôi xuống được.'),
      Ra('Dây đứt. Băng cứa thì dây nào chẳng đứt. Tôi kể với nhà họ như thế, ai cũng bảo không phải lỗi tôi.'),
      Ra('Họ vẫn đi quanh đây, đeo thẻ bài. Bạn lấy thẻ về giúp tôi. Nếu gặp Hild trong hang thì thôi, để cô ấy yên.'),
    ],
    steps: [
      { do: 'gather', region: 'frost', text: 'Lấy thẻ bài của đoàn Ragn', item: { id: 'ragntag', name: 'Thẻ Bài Đoàn Ragn', color: '#bfe0f0' }, from: 'revenant', n: 4 },
      { do: 'use', region: 'icehall', text: 'Xem dấu vết của đoàn trong hang', prop: 'wreckage', name: 'Đồ đạc đóng băng', n: 3, ambush: { foes: ['shard', 'revenant'], n: 6 }, say: [
        'Chín cái ba lô xếp tròn quanh một đống lửa tắt. Họ có vào được đây. Họ đã đợi.',
        'Trên vách băng, chữ khắc bằng mũi dao: Ragn, bọn tôi ở trong này, ấm hơn ngoài đó.',
        'Đầu sợi dây nằm trong băng. Vết đứt phẳng, gọn, một nhát.',
      ] },
      { do: 'slay', region: 'icehall', text: 'Gặp người đi cuối dây', name: 'Hild, Người Đi Cuối', type: 'revenant', guards: 5, at: 'far', say: 'Dây nhẹ bỗng. Tôi cứ tưởng anh tới nơi rồi.' },
    ],
    close: [
      Ra('Cô ấy nói gì?'),
      Ra('Tôi cắt. Chín người phía sau trượt xuống vực, dây kéo tôi theo. Tôi nghĩ họ chết cả rồi. Tôi cắt, rồi tôi xuống núi.'),
      Ra('Họ leo lên được à. Họ còn đợi tôi à.'),
      Ra('Áo lót lông này Hild may, cho người đi đầu. Đi đầu thì gió nhiều nhất. Tôi mặc không được nữa.'),
    ],
    hush: 'Băng cứa đấy. Bạn xem đầu dây làm gì.',
    reward: { gold: 700, xp: 650, mats: { cloth: 14, soul: 3 }, item: 2, gift: { life: 20 } },
  },
  {
    id: 'relief', name: 'Đổi Gác', giver: 'wulf', region: 'frost', after: null,
    why: 'Wulf gác đèo từ mùa dịch, chưa ai lên thay.',
    open: [
      Wu('Dừng lại. Ai qua đèo? Người sống à. Vậy thì qua.'),
      Wu('Ta gác ở đây từ mùa dịch. Lệnh là giữ tới khi có người lên đổi. Chưa ai lên.'),
      Wu('Luật là thắp ba đống lửa hiệu thì dưới kia phải cho người lên. Củi ta có, chân ta thì không. Thắp giúp ta.'),
    ],
    steps: [
      { do: 'use', region: 'frost', text: 'Thắp lửa hiệu trên đèo', prop: 'beacon', name: 'Đống lửa hiệu', n: 3, hold: 3, keep: true, ambush: { foes: ['shard', 'archer'], n: 7 }, say: [
        'Củi xếp gọn, che tuyết cẩn thận. Củi chuẩn bị cho hai mươi lăm mùa đông.', 'Khói lên thẳng. Dưới thung lũng không có gì động đậy.', 'Ngọn thứ ba bén. Từ dưới đèo, có tiếng một người bước đều, giáp kêu lách cách.',
      ] },
      { do: 'slay', region: 'frost', text: 'Chặn kẻ đang leo lên đèo', name: 'Kẻ Leo Đèo', type: 'knight', guards: 4, at: 'mid', say: 'Tổ hai, lên đổi gác. Đường kẹt tuyết. Xin lỗi, tôi tới trễ.' },
      { do: 'choose', region: 'frost', text: 'Báo lại với Wulf', npc: 'wulf', lines: [
        Wu('Lửa cháy đẹp lắm. Ta đứng đây ta thấy. Có ai lên không?'),
        'Trong tay ngươi là tấm lệnh đổi gác, cứng đơ vì lạnh. Người mang nó chết trên đường, từ hai mươi lăm năm trước.',
      ], options: [
        { id: 'came', name: 'Có. Người đổi gác tới rồi.', sub: 'Đưa ông tấm lệnh.', lines: [Wu('Ta biết mà. Dưới kia họ không quên đâu.'), 'Ông đọc tấm lệnh hai lần, chào một cái về phía không có ai, rồi ngồi xuống tháo giày.'], reward: { gold: 700 } },
        { id: 'none', name: 'Không có ai lên cả.', sub: 'Giấu tấm lệnh đi.', lines: [Wu('Vậy ca này vẫn của ta. Tốt. Ta cũng chưa biết về đâu.'), 'Ông đứng thẳng lại. Đằng sau ông, ngươi thêm củi vào đống lửa.'], reward: { item: 3 } },
      ] },
    ],
    close: [
      Wu('Đứng lâu thì học được một thứ: đừng nhìn cái đang động. Nhìn cái đáng lẽ phải động mà lại không.'),
      Wu('Mắt ngươi còn tốt. Tập đi.'),
    ],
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
      { do: 'use', region: 'salt', text: 'Tìm ba người lấy thuyền', prop: 'statue', name: 'Tượng muối', n: 3, ambush: { foes: ['salter'], n: 5 }, say: [
        'Một người đàn ông hóa muối, đang khom lưng kéo. Dây thừng vắt qua vai. Ông ta kéo về phía làng, ngược phía biển.',
        'Người thứ hai đẩy đằng đuôi. Trên lưng ông ta buộc một cái chăn và một ấm thuốc.',
        'Người thứ ba đi trước dò đường, tay khum quanh miệng. Đang gọi ai đó.',
      ] },
      { do: 'gather', region: 'salt', text: 'Lấy lại mái chèo từ lũ Xác Muối', item: { id: 'oarpiece', name: 'Mái Chèo Khắc Tên', color: '#d8c0a0' }, from: 'salter', n: 4 },
      { do: 'guard', region: 'salt', text: 'Giữ chiếc thuyền cho Bram kéo về', prop: 'wreckage', name: 'Thuyền bốn chỗ', waves: 3, foes: ['salter', 'hound'], size: 7 },
    ],
    close: [
      Br('Bốn mái chèo. Cái thứ tư khắc tên tôi. Chúng nó chạy trốn thì đem theo mái chèo của tôi làm gì?'),
      Br('Chăn. Ấm thuốc. Chúng nó đi tìm nước để đẩy thuyền ra trước, rồi quay lại đón tôi. Muối đuổi kịp.'),
      Br('Hai mươi lăm năm, sáng nào tôi cũng chửi. Gió ở đây thổi ra đúng phía ấy.'),
      Br('Lưới này bốn thằng đan chung. Quăng xuống đâu cũng dính thứ gì đó. Bạn cầm lấy. Tôi phải ra ngồi với chúng nó.'),
    ],
    hush: 'Ba thằng. Một thằng cao, một thằng lùn, một thằng nói to. Thấy thằng nào thì đá giúp tôi một cái.',
    reward: { gold: 1200, xp: 1100, mats: { soul: 5, topaz1: 2 }, item: 3, gift: { find: 0.15 } },
  },
  {
    id: 'letters', name: 'Thư Gửi Tàu Hi Vọng', giver: 'ines', region: 'harbor', after: 'hope',
    why: 'Ines đợi tin một thủy thủ tên Tom trên tàu Hi Vọng.',
    open: [
      In('Bạn xuống được dưới tàu à? Tôi có người quen ở dưới đó. Tom. Thủy thủ. Chúng tôi định cưới vào mùa xuân.'),
      In('Tôi gửi cho anh ấy bốn lá thư, nhờ tàu chuyển. Chẳng biết anh ấy có nhận được không.'),
      In('Tôi không đợi anh ấy về đâu. Tôi đâu có ngốc. Tôi chỉ muốn biết anh ấy đọc chưa.'),
    ],
    steps: [
      { do: 'gather', region: 'harbor', text: 'Tìm thư của Ines trên Kẻ Chết Đuối', item: { id: 'inesletter', name: 'Thư Của Ines', color: '#f0d8d0' }, from: 'drowned', n: 4 },
      { do: 'use', region: 'wreck', text: 'Tìm chỗ nằm của Tom', prop: 'bunk', name: 'Giường thủy thủ', n: 3, ambush: { foes: ['drowned', 'siren'], n: 6 }, say: [
        'Giường người đầu bếp. Dưới gối có bốn cái thìa ăn trộm.',
        'Giường trống, chăn gấp vuông. Trên vách dán bốn phong bì, mở rất khéo, mép giấy mòn vì đọc nhiều lần.',
        'Tấm thẻ đầu giường ghi đủ họ tên: Tom Brannoc.',
      ] },
      { do: 'choose', region: 'harbor', text: 'Trả lời Ines', npc: 'ines', lines: [
        In('Sao rồi? Anh ấy đọc chưa?'),
        'Cách đó hai trăm bước, Brannoc đang nhặt ván. Ông ta quay lưng về phía này. Lúc nào ông ta cũng quay lưng về phía này.',
      ], options: [
        { id: 'tell', name: 'Anh ta còn sống. Kia kìa.', sub: 'Hai trăm bước thôi.', lines: [
          In('Cái ông mót ván ấy à? Ông ấy mua cá của tôi hai mươi năm nay. Lần nào cũng trả thừa một đồng.'), 'Bà phủi tạp dề, đi thẳng ra cầu tàu. Tới nơi, bà tát ông ta một cái. Rồi bà đứng đó, không đi.',
        ], reward: { item: 3 } },
        { id: 'keep', name: 'Đọc rồi. Đọc nhiều lần lắm.', sub: 'Phần còn lại để Tom tự nói.', lines: [
          In('Thế à. Chữ tôi xấu lắm, vậy mà cũng đọc.'), Bc('Bạn không nói gì với bà ấy, phải không? Cảm ơn. Không, tôi không biết tôi cảm ơn hay tôi trách bạn.'),
        ], reward: { mats: { soul: 6, ruby1: 2 } } },
      ] },
    ],
    close: [
      In('Lá thứ tư tôi viết là đừng đi chuyến này, tôi thấy sợ. Gửi xong thì tàu đã nhổ neo.'),
      In('Bốn lá đều có dấu tay người đọc. Vậy là được rồi. Quyển vở này tôi định chép công thức nấu ăn, bạn học được gì thì ghi vào.'),
    ],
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
      { do: 'guard', region: 'harbor', text: 'Giữ bàn rượu trong lúc Marta rót', prop: 'altar', name: 'Bàn bốn mươi cốc', waves: 2, foes: ['siren', 'hound'], size: 8 },
    ],
    close: [
      Ma('Hóa ra nhà tôi nợ họ. Bốn mươi cốc, tôi rót tràn, không thiếu cốc nào.'),
      Ma('Họ uống xong thì úp cốc xuống, xếp hàng ra cửa. Có thằng còn lau bàn.'),
      Ma('Còn dư một cốc. Tôi đếm mãi, bốn mươi mốt. Chắc rót nhầm. Bạn uống đi, cầm luôn cái bình, đừng trả tiền.'),
    ],
    hush: 'Quán không bán chịu. Bạn cứ nói đúng câu ấy.',
    reward: { gold: 1300, xp: 1200, mats: { soul: 4, cloth: 14 }, item: 3, gift: { potions: 1 } },
  },
  {
    id: 'teacher', name: 'Học Trò Mùa Thứ Chín', giver: 'corvin', region: 'coral', after: 'sleep',
    why: 'Thầy Corvin muốn giữ tên cho những người đang hóa san hô.',
    open: [
      Co('Đứng đợi lâu thì người ta cứng dần. Trước hết là chân, rồi tới tên. Quên tên là xong.'),
      Co('Ta dạy chữ bốn mươi năm. Ở đây ta viết tên họ lên bảng, họ nhìn thì còn nhớ. Mà phấn hết rồi.'),
      Co('San hô hát vỡ ra thì viết được. Đem về, rồi viết giúp ta. Tay ta không co lại được nữa.'),
    ],
    steps: [
      { do: 'gather', region: 'coral', text: 'Lấy phấn từ San Hô Hát', item: { id: 'chalk', name: 'Phấn San Hô', color: '#ffc0d0' }, from: 'siren', n: 5 },
      { do: 'use', region: 'coral', text: 'Viết tên trước mặt từng người', prop: 'nameplate', name: 'Tấm bảng nhỏ', n: 3, hold: 4, keep: true, ambush: { foes: ['siren', 'drowned'], n: 6 }, say: [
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
    ],
    close: [
      Co('Mười mấy người đọc lại được tên mình rồi. Có người còn cãi ta viết sai dấu. Tốt. Cãi được là còn mềm.'),
      Co('Quyển mẫu thì ngươi cứ giữ. Trang cuối còn trống. Tự viết tên mình vào đó, nắn nót vào.'),
    ],
    hush: 'Viết ngay hàng. Người ta đọc tên mình lần cuối thì đừng để chữ xiêu.',
    reward: { gold: 1800, xp: 1700, mats: { soul: 8, emerald2: 1 }, item: 3, gift: { points: 1, life: 30 } },
  },
];
