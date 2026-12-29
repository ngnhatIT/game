// CR-003: lời mở Chương II đến VIII nói rõ vì sao đi làm; chương I, Vĩ thanh và lời riêng giữ nguyên. Mọi câu ở đây là chữ chép cứng.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { makeGame, wire } from './cr-001-world.js';
import { CLASSES, hero } from '../src/classes/index.js';
import { CHAPTERS, Story } from '../src/rpg/story.js';

const G = (text) => ['smith', text], S = (text) => ['merchant', text], M = (text) => ['seer', text];
const chapter = (id) => CHAPTERS.find((c) => c.id === id);
const CHOICES = [null, 'keeper', 'bell'];

// Lời gốc mới, theo AC-5..AC-11.
const BASE = {
  gate: [
    S('Đêm đóng cổng, tôi là người giữ chìa. Bên ngoài còn sáu mươi mốt người.'),
    S('Họ chạy vào cái hang ngoài Hoang Dã, chờ sáng. Sáng hôm đó cổng không mở. Sáng hôm sau cũng không.'),
    S('Bây giờ người ta gọi chỗ ấy là Hang Quỷ Đói.'),
    S('Họ còn đói ở trong đó, chưa ai được nằm yên. Tôi khóa họ ở ngoài, tôi không thể để họ như thế mãi.'),
    S('Dọn sạch nó giúp tôi. Đừng đếm họ. Tôi đếm rồi.'),
  ],
  mire: [
    M('Ngồi đi. Ngươi tới hỏi sợi dây, ta biết. Ta khâm liệm cho thành này bốn mươi năm, muốn hiểu sợi dây thì nghe từ đầu.'),
    M('Mùa dịch, hết ván đóng hòm. Trẻ con thì thả xuống đầm. Bà đỡ của thành đứng trên bờ, nhận ra từng đứa mình đã đón.'),
    M('Đêm thứ ba bà ấy lội xuống tìm. Đầm giữ bà lại, và bắt bà đẻ mãi.'),
    M('Bây giờ người ta gọi bà là Mẹ Đầm Lầy. Thứ bà đẻ ra đã bò tới đường vào thành.'),
    M('Trong thành không ai dám lội xuống, ngươi thì dám. Cho bà nghỉ đi. Sợi dây để khi ngươi nghe đủ, ta sẽ nói.'),
  ],
  kiln: [
    G('Morwen bảo ngươi hỏi cái lò đốt gì à? Ta đúc một người sắt cao bằng tháp chuông, để bế xác vào lò cho người sống khỏi lây.'),
    G('Hết xác thì nó phải dừng. Nó không dừng. Nó ra đường, bế những người còn đi được.'),
    G('Nó còn đi trên cao nguyên thì còn người bị bế vào lò. Khói ấy đêm đêm vẫn trôi về đây.'),
    G('Ta bỏ nó lại trên cao nguyên rồi về đây rèn móng ngựa. Phá nó đi. Ta không dám.'),
  ],
  bells: [
    S('Gorrim kể rồi à? Vậy đến lượt tôi.'),
    S('Đêm chuông rung, viện trưởng Isolde sai đánh chuông lớn của Tu Viện, đánh tới sáng. Để không ai phải nghe cái chuông nhỏ.'),
    S('Sáng ra im hẳn. Bà ta giảng rằng im lặng là ơn trời.'),
    S('Tu Viện sập rồi. Bà ta dắt các nữ tu lên Đèo Băng Khóc, cầu nguyện tới lúc đông cứng, và vẫn chưa thôi.'),
    S('Bà ta còn cầu thì chuyện đêm ấy chưa xong, mà tôi muốn nó xong. Lên đó bảo bà ta thôi đi.'),
  ],
  malgrath: [
    M('Ta khâm liệm ngươi. Ta buộc sợi dây ấy, đúng ngón này. Lúc đó ngươi đã lạnh từ hôm trước.'),
    M('Malgrath gọi ngươi dậy, rồi nuôi ngươi bằng mộ của cả thành. Người chết mất chỗ nằm thì biết đi đâu? Chúng về nhà, gõ cửa.'),
    M('Ông ta xuống hầm không phải để cầm quân. Ông ta xuống để ngồi chặn cửa. Lần nào ông ta ngã, ngoài kia cũng dữ thêm một bậc.'),
    M('Dữ thêm thì vẫn phải xuống. Có điều ngươi chỉ hiểu khi thấy ông ta ngã, ta kể thay không được.'),
    M('Chưa nhớ ra mình là ai thì ngươi không gỡ được cho ai, kể cả cho ông ta.'),
    M('Xuống tầng cuối đi. Nhìn tay ông ta trước khi nhìn lưỡi hái.'),
  ],
  debt: [
    M('Ngươi hỏi vì sao lại từ phía ngươi à? Vì bao người đã mất chỗ nằm để nuôi ngươi.'),
    M('Hai mươi bốn năm, hai mươi bốn chỗ nằm bị lấy mất. Mất chỗ nằm thì để lại lỗ. Lỗ liền vào nhau thành vết nứt.'),
    M('Còn hở thì họ còn lang thang, còn về gõ cửa.'),
    M('Bước vào, khép một vết lại. Mỗi vết khép là một người được nằm xuống.'),
    M('Không ai bắt ngươi. Ngày đó cũng có ai bắt ông ta đâu.'),
  ],
  winter: [
    G('Tuyết đầu mùa rồi. Ta vừa đếm lại thùng đinh đóng hòm. Thiếu một.'),
    G('Đêm qua có người vào đây lấy nó, để lại ba đồng trên đe. Lương một tuần của người gác mộ.'),
    G('Ngươi hạ ông ta rồi, ta biết. Vậy mà đêm qua ông ta vẫn lên tới đây. Ông ta dậy lại, và lại xuống hầm.'),
    G('Mỗi năm một nấm mồ, mỗi năm một chiếc đinh. Năm nay nghĩa địa rỗng rồi. Ngươi thử nghĩ xem ông ta định lấy mộ của ai.'),
    G('Ta không biết là mộ ai. Nhưng đinh đã đóng thì khó nhổ, đừng để ông ta đóng.'),
    G('Xuống giằng nó lại. Ông ta khỏe tay lắm, nhất là lúc ông ta tưởng mình đúng.'),
  ],
};

