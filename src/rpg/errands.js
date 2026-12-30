// Người nhờ việc vặt trên bảng trong thành: tên, nghề, chỗ ở, lý do và lời cảm ơn. Người giao việc của lò rèn, tiệm hàng và lều bói chỉ đứng ra nhận hộ.
// `kill(số, loài, bãi)`, `collect(số, vật)`, `hunt(tên, bãi)`. Việc lưu theo id người nên sửa lời ở đây thì bản lưu cũ cũng đọc lời mới.
export const FOLK = {
  otto: {
    npc: 'smith', name: 'Otto', trade: 'thợ đóng hòm', place: 'ngõ Mùn Cưa',
    kill: (n, foe, camp) => `Tôi hết gỗ thông. Rừng sau ${camp} còn, mà ${foe} đứng đầy. Hạ ${n} con thì tôi vào chặt được một buổi.`,
    collect: (n, item) => `Nhà nọ đặt hòm, dặn bỏ theo ${n} ${item}. Tôi hỏi để làm gì, họ bảo cho người nằm trong đỡ sợ.`,
    hunt: (name, camp) => `${name} bật nắp cái hòm tôi đóng cho con bé nhà Hollis, rồi ngồi luôn trong đó. Ở ${camp}. Kích đó nó nằm không vừa đâu.`,
    thanks: ['Gỗ về rồi. Cái đầu tiên tôi đóng cái ghế.', 'Tôi đóng lại nắp, bốn đinh. Lần này cho chắc.', 'Bao giờ ngươi cần bàn thì ghé. Hòm thì đừng.'],
  },
  bern: {
    npc: 'smith', name: 'Bern', trade: 'lính gác tường', place: 'vọng gác Bắc',
    kill: (n, foe, camp) => `Từ vọng gác tôi thấy lửa ở ${camp}. ${foe} tụ về đó mỗi đêm một đông. Bớt cho tôi ${n} con, tôi còn chợp mắt được.`,
    collect: (n, item) => `Lính mới không tin chuyện tôi kể. Đem về ${n} ${item}, tôi để lên bàn gác, khỏi phải kể nữa.`,
    hunt: (name, camp) => `Ba ca liền ${name} đứng ở ${camp} nhìn lên tường. Không làm gì, chỉ nhìn. Tôi không ngủ được vì cái nhìn ấy.`,
    thanks: ['Đêm qua sổ gác ghi hai chữ: yên tĩnh. Lâu rồi mới được viết.', 'Tôi ngủ được bốn tiếng. Nhờ ngươi cả bốn.', 'Bọn lính mới xin gặp ngươi. Tôi bảo ngươi bận.'],
  },
  piet: {
    npc: 'smith', name: 'Piet', trade: 'thợ đóng móng ngựa', place: 'chuồng ngựa cổng Tây',
    kill: (n, foe, camp) => `Con Vện nhà tôi sổng chuồng, chạy về phía ${camp}. ${foe} ở đấy nhiều quá, tôi không dám gọi to. Dọn giúp ${n} con.`,
    collect: (n, item) => `Ngựa nghe mùi chúng là đá chuồng. Tôi định treo ${n} ${item} cho nó quen dần. Ông Gorrim cười, nhưng ông ấy đâu có nuôi ngựa.`,
    hunt: (name, camp) => `${name} dắt đi con ngựa cái của tôi. Người ta thấy nó ở ${camp}, đi bộ, dắt dây cương không.`,
    thanks: ['Con Vện tự về, đứng trước cửa chuồng như chưa đi đâu.', 'Ngựa chịu ăn lại rồi. Tôi cũng thế.', 'Tôi đóng cho ngươi bộ móng nhé. À, ngươi đi bộ.'],
  },
  mira: {
    npc: 'merchant', name: 'Mira', trade: 'hàng bánh', place: 'lò bánh cuối chợ',
    kill: (n, foe, camp) => `Cối xay hết lúa, xe lúa thì kẹt ở ${camp} vì ${foe}. Hạ ${n} con giúp tôi. Mai cả phố còn có bánh.`,
    collect: (n, item) => `Có đứa nhỏ xin đổi ${n} ${item} lấy bánh ăn cả tháng. Tôi sợ nó tự đi nhặt, nên bảo để tôi nhờ người lớn.`,
    hunt: (name, camp) => `${name} giữ cái xe bánh của chồng tôi ở ${camp}. Tôi không cần cái xe. Tôi không muốn nó ngồi ở chỗ của anh ấy.`,
    thanks: ['Tôi để phần ngươi ổ đầu mẻ, vỏ giòn.', 'Sáng nay tôi nướng dư một ổ. Lần này tôi biết là cho ai.', 'Đừng trả tiền. Tôi giận thật đấy.'],
  },
  jonas: {
    npc: 'merchant', name: 'Jonas', trade: 'phu xe', place: 'bãi xe ngoài cổng chợ',
    kill: (n, foe, camp) => `Đường xe qua ${camp} bị ${foe} chặn. Lần trước tôi quất ngựa chạy thẳng qua, mất một bánh. Hạ ${n} con cho tôi đi chậm một lần.`,
    collect: (n, item) => `Khách nhờ chở ${n} ${item}, trả trước nửa tiền. Tôi nhận lời rồi mới hỏi lấy ở đâu ra.`,
    hunt: (name, camp) => `${name} nhảy lên xe tôi ở ${camp}, đi nhờ một quãng rồi xuống. Nó lấy theo người ngồi bên cạnh.`,
    thanks: ['Tôi đi qua đấy, ngựa còn dừng lại gặm cỏ.', 'Lần tới ngươi đi đâu, tôi chở. Không lấy tiền, trừ hôm mưa.', 'Bánh xe mới, đường cũ. Tôi huýt sáo suốt dọc đường.'],
  },
  dora: {
    npc: 'merchant', name: 'Bà Dora', trade: 'hàng nến', place: 'tiệm nến cạnh lều bói',
    kill: (n, foe, camp) => `Đàn ong lấy sáp của ta làm tổ ở ${camp}. ${foe} đi qua đi lại, ong bỏ tổ gần hết. Dọn ${n} con cho ong nó về.`,
    collect: (n, item) => `Có người đặt nến, dặn đúc lẫn ${n} ${item} vào sáp. Trả gấp ba. Ta già rồi, ta không hỏi nữa.`,
    hunt: (name, camp) => `Đêm nào ${name} cũng thổi tắt nến trên mộ ông nhà ta, rồi về ${camp}. Tắt nến thì ta thắp lại được. Ta mệt cái thổi.`,
    thanks: ['Nến cháy tới sáng. Ta ngồi xem hết cả cây.', 'Cầm lấy, nến loại ít khói. Để dành đêm nào ngươi sợ.', 'Ong về rồi. Chúng chích ta một phát, ta mừng quá.'],
  },
  lio: {
    npc: 'seer', name: 'Lio', trade: 'người gánh nước', place: 'giếng giữa thành',
    kill: (n, foe, camp) => `Có con suối ngọt gần ${camp}, tôi hay múc cho người ốm. Giờ ${foe} uống ở đấy. Đuổi cho tôi ${n} con.`,
    collect: (n, item) => `Kéo gầu lên thấy có ${item} trong nước. Bà Morwen bảo tìm cho đủ ${n} cái nữa mới biết chúng từ đâu trôi tới.`,
    hunt: (name, camp) => `${name} rửa tay ở đầu nguồn, phía ${camp}. Cả thành uống nước ấy. Tôi chưa dám nói với ai.`,
    thanks: ['Nước trong lại rồi. Tôi uống trước một gáo cho chắc.', 'Tôi để một gầu trước lều ngươi. Nước suối, không phải nước giếng.', 'Giờ có ai hỏi nước ở đâu ra, tôi nói thật được.'],
  },
  edda: {
    npc: 'seer', name: 'Bà Edda', trade: 'thợ nhuộm', place: 'phố Vải Phơi',
    kill: (n, foe, camp) => `Cỏ nhuộm xanh chỉ mọc ở ${camp}. Ta hái ở đó bốn mươi năm, giờ ${foe} giẫm nát cả. Hạ ${n} con, phần còn lại để cỏ nó lo.`,
    collect: (n, item) => `Cháu ta mơ thấy ${n} ${item} xếp thành hàng trước cửa. Bà Morwen bảo đem về xếp thật ra thì nó thôi mơ.`,
    hunt: (name, camp) => `${name} mặc cái áo ta nhuộm cho con trai ta. Người ta gặp ở ${camp}. Màu ấy ta chỉ pha có một lần.`,
    thanks: ['Ta nhuộm được tấm xanh đầu tiên từ mùa dịch. Để ngoài phố cho ai cũng thấy.', 'Đêm qua thằng bé ngủ một mạch. Sáng nó hỏi có bánh không.', 'Ta giặt cái áo rồi. Giặt ba nước, màu không phai.'],
  },
  nell: {
    npc: 'seer', name: 'Nell', trade: 'người trông trẻ', place: 'xóm Giếng Cạn',
    kill: (n, foe, camp) => `Bọn trẻ đố nhau chạy ra tới ${camp} rồi về. Tôi mắng mãi không được. Hạ ${n} ${foe} ở đấy giúp tôi, trước khi có đứa thắng cuộc.`,
    collect: (n, item) => `Lũ nhỏ giấu ${item} dưới gối, bảo để đổi lấy cha. Tìm cho tôi ${n} cái nữa. Tôi muốn hỏi bà Morwen xem ai dạy chúng nó thế.`,
    hunt: (name, camp) => `Bọn trẻ đặt tên cho nó là ${name}, vẽ nó lên tường. Tôi tưởng chúng bịa. Hôm qua tôi thấy nó thật, ở ${camp}.`,
    thanks: ['Tôi bảo bọn nhỏ là ngươi làm. Chúng vẽ ngươi lên tường rồi, đầu hơi to.', 'Tối qua đứa nào cũng ngủ. Tôi ngồi không biết làm gì.', 'Chúng nó đổi trò rồi. Giờ chơi làm ngươi.'],
  },
};

