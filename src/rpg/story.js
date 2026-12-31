import { REGIONS, nextRegion } from '../world/regions.js';
import { SETTLERS } from '../town/settlers.js';
import { grant } from './gifts.js';
import { origin, ORIGINS, weave } from './origins.js';
import { PAGES, pagesOf, SETS_OF_PAGES, spotsOf } from './pages.js';
import { ACT2, CHAPTER_STEPS, FATE_ASK, FATES, WEAVE2 } from './story2.js';
import { Voice } from './voices.js';

export const FOLK = { smith: 'Gorrim', merchant: 'Selvane', seer: 'Morwen' };
const NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** Mọi người biết nói: trong thành, ngoài bãi, và khách ghé qua một cảnh. */
export const nameOf = (id) => FOLK[id] ?? SETTLERS[id]?.name ?? id;
const regionOf = (id) => SETTLERS[id]?.region ?? 'town';
/** «Morwen trong thành», «Orsel ở Đồng Muối Trắng». */
export const whereIs = (id) => `${nameOf(id)} ${regionOf(id) === 'town' ? 'trong thành' : `ở ${REGIONS[regionOf(id)].name}`}`;
export const ROMAN = ['Chương I', 'Chương II', 'Chương III', 'Chương IV', 'Chương V', 'Chương VI', 'Chương VII', 'Chương VIII', 'Vĩ thanh', ...ACT2.map((_, i) => `Hồi Hai, chương ${NUMERALS[i]}`)];

// Lời kể là chuỗi trần; lời thoại là [ai, câu].
const G = (text) => ['smith', text], S = (text) => ['merchant', text], M = (text) => ['seer', text];

/** Màn mở đầu của ván mới, theo lớp đang chơi. Lớp chỉ chốt sau khi mọi module đã nạp nên phải hỏi lúc cần. */
export const intro = () => origin().intro;
/** Giữ cho nơi gọi cũ: cảnh thoại nhận hằng này thì tự đổi sang `intro()`. */
export const INTRO = ORIGINS.necromancer.intro;

// Bộ đếm có sau; bản lưu cũ hơn chỉ còn dấu "đã hạ trong vòng này" của vùng. Boss trong Khe Nứt chỉ là bóng nên trừ ra.
const slain = (id, region) => (g) => Number((g.feats?.n[`boss:${id}`] ?? 0) - (g.feats?.n[`rift:${id}`] ?? 0) > 0 || Boolean(g.zones.records?.[region]?.memo?.boss));
const been = (g, id) => Number(Boolean(g.quests?.camps.some((c) => c.region === id)));
/** Số lần Malgrath đã ngã trong Hầm Mộ; bóng của hắn trong Khe Nứt không tính. */
const fallen = (g) => g.zones.depth - 1 + Number(!g.boss.alive);
const ISOLDE = { text: 'Hạ Nữ Tu Viện Trưởng Isolde ở Đèo Băng Khóc', goal: 1, region: 'frost', have: slain('abbess', 'frost') };
const RUINS = { text: 'Tới Tu Viện Đổ Nát', goal: 1, region: 'abbey', have: (g) => been(g, 'abbey') };

/**
 * Mỗi chương: `giver` mở và khép chuyện; `aim.have(game, story)` đọc trạng thái có sẵn nên việc làm trước khi nghe chuyện vẫn tính.
 * `hush`: câu bâng quơ của từng người trong lúc chương đang dở, hiện ở đầu bảng cửa hàng.
 */
