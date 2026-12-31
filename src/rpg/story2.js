// Hồi Hai: Người Đưa Đò. Chỉ có lời và bước; bộ máy ở deeds.js, nối vào CHAPTERS ở story.js.
// Luật của đò, mọi lời dưới đây phải theo: đò có bảy mươi tư chỗ, thiếu một thì không chạm được bờ kia. Người sống đã đứng dậy
// thì phải có một người còn sống ngồi xuống, nên Mận không thế được, còn Malgrath và người lái (chưa chết bao giờ) thì được.
// Bảy mươi tư tiếng chuông năm ấy là người lái gõ mạn đếm đầu. Đồng xu của nhân vật là đồng duy nhất không được trả.
const G = (text) => ['smith', text], S = (text) => ['merchant', text], M = (text) => ['seer', text];
const O = (text) => ['orsel', text], B = (text) => ['brannoc', text], N = (text) => ['man', text], F = (text) => ['ferryman', text], D = (text) => ['malgrath', text];

/** Lời dưới biển tên Bến Đò Vong sau khi đã chọn: lúc ấy ghế không còn trống. */
export const BERTH = { father: 'Bến vắng. Dây còn ướt, đò vừa sang bên kia.', ferry: 'Con đò neo sát ván, đợi khách chuyến tối.' };

/** Hai ngả cuối truyện, cùng dạng VERDICTS. `coda`: lời kể sau `end`. */
export const FATES = {
  father: {
    name: 'Để ông ngồi vào chỗ ấy.', sub: 'Lần đầu tiên ông xin ngươi một thứ.', title: 'Người Ở Lại Bờ', mats: { soul: 12, onyx3: 1 },
    told: 'Trên quầy Gorrim có hai cái bát úp cạnh nhau. Không ai hỏi là của ai.',
    end: [
      M('Vậy ông ta đi. Đợi ta lấy đồng xu. Ta khía sẵn cho ông ta từ mùa đông năm ấy.'),
      G('Sáu đồng, hai tuần lương. Nhét vào túi ông ta. Ông ta mà đòi trả lại thì bảo là ta đi vắng.'),
      S('Ông ấy có ghé nhà tôi. Gõ cửa hẳn hoi. Tôi mời vào, ông ấy đứng lau chân mãi.'),
      M('Đi đi. Lần này có người tiễn.'),
    ],
    coda: [
      'Ông ngồi xuống chỗ thứ bảy mươi tư, hộp đinh đặt trên đùi, như người đi xe đường dài.',
      'Ngươi lấy chiếc cúc gỗ trong túi ra, khâu lại vào vạt áo ông. Ông ngồi yên cho ngươi khâu.',
      'Người lái gõ mái chèo lên mạn, mỗi đầu người một tiếng. Tới bảy mươi tư thì ông ta thôi đếm.',
      'Đò ra giữa dòng, ông ngoái lại hỏi một câu. Xa quá, không nghe được. Nhưng ngươi biết là câu gì.',
      'Ngươi đáp: con không lạnh.',
    ],
    after: {
      smith: 'Hai cái bát ấy à. Cứ để đấy. Vướng gì ai.', merchant: 'Tôi ra bến gọi tên từng người. Sáu mươi người thưa. Đứa thứ sáu mươi mốt bảo: cô gọi to lên.',
      seer: 'Trên ngai dưới hầm vẫn có cái bóng ngồi. Thói quen của ông ta thôi. Đánh thì nhẹ tay.', orsel: 'Đêm qua đò về ngang mạn này. Người lái giơ tay chào cái đèn. Ta chào lại.',
      brannoc: 'Tôi đóng xong một cái xuồng. Ván này đủ đóng tàu, nhưng thôi, học lại từ xuồng.', man: 'Tớ đứng đầu hàng chuyến sau. Ông lái hứa rồi. Lần này ông ấy hứa thì tin được.',
    },
  },
  ferry: {
    name: 'Ta cầm lái.', sub: 'Để người lái cũ ngồi xuống. Ông ta cũng còn sống.', title: 'Người Đưa Đò', mats: { soul: 12, sapphire3: 1 },
    told: 'Cạnh giếng có dựng một mái chèo. Sáng nào nó cũng ướt.',
    end: [
      M('Người lái chưa chết bao giờ, vì chưa ai cho ông ta nghỉ để mà chết. Ừ. Ông ta ngồi vào thì đủ.'),
      G('Mái chèo ấy mòn hết cán rồi. Để ta thay. Gỗ tần bì, cùng một cây với cái xẻng.'),
      S('Đêm bạn chèo, sáng bạn về ăn. Quầy tôi mở sớm. Chuyện này tôi không mặc cả.'),
      M('Từ giờ ta khía xu cho đều tay hơn. Ta biết người cầm là ai.'),
    ],
    coda: [
      'Người lái già ngồi xuống chỗ thứ bảy mươi tư, duỗi chân ra, rồi ngủ. Miệng ông ta vẫn còn đếm.',
      'Mái chèo nặng hơn cái xẻng. Nhịp thì giống.',
      'Đò chạm bờ. Bảy mươi tư người đứng dậy. Có bà cụ quay lại dặn ngươi chèo cẩn thận, trời tối.',
      'Gần sáng ngươi về. Trên bến có một ông già cầm đèn lồng. Ngươi đưa ông chiếc cúc gỗ. Ông khâu ngay tại chỗ, rồi cởi áo.',
      'Ông hỏi ngươi có lạnh không. Ngươi bảo: có.',
    ],
    after: {
      smith: 'Cán chèo có kêu không? Kêu thì mang lại đây, đừng tự đóng đinh.', merchant: 'Bánh còn nóng. Ông cụ lấy phần bạn rồi, đang ủ trong áo ngoài bến ấy.',
      seer: 'Hôm nay có hai người, bà lò gạch với đứa cháu. Ta dặn họ: cứ lên, người chèo quen ta.', orsel: 'Ta để đèn cho ngươi. Đèn này tắt một lần là đủ rồi.',
      brannoc: 'Tôi xin một chân kéo dây ở bến. Lần này tôi ở lại tới khi xong việc.', man: 'Tớ sang rồi, tớ lại theo đò về. Mẹ bảo nốt chuyến này thôi đấy.',
    },
  },
};

/** Câu dẫn tới chỗ phải chọn, Morwen nói sau ký ức của chương `crossing` như ASK của chương Món Nợ. */
export const FATE_ASK = [
  M('Ông ta ngồi lại ngoài bến một mình à. Ừ. Ông ta quen rồi.'),
  M('Chỗ ấy là của ngươi, nên ngươi mới có quyền cho. Nói một câu thôi. Nói với ta trước, cho dễ nói.'),
];