/**
 * Khúc ngoặt giữa chừng của một phần số việc. Diệt và săn thì lòi ra thêm một kẻ phải săn, thu thì vật hóa ra là của người khác.
 * Bản lưu nhớ khúc ngoặt theo số thứ tự: thêm thì thêm vào cuối.
 */
export const TURNS = {
  kill: [
    { say: (name, camp) => `Bầy tan rồi mà có một con không chạy. Nó đứng đợi ngươi ở ${camp}. Dân ở đây gọi nó là ${name}.`, thanks: 'Vậy ra bấy lâu có đứa đứng sau chúng. Phần thêm này của ngươi, đừng từ chối.' },
    { say: (name, camp) => `Con cuối cùng đeo một mẩu vải buộc ở cổ, như có chủ. Chủ nó là ${name}, đang ở ${camp}.`, thanks: 'Mẩu vải ấy ta đốt rồi. Cảm ơn ngươi đã đi tới tận nơi.' },
    { say: (name, camp) => `Có tiếng tù và từ ${camp}. ${name} đang gọi bầy, mà bầy thì không còn. Nó sẽ gọi bầy khác.`, thanks: 'Tối nay không nghe tù và nữa. Ta cứ nằm đợi mãi.' },
  ],
  hunt: [
    { say: (name, camp) => `Kẻ vừa ngã là một cái xác mặc đồ của nó. Dấu chân thật dẫn về ${camp}, tên thật là ${name}.`, thanks: 'Nó lừa cả hai ta một lượt. Lượt sau thì không.' },
    { say: (name, camp) => `Trong túi nó có mảnh giấy ghi chỗ hẹn: ${camp}. Người hẹn ký tên ${name}.`, thanks: 'Hai đứa cơ à. Vậy mà ta chỉ kể với ngươi có một.' },
  ],
  collect: [
    { npc: 'smith', say: 'Món cuối cùng có khắc dấu lò rèn, nét búa của Gorrim. Đem cho ông ấy xem đã.', thanks: 'Gorrim nhận ra nét búa của mình. Ông ấy trả tiền, rồi giữ lại một cái.' },
    { npc: 'merchant', say: 'Món cuối cùng buộc dây niêm hàng của Selvane. Đồ mất trộm. Đem trả cô ấy.', thanks: 'Selvane đếm lại hai lần. Cô ấy bảo chưa ai đem trả cô thứ gì bao giờ.' },
    { npc: 'seer', say: 'Vừa đủ số thì cả nắm ấm lên trong tay ngươi. Việc này phải hỏi Morwen.', thanks: 'Morwen gói cả nắm vào khăn đen. Bà dặn ngươi rửa tay, rồi trả công đủ.' },
  ],
};

/** Lời cảm ơn khi trả việc. Việc nhận từ bản cũ không có người nhờ thì không có lời. */
export function thanksOf({ id, by, turned }) {
  const who = FOLK[by];
  return who ? { name: who.name, text: TURNS[turned?.kind]?.[turned.i]?.thanks ?? who.thanks[id % who.thanks.length] } : null;
}