export const CHAPTERS = [
  {
    id: 'knock', name: 'Tiếng Gõ Cửa', giver: 'smith',
    // `before`: bản lưu có trước cốt truyện không biết tới cảnh giữ cổng, từ cấp 4 hoặc 20 quái coi như đã qua.
    aim: { text: 'Canh cổng thành ở Hoang Dã', goal: 1, region: 'wild', have: (_, story) => Number(story.guarded), before: (g) => g.player.level >= 4 || g.feats?.n.kills >= 20 },
    open: [
      G('Đứng xa lò ra. Lửa này để rèn, không để sưởi cho kẻ nói chuyện với xác.'),
      G('Đêm qua mẹ ta về gõ cửa. Ta chôn bà mười một năm rồi. Bà hỏi sao ta chưa thắp đèn.'),
      G('Ta không mở. Đêm nay ra cổng đứng canh giúp ta, đừng để chúng gõ bung cả chốt. Nếu thấy bà, cứ để bà gõ.'),
    ],
    memory: [
      'Tối. Mùi gỗ mới, mùi vôi. Trần thấp đến mức ngươi không ngồi dậy được.',
      'Một sợi dây buộc quanh ngón trỏ, chạy lên một lỗ nhỏ trên nắp gỗ.',
      'Sợi dây giật một cái. Ở rất xa bên trên, có tiếng chuông.',
    ],
    close: [
      G('Đêm nay chỉ còn một tiếng gõ. Ta nhận ra tay bà. Ta thắp đèn rồi.'),
      G('Tay ngươi. Vết hằn đó. Ai buộc dây cho ngươi?'),
      G('Thôi, đừng trả lời. Selvane đang cần một người không sợ hang tối.'),
    ],
    hush: { smith: 'Đứng gần cổng thôi. Nghe gõ thì đếm, ta cũng đang đếm.', merchant: 'Khách nào sống qua tuần này, tôi bớt cho một phần mười.', seer: 'Ngươi bước vào mà nến của ta không lay. Lạ thật.' },
    reward: { gold: 120, xp: 60, mats: { bone: 6 }, item: 2 },
  },
  {
    id: 'gate', name: 'Những Người Bị Khóa Ngoài', giver: 'merchant',
    aim: { text: 'Dọn sạch Hang Quỷ Đói ở Hoang Dã', goal: 1, region: 'den', have: (g) => Number(g.den.rewarded) },
    open: [
      S('Đêm đóng cổng, tôi là người giữ chìa. Bên ngoài còn sáu mươi mốt người.'),
      S('Họ chạy vào cái hang ngoài Hoang Dã, chờ sáng. Sáng hôm đó cổng không mở. Sáng hôm sau cũng không.'),
      S('Bây giờ người ta gọi chỗ ấy là Hang Quỷ Đói.'),
      S('Họ còn đói ở trong đó, chưa ai được nằm yên. Tôi khóa họ ở ngoài, tôi không thể để họ như thế mãi.'),
      S('Dọn sạch nó giúp tôi. Đừng đếm họ. Tôi đếm rồi.'),
    ],
    memory: [
      'Tiếng xẻng. Đất rơi lộp bộp trên nắp gỗ, thưa dần, rồi hết.',
      'Nắp bật ra. Một người đàn ông quỳ trên miệng hố, móng tay gãy sạch, quai đèn lồng ngậm giữa hai hàm răng.',
      'Ông ta nhìn ngươi rất lâu. Rồi cởi áo khoác quấn ngươi lại, cài chiếc cúc gỗ duy nhất.',
    ],
    close: [
      S('Trong hang có một chiếc giày trẻ con, phải không? Không, đừng nói.'),
      S('Thành này chôn trẻ con với một sợi dây buộc ngón tay, nối lên cái chuông nhỏ trên mộ. Lỡ chôn nhầm đứa còn sống thì chuông rung.'),
      S('Cả đời tôi chỉ nghe rung có một lần. Đi hỏi Morwen ấy. Bà ấy là người buộc dây.'),
    ],
    hush: { smith: 'Chốt cổng đó ta rèn. Chốt tốt quá nên mới ra nông nỗi.', merchant: 'Sáu mươi mốt. Tôi nhớ hết mặt.', seer: 'Selvane chưa ngủ từ đêm đóng cổng. Đừng mặc cả lúc nửa đêm.' },
    reward: { gold: 200, xp: 150, mats: { cloth: 8, steel: 4 }, item: 2 },
  },
  {
    id: 'mire', name: 'Bà Đỡ Của Đầm Lầy', giver: 'seer',
    aim: { text: 'Hạ Mẹ Đầm Lầy ở Đầm Lầy Sương Độc', goal: 1, region: 'swamp', have: slain('matron', 'swamp') },
    open: [
      M('Ngồi đi. Ngươi tới hỏi sợi dây, ta biết. Ta khâm liệm cho thành này bốn mươi năm, muốn hiểu sợi dây thì nghe từ đầu.'),
      M('Mùa dịch, hết ván đóng hòm. Trẻ con thì thả xuống đầm. Bà đỡ của thành đứng trên bờ, nhận ra từng đứa mình đã đón.'),
      M('Đêm thứ ba bà ấy lội xuống tìm. Đầm giữ bà lại, và bắt bà đẻ mãi.'),
      M('Bây giờ người ta gọi bà là Mẹ Đầm Lầy. Thứ bà đẻ ra đã bò tới đường vào thành.'),
      M('Trong thành không ai dám lội xuống, ngươi thì dám. Cho bà nghỉ đi. Sợi dây để khi ngươi nghe đủ, ta sẽ nói.'),
    ],
    memory: [
      'Căn nhà không có cửa sổ, vì nó nằm dưới đất. Người đàn ông dạy ngươi đếm bằng đinh đóng hòm.',
      'Mỗi mùa đông ông vác xẻng lên nghĩa địa một lần. Khi về, ông bỏ thêm một chiếc đinh vào hộp của ngươi.',
      'Có lần ngươi hỏi chiếc đinh ấy là gì. Ông bảo: một năm.',
    ],
    close: [
      M('Gọi một người chết dậy thì dễ. Giữ cho nó sống mới khó. Phải có cái cho nó ăn, và thứ duy nhất nuôi được là chỗ nằm của người khác.'),
      M('Mỗi năm một nấm mồ. Nghĩa địa thành này rỗng từ lâu rồi, trước cả khi có kẻ về gõ cửa.'),
      M('Đừng hỏi ta ai ăn. Hỏi Gorrim xem cái lò trên cao nguyên đốt những gì.'),
    ],
    hush: { smith: 'Đừng uống nước đầm. Cũng đừng gọi tên ai ở đó.', merchant: 'Bà ấy đỡ tôi ra đời đấy. Nói với bà là tôi vẫn khỏe.', seer: 'Bà ấy ghét người ta đi chân bẩn vào nhà. Ngươi thì lội bùn mà tới.' },
    reward: { gold: 350, xp: 300, mats: { soul: 3, ruby1: 1 }, item: 2 },
  },
  {
    id: 'kiln', name: 'Lò Không Tắt', giver: 'smith',
    aim: { text: 'Hạ Khổng Lồ Tro ở Cao Nguyên Tro Tàn', goal: 1, region: 'ash', have: slain('colossus', 'ash') },
    open: [
      G('Morwen bảo ngươi hỏi cái lò đốt gì à? Ta đúc một người sắt cao bằng tháp chuông, để bế xác vào lò cho người sống khỏi lây.'),
      G('Hết xác thì nó phải dừng. Nó không dừng. Nó ra đường, bế những người còn đi được.'),
      G('Nó còn đi trên cao nguyên thì còn người bị bế vào lò. Khói ấy đêm đêm vẫn trôi về đây.'),
      G('Ta bỏ nó lại trên cao nguyên rồi về đây rèn móng ngựa. Phá nó đi. Ta không dám.'),
    ],
    memory: [
      'Ông không biết chải tóc cho trẻ con. Ông cầm lược xương, chải như cào cỏ, rồi xin lỗi.',
      'Có lần ông cõng ngươi lên phố ban đêm. Sau một cánh cửa, lũ trẻ đang hát vè về lão gác mộ nói chuyện với bia đá.',
      'Ngươi hát theo, thích lắm, chưa hiểu bài vè nói về ai. Mal, Mal, lão Malgrath.',
    ],
    close: [
      G('Đêm qua trời phía cao nguyên tối hẳn. Ta biết là xong rồi.'),
      G('Malgrath là ai trước khi thành Chúa Tể Hài Cốt à? Là người gác mộ. Lương ba đồng một tuần. Huyệt đào thẳng, kể cả cho người nghèo.'),
      G('Mùa dịch, một đêm ông ta chạy vào đây mượn xẻng. Ta hỏi để làm gì. Ông ta bảo: có chuông rung.'),
      G('Ta cũng nghe. Cả thành nghe. Ta quay vào, đập búa to hơn.'),
    ],
    hush: { smith: 'Khớp cổ nó yếu. Dụ nó húc vào cột than là vỡ giáp.', merchant: 'Gorrim rèn ban đêm để khỏi nằm mơ.', seer: 'Lửa ấy không ác. Nó chỉ làm đúng việc được giao.' },
    reward: { gold: 500, xp: 450, mats: { steel: 12, soul: 3 }, item: 3 },
  },
  {
    id: 'bells', name: 'Chuông Át Chuông', giver: 'merchant',
    get aim() { return REGIONS.frost ? ISOLDE : RUINS; }, // bản dựng chưa có Đèo Băng Khóc thì vẫn đi tiếp được
    open: [
      S('Gorrim kể rồi à? Vậy đến lượt tôi.'),
      S('Đêm chuông rung, viện trưởng Isolde sai đánh chuông lớn của Tu Viện, đánh tới sáng. Để không ai phải nghe cái chuông nhỏ.'),
      S('Sáng ra im hẳn. Bà ta giảng rằng im lặng là ơn trời.'),
      S('Tu Viện sập rồi. Bà ta dắt các nữ tu lên Đèo Băng Khóc, cầu nguyện tới lúc đông cứng, và vẫn chưa thôi.'),
      S('Bà ta còn cầu thì chuyện đêm ấy chưa xong, mà tôi muốn nó xong. Lên đó bảo bà ta thôi đi.'),
    ],
    memory: [
      'Đêm đó trời đóng băng. Sợi dây ngấm nước mưa, lạnh dần, rồi co lại.',
      'Dây co thì kéo ngón tay. Ngón tay kéo chuông.',
      'Không ai giật dây cả. Trong hòm không có ai thở.',
    ],
    close: [
      S('Hồi bé tôi có một người bạn ngồi cùng bàn. Mùa dịch, nó chết. Chôn ở hàng cuối, sát tường, sợi dây buộc ngón trỏ trái.'),
      S('Cái chuông đêm ấy là chuông của nó. Tôi biết, vì tôi nằm đếm. Bảy mươi tư tiếng.'),
      S('Malgrath đào lên. Ông ấy thấy nó chết thật rồi. Cả thành không ai chịu đào, nên ông ấy không chịu lấp.'),
      S('Bạn vẫn chưa hỏi tên nó là gì. Bạn biết rồi mà. Đi gặp Morwen đi.'),
    ],
    hush: { smith: 'Chuông nhỏ kêu đanh lắm. Búa ta không át nổi đâu.', merchant: 'Bảy mươi tư tiếng. Có đêm tôi vẫn đếm lại.', seer: 'Isolde từng xin ta xem bài. Ta lật lên, bà ta úp lại.' },
    reward: { gold: 700, xp: 600, mats: { soul: 5, sapphire2: 1 }, item: 3 },
  },
  {
    id: 'malgrath', name: 'Người Gác Mộ', giver: 'seer',
    // Đếm từ lúc chương này bắt đầu: hạ hắn trước khi biết chuyện thì chưa phải là câu trả lời.
    aim: { text: 'Hạ Malgrath ở tầng cuối Hầm Mộ', goal: 1, region: 'crypt3', have: (g, story) => Math.max(0, fallen(g) - story.from) },
    open: [
      M('Ta khâm liệm ngươi. Ta buộc sợi dây ấy, đúng ngón này. Lúc đó ngươi đã lạnh từ hôm trước.'),
      M('Malgrath gọi ngươi dậy, rồi nuôi ngươi bằng mộ của cả thành. Người chết mất chỗ nằm thì biết đi đâu? Chúng về nhà, gõ cửa.'),
      M('Ông ta xuống hầm không phải để cầm quân. Ông ta xuống để ngồi chặn cửa. Lần nào ông ta ngã, ngoài kia cũng dữ thêm một bậc.'),
      M('Dữ thêm thì vẫn phải xuống. Có điều ngươi chỉ hiểu khi thấy ông ta ngã, ta kể thay không được.'),
      M('Chưa nhớ ra mình là ai thì ngươi không gỡ được cho ai, kể cả cho ông ta.'),
      M('Xuống tầng cuối đi. Nhìn tay ông ta trước khi nhìn lưỡi hái.'),
    ],
    memory: [
      'Ông ngã, và lần này ngươi nhìn. Mười ngón tay không có móng. Chúng chưa bao giờ mọc lại.',
      'Vạt áo ông thiếu một chiếc cúc gỗ.',
      'Ông hỏi một câu, nhỏ đến mức quân của ông cũng không nghe được: con có lạnh không?',
      'Ngươi nhớ ra đêm ông đưa ngươi ra khỏi thành. Ông cất hết trí nhớ của ngươi vào hộp đinh, vì kẻ không nhớ mình là ai thì người chết không lần ra được.',
    ],
    close: [
      M('Ông ta sẽ lại dậy. Nợ chưa trả thì chủ nợ không cho chết. Ngươi còn sống ngày nào, ông ta còn phải ngồi dưới đó ngày ấy.'),
      M('Muốn trách ai thì trách. Ta buộc dây. Gorrim đập búa. Selvane nằm đếm. Isolde đánh chuông. Chỉ có một người đi tìm xẻng.'),
      M('Tấm liệm này ta may cho ông ta từ mùa đông ấy. Ngươi mặc đi. Ông ta không nằm thì không cần tới.'),
      M('Còn vết nứt tím giữa thành thì không phải của ông ta. Nó mở ra từ phía ngươi.'),
    ],
    hush: { smith: 'Gặp ông ta thì nói ta không đòi cái xẻng nữa.', merchant: 'Hầm mộ chưa bao giờ khóa từ bên ngoài. Bạn hiểu chưa?', seer: 'Nhìn tay ông ta. Đừng nhìn vương miện.' },
    reward: { gold: 1000, xp: 900, mats: { soul: 6 }, item: 3, outfit: 'king' },
  },
  {
    id: 'debt', name: 'Món Nợ', giver: 'seer',
    aim: { text: 'Khép một Khe Nứt kịp giờ', goal: 1, region: 'rift', have: (g) => Number((g.rift?.best ?? 0) > 0) },
    open: [
      M('Ngươi hỏi vì sao lại từ phía ngươi à? Vì bao người đã mất chỗ nằm để nuôi ngươi.'),
      M('Hai mươi bốn năm, hai mươi bốn chỗ nằm bị lấy mất. Mất chỗ nằm thì để lại lỗ. Lỗ liền vào nhau thành vết nứt.'),
      M('Còn hở thì họ còn lang thang, còn về gõ cửa.'),
      M('Bước vào, khép một vết lại. Mỗi vết khép là một người được nằm xuống.'),
      M('Không ai bắt ngươi. Ngày đó cũng có ai bắt ông ta đâu.'),
    ],
    memory: [
      'Phía sau vết nứt là nghĩa địa Valdrak, mùa đông năm ấy. Hàng cuối, sát tường, một cái huyệt nhỏ còn mở.',
      'Cái xẻng dựng bên cạnh. Cán xẻng vừa tay ngươi.',
      'Ngươi lấp một xẻng đất. Ở rất xa bên trên, có tiếng chuông.',
    ],
    close: [
      G('Xẻng của ông ta ngày đó, ta mài lại rồi. Cầm lấy.'),
      S('Đêm nay tôi mở cổng bắc. Ai gõ cửa thì tôi hỏi tên trước đã.'),
      M('Vậy là thành này lại có người gác mộ. Về ngủ đi. À, mà ngươi có bao giờ ngủ đâu.'),
    ],
    hush: { smith: 'Cán xẻng ta thay gỗ tần bì. Bền hơn một đời người.', merchant: 'Vết nứt ấy hút hết hơi ấm quầy của tôi. Khép nó hộ đi.', seer: 'Vết nứt biết tên ngươi. Nó gọi thì đừng thưa.' },
    reward: { gold: 1500, xp: 1200, mats: { soul: 8, topaz2: 1 }, item: 3 },
  },
  // Từ đây trở xuống chỉ được nối thêm vào cuối: bản lưu nhớ chương bằng chỉ số.
  {
    id: 'winter', name: 'Mùa Đông Thứ Hai Mươi Lăm', giver: 'smith',
    aim: { text: 'Chặn Malgrath trước khi ông đóng chiếc đinh cuối', goal: 1, region: 'crypt3', have: (g, story) => Math.max(0, fallen(g) - story.from) },
    open: [
      G('Tuyết đầu mùa rồi. Ta vừa đếm lại thùng đinh đóng hòm. Thiếu một.'),
      G('Đêm qua có người vào đây lấy nó, để lại ba đồng trên đe. Lương một tuần của người gác mộ.'),
      G('Ngươi hạ ông ta rồi, ta biết. Vậy mà đêm qua ông ta vẫn lên tới đây. Ông ta dậy lại, và lại xuống hầm.'),
      G('Mỗi năm một nấm mồ, mỗi năm một chiếc đinh. Năm nay nghĩa địa rỗng rồi. Ngươi thử nghĩ xem ông ta định lấy mộ của ai.'),
      G('Ta không biết là mộ ai. Nhưng đinh đã đóng thì khó nhổ, đừng để ông ta đóng.'),
      G('Xuống giằng nó lại. Ông ta khỏe tay lắm, nhất là lúc ông ta tưởng mình đúng.'),
    ],
    memory: [
      'Ông ngã, mà tay vẫn nắm. Ngươi gỡ từng ngón một. Trong lòng bàn tay là chiếc đinh thứ hai mươi lăm.',
      'Sau ngai có một cái huyệt, vách thẳng, góc vuông, dài bằng một người lớn. Ông đào nó cho mình từ mùa đông đầu tiên.',
      'Hai mươi bốn năm, năm nào ông cũng ra đứng nhìn nó, rồi quay đi đào cái khác.',
      'Ngươi bỏ chiếc đinh vào túi áo. Trong túi đã có sẵn một chiếc cúc gỗ.',
    ],
    close: [
      G('Đinh của ta đây rồi. Ba đồng này, thêm ba đồng tiền xẻng năm ấy. Ta nợ ông ta hai tuần lương.'),
      M('Tuyết rơi bảy ngày rồi. Năm thứ hai mươi lăm không ai trả cả. Vậy mà ngươi vẫn đứng đây.'),
      M('Người chết mới phải ăn chỗ nằm của người khác. Ta liệm cho ngươi, ta biết ta đang nói gì.'),
      M('Vừa rồi ngươi ngáp.'),
    ],
    hush: { smith: 'Một chiếc đinh, loại ba phân. Ta có đếm mà.', merchant: 'Có ai đi về phía hầm mộ lúc gần sáng. Tôi nghe tiếng bước, bước nặng, như vác theo cái gì.', seer: 'Lá bài cuối ta chưa lật. Ta sợ nó tốt.' },
    reward: { gold: 2000, xp: 1500, mats: { soul: 9, ruby2: 1 }, item: 3 },
  },
  {
    id: 'sleep', name: 'Hàng Cuối, Sát Tường', giver: 'merchant',
    aim: { text: 'Lấp cái huyệt nhỏ sát tường thành, ngoài Hoang Dã', goal: 1, region: 'wild', have: (g, story) => Number(story.buried) },
    open: [
      S('Morwen gõ cửa từng nhà báo tin bạn ngáp. Bốn mươi năm khâm liệm, tôi chưa thấy bà ấy chạy bao giờ.'),
      S('Cái huyệt nhỏ vẫn còn mở. Hai mươi lăm mùa đông, tuyết đầy rồi lại tan, không ai dám lấp.'),
      S('Đi lấp nó đi. Không phải để trả nợ ai. Chỉ để đừng có ai ngã xuống đó nữa.'),
    ],
    memory: [
      'Đất đông cứng. Mỗi xẻng đổ xuống nghe như một tiếng gõ cửa.',
      'Lấp xong, ngươi ngồi xuống, tựa lưng vào bia. Mắt ngươi nặng trĩu. Ngươi không biết đó là bệnh gì.',
      'Ngươi ngủ.',
    ],
    close: [
      S('Dậy rồi à. Bạn ngủ ba ngày. Gorrim cấm cả phố đập búa, cấm cả ông ấy.'),
      S('Có người đắp áo cho bạn. Áo cũ, thiếu một chiếc cúc. Dấu chân từ phía hầm mộ đi lên, rồi lại đi xuống.'),
      S('Nào. Giờ thì hỏi đi.'),
    ],
    // Đoạn kết: lời kể sau câu thoại cuối cùng.
    coda: [
      'Ngươi hỏi tên mình.',
      'Selvane nói. Hai tiếng, ngắn thôi. Nghe như có người gọi về ăn cơm.',
      'Lần này ngươi thưa.',
    ],
    hush: { smith: 'Xẻng thì ngươi có rồi. Lần này đào ngược lại.', merchant: 'Ra khỏi cổng là thấy. Hàng cuối, sát tường.', seer: 'Buồn ngủ thì ngủ. Đừng hỏi ta xem có nên không.' },
    reward: { gold: 2500, xp: 2000, mats: { soul: 10, emerald2: 1 }, item: 3 },
  },
];
/** Hồi Hai chỉ nối vào cuối: bản lưu nhớ chỉ số chương. Bản có trước hồi này đã hết truyện thì `at` trỏ đúng chương đầu của nó. */
const ACT1 = CHAPTERS.length;
for (const c of ACT2) {
  const [first] = CHAPTER_STEPS[c.id] ?? c.steps ?? [{ text: c.name, region: regionOf(c.giver) }];
  CHAPTERS.push({ act: 2, memory: [], reward: {}, ...c, aim: { text: first.text, goal: 1, region: first.region, have: () => 0, ...c.aim } });
}
const indexOf = (id) => CHAPTERS.findIndex((c) => c.id === id), DEBT = indexOf('debt');