export const ACT2 = [
  {
    id: 'coins', name: 'Đồng Xu Trả Lại', giver: 'seer', act: 2,
    aim: { text: 'Tìm người trả xu ở Đồng Muối Trắng', goal: 1, region: 'salt' },
    open: [
      M('Đêm qua lại có tiếng gõ. Một tiếng thôi, từ phía bắc. Ta mở, vì giờ ở đây người ta mở cửa.'),
      M('Ông ta ướt từ đầu tới chân, đứng nhỏ nước xuống bậc cửa nhà ta. Biển cách đây bốn ngày đường, mà cũng cạn từ năm dịch rồi.'),
      M('Ông ta nhả vào tay ta một đồng xu. Đồng ấy ta đặt dưới lưỡi ông ta sáu năm trước. Trên rìa có vết khía của ta.'),
      M('Tiền đò đấy. Bốn mươi năm khâm liệm, ta chưa thấy ai được trả lại.'),
      M('Xong thì ông ta quay ra bắc. Selvane mở cổng đèo rồi. Theo vệt nước mà đi, xem ai trả, và trả bao nhiêu.'),
    ],
    memory: [
      'Vị đồng dưới lưỡi. Ngươi không nhổ ra, vì có người đã dặn đừng nhổ.',
      'Một bến đá đen. Người ta xếp hàng, ngay ngắn như đi mua bánh.',
      'Một bàn tay chìa ra. Ngươi trả. Bàn tay ấy dắt ngươi qua tấm ván.',
    ],
    close: [
      M('Đổ hết ra bàn đi. Ta khía thì ta nhận được. Đồng này của ông giáo. Đồng này bà hàng bánh.'),
      M('Hai mươi lăm năm, ta đặt bao nhiêu, người ta trả lại bấy nhiêu. Ngay ngắn, không lấy một đồng công.'),
      M('Trả tiền là thôi không chở nữa. Hèn gì họ cứ quay về gõ cửa. Đâu phải chỉ vì mất chỗ nằm.'),
      M('Khoan. Thiếu một đồng. Loại nhỏ.'),
      M('Ta biết là của ai. Để ta đếm lại đã. Ngươi ra chỗ ông già giữ đèn đi.'),
    ],
    hush: {
      smith: 'Có đồng xu ướt trên đe. Ta không nhặt. Ta biết nó từ miệng ai ra.', merchant: 'Tôi mở cổng bắc rồi đấy. Lần này tôi giữ cho nó mở.', seer: 'Bậc cửa nhà ta vẫn chưa khô. Nước mặn.',
      orsel: 'Đừng nhặt. Ta thử tiêu một đồng rồi, sáng ra nó lại nằm chỗ cũ.', brannoc: 'Xu dưới nước nhiều lắm. Tôi chỉ nhặt ván.', man: 'Tớ có đồng xu đây. Ông lái không lấy.',
    },
    reward: { gold: 2800, xp: 2300, mats: { soul: 10, topaz2: 1 }, item: 3 },
  },
  {
    id: 'lamp', name: 'Ngọn Đèn Bị Tắt', giver: 'orsel', act: 2,
    aim: { text: 'Thắp lại hải đăng ở Đồng Muối Trắng', goal: 1, region: 'salt' },
    open: [
      O('Ngươi đi đường đèo xuống à. Ngày trước ai tới đây cũng đi đường biển, nhìn cái đèn của ta mà vào.'),
      O('Hai mươi lăm năm nay nó tắt. Bão làm vỡ kính. Ta mắt mờ, có trèo lên cũng chẳng thay được.'),
      O('Thấu kính có ba miếng. Có kẻ tháo đi, đem giấu trong mấy cái xác thuyền ngoài đồng. Tìm về đây cho ta.'),
      O('Lắp xong thì đứng dưới chân tháp cho tới khi bấc bén. Thứ ngoài kia quen tối rồi, nó không để yên đâu.'),
      O('Thắp cho ai thì ta chịu. Đèn là để thắp.'),
    ],
    memory: [
      'Mưa tạt vào lòng đò. Người lái vừa chèo vừa nhìn về một phía.',
      'Phía ấy có một ngọn đèn, quét qua mặt từng người. Ai được quét tới cũng nheo mắt lại, như lúc còn sống.',
      'Rồi đèn tắt. Người lái chèo chậm hẳn đi, nghiêng đầu, lần đường bằng tai.',
    ],
    close: [
      O('Bão thì làm vỡ kính, chứ bão nào tháo ốc. Ngươi thấy tên ta trên vành đồng rồi, khỏi vòng vo.'),
      O('Đêm dịch, thành cho người lên đây, trả ta ba đồng để tắt đèn. Có con tàu chở người chạy dịch, họ không muốn nó cập bến.'),
      O('Ta tắt. Ta đứng đây nghe nó đi qua. Rồi ta nghe nó thôi không đi nữa.'),
      O('Ba đồng ấy ta tiêu mất một. Mua dầu. Ngươi hiểu không? Ta định sáng mai thắp lại.'),
      O('Vừa rồi dưới cảng có đèn nháy trả lời. Ngươi xuống hỏi thằng Brannoc mót ván xem trên tàu ấy có bao nhiêu người. Ta chưa bao giờ dám hỏi.'),
    ],
    hush: {
      smith: 'Hải đăng thì hỏi ta làm gì. Hồi ấy ta ký nhiều giấy lắm.', merchant: 'Mẹ tôi kể ngày xưa đứng trên tường thành thấy được đèn biển. Tôi tưởng bà kể chuyện cổ tích.', seer: 'Một ngọn đèn tắt thì nhiều người nhớ. Kẻ tắt đèn thì ai cũng quên. Trừ kẻ ấy.',
      orsel: 'Ba miếng kính, bọc trong vải dầu. Ta đoán thế. Ai giấu mà chẳng bọc.', brannoc: 'Đèn hỏng lâu rồi. Đừng thắp. Có thứ sẽ tưởng là gọi nó.', man: 'Tớ thấy trên kia có cái nhà cao ơi là cao. Không ai ở à?',
    },
    reward: { gold: 3100, xp: 2600, mats: { soul: 10, emerald2: 1 }, item: 3 },
  },
  {
    id: 'hope', name: 'Ba Trăm Mười Hai', giver: 'brannoc', act: 2,
    aim: { text: 'Tìm sổ hành khách trong Xác Tàu Hi Vọng', goal: 1, region: 'wreck' },
    open: [
      B('Đèn kia bạn thắp à. Thắp làm gì. Con tàu cần nó đã nằm dưới này hai mươi lăm năm rồi.'),
      B('Tàu Hi Vọng. Chở người chạy dịch. Không thấy đèn, nó đâm thẳng vào Cầu Tàu Số Chín.'),
      B('Trong thành họ bảo trên tàu chừng vài chục. Nói thế cho dễ ngủ.'),
      B('Sổ hành khách nằm trong buồng lái. Bạn xuống lấy giúp tôi. Tôi không quen tàu bè.'),
      B('Dưới đó họ hay bắt chuyện. Bạn cứ nghe. Đừng hứa gì hết.'),
    ],
    memory: [
      'Đò đi ngang một con tàu đang chìm. Người dưới nước bơi lại, tay ai cũng giơ sẵn một đồng xu.',
      'Người lái đếm lại một lượt, rồi lắc đầu. Đò đủ rồi. Người thứ bảy mươi tư là ngươi.',
      'Ngươi ngồi nép vào một bên, để hở ra một khoảng. Lỡ có đứa nào nhỏ thì ngồi chung.',
    ],
    close: [
      B('Ba trăm mười hai. Tôi cứ mong mình nhớ nhầm.'),
      B('Cái tên bị gạch là tôi. Tôi tự gạch. Cũng là tôi xuống xuồng. Tôi bảo thằng bé tôi đi gọi người.'),
      B('Mà tôi đi gọi thật. Chèo tới bờ thì thấy người trong thành cầm đuốc đứng chặn cầu tàu. Tôi vứt mũ xuống nước, rồi đứng lẫn vào họ.'),
      B('Từ đó tôi nhặt ván ở đây. Tôi nghĩ nhặt đủ thì đóng lại được con tàu.'),
      B('Thằng bé đếm tới đâu rồi?'),
    ],
    hush: {
      smith: 'Ba trăm mười hai. Trên tờ giấy ta ký chỉ ghi là: một chiếc.', merchant: 'Chúng tôi khóa sáu mươi mốt người ở ngoài, rồi cứ tưởng đó là lần đầu.', seer: 'Không ai gọi ta tới liệm chuyến tàu ấy. Ta có hỏi. Họ bảo tàu nào.',
      orsel: 'Đừng nói con số vội. Để ta ngồi xuống đã.', brannoc: 'Buồng lái ở đằng đuôi, qua hai dãy võng, cúi đầu kẻo đụng xà. Tôi đoán vậy.', man: 'Hàng tớ đứng gần cuối. Sau tớ còn dài lắm, ai cũng ướt.',
    },
    reward: { gold: 3400, xp: 2900, mats: { soul: 11, ruby2: 1 }, item: 3 },
  },
  {
    id: 'vorr', name: 'Thuyền Trưởng Không Rời Tàu', giver: 'brannoc', act: 2,
    aim: { text: 'Gặp thuyền trưởng Vorr ở Cầu Tàu Số Chín', goal: 1, region: 'harbor' },
    open: [
      B('Nghe không? Chuông tàu đấy. Đèn sáng rồi, bà ấy đang xin vào bến.'),
      B('Thuyền trưởng Ysmay Vorr. Bà ấy không biết mình chết rồi. Bà ấy chỉ thấy có người đứng chặn cầu tàu.'),
      B('Đêm ấy có người chặn thật, đuốc với giáo. Nên giờ gặp ai trên cầu bà ấy cũng chém.'),
      B('Treo đèn dọc luồng cho bà ấy vào. Vào được tới nơi thì bà ấy mới chịu xuống.'),
      B('Bảo bà ấy là tới bến rồi. Tôi mà nói thì bà ấy không tin.'),
    ],
    memory: [
      'Người dưới nước không giận. Họ bảo nhau: thôi, đợi chuyến sau.',
      'Người lái nói ông sẽ quay lại ngay. Ông chưa từng sai hẹn với ai.',
      'Đò ra tới giữa dòng. Trên bờ có người gọi.',
    ],
    close: [
      B('Bà ấy có hỏi gì tôi không?'),
      B('Không à. Tôi thà là bà ấy chửi.'),
      B('Tôi mở sổ, ghi lại tên mình. Đúng hàng cũ. Cột đã xuống tàu thì tôi để trống.'),
      B('Họ lên bờ cả rồi, đi vào rừng san hô, xếp hàng sau những người tới trước. Không ai chen ai.'),
      B('Có con bé con đi ngược hàng, hỏi từng người có thấy chiếc giày của nó không. Tôi lớn chừng này mà không dám trả lời. Bạn vào đó đi.'),
    ],
    hush: {
      smith: 'Đoàn đi chặn cầu tàu lấy đuốc ở lò này. Người ta xin, ta cho. Ta có hỏi đâu.', merchant: 'Đứng chặn cửa thì ai cũng thấy mình đang giữ nhà. Tôi biết.', seer: 'Người chưa biết mình chết thì đừng nói vội. Để họ đặt hành lý xuống đã.',
      orsel: 'Ta vẫn để đèn. Ta không chớp mắt.', brannoc: 'Bà ấy hay đứng đầu mũi tàu, tay trái vịn dây. Tôi nghe người ta kể.', man: 'Có tiếng chuông to lắm. Mấy cô chú đứng trước tớ cựa một cái rồi lại thôi.',
    },
    reward: { gold: 3700, xp: 3200, mats: { soul: 12, sapphire2: 1 }, item: 3 },
  },
  {
    id: 'shoe', name: 'Chiếc Giày', giver: 'man', act: 2,
    aim: { text: 'Lấy chiếc giày trong Hang Quỷ Đói', goal: 1, region: 'den' },
    open: [
      N('Cậu thấy tớ à? Người lớn toàn nhìn qua đầu tớ. Vậy chắc cậu chưa lớn.'),
      N('Tớ tên Mận. Tớ mới tới nên còn mềm. Mấy cô chú hàng trên đứng lâu quá, gõ vào kêu cộc cộc.'),
      N('Mẹ bảo sang sông phải đi đủ giày. Tớ rơi mất một chiếc trong hang, dưới khe đá.'),
      N('Mẹ bảo để sáng mai lấy. Xong rồi không có sáng mai.'),
      N('Cậu lấy hộ tớ nhé. Tớ giữ chỗ cho cậu.'),
    ],
    memory: [
      'Tiếng gọi vọng xuống nước. Người trên đò ai cũng ngẩng lên, ai cũng mong là gọi mình.',
      'Chỉ có ngươi nghe ra tên. Ngươi đứng dậy.',
      'Đò chòng chành một lúc. Khi nó yên lại thì trống một chỗ.',
    ],
    close: [
      N('Đò ở đằng kia kìa, giữa sông. Người ngồi kín hết, trừ một chỗ.'),
      N('Tớ gọi khản cả cổ mà ông lái không vào. Ông ấy bảo thiếu một người.'),
      N('Tớ bảo tớ ngồi cho. Ông ấy nhấc tớ lên, rồi đặt xuống. Ông ấy bảo tớ nhẹ quá, ngồi vào vẫn thiếu.'),
      N('Với lại chỗ ấy có người trả tiền rồi.'),
    ],
    hush: {
      smith: 'Giày trẻ con à. Đế mòn thì mang đây, ta đóng cho hai cái đinh nhỏ.', merchant: 'Trong sáu mươi mốt người có một con bé hay hỏi. Nó hỏi tôi bao giờ mở cổng. Tôi bảo sáng mai.', seer: 'Đi đủ giày thì vẫn lạnh. Nhưng đừng nói với nó.',
      orsel: 'Có đứa bé leo lên tháp hỏi ta sao mắt ta trắng. Ta bảo tại nhìn đèn. Nó bảo thế thì đừng nhìn nữa.', brannoc: 'Tôi tìm khắp bến rồi. Có giày, nhưng toàn giày người lớn.', man: 'Khe đá ở trong cùng ấy. Màu nâu, có dây. Dây mẹ thắt hai nút.',
    },
    reward: { gold: 4000, xp: 3500, mats: { soul: 12, emerald2: 1 }, item: 3 },
  },
  {
    id: 'seat', name: 'Chỗ Ngồi Trống', giver: 'man', act: 2,
    aim: { text: 'Gặp Người Lái Đò ở Bến Đò Vong', goal: 1, region: 'ferry' },
    open: [
      N('Cậu ra nói với ông ấy đi. Cậu to hơn tớ, chắc ông ấy nghe.'),
      N('Ông ấy không ác đâu. Ông ấy chỉ đếm thôi. Đếm xong thiếu, lại đếm lại.'),
      N('Mà nãy giờ ông ấy cứ nhìn cậu.'),
    ],
    memory: [
      'Ngươi bước ngược lên bờ, tay không. Đồng xu ở lại trong lòng đò.',
      'Sau lưng, người lái gõ mái chèo lên mạn, mỗi đầu người một tiếng. Tiếng thứ bảy mươi tư gõ xuống chỗ trống. Ông đợi một lúc, rồi gõ lại từ đầu.',
      'Trên kia nắp gỗ bật ra. Có người hỏi ngươi có lạnh không. Tới giờ ngươi vẫn chưa trả lời.',
    ],
    close: [
      N('Vậy cậu là người thứ bảy mươi tư à? Thế mà tớ cứ giữ chỗ cho cậu ở hàng bên này.'),
      N('Cậu mà đi thì tớ ngồi cạnh cậu. Tớ không sợ đâu. Cậu có sợ không?'),
      N('Khoan. Cậu đã xin phép ở nhà chưa? Mẹ bảo đi đâu cũng phải nói với người ở nhà một tiếng.'),
    ],
    hush: {
      smith: 'Hai hôm nay ta rèn cái gì cũng ra đinh.', merchant: 'Bạn nhớ ăn tối. Tôi hỏi vậy thôi, để biết là bạn có về.', seer: 'Ta đếm lại xu rồi. Vẫn thiếu đúng một đồng.',
      orsel: 'Ra tới bến thì ta không soi tới nữa. Tự nhìn đường.', brannoc: 'Tôi có hứa với một đứa trẻ là đi rồi về. Bạn đừng hứa.', man: 'Cậu đừng ngồi vào đấy nhé. Ngồi thử cũng đừng.',
    },
    reward: { gold: 4500, xp: 4000, mats: { soul: 14, topaz2: 1 }, item: 3 },
  },
  {
    id: 'crossing', name: 'Sang Sông', giver: 'seer', act: 2,
    aim: { text: 'Ra cổng thành xem ai gõ', goal: 1, region: 'wild' },
    open: [
      M('Ta biết từ hôm đếm xu. Ta đặt đồng xu dưới lưỡi ngươi. Thành ra chính ta mua chỗ ấy cho ngươi.'),
      M('Luật bến chỉ có một câu. Người sống đứng dậy thì phải có người sống ngồi xuống.'),
      M('Ta mừng quá sớm. Ngươi biết ngáp, biết lạnh, biết ngủ. Tức là ngươi ngồi vào được rồi.'),
      M('Nghe đi. Ngoài cổng thành có người gõ. Gõ ba tiếng rồi đợi. Người chết đâu có biết đợi.'),
      M('Hai mươi lăm năm ông ta tới đây toàn đi lối khuất. Ra mở cửa cho ông ta.'),
    ],
    memory: [
      'Đêm bế ngươi ra khỏi huyệt, ông hỏi ngươi có lạnh không. Ngươi không biết lạnh là gì, nên không đáp.',
      'Ông tưởng ngươi giận.',
      'Từ đó gặp ai ông cũng hỏi câu ấy. Hỏi con bé đói ngoài cổng, hỏi cả kẻ đang cầm vũ khí đánh ông.',
    ],
    close: FATES.father.end, // chưa chọn thì không tới được đây; `end` của ngả đã chọn thay vào
    hush: {
      smith: 'Ông ta đứng ngoài cửa lò một lúc lâu. Ta bảo vào đi, lửa này để sưởi cũng được.', merchant: 'Có người gõ cửa, xưng tên đàng hoàng. Tôi suýt đánh rơi chìa.', seer: 'Lá cuối cùng ta lật rồi. Trắng. Ngươi tự viết lấy.',
      orsel: 'Có ông già qua đây lúc gần sáng. Ông ta hỏi ta có lạnh không. Chưa ai hỏi ta câu ấy.', brannoc: 'Đò vào thì cần người bắt dây. Tôi đứng đây.', man: 'Ông cho tớ bánh kìa! Sao ông ấy đi chậm thế?',
    },
    reward: { gold: 6000, xp: 5000, mats: { soul: 20, ruby3: 1 }, item: 3 },
  },
];