// Câu riêng ở phần mở, đang có trong game: của lớp và của hai lựa chọn.
const CLASS_LINES = {
  necromancer: {
    gate: S('Bạn nghe được người chết, phải không? Vậy chắc khỏi cần tôi kể. Mà thôi, tôi phải kể.'),
    mire: M('Nghề ngươi là gọi họ dậy, nghề ta là đặt họ nằm. Đừng để hai ta gặp nhau trên cùng một cái xác.'),
    kiln: G('Đừng gọi hồn nó. Trong đó không có ai. Ta tìm rồi.'),
  },
  barbarian: {
    gate: S('Bên bắc các bạn không làm cổng, đúng không? Không có cổng thì không ai phải giữ chìa.'),
    mire: M('Phương bắc thiêu người chết, phải không? Khôn đấy. Tro thì không ai mượn lại được.'),
    kiln: G('Ngươi vác nổi nửa con bò, ta thấy rồi. Nó bế một lượt sáu người.'),
  },
  sorceress: {
    gate: S('Bạn thắp được lửa cả khi trời mưa à? Đêm ấy cũng mưa. Họ xin tôi một ngọn đèn.'),
    mire: M('Người dạy ngươi ngồi đúng cái ghế ấy, lần cuối. Ta lật có một lá, rồi bảo bà ấy đi lối cửa nam.'),
  },
  paladin: {
    gate: S('Tấm khiên kia che được mấy người? Hỏi vậy thôi. Đêm ấy tôi chỉ nghĩ tới cái chốt.'),
    mire: M('Các sơ gửi ta vải liệm, gửi kèm cả kinh. Vải thì ta dùng.'),
    kiln: G('Tu Viện ban phước cho nó trước mẻ đầu. Nước thánh rơi vào, sôi xèo một cái.'),
    bells: S('Tôi biết bạn từ Tu Viện ra. Tôi kể không phải để bạn giận ai. Tôi kể vì chắc chưa ai kể.'),
  },
  amazon: {
    gate: S('Bạn đi săn nên bạn biết: con thú bị thương thì không kêu. Đêm ấy, tới canh ba là hết kêu.'),
    mire: M('Ngươi vào mà sàn nhà ta không kẽo kẹt. Thợ săn giỏi mấy cũng phải kêu một tiếng.'),
    kiln: G('Đừng nhắm vào mắt nó. Ta không làm mắt. Ta nghĩ việc ấy thì tốt hơn là đừng thấy.'),
  },
};
const CHOICE_LINES = {
  keeper: { winter: G('Đất hàng cuối mới xới, thẳng tắp. Ta biết là ngươi. Ta không nói với ai.'), sleep: S('Tôi sẽ đứng trên tường cầm đèn. Bạn cứ làm như không thấy tôi.') },
  bell: { winter: G('Từ hôm treo cái chuông nhỏ, trẻ con tranh nhau kéo. Lần nào ta cũng giật mình. Kệ.'), sleep: S('Mấy nhà trong phố hỏi có phải mang xẻng theo không. Tôi bảo cứ mang.') },
};
// Câu riêng đứng trước câu thứ mấy của lời gốc.
const PLACE = { gate: 0, mire: 1, kiln: 2, bells: 1, winter: 1, sleep: 2 };
const OWN = new Set([...Object.values(CLASS_LINES), ...Object.values(CHOICE_LINES)].flatMap((lines) => Object.values(lines).map((l) => l[1])));