// Mọi nơi đọc lời của chương đều nhận bản của lớp đang chơi.
for (const c of CHAPTERS) for (const part of ['open', 'memory', 'close']) {
  const base = c[part];
  Object.defineProperty(c, part, { enumerable: true, get() {
    const own = origin().weave[c.id] ?? WEAVE2[origin().id]?.[c.id], lines = weave(own?.greet && part === 'open' ? [own.greet, ...base.slice(1)] : base, own?.[part]);
    return c.id === 'kiln' && part === 'memory' ? [...lines, ...origin().own] : lines;
  } });
}

/** Lựa chọn cuối chương Món Nợ. `weave` như ở origins.js; `end` thay hẳn lời khép chương; `after` là câu bâng quơ khi truyện đã hết. */
export const VERDICTS = {
  keeper: {
    name: 'Đừng nói với ai. Đưa ta cái xẻng.', sub: 'Gánh một mình, như ông đã gánh.', title: 'Người Gác Mộ', mats: { soul: 4, onyx2: 1 },
    told: 'Ngươi giữ kín chuyện này. Có người đã dựng cây xẻng của ông cạnh mấy nấm mộ trong thành.',
    weave: {
      winter: { open: { 1: G('Đất hàng cuối mới xới, thẳng tắp. Ta biết là ngươi. Ta không nói với ai.') } },
      sleep: { open: { 2: S('Tôi sẽ đứng trên tường cầm đèn. Bạn cứ làm như không thấy tôi.') }, memory: { 1: 'Trên tường thành có một ngọn đèn đứng yên. Nó đứng đó cho tới xẻng đất cuối cùng.' } },
    },
    after: { smith: 'Huyệt đào thẳng lắm. Ông ta mà thấy thì bằng lòng.', merchant: 'Tối qua có người gõ cửa. Tôi mời vào uống nước.', seer: 'Bài của ngươi trắng trơn. Ta thích thế.' },
  },
  bell: {
    name: 'Treo cái chuông nhỏ lên giữa thành.', sub: 'Để ai cũng phải nghe cho hết.', title: 'Kẻ Rung Chuông', mats: { soul: 4, sapphire2: 1 },
    told: 'Cái chuông nhỏ đã treo cạnh giếng. Đêm ấy cả thành thức để đếm.',
    end: [
      G('Xẻng của ông ta ngày đó, ta mài lại rồi. Cầm lấy. Lần này ta đi cùng.'),
      S('Đêm nay chuông nhỏ đánh bảy mươi tư tiếng. Tôi vẫn đếm, nhưng đếm to. Tới tiếng thứ ba mươi thì cả phố đếm theo.'),
      G('Ta có nghe. Ta để búa xuống.'),
      M('Vậy là cả thành thức. Ngươi cũng về ngủ đi. À, mà ngươi có bao giờ ngủ đâu.'),
    ],
    weave: {
      winter: { open: { 1: G('Từ hôm treo cái chuông nhỏ, trẻ con tranh nhau kéo. Lần nào ta cũng giật mình. Kệ.') } },
      sleep: { open: { 2: S('Mấy nhà trong phố hỏi có phải mang xẻng theo không. Tôi bảo cứ mang.') }, memory: { 1: 'Rồi có đèn ra khỏi cổng. Một ngọn, ba ngọn, bốn mươi ngọn. Không ai nói gì. Họ cúi xuống, xúc đất bằng tay.' } },
    },
    after: { smith: 'Chiều nào lũ trẻ cũng kéo chuông. Ta đập búa theo nhịp của chúng nó.', merchant: 'Đêm qua tôi ngủ một mạch tới sáng. Bạn thì sao?', seer: 'Có người tới xin học buộc dây. Ta dạy họ cách cởi.' },
  },
};
const ASK = [
  M('Đủ hai mươi bốn, nằm xuống cả rồi. Nhưng thành này vẫn tưởng người chết tự nhiên mà về, rồi tự nhiên mà đi.'),
  M('Cái chuông nhỏ trên mộ ngươi, ta vẫn giữ. Ngươi có muốn họ biết không?'),
];
// Bản lưu đã qua chương Món Nợ từ trước khi có lựa chọn: người kể kế tiếp hỏi thay Morwen.
const ASK_LATE = [
  G('Khoan. Morwen gửi ta một thứ cho ngươi. Cái chuông nhỏ trên mộ ngươi ngày ấy.'),
  G('Thành này vẫn tưởng người chết tự nhiên mà về, rồi tự nhiên mà đi. Ngươi có muốn họ biết không?'),
];