// Lời đổi một câu theo phán quyết ở chương Món Nợ; mấy câu còn lại ngả nào cũng nghe.
const COIN_TALK = (heard) => [
  O('Đừng hỏi ta ai để xu ở đấy. Ta mù một nửa, không điếc. Đêm nào ta cũng nghe ông ta đếm.'),
  'Ngươi mở tay ra. Đồng nào cũng khía rìa, đồng nào cũng ướt. Quá nửa là xu nhỏ, loại nửa giá cho trẻ con.',
  O('Ông ta từ dưới bến lên, xếp xong một chồng thì đi. Chưa bao giờ ông ta đếm sai.'),
  O(heard),
  O('Về bảo bà khâm liệm nhà ngươi: đò không chạy nữa. Người ta chỉ trả lại tiền khi đã thôi đợi khách.'),
  O('Còn ta à. Ta giữ đèn. Đèn tắt rồi thì ta vẫn giữ.'),
];
const MAN_TALK = (asked) => [
  'Cô này đứng đây lâu nhất. Có cá con ở trong tóc cô.', asked, 'Cậu chết chưa? Chết rồi thì sao cậu lại thở?',
  'Có ông mười ngón không còn móng nào cho tớ nửa ổ bánh. Ông hỏi tớ có lạnh không. Tớ bảo có. Ông đứng im lâu lắm.', 'Tới rồi. Ơ, đò đâu?',
];
const SEAT_TALK = (above) => [
  F('Thôi. Ta chèo bằng tay này, đừng đánh hỏng nốt tay kia.'),
  F('Mỗi đầu người ta gõ mạn một tiếng. Trên kia các ngươi nghe thành tiếng chuông. Đêm ấy ta gõ đủ bảy mươi tư.'),
  F('Ra giữa dòng thì có người gọi, và ngươi đứng dậy. Ta không giữ. Trẻ con nghe gọi về thì phải về.'),
  F('Nhưng thiếu một người thì đò không chạm được bờ. Hôm trước nghe nói ngươi biết ngủ rồi, ta mới đem tiền đi trả họ.'),
  F(above),
  F('Đồng của ngươi ta chưa trả. Chỗ của ngươi thì là của ngươi. Muốn nhường ai thì nhường, miễn là người ấy còn sống.'),
  F('Về thu xếp đi. Ta đợi thêm một đêm. Ta đợi giỏi lắm.'),
];

