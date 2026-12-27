import { hero } from '../classes/index.js';

// Năm lớp là cùng một đứa trẻ; chỉ khác ai nhặt nó sau khi Malgrath đưa nó ra khỏi thành.
// `intro`: màn mở đầu. `own`: ký ức chưa từng quên, xen vào cuối chương Lò Không Tắt.
// `weave[chương][đoạn]`: câu của riêng lớp, `{vị trí: câu}` chèn trước câu thứ mấy của lời gốc; `greet` thay hẳn câu đầu.
// Gorrim xưng ta, Selvane xưng tôi, Morwen xưng ta.
const G = (text) => ['smith', text], S = (text) => ['merchant', text], M = (text) => ['seer', text];
const DARK = 'Cổng bắc sập đã chín đêm. Valdrak còn bốn mươi ngọn đèn.';
const KNOCK = 'Người chết tự bước ra khỏi mộ. Chúng không đốt nhà, không cướp. Chúng về gõ cửa, và gọi đúng tên người bên trong.';
const BLAME = 'Ai cũng nói là tại Malgrath, kẻ nằm dưới hầm mộ.';

export const ORIGINS = {
  necromancer: {
    from: 'Lớn lên trên một cỗ xe chở xác thuê',
    intro: [
      DARK, KNOCK, BLAME,
      'Thành thuê ngươi, một tử linh sư, vì chẳng còn ai để thuê. Không ai bắt tay ngươi.',
      'Ngón trỏ trái của ngươi có một vết hằn, như từng buộc dây rất chặt. Ngươi chưa bao giờ nhớ ra vì sao.',
    ],
    own: [
      'Chuyện này thì ngươi chưa từng quên. Một cỗ xe chở xác dừng bên đường. Người đánh xe hỏi ngươi là hàng hay là khách.',
      'Ngươi leo lên ngồi cạnh ông. Phía sau, dưới tấm bạt, mấy cái đầu quay sang nhìn ngươi, hiền như bò.',
      'Người đánh xe thấy hết. Ông chỉ bảo: đã ngồi ghế trước thì học cầm cương đi.',
    ],
    weave: {
      gate: { open: { 0: S('Bạn nghe được người chết, phải không? Vậy chắc khỏi cần tôi kể. Mà thôi, tôi phải kể.') } },
      mire: { open: { 1: M('Nghề ngươi là gọi họ dậy, nghề ta là đặt họ nằm. Đừng để hai ta gặp nhau trên cùng một cái xác.') } },
      kiln: { open: { 2: G('Đừng gọi hồn nó. Trong đó không có ai. Ta tìm rồi.') } },
      bells: { close: { 3: S('Nó sợ ma. Đi ngang nghĩa địa là nắm chặt tay tôi.') } },
      malgrath: { memory: { 3: 'Trong túi áo ông có một xâu ba đồng. Mỗi mùa đông, người đánh xe đều nhận được một xâu y như thế, không biết của ai.' } },
      sleep: { memory: { 2: 'Ngươi gọi thử một tiếng, như mọi khi. Dưới đất không ai thưa. Họ ngủ cả rồi.' } },
    },
  },
  barbarian: {
    from: 'Lớn lên trong một bộ tộc phương bắc',
    intro: [
      DARK, KNOCK,
      'Ở phương bắc người chết được thiêu, và phải có người thức canh lửa. Lần nào ngươi cũng canh. Ngươi chưa bao giờ buồn ngủ.',
      `${BLAME} Thành thuê ngươi vì vai ngươi rộng. Họ để phần cơm của ngươi ngoài cửa.`,
      'Ngón trỏ trái của ngươi có một vết hằn. Bộ tộc bảo là rét cắn. Ngươi thì chưa bao giờ biết rét.',
    ],
    own: [
      'Chuyện này thì ngươi chưa từng quên. Bão tuyết trên đèo. Người phương bắc gặp một đứa trẻ đứng tay không giữa gió, không run.',
      'Họ để ngươi ngoài lều ba đêm để thử. Sáng thứ tư ngươi vẫn ngồi đó, đếm sao.',
      'Họ đặt tên ngươi là Đứa Không Lạnh, và giao cho ngươi mọi phiên gác đêm.',
    ],
    weave: {
      knock: { greet: G('Giũ tuyết ngoài cửa. Lò này nguội thì cả thành hết đinh. Ngươi to con đấy, nhưng người chết không biết sợ kẻ to con.'),
        close: { 2: G('Phương bắc buộc ngón cho khỏi rụng vì rét, ta biết. Nhưng họ buộc cả bàn tay. Đây chỉ có một ngón.') } },
      gate: { open: { 0: S('Bên bắc các bạn không làm cổng, đúng không? Không có cổng thì không ai phải giữ chìa.') } },
      mire: { open: { 1: M('Phương bắc thiêu người chết, phải không? Khôn đấy. Tro thì không ai mượn lại được.') } },
      kiln: { open: { 2: G('Ngươi vác nổi nửa con bò, ta thấy rồi. Nó bế một lượt sáu người.') } },
      bells: { close: { 3: S('Nó sợ lạnh lắm. Mùa đông nào cũng tranh chỗ gần lò với tôi.') } },
      malgrath: { memory: { 3: 'Cả bộ tộc chưa ai hỏi ngươi câu ấy. Họ tưởng họ đã biết câu trả lời.' } },
      sleep: { memory: { 2: 'Gió lùa vào cổ áo. Ngươi rùng mình. Một lúc sau ngươi mới tìm ra chữ để gọi nó: lạnh.' } },
    },
  },
  sorceress: {
    from: 'Học lửa từ một phù thủy bị Valdrak đuổi đi',
    intro: [
      DARK, KNOCK,
      'Người dạy ngươi từng bị đuổi khỏi thành này. Bà dặn: chỗ ấy đốt trước rồi mới hỏi. Nay chính họ viết thư mời ngươi về.',
      `${BLAME} Trong thư không có chữ nào xin lỗi bà.`,
      'Lửa chưa bao giờ để lại sẹo trên tay ngươi. Chỉ có một vết hằn quanh ngón trỏ trái, và nó không phải do lửa.',
    ],
    own: [
      'Chuyện này thì ngươi chưa từng quên. Bên bờ tro có một phù thủy bị đuổi khỏi Valdrak, vì dám nói cái lò ấy sẽ không chịu dừng.',
      'Bà thấy ngươi bốc than đỏ bằng tay không để chơi ô quan. Bà áp tai vào ngực ngươi, nghe rất lâu, rồi không nói bà nghe được gì.',
      'Bà dạy ngươi thắp lửa bằng hơi thở. Ngươi thổi mãi không có hơi, nên phải học cách khác.',
    ],
    weave: {
      knock: { greet: G('Bỏ tay khỏi lò. Lửa của ta, ta nhóm. Lần trước có bà phù thủy chỉ vào lò của ta, ta ký tên đuổi bà ấy đi.'),
        close: { 2: G('Phù thủy thì buộc chỉ đỏ. Vết này là dây gai, loại rẻ.') } },
      gate: { open: { 0: S('Bạn thắp được lửa cả khi trời mưa à? Đêm ấy cũng mưa. Họ xin tôi một ngọn đèn.') } },
      mire: { open: { 1: M('Người dạy ngươi ngồi đúng cái ghế ấy, lần cuối. Ta lật có một lá, rồi bảo bà ấy đi lối cửa nam.') } },
      kiln: { close: { 1: G('Bà ấy nói đúng, người dạy ngươi. Ta ký giấy đuổi hôm trước, hôm sau nó ra đường. Ngươi có gặp thì nói ta biết rồi.') } },
      bells: { close: { 3: S('Nó sợ lửa. Thắp nến cũng phải nhờ tôi.') } },
      malgrath: { memory: { 3: 'Cây đèn lồng lăn bên tay ông, tắt đã lâu. Ngươi chạm vào bấc. Lửa bén lên, cùng màu với ngọn lửa đầu tiên của ngươi.' } },
      sleep: { memory: { 2: 'Ngươi thắp một đốm lửa trên đầu ngón tay để sưởi. Nó làm ngươi bỏng. Ngươi bật cười.' } },
    },
  },
  paladin: {
    from: 'Lớn lên trong Tu Viện của Isolde',
    intro: [
      DARK, KNOCK,
      'Dòng tu của ngươi không còn ai để phái đi. Ngươi tự phái mình.',
      `${BLAME} Kinh tối nào ngươi cũng xin trời phạt hắn. Thói quen từ bé.`,
      'Ngón trỏ trái của ngươi có một vết hằn. Viện trưởng bảo đó là dấu của ơn trời. Bà nói câu ấy mà không nhìn ngươi.',
    ],
    own: [
      'Chuyện này thì ngươi chưa từng quên. Buổi sớm, một đứa trẻ ngồi trên bậc cửa Tu Viện. Isolde nhìn mặt ngươi, rồi nhìn ngón tay ngươi.',
      'Bà không hỏi gì. Bà cho ngươi một chiếc giường, một tấm khiên gỗ, và việc kéo chuông lớn.',
      'Ngươi kéo đều lắm. Mỗi lần chuông ngân, bà đứng dưới sân, nhắm mắt, môi lẩm nhẩm đếm.',
    ],
    weave: {
      knock: { greet: G('Đừng làm dấu trong lò rèn. Áo dòng ấy ta tưởng cháy hết rồi. Chuông của các người làm ta điếc một bên tai.'),
        close: { 2: G('Dây chuông cứa thì hằn ở lòng bàn tay. Ta rèn chuông, ta biết. Đây là ngón trỏ.') } },
      gate: { open: { 0: S('Tấm khiên kia che được mấy người? Hỏi vậy thôi. Đêm ấy tôi chỉ nghĩ tới cái chốt.') } },
      mire: { open: { 1: M('Các sơ gửi ta vải liệm, gửi kèm cả kinh. Vải thì ta dùng.') } },
      kiln: { open: { 2: G('Tu Viện ban phước cho nó trước mẻ đầu. Nước thánh rơi vào, sôi xèo một cái.') } },
      bells: { open: { 1: S('Tôi biết bạn từ Tu Viện ra. Tôi kể không phải để bạn giận ai. Tôi kể vì chắc chưa ai kể.') },
        close: { 3: S('Bà ấy nhận ra ngón tay bạn ngay từ bậc cửa, rồi giao cho bạn việc kéo chuông. Tôi không biết thế là chuộc tội hay là giấu.') } },
      malgrath: { memory: { 3: 'Bao nhiêu năm, kinh tối nào ngươi cũng xin trời phạt kẻ trộm mộ thành Valdrak. Trời đã nghe.' } },
      sleep: { memory: { 2: 'Ngươi đọc bài kinh tối, bỏ câu xin trừng phạt. Bài kinh ngắn hẳn đi.' } },
    },
  },
  amazon: {
    from: 'Lớn lên giữa một đội nữ thợ săn',
    intro: [
      DARK, KNOCK,
      'Thành gọi cả đội săn. Chỉ có mình ngươi tới. Những người kia bảo: chỗ nào chó không chịu sủa thì đừng dựng trại.',
      `${BLAME} Họ hỏi ngươi cần mấy mũi tên. Ngươi bảo một.`,
      'Ngón trỏ trái của ngươi có một vết hằn, mũi tên nào đặt lên cũng vừa khít. Ngươi vẫn tưởng là do cung.',
    ],
    own: [
      'Chuyện này thì ngươi chưa từng quên. Mùa rụng lá. Đàn chó săn đánh hơi được mọi thứ, trừ ngươi, đang ngồi ngay giữa chúng.',
      'Đội trưởng dạy ngươi đặt mũi tên lên ngón trỏ trái. Nó nằm lọt vào vết hằn, như thể vết hằn có từ trước cây cung.',
      'Nai đứng cách ba bước vẫn gặm cỏ. Bà bảo đó là tài. Ban đêm bà ngồi nhìn ngực ngươi, đợi nó phập phồng.',
    ],
    weave: {
      knock: { greet: G('Tháo dây cung rồi hẵng vào. Chó nhà ta sủa cả bóng của nó, vậy mà ngươi đứng đó từ nãy, nó vẫn ngủ.'),
        close: { 2: G('Dây cung cứa thì hằn bên tay kéo. Đây là tay cầm.') } },
      gate: { open: { 0: S('Bạn đi săn nên bạn biết: con thú bị thương thì không kêu. Đêm ấy, tới canh ba là hết kêu.') } },
      mire: { open: { 1: M('Ngươi vào mà sàn nhà ta không kẽo kẹt. Thợ săn giỏi mấy cũng phải kêu một tiếng.') } },
      kiln: { open: { 2: G('Đừng nhắm vào mắt nó. Ta không làm mắt. Ta nghĩ việc ấy thì tốt hơn là đừng thấy.') } },
      bells: { close: { 3: S('Nó ồn lắm. Chơi trốn tìm, lần nào nó cũng bị bắt đầu tiên.') } },
      malgrath: { memory: { 3: 'Bên ngai có một bó gỗ hòm vót dở thành tên, mũi nào cũng thẳng. Mùa đông nào bìa trại săn cũng có một bó như thế, không ai nhận.' } },
      sleep: { memory: { 2: 'Một con thỏ chạy ngang, khựng lại, vểnh tai về phía ngươi, rồi bỏ chạy. Nó ngửi thấy ngươi.' } },
    },
  },
};

for (const id in ORIGINS) ORIGINS[id].id = id;

export const origin = () => ORIGINS[hero.id] ?? ORIGINS.necromancer;

/** Chèn câu riêng vào lời gốc: `{vị trí: câu}` đứng trước câu thứ mấy, vị trí tính theo lời gốc. */
export const weave = (lines, extra) => (extra ? [...lines, null].flatMap((line, i) => [...(extra[i] ? [extra[i]] : []), ...(line === null ? [] : [line])]) : lines);