/** Tranh của một câu kể: `{id, beat}`, beat là câu thứ mấy của tranh đó; null nếu câu này không có tranh. */
export function artOf(text) {
  const { intro: first, own } = origin();
  for (const [id, lines] of [['intro', first], [`own-${origin().id}`, own], ...CHAPTERS.map((c) => [c.id, c.memory]), ['coda', CHAPTERS[ACT1 - 1].coda], ...Object.entries(FATES).map(([id, v]) => [`coda-${id}`, v.coda]), ...Object.values(VERDICTS).map((v) => ['sleep', [v.weave.sleep.memory[1]]])]) {
    const beat = lines.indexOf(text);
    if (beat >= 0) return { id, beat };
  }
  return null;
}

export const RUN = 7; // số trang thoại nhiều nhất trong một mạch

/** Cốt truyện. `at` là chương đang dở; `met` đã nghe mở chuyện; `done` việc của chương đã xong, còn phải về gặp người kể. */
export class Story {
  constructor(game) {
    Object.assign(this, { game, at: 0, met: false, done: false, from: 0, known: [], acc: 0, choice: null, pages: [], buried: false, guarded: false, heard: false, late: null, fate: null });
    this.voice = new Voice(game);
  }

  get chapter() { return CHAPTERS[this.at] ?? null; }
  /** 'open' chờ nghe chuyện, 'quest' đang làm, 'close' chờ về kể, 'end' hết truyện. */
  get phase() { return !this.chapter ? 'end' : this.done ? 'close' : this.met ? 'quest' : 'open'; }
  /** Chương có bước thì bước quyết định; không thì `aim` đọc trạng thái có sẵn. */
  get have() {
    const { aim, id } = this.chapter, through = this.game.deeds?.through(id) ?? null;
    return through === null ? Math.min(aim.goal, aim.have(this.game, this)) : Number(through) * aim.goal;
  }
  /** Bước đang làm của chương, null nếu chương không dùng bước hoặc chưa nhận. */
  get step() { return this.phase === 'quest' ? this.game.deeds?.step(this.chapter.id) ?? null : null; }
  /** Vùng mà việc chính đang chỉ tới: người kể, bước đang làm, hay đích của chương. */
  get region() { const c = this.chapter; return !c ? null : this.phase !== 'quest' ? regionOf(c.giver) : this.step?.region ?? c.aim.region; }