/**
 * Ai ra bến tiễn chuyến đò, tùy cách đã khép việc phụ của họ: `[người, việc, {ngả: lời}]`, 'done' là việc không phải chọn.
 * Lời trần là lời kể: người ấy không tới, nhưng vẫn có dấu.
 */
export const FAREWELL = [
  ['ansel', 'fifteenth', { done: ['ansel', 'Mười bốn suất, còn nóng. Bạn đưa lên đò hộ tôi. Lần này tôi không về trước.'] }],
  ['tobin', 'readnames', { done: ['tobin', 'Tôi chép đủ bảy mươi ba tên. Không gạch dòng nào. Tôi đọc to, họ thưa cả.'] }],
  ['wulf', 'relief', { came: ['wulf', 'Ta được đổi gác rồi nên mới xuống đây được. Chào họ một cái, rồi ta về ngủ.'], none: 'Xa trên đèo có một đống lửa hiệu cháy suốt đêm. Wulf còn gác, nhưng đêm nay ông quay mặt về phía bến.' }],
  ['pell', 'rings', { give: ['pell', 'Tôi dắt bảy đứa nhỏ ra xem. Cho chúng nó biết là ai đi cũng có người tiễn.'], bury: ['pell', 'Túi tôi rỗng thật đấy. Còn sót một chiếc nhẫn, tôi đem ra trả tận tay.'] }],
];