const openOf = (id, choice) => Story.prototype.telling.call({ choice }, chapter(id)).open;
/** Chạy `run(lớp, lựa chọn)` cho đủ năm lớp và ba tình trạng lựa chọn. */
function everyone(run) {
  assert.deepEqual(Object.keys(CLASSES).sort(), Object.keys(CLASS_LINES).sort());
  try {
    for (const cls in CLASS_LINES) {
      hero.id = cls;
      for (const choice of CHOICES) run(cls, choice);
    }
  } finally { hero.id = 'necromancer'; }
}

const WANT = [
  ['AC-5', 'II', 'gate', 'merchant'],
  ['AC-6', 'III', 'mire', 'seer'],
  ['AC-7', 'IV', 'kiln', 'smith'],
  ['AC-8', 'V', 'bells', 'merchant'],
  ['AC-9', 'VI', 'malgrath', 'seer'],
  ['AC-10', 'VII', 'debt', 'seer'],
  ['AC-11', 'VIII', 'winter', 'smith'],
];
for (const [ac, roman, id, who] of WANT) {
  // Chương có câu riêng thì ca này giữ luôn AC-13.
  test(`CR-003 ${ac}${id in PLACE ? ' AC-13' : ''}: lời mở Chương ${roman} là lời gốc mới, đúng người nói, đúng thứ tự`, () => {
    assert.equal(chapter(id).giver, who);
    everyone((cls, choice) => {
      const open = openOf(id, choice);
      assert.deepEqual(open.filter((l) => !OWN.has(l[1])), BASE[id], `${cls}, ${choice}`);
      const own = [CLASS_LINES[cls][id], CHOICE_LINES[choice]?.[id]].filter(Boolean).map((line) => [PLACE[id], ...line]);
      assert.deepEqual(open.flatMap((line, i) => (OWN.has(line[1]) ? [[i, ...line]] : [])), own, `câu riêng: ${cls}, ${choice}`);
      for (const [, text] of open) assert.ok(text.length < 170, text);
    });
  });
}