  // ---- Dấu của truyện để cảnh vật đọc
  #past(id) { return this.at > indexOf(id) || (this.chapter?.id === id && this.done); }
  /** Hải đăng ở Đồng Muối đã sáng: qua bước giữ đèn của chương Ngọn Đèn Bị Tắt. */
  get lit() { return this.#past('lamp') || Boolean(this.game.deeds?.passed('lamp', 'guard')); }
  /** Ba người trong lồng sắt đã về thành. */
  get saved() { return this.#past('kiln'); }
  /** Hồi một đã khép, Selvane mở cổng bắc. */
  get northern() { return this.at >= ACT1; }
  /** Dòng việc chính cho khung theo dõi. */
  get line() {
    const { chapter: c, phase } = this;
    if (!c) return '';
    if (phase !== 'quest') return `${phase === 'open' ? 'Gặp' : 'Về gặp'} ${whereIs(c.giver)}`;
    if (this.step) return this.game.deeds.line(c.id);
    if (this.game.scenes?.on(c.id)) return this.game.scenes.lineOf(c.id);
    return `${c.aim.text}${c.aim.goal > 1 ? `: ${this.have}/${c.aim.goal}` : ''}`;
  }

  waits(npc) { return this.chapter?.giver === npc && this.phase !== 'quest'; }
  hush(npc) { const own = this.chapter ? this.chapter.hush : FATES[this.fate]?.after; return (typeof own === 'object' ? own : VERDICTS[this.choice ?? 'keeper'].after)[npc]; }

  update(dt) {
    this.voice.update();
    if ((this.acc += dt) < 0.5) return;
    this.acc = 0;
    const { chapter: c, game: g } = this;
    if (this.done || this.late) this.#recall();
    if (this.done) return;
    if (!c || this.have < c.aim.goal) return;
    this.done = true;
    if (g.guide) g.guide.id = 'story'; // chuyện chờ khép thì V đi ngay
    g.ui.feat('deed', `${ROMAN[this.at]}: ${c.name}`, `${c.memory.length ? 'Một ký ức vừa trở lại (H). ' : ''}Về gặp ${whereIs(c.giver)}`);
    g.audio.play('reveal');
  }

  // Ký ức trở lại ngay ngoài bãi, lúc quanh mình đã yên, để về gặp người kể chỉ còn nghe lời họ. Về thành trước lúc đó mà ký ức dài thì nó đợi tới lần ra bãi sau (`late`). Chương phải chọn thì ký ức nằm trong lúc hỏi.
  #recall() {
    const { game: g } = this, { player: p, ui } = g;
    const late = CHAPTERS.find((c) => c.id === this.late);
    if (g.zones.inTown || !ui.tale?.play || (!late && (this.heard || !this.met || this.asks))) return;
    const { memory } = this.telling(late), busy = !p.alive || ui.hasModal || ui.panels?.some((o) => o.isOpen) || g.activeBoss || g.scenes?.run || g.deeds?.held || g.debt?.closing || g.enemyList?.some((m) => m.alive && Math.hypot(m.x - p.x, m.z - p.z) < 16);
    this.still = busy ? 0 : (this.still ?? 0) + 0.5;
    if (!memory.length || this.still < 4) return;
    this.still = 0;
    ui.tale.play(memory, () => { if (late) this.late = null; else this.heard = true; });
  }

  /** Những câu sẽ nói khi gặp người kể; làm xong trước khi nghe thì nghe luôn cả đầu lẫn cuối. */
  scene() {
    const { open, close } = this.telling();
    return [...(this.met ? [] : open), ...(this.done ? [...(this.heard || this.long ? [] : this.telling().memory), ...close] : [])];
  }

  // Ký ức nối lời khép mà quá một mạch thì để dành cho lúc đi đường.
  get long() { const { memory, close } = this.telling(); return memory.length + close.length > RUN; }

  /** Khi `asks`: những câu dẫn tới chỗ phải chọn. Chọn xong thì `scene()` chỉ còn phần chưa nghe. */
  before() {
    if (this.asks === FATES) return [...(this.met ? [] : this.telling().open), ...this.telling().memory, ...FATE_ASK];
    if (this.at !== DEBT) return ASK_LATE;
    const { open, memory } = this.telling();
    return [...(this.met ? [] : open), ...memory, ...ASK];
  }

  /** Lời của chương `c` sau khi tính cả lựa chọn đã đưa ra. */
  telling(c = this.chapter) {
    const v = VERDICTS[this.choice], own = v?.weave[c.id] ?? WEAVE2[this.choice]?.[c.id];
    return { open: weave(c.open, own?.open), memory: weave(c.memory, own?.memory), close: (c.id === 'debt' && v?.end) || (c.id === 'crossing' && FATES[this.fate]?.end) || c.close };
  }

  /** Đã tới lúc phải chọn: nghe `before()`, `choose()`, rồi mới tới `scene()`. */
  get asks() {
    if (!this.choice && this.at < ACT1 && (this.at > DEBT || (this.at === DEBT && this.done))) return VERDICTS;
    return this.chapter?.id === 'crossing' && this.done && !this.fate ? FATES : null;
  }
  /** Đoạn kết nối sau lời khép của chương đang khép. */
  coda(c = this.chapter) { return c.coda ?? (c.id === 'crossing' ? FATES[this.fate]?.coda : null) ?? []; }

  /** Chọn một lần cho cả ván. Danh hiệu đeo luôn, sau này đeo lại trong Sổ Truyện. */
  choose(id) {
    const { asks } = this, v = asks?.[id], { player: p, feats } = this.game;
    if (!v) return null;
    this[asks === FATES ? 'fate' : 'choice'] = id;
    if (asks === FATES || this.at === DEBT) this.met = this.heard = true;
    if (feats) feats.title = v.title;
    for (const m in v.mats) p.mats[m] = (p.mats[m] ?? 0) + v.mats[m];
    return v;
  }

  /** Nhặt một mảnh thư. Trả `{page, set, reward}`, `reward` chỉ có khi vừa đủ bộ; null nếu đã nhặt rồi. */
  take(id) {
    const page = PAGES.find((p) => p.id === id), { player: p } = this.game;
    if (!page || this.pages.includes(id)) return null;
    this.pages.push(id);
    const set = SETS_OF_PAGES[page.set], reward = pagesOf(page.set).every((o) => this.pages.includes(o.id)) ? set.reward : null;
    if (reward) {
      p.gold += reward.gold;
      for (const m in reward.mats) p.mats[m] = (p.mats[m] ?? 0) + reward.mats[m];
    }
    return { page, set, reward };
  }

  /** Cái huyệt nhỏ chỉ lấp được khi Selvane đã nhờ. */
  get digging() { return this.chapter?.id === 'sleep' && this.met && !this.buried; }

  // Việc đã xong từ trước khi có cốt truyện thì chỉ có chuyện để nghe, không trả thưởng dồn.
  get pays() { return !this.known.includes(this.chapter.id); }

  /** Vừa nghe xong `scene()`. Khép chương thì trả `{chapter, reward}`, `reward` null nếu không có thưởng. */
  hear() {
    const { chapter: c, game: g } = this;
    this.met = true;
    if (!this.done) return null;
    if (!this.heard && this.long) this.late = c.id;
    const reward = this.pays ? { ...c.reward } : null;
    if (reward) {
      if (reward.outfit && !g.player.wardrobe?.unlock(reward.outfit)) delete reward.outfit;
      grant(g, reward, 0.6 * this.at / 7);
    }
    this.begin(this.at + 1);
    return { chapter: c, reward };
  }

  begin(at) { Object.assign(this, { at, met: false, done: false, heard: false, still: 0, from: fallen(this.game) }); }

  /** Chỗ bản đồ phải chỉ tới; `ways` là lối đi của vùng đang đứng. */
  mark(ways) {
    const { chapter: c, game: { zones, town } } = this;
    if (!c) return null;
    const talk = this.phase !== 'quest', to = this.region;
    if (zones.id === to) return talk ? (this.game.deeds?.target(c.giver) ?? town.npcs.find((n) => n.id === c.giver)) : this.digging && zones.current ? spotsOf(zones.current.map).grave : null;
    if (zones.inTown && to === 'rift') return town.tear;
    const next = nextRegion(zones.id, to);
    return ways.find((o) => o.to === next) ?? null;
  }

  save() { const { at, met, done, from, known, choice, pages, buried, guarded, fate, heard, late } = this; return { at, met, done, from, known, choice, pages, buried, guarded, fate, ...(heard && { heard }), ...(late && { late }) }; }

  /** `won`: Malgrath đã ngã mà chưa sang vòng; main.js sang vòng ngay sau khi nạp nên lần ngã đó phải tính là cũ. */
  load(s, won = false) {
    if (!s) { this.infer(); this.from += Number(won); return; }
    const at = Math.max(0, Math.min(CHAPTERS.length, Math.trunc(s.at) || 0));
    Object.assign(this, { at, met: Boolean(s.met), done: Boolean(s.done), heard: Boolean(s.heard), late: CHAPTERS.find((c) => c.id === s.late)?.id ?? null, from: Number(s.from) || 0, known: Array.isArray(s.known) ? s.known : [],
      choice: Object.hasOwn(VERDICTS, s.choice) ? s.choice : null, pages: Array.isArray(s.pages) ? PAGES.map((p) => p.id).filter((id) => s.pages.includes(id)) : [], buried: Boolean(s.buried), guarded: Boolean(s.guarded), fate: Object.hasOwn(FATES, s.fate) ? s.fate : null });
  }

  // Bản lưu có trước cốt truyện: vào từ chương đầu tiên chưa làm; chương nào đã làm rồi thì sau này chỉ kể, không thưởng.
  // Riêng Malgrath luôn phải hạ thêm một lần, không ai bị nhảy qua chương lật bài.
  infer() {
    this.known = CHAPTERS.filter((c) => c.act !== 2 && !['malgrath', 'winter'].includes(c.id) && (c.aim.before?.(this.game) ?? c.aim.have(this.game, this) >= c.aim.goal)).map((c) => c.id);
    this.begin(CHAPTERS.findIndex((c) => !this.known.includes(c.id)));
  }
}