// Hai mươi bốn mùa đông, năm cụm huyệt; mỗi cụm một người đã gặp dưới hầm, trên cao nguyên hay qua tay Pell.
const SLEEPERS = ['Hanna', 'Thầy Corvin', 'Rusk', 'Berta', 'Osric'];
const REST_WELL = ['Ba đồng xu còn nguyên dưới đáy. Thôi, cô ngủ đây.', 'Có người khắc xin lỗi thầy ba lần. Thầy đọc rồi. Đúng chính tả.', 'Lò nguội rồi à? Vậy thì tôi nằm.', 'Bảo Gorrim khỏi thắp đèn nữa. Mẹ về tới nơi rồi.'];

/** Các bước ngoài bãi của chương. `ever`: boss hồi một có thể đã ngã từ trước khi nghe chuyện, lần ấy vẫn tính, không thì phải đợi cả vòng. */
export const CHAPTER_STEPS = {
  kiln: [
    { do: 'use', region: 'ash', text: 'Mở lồng sắt trên cao nguyên', prop: 'cage', name: 'Lồng sắt', n: 3, hold: 2, ambush: { foes: ['ghoul', 'hound'], n: 6 }, say: [
      'Người trong lồng đặt ngón tay lên môi. Xa xa, mặt đất rung từng nhịp một.',
      'Người đàn bà trong lồng không chịu ra. Bà bảo: nó bế tôi nhẹ lắm, như bế trẻ con. Tôi sợ là sợ chỗ đó.',
      'Lồng này có hai người. Một người đứng dậy được. Người ấy cởi áo đắp cho người kia, rồi mới đi.',
    ] },
    { do: 'slay', region: 'ash', text: 'Hạ kẻ đi lùng người vừa trốn', name: 'Thợ Đốt Than Rusk', type: 'brute', guards: 5, at: 'far', say: 'Lò nguội... thì ai trả công cho tôi?' },
    { do: 'boss', region: 'ash', text: 'Hạ Khổng Lồ Tro', boss: 'colossus', ever: true },
  ],
  bells: [
    { do: 'use', region: 'abbey', text: 'Buộc lưỡi chuông ở Tu Viện', prop: 'bell', name: 'Chuông lớn', n: 3, hold: 5, keep: true, ambush: { foes: ['archer', 'cultist'], n: 7 }, say: [
      'Lưỡi chuông quấn vải rồi. Nó vẫn đung đưa, chỉ là không kêu.',
      'Dây kéo có vết nâu, cao ngang tầm tay một người đàn bà. Kéo tới lúc ấy mà chưa được thôi.',
      'Quả cuối nặng nhất. Trên vành có khắc: Gorrim đúc, tặng các sơ.',
    ] },
    { do: 'reach', region: 'frost', text: 'Lên Đèo Băng Khóc, lần theo tiếng cầu kinh', at: 'mid', say: 'Không còn chuông nào át nữa. Gió đưa xuống tiếng các nữ tu cầu kinh. Nghe kỹ thì họ đang đếm.' },
    { do: 'boss', region: 'frost', text: 'Hạ Nữ Tu Viện Trưởng Isolde', boss: 'abbess', ever: true },
  ],
  malgrath: [
    { do: 'use', region: 'crypt1', text: 'Đọc tên trên nấm mồ bị lấy, tầng một', prop: 'openGrave', name: 'Nấm mồ trống', n: 1, hold: 2, say: [
      'Hanna, hàng bánh. Vách huyệt cạo phẳng, góc vuông. Dưới đáy có ba đồng xu xếp chồng: một tuần lương của ai đó.',
    ] },
    { do: 'slay', region: 'crypt2', text: 'Chặn kẻ đang khắc bia trộm ở tầng hai', name: 'Trò Cũ Của Thầy Corvin', type: 'wraith', guards: 6, at: 'mid', say: 'Xin lỗi thầy. Em khắc ba lần rồi, lần nào cũng trống không.' },
    { do: 'use', region: 'crypt3', text: 'Đọc tên trên nấm mồ bị lấy, tầng ba', prop: 'openGrave', name: 'Nấm mồ trống', n: 1, hold: 2, say: [
      'Berta, mẹ thợ rèn Gorrim. Người lấy mộ có để lại một cây nến. Loại rẻ, nhưng còn mới. Hằng năm có người tới thay.',
    ] },
    { do: 'boss', region: 'crypt3', text: 'Hạ Malgrath, nhìn tay ông trước', boss: 'boss' },
  ],
  debt: [
    { do: 'use', region: 'rift', text: 'Gọi tên người mất chỗ nằm', prop: 'namedGrave', name: 'Huyệt của', names: SLEEPERS, n: 5, hold: 1.6, rim: true, say: [...REST_WELL, 'Tôi thuộc da cả đời. Nằm đây không ai chê tay tôi hôi.'],
      turn: ['rings', { give: { say: [...REST_WELL, 'Nhẫn của tôi có đứa nhỏ nào đeo rồi à? Quấn thêm chỉ cho nó.'] }, bury: { say: [...REST_WELL, 'Nhẫn của tôi nằm đợi sẵn dưới này. Ai đem trả thế? Tử tế quá.'] } }] },
    { do: 'dig', region: 'rift', text: 'Lấp cái huyệt nhỏ không có tên', prop: 'smallGrave', name: 'Huyệt nhỏ, bia không tên', n: 10, at: 'far', say: {
      2: ['Hanna', 'Cái này nhỏ quá. Con nhà ai thế?'], 5: ['Thầy Corvin', 'Ta dạy nó viết tên nó rồi. Nó viết ngược.'], 8: ['Berta', 'Lấp đi cháu. Đất dày thì ấm.'],
    } },
  ],
  winter: [
    { do: 'use', region: 'wild', text: 'Lần theo dấu chân từ cổng thành', prop: 'snowprint', name: 'Dấu chân sâu', n: 3, say: [
      'Dấu chân lún gót. Ông vác một thứ dài hơn cả người ông, và vác một mình.',
      'Ông đặt nó xuống đây để nghỉ. Vết gỗ in trên tuyết, dài bằng một người lớn.',
      'Tuyết chỗ này bị giẫm nát. Ông đứng rất lâu, mặt quay về hàng mộ cuối, sát tường thành. Rồi ông đi tiếp.',
    ] },
    { do: 'slay', region: 'wild', text: 'Hạ kẻ cản đường ở cuối dấu chân', name: 'Kẻ Đòi Khiêng Hộ', type: 'knight', guards: 6, at: 'end', say: 'Ông chủ không cho ta khiêng. Ông bảo thứ này phải tự vác.' },
    { do: 'reach', region: 'crypt2', text: 'Theo vụn gỗ xuống Hầm Mộ tầng hai', prop: 'shavings', name: 'Vụn gỗ thông', at: 'mid', say: 'Vụn gỗ thông rơi dọc lối đi, loại rẻ nhất. Hai mươi bốn năm ông chưa lấy gỗ ấy đóng cho ai.' },
    { do: 'boss', region: 'crypt3', text: 'Giằng lại chiếc đinh từ tay Malgrath', boss: 'boss' },
  ],
  coins: [
    { do: 'reach', region: 'salt', text: 'Theo vệt nước qua Đồng Muối Trắng', prop: 'coinheap', name: 'Chồng xu ướt', at: 'mid', say: 'Vệt nước hết ở đây. Còn lại vài chồng xu ướt, mười đồng một. Kẻ vứt tiền đi thì không xếp thế này. Quanh đó toàn dấu tay bốc muối.' },
    { do: 'gather', region: 'salt', text: 'Giành lại xu từ lũ ăn muối', item: { id: 'wetcoin', name: 'Xu Ướt Khía Rìa', color: '#ffcf5a' }, from: 'salter', n: 6 },
    { do: 'slay', region: 'salt', text: 'Hạ kẻ đang bốc trộm xu', name: 'Mercer Bụng Muối', type: 'salter', guards: 5, at: 'far', say: 'Đủ tiền rồi... sao đò vẫn chưa tới?' },
    { do: 'talk', region: 'salt', text: 'Hỏi ông già dưới chân hải đăng', npc: 'orsel', lines: COIN_TALK('Đêm trước ngươi có đi ngang mấy nấm mồ mới, phải không? Giày còn dính đất. Thôi, ta không hỏi.'), turn: ['verdict', { bell: { lines: COIN_TALK('Đêm trước gió đưa sang một tiếng chuông nhỏ. Bảy mươi tư tiếng, không thiếu tiếng nào. Ai đánh mà đếm kỹ thế?') } }] },
  ],
  lamp: [
    { do: 'use', region: 'salt', text: 'Tìm thấu kính trong xác thuyền', prop: 'lens', name: 'Thấu kính', n: 3, ambush: { foes: ['salter', 'drowned'], n: 6 }, say: [
      'Miếng kính bọc ba lớp vải dầu, nhét rơm quanh mép. Kẻ giấu nó sợ nó vỡ.',
      'Miếng này quấn trong một tấm áo tơi. Trong túi áo còn hai đồng xu.',
      'Miếng thứ ba có vành đồng, khắc chữ: Orsel, giữ đèn. Bốn con ốc tháo ra được gói riêng, không thiếu con nào.',
    ] },
    { do: 'use', region: 'salt', text: 'Lắp kính và lau bấc đèn', prop: 'beacon', name: 'Hải đăng', n: 1, hold: 4, keep: true, say: [
      'Bình dầu đầy sẵn. Dầu hai mươi lăm năm, bên trên đóng một lớp bụi, bên dưới vẫn trong.',
    ] },
    { do: 'guard', region: 'salt', text: 'Giữ hải đăng tới khi bấc bén', prop: 'beacon', name: 'Hải đăng', waves: 3, foes: ['salter', 'drowned'], size: 7 },
    { do: 'reach', region: 'salt', text: 'Theo luồng sáng ra mép cảng', at: 'end', say: 'Luồng sáng quét qua mặt cảng. Dưới nước có một ngọn đèn nháy trả lời, ba ngắn, một dài. Tàu xin vào bến.' },
  ],
  hope: [
    { do: 'reach', region: 'wreck', text: 'Xuống lòng tàu Hi Vọng', at: 'mid', say: 'Võng vẫn mắc thành hàng. Cái nào cũng trĩu xuống, đều đều, như có người vừa trở mình.' },
    { do: 'use', region: 'wreck', text: 'Đóng ba cửa ngăn nước', prop: 'hatch', name: 'Cửa ngăn nước', n: 3, hold: 1.5, within: 60, lapse: 'Nước đẩy bung cửa rồi. Đóng lại từ đầu, chạy nhanh hơn!', ambush: { foes: ['drowned'], n: 4 }, who: ['Bà Cụ Nằm Mạn', 'Người Cha', 'Cậu Bé Đếm Số'], say: [
      'Tới chưa cháu? Bà nằm mạn bên này, không nhìn thấy đèn.',
      'Khoang tôi ngập trước. Tôi đưa con lên boong cho một người. Tôi quên hỏi tên người ta.',
      'Chú thủy thủ xuống xuồng đi gọi người. Chú dặn cháu đếm tới một nghìn. Cháu lộn mấy lần rồi.',
    ] },
    { do: 'slay', region: 'wreck', text: 'Hạ kẻ ôm sổ hành khách', name: 'Quản Khoang Aldous', type: 'drowned', guards: 5, at: 'mid', say: 'Chưa ai được xuống... Tôi chưa điểm danh xong.' },
    { do: 'use', region: 'wreck', text: 'Đọc sổ hành khách', prop: 'ledger', name: 'Sổ hành khách', n: 1, hold: 3, say: [
      'Ba trăm mười hai tên. Cột cuối đề: đã xuống tàu. Cả cột để trống. Ở trang thủy thủ có một tên bị gạch, nét bút chì rất nhẹ.',
    ] },
  ],
  vorr: [
    { do: 'use', region: 'harbor', text: 'Treo đèn dọc luồng vào cảng', prop: 'lantern', name: 'Cọc đèn luồng', n: 4, keep: true, ambush: { foes: ['drowned', 'siren'], n: 6 }, say: [
      'Đèn bén. Ngoài khơi, một tiếng chuông tàu.', 'Tiếng chuông gần hơn. Có cả tiếng xích neo.', 'Trên mặt nước nổi lên một cái mũ thủy thủ. Bên trong khâu chữ: Brannoc.', 'Cầu Tàu Số Chín rung lên. Có thứ rất lớn vừa tựa vào nó, nhẹ nhàng, đúng cách.',
    ] },
    { do: 'boss', region: 'harbor', text: 'Gặp Thuyền Trưởng Ysmay Vorr', boss: 'captain' },
    { do: 'use', region: 'harbor', text: 'Đọc sổ cho hành khách xuống tàu', prop: 'ledger', name: 'Sổ hành khách', n: 1, hold: 8, say: [
      'Ngươi đọc từng tên. Từng tiếng thưa, từng bước chân qua ván. Cậu bé thưa sau cùng, vì còn dở đếm: chín trăm chín mươi chín, một nghìn.',
    ] },
  ],
  shoe: [
    { do: 'use', region: 'den', text: 'Lấy chiếc giày dưới khe đá', prop: 'shoe', name: 'Khe đá', n: 1, hold: 5, ambush: { foes: ['ghoul', 'hound'], n: 9 }, say: [
      'Ngươi thò tay xuống, còn thiếu một đốt ngón. Rồi có gì đó ở dưới đẩy chiếc giày lên, vừa tới tay ngươi.',
    ] },
    { do: 'talk', region: 'coral', text: 'Đem giày cho Mận', npc: 'man', lines: [
      N('Đúng nó rồi! Ơ, sao nó còn ấm?'),
      N('Cậu buộc dây hộ tớ. Tớ toàn buộc tuột.'),
      'Ngươi quỳ xuống. Ngón tay ngươi tự thắt lấy một cái nút, chặt, gọn, không ai dạy.',
      N('Cậu buộc giống bà liệm người ở chợ ghê. Đi thôi, tớ biết đường ra bến. Cứ nhìn xem họ quay mặt về đâu.'),
    ] },
    { do: 'escort', region: 'coral', text: 'Dắt Mận xuyên Rừng Người Chờ', npc: 'man', to: 'end', foes: ['siren', 'drowned'], say: MAN_TALK('Cậu tên gì? Không nói à. Có gì đâu mà phải giấu.'), turn: ['verdict', { bell: { say: MAN_TALK('Cậu là người treo cái chuông nhỏ, đúng không? Ở đây cũng nghe. Tớ đếm theo tới hai mươi.') } }] },
  ],
  seat: [
    { do: 'reach', region: 'ferry', text: 'Xuống Bến Đò Vong', at: 'mid', say: 'Ghế nào có khách thì đèn ghế ấy cháy. Ngươi cúi xuống sông. Đèn không có bóng, đá không có bóng. Ngươi thì có, nhỏ bằng một đứa trẻ.' },
    { do: 'use', region: 'ferry', text: 'Tìm ngọn đèn giấy không cháy', prop: 'lantern', name: 'Đèn giấy', n: 4, right: 2, ambush: { foes: ['wraith', 'drowned'], n: 5 }, say: [
      'Ghế một, bà bán củi. Đèn còn cháy tức là có khách. Khách không thích ai sờ vào đèn của mình.',
      'Ghế hai, một đứa chưa kịp đặt tên. Đèn nó nhỏ hơn, nhưng cháy đều. Đừng chạm nữa.',
      'Ghế bảy mươi tư. Đèn tắt, nhưng giấy được thay mới. Tên trên đó là hai tiếng ngắn. Ngươi nhận ra tên mình.',
      'Ghế bảy mươi ba, người quét chuồng ngựa. Ông nhấc đèn né tay ngươi, rồi chỉ sang ghế bên cạnh.',
    ] },
    { do: 'boss', region: 'ferry', text: 'Gặp Người Lái Đò', boss: 'ferryman' },
    { do: 'talk', region: 'ferry', text: 'Nghe Người Lái Đò nói', npc: 'ferryman', lines: SEAT_TALK('Hai mươi bốn người ngươi lấp, đêm nay họ nằm yên. Trên kia không ai biết. Ở đây thì cả đò biết.'), turn: ['verdict', { bell: { lines: SEAT_TALK('Trên kia có ai treo cái chuông nhỏ. Nửa đêm ta gõ mạn một tiếng, nó đáp lại một tiếng.') } }] },
  ],
  crossing: [
    { do: 'talk', region: 'wild', text: 'Ra cổng thành xem ai gõ', npc: 'malgrath', lines: [
      'Malgrath đứng dưới ngọn đèn canh, đầu trần, ôm hộp đinh. Thấy ngươi, ông lùi lại một bước, như người gõ nhầm nhà.',
      D('Ta gõ có to quá không? Lâu lắm rồi ta không gõ cửa nhà ai.'),
      D('Dưới hầm nghe được cả bến. Gõ mạn bảy mươi tư tiếng, tiếng cuối nghe rỗng. Ta biết thiếu ai. Ta biết từ đêm đầu tiên.'),
      D('Chỗ ấy cho ta xin. Ta gọi con dậy mà không hỏi con một câu. Giờ ta hỏi.'),
      D('Khoan trả lời. Đi với ta ra bến đã. Hồi dịch, đường ấy ai cũng đi xuôi, có mình ta đi ngược.'),
    ] },
    { do: 'escort', region: 'coral', text: 'Đi cùng Malgrath ra bến', npc: 'malgrath', to: 'end', foes: ['siren', 'drowned', 'salter'], say: [
      'Đi chậm thôi con. Để ta chào từng người.', 'Bà Hanna. Mùa thứ hai. Bánh của bà ta vẫn nhớ.', 'Thầy Corvin. Mùa thứ chín. Nó viết chữ đẹp lắm thầy ạ.',
      'Bà Berta, mùa thứ mười lăm. Con trai bà vẫn thức khuya.', 'Kéo cổ áo lên con. Giờ con biết lạnh rồi.',
    ] },
    { do: 'moor', region: 'ferry', text: 'Kéo đò vào bến', prop: 'mooring', name: 'Cọc buộc đò', n: 3, waves: 3, foes: ['drowned', 'wraith'], size: 8, calls: [
      ['Malgrath', 'Con giữ kín cho ta nên bến vắng. Ta quen rồi. Dây nào chùng thì con chạy tới dây ấy.'],
      ['Malgrath', 'Kéo một mình nặng lắm, ta biết. Hai mươi bốn cái hòm, lần nào ta cũng vác một mình.'],
      ['Malgrath', 'Đoạn cuối. Bảy mươi ba người mà không ai kêu nặng. Con cũng không kêu. Giống ta quá, ta không mừng.'],
    ], turn: ['verdict', { bell: { crew: true, size: 11, calls: [
      ['Gorrim', 'Cả phố ra đây rồi! Một dây để bọn ta kéo. Ngươi lo hai dây kia, và đừng để thứ gì cắn bọn ta!'],
      ['Selvane', 'Bảy mươi ba! Tôi đếm to đấy nhé! Kéo!'],
      ['Malgrath', 'Họ ra thật à con? Hai mươi lăm năm ta toàn đi lối khuất. Đi lối này sáng quá.'],
    ] } }] },
    { do: 'reach', region: 'ferry', text: 'Nhìn vào lòng đò', at: 'end', seen: true, say: 'Bảy mươi ba người ngồi kín, không ai nói gì. Họ nhích vào nhau, dù chỗ trống vẫn đủ rộng.' },
  ],
};