test('CR-003 AC-12: lời mở Chương I và Vĩ thanh không đổi một chữ', () => {
  const greet = {
    necromancer: G('Đứng xa lò ra. Lửa này để rèn, không để sưởi cho kẻ nói chuyện với xác.'),
    barbarian: G('Giũ tuyết ngoài cửa. Lò này nguội thì cả thành hết đinh. Ngươi to con đấy, nhưng người chết không biết sợ kẻ to con.'),
    sorceress: G('Bỏ tay khỏi lò. Lửa của ta, ta nhóm. Lần trước có bà phù thủy chỉ vào lò của ta, ta ký tên đuổi bà ấy đi.'),
    paladin: G('Đừng làm dấu trong lò rèn. Áo dòng ấy ta tưởng cháy hết rồi. Chuông của các người làm ta điếc một bên tai.'),
    amazon: G('Tháo dây cung rồi hẵng vào. Chó nhà ta sủa cả bóng của nó, vậy mà ngươi đứng đó từ nãy, nó vẫn ngủ.'),
  };
  const knock = [
    G('Đêm qua mẹ ta về gõ cửa. Ta chôn bà mười một năm rồi. Bà hỏi sao ta chưa thắp đèn.'),
    G('Ta không mở. Đêm nay ra cổng đứng canh giúp ta, đừng để chúng gõ bung cả chốt. Nếu thấy bà, cứ để bà gõ.'),
  ];
  const sleep = [
    S('Morwen gõ cửa từng nhà báo tin bạn ngáp. Bốn mươi năm khâm liệm, tôi chưa thấy bà ấy chạy bao giờ.'),
    S('Cái huyệt nhỏ vẫn còn mở. Hai mươi lăm mùa đông, tuyết đầy rồi lại tan, không ai dám lấp.'),
    S('Đi lấp nó đi. Không phải để trả nợ ai. Chỉ để đừng có ai ngã xuống đó nữa.'),
  ];
  assert.deepEqual([chapter('knock').name, chapter('sleep').name], ['Tiếng Gõ Cửa', 'Hàng Cuối, Sát Tường']);
  everyone((cls, choice) => {
    assert.deepEqual(openOf('knock', choice), [greet[cls], ...knock], `${cls}, ${choice}`);
    const own = choice ? [CHOICE_LINES[choice].sleep] : [];
    assert.deepEqual(openOf('sleep', choice), [...sleep.slice(0, 2), ...own, sleep[2]], `${cls}, ${choice}`);
  });
});

test('CR-003: câu riêng của năm lớp và hai lựa chọn ở phần mở giữ nguyên chữ, chen đúng số thứ tự cũ', () => {
  everyone((cls, choice) => {
    for (const { id } of CHAPTERS) {
      const own = [CLASS_LINES[cls][id], CHOICE_LINES[choice]?.[id]].filter(Boolean).map((line) => [PLACE[id], ...line]);
      const found = openOf(id, choice).flatMap((line, i) => (OWN.has(line[1]) ? [[i, ...line]] : []));
      assert.deepEqual(found, own, `${cls}, ${choice}, ${id}`);
    }
  });
});

test('CR-003: ký ức và lời khép, gồm câu riêng của năm lớp và hai lựa chọn, giữ nguyên chữ', () => {
  // Dấu vân của memory và close mọi chương hồi một, mọi lựa chọn, chụp trước khi sửa.
  const before = { necromancer: '1bf801de67391b61', barbarian: '1477692fcf9df41a', sorceress: 'd5dc254a2847c561', paladin: '75922e6d6f684bbf', amazon: 'f0ba4b41b1084efc' };
  const now = {};
  everyone((cls) => {
    const all = CHOICES.map((choice) => CHAPTERS.slice(0, 9).map((c) => { const t = Story.prototype.telling.call({ choice }, c); return [t.memory, t.close]; }));
    now[cls] = createHash('sha256').update(JSON.stringify(all)).digest('hex').slice(0, 16);
  });
  assert.deepEqual(now, before);
});

test('CR-003 AC-14: bản lưu đã nghe mở Chương III nạp lại vẫn đang làm Chương III, đọc lại thì là lời mới', async () => {
  const a = await makeGame({ chapter: 'mire', need: false });
  const b = await makeGame({ need: false, saved: wire(a) }), { story } = b;
  assert.deepEqual([story.chapter.id, story.phase, story.have, story.line], ['mire', 'quest', 0, 'Dập ổ trứng ở Đầm Lầy Sương Độc: 0/3']);
  assert.deepEqual(story.scene(), [], 'đã nghe thì không phải nghe lại');
  const [first, ...rest] = BASE.mire;
  assert.deepEqual(story.telling().open, [first, CLASS_LINES.necromancer.mire, ...rest]);
});