/**
 * Hồi Hai nhớ người chơi là ai: năm lớp, và lựa chọn cuối chương Món Nợ. Cùng dạng `weave` ở origins.js: [khóa][chương][đoạn][vị trí].
 * Lớp và lựa chọn không bao giờ chèn cùng một đoạn, nên vị trí nào cũng tính theo lời gốc.
 */
export const WEAVE2 = {
  necromancer: {
    coins: { close: { 3: M('Ngươi gọi thử họ rồi, ta biết. Không ai thưa, vì họ đứng xa quá chỗ tiếng ngươi tới được.') } },
    shoe: { open: { 2: N('Mấy bộ xương kia là bạn cậu à? Sao họ không đi giày?') } },
    seat: { memory: { 1: 'Về sau ngươi học được nghề gọi người chết dậy. Chưa ai dạy ngươi hỏi xem lúc ấy họ đang ngồi ở đâu.' } },
  },
  barbarian: {
    coins: { close: { 3: M('Phương bắc các ngươi thiêu người chết, khỏi tốn xu. Ta vẫn chưa hiểu họ sang sông bằng gì.') } },
    shoe: { open: { 2: N('Cậu to thế này thì ngồi mấy chỗ?') } },
    seat: { memory: { 1: 'Phương bắc đặt tên ngươi là Đứa Không Lạnh. Cái lạnh của ngươi thì ở lại dưới đò, chỗ ghế bảy mươi tư.' } },
  },
  sorceress: {
    lamp: { open: { 3: O('Ngươi châm lửa bằng tay không à. Vậy khỏi lo cái bấc. Chỉ lo mấy miếng kính.') } },
    shoe: { open: { 2: N('Cậu làm lửa nữa đi, nhỏ thôi. Mẹ bảo nghịch lửa thì đái dầm.') } },
    seat: { memory: { 1: 'Tay ông chạm tay ngươi lúc nhận xu. Từ đó cho tới mùa đông vừa rồi, than đỏ cũng không làm ngươi bỏng.' } },
  },
  paladin: {
    coins: { close: { 3: M('Các sơ dạy ngươi là linh hồn tự bay lên. Ừ. Ta cứ đặt xu, phòng khi trời gió.') } },
    shoe: { open: { 2: N('Khiên to thế. Ngồi lên trượt dốc được không?') } },
    seat: { memory: { 2: 'Ngươi kéo chuông Tu Viện bao nhiêu năm, lần nào cũng bảy mươi tư nhịp thì buông. Chưa ai dặn ngươi con số ấy.' } },
  },
  amazon: {
    lamp: { open: { 3: O('Mắt ngươi tinh thì đi trước. Nhớ nhìn chỗ nào muối bị xới lên rồi vuốt phẳng lại.') } },
    shoe: { open: { 2: N('Cậu đi khẽ ghê. Nhưng tớ vẫn nghe thấy. Trốn tìm là tớ bắt được cậu.') } },
    seat: { memory: { 1: 'Chó săn chưa bao giờ đánh hơi ra ngươi. Chúng không nhầm. Ngươi còn để quên một nửa dưới đò.' } },
  },
  keeper: {
    coins: { open: { 3: M('Chuyện của ngươi ta chưa nói với ai. Nhưng ông ta đi dọc cả phố, trước cửa nhà nào cũng có vũng nước. Giấu không được lâu đâu.') } },
    vorr: { open: { 3: B('Bạn cũng là người hay giữ kín, tôi nhìn là biết. Giữ được bao lâu rồi? Tôi thì hai mươi lăm năm.') } },
    crossing: { open: { 3: M('Ngươi bảo đừng nói với ai. Ta không nói. Vậy mà sáng nay trước lều ta có ba ổ bánh, không nhà nào nhận.') } },
  },
  bell: {
    coins: { open: { 3: M('Ông ta đi ngang giếng thì cái chuông nhỏ tự rung một tiếng. Cả phố mở cửa ra xem. Không ai kêu.') } },
    vorr: { open: { 3: B('Người qua đèo kể bạn treo cái chuông nhỏ giữa thành, bắt ai cũng phải nghe. Nghe thế tôi mới dám nhờ bạn.') } },
    crossing: { open: { 3: M('Cả phố đang thức. Họ biết chuyện chỗ ngồi rồi. Bốn người đã tới xin ngồi thay. Ta đuổi về cả, nhà ai cũng có trẻ con.') } },
  },
};
