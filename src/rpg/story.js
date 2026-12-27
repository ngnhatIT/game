import { REGIONS, nextRegion } from '../world/regions.js';
import { generateItem, itemPower } from '../loot/items.js';

export const FOLK = { smith: 'Gorrim', merchant: 'Selvane', seer: 'Morwen' };
export const ROMAN = ['Chương I', 'Chương II', 'Chương III', 'Chương IV', 'Chương V', 'Chương VI', 'Vĩ thanh'];

// Lời kể là chuỗi trần; lời thoại là [ai, câu].
const G = (text) => ['smith', text], S = (text) => ['merchant', text], M = (text) => ['seer', text];

// Màn mở đầu của ván mới.
export const INTRO = [
  'Cổng bắc sập đã chín đêm. Valdrak còn bốn mươi ngọn đèn.',
  'Người chết tự bước ra khỏi mộ. Chúng không đốt nhà, không cướp. Chúng về gõ cửa, và gọi đúng tên người bên trong.',
  'Ai cũng nói là tại Malgrath, kẻ nằm dưới hầm mộ.',
  'Thành thuê ngươi, một tử linh sư, vì chẳng còn ai để thuê. Không ai bắt tay ngươi.',
  'Ngón trỏ trái của ngươi có một vết hằn, như từng buộc dây rất chặt. Ngươi chưa bao giờ nhớ ra vì sao.',
];

// Bộ đếm có sau; bản lưu cũ hơn chỉ còn dấu "đã hạ trong vòng này" của vùng.
const slain = (id, region) => (g) => Number((g.feats?.n[`boss:${id}`] ?? 0) > 0 || Boolean(g.zones.records?.[region]?.memo?.boss));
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
    // Bản lưu cũ không có sổ đếm: từ cấp 4 coi như đã qua.
    aim: { text: 'Cho người chết ngoài thành nằm yên lại', goal: 20, region: 'wild', have: (g) => (g.player.level >= 4 ? 20 : g.feats?.n.kills ?? 0) },
    open: [
      G('Đứng xa lò ra. Lửa này để rèn, không để sưởi cho kẻ nói chuyện với xác.'),
      G('Đêm qua mẹ ta về gõ cửa. Ta chôn bà mười một năm rồi. Bà hỏi sao ta chưa thắp đèn.'),
      G('Ta không mở. Ra ngoài kia, cho hai mươi kẻ như bà nằm yên lại. Rồi ta sẽ nghe ngươi nói.'),
    ],
    memory: [
      'Tối. Mùi gỗ mới, mùi vôi. Trần thấp đến mức ngươi không ngồi dậy được.',
      'Một sợi dây buộc quanh ngón trỏ, chạy lên một lỗ nhỏ trên nắp gỗ.',
      'Sợi dây giật một cái. Ở rất xa bên trên, có tiếng chuông.',
    ],
    close: [
      G('Hai mươi. Ta nằm đếm tiếng gõ, đêm nay bớt đúng hai mươi tiếng.'),
      G('Tay ngươi. Vết hằn đó. Ai buộc dây cho ngươi?'),
      G('Thôi, đừng trả lời. Selvane đang cần một người không sợ hang tối.'),
    ],
    hush: { smith: 'Hai mươi. Đếm cho kỹ, ta cũng đang đếm.', merchant: 'Khách nào sống qua tuần này, tôi bớt cho một phần mười.', seer: 'Ngươi bước vào mà nến của ta không lay. Lạ thật.' },
    reward: { gold: 120, xp: 60, mats: { bone: 6 }, item: 2 },
  },
  {
    id: 'gate', name: 'Những Người Bị Khóa Ngoài', giver: 'merchant',
    aim: { text: 'Dọn sạch Hang Quỷ Đói ở Hoang Dã', goal: 1, region: 'den', have: (g) => Number(g.den.rewarded) },
    open: [
      S('Đêm đóng cổng, tôi là người giữ chìa. Bên ngoài còn sáu mươi mốt người.'),
      S('Họ chạy vào cái hang ngoài Hoang Dã, chờ sáng. Sáng hôm đó cổng không mở. Sáng hôm sau cũng không.'),
      S('Bây giờ người ta gọi chỗ ấy là Hang Quỷ Đói. Dọn sạch nó giúp tôi. Đừng đếm họ. Tôi đếm rồi.'),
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
      M('Ngồi đi. Trước khi xem bài, ta khâm liệm cho thành này bốn mươi năm.'),
      M('Mùa dịch, hết ván đóng hòm. Trẻ con thì thả xuống đầm. Bà đỡ của thành đứng trên bờ, nhận ra từng đứa mình đã đón.'),
      M('Đêm thứ ba bà ấy lội xuống tìm. Đầm giữ bà lại, và bắt bà đẻ mãi.'),
      M('Bây giờ người ta gọi bà là Mẹ Đầm Lầy. Cho bà nghỉ đi.'),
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
      G('Phải, ta đúc nó. Một người sắt cao bằng tháp chuông, để bế xác vào lò cho người sống khỏi lây.'),
      G('Hết xác thì nó phải dừng. Nó không dừng. Nó ra đường, bế những người còn đi được.'),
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
      S('Tu Viện sập rồi. Bà ta dắt các nữ tu lên Đèo Băng Khóc, cầu nguyện tới lúc đông cứng, và vẫn chưa thôi. Lên đó bảo bà ta thôi đi.'),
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
      M('Hai mươi bốn năm, hai mươi bốn chỗ nằm bị lấy mất. Mất chỗ nằm thì để lại lỗ. Lỗ liền vào nhau thành vết nứt.'),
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
];
const AFTER = { smith: 'Huyệt đào thẳng lắm. Ông ta mà thấy thì bằng lòng.', merchant: 'Tối qua có người gõ cửa. Tôi mời vào uống nước.', seer: 'Bài của ngươi trắng trơn. Ta thích thế.' };

/** Cốt truyện. `at` là chương đang dở; `met` đã nghe mở chuyện; `done` việc của chương đã xong, còn phải về gặp người kể. */
export class Story {
  constructor(game) {
    Object.assign(this, { game, at: 0, met: false, done: false, from: 0, known: [], acc: 0 });
  }

  get chapter() { return CHAPTERS[this.at] ?? null; }
  /** 'open' chờ nghe chuyện, 'quest' đang làm, 'close' chờ về kể, 'end' hết truyện. */
  get phase() { return !this.chapter ? 'end' : this.done ? 'close' : this.met ? 'quest' : 'open'; }
  get have() { const { aim } = this.chapter; return Math.min(aim.goal, aim.have(this.game, this)); }
  /** Dòng việc chính cho khung theo dõi. */
  get line() {
    const { chapter: c, phase } = this;
    if (!c) return '';
    if (phase !== 'quest') return `${phase === 'open' ? 'Gặp' : 'Về gặp'} ${FOLK[c.giver]} trong thành`;
    return `${c.aim.text}${c.aim.goal > 1 ? `: ${this.have}/${c.aim.goal}` : ''}`;
  }

  waits(npc) { return this.chapter?.giver === npc && this.phase !== 'quest'; }
  hush(npc) { return (this.chapter?.hush ?? AFTER)[npc]; }

  update(dt) {
    if ((this.acc += dt) < 0.5) return;
    this.acc = 0;
    const { chapter: c, game: g } = this;
    if (!c || this.done || this.have < c.aim.goal) return;
    this.done = true;
    g.ui.feat('deed', `${ROMAN[this.at]}: ${c.name}`, `Một ký ức vừa trở lại (H). Về gặp ${FOLK[c.giver]}`);
    g.audio.play('reveal');
  }

  /** Những câu sẽ nói khi gặp người kể; làm xong trước khi nghe thì nghe luôn cả đầu lẫn cuối. */
  scene() {
    const { open, memory, close } = this.chapter;
    return [...(this.met ? [] : open), ...(this.done ? [...memory, ...close] : [])];
  }

  /** Lý do chưa trả được chương, chuỗi rỗng là được. */
  get blocked() { return this.done && this.pays && !this.game.player.inventory.bag.includes(null) ? 'Túi đồ đã đầy, hãy bán bớt rồi nói chuyện' : ''; }
  // Việc đã xong từ trước khi có cốt truyện thì chỉ có chuyện để nghe, không trả thưởng dồn.
  get pays() { return !this.known.includes(this.chapter.id); }

  /** Vừa nghe xong `scene()`. Khép chương thì trả `{chapter, reward}`, `reward` null nếu không có thưởng. */
  hear() {
    const { chapter: c, game: g } = this;
    this.met = true;
    if (!this.done) return null;
    const reward = this.pays ? { ...c.reward } : null;
    if (reward) {
      const { player: p, rng, zones } = g;
      p.gold += reward.gold;
      for (const id in reward.mats) p.mats[id] = (p.mats[id] ?? 0) + reward.mats[id];
      p.inventory.add(generateItem(rng, itemPower(zones.depth) + 0.6 * this.at / CHAPTERS.length, reward.item, { rarity: reward.item }));
      if (reward.outfit && !p.wardrobe?.unlock(reward.outfit)) delete reward.outfit;
      p.earn(reward.xp);
    }
    this.begin(this.at + 1);
    return { chapter: c, reward };
  }

  begin(at) { Object.assign(this, { at, met: false, done: false, from: fallen(this.game) }); }

  /** Chỗ bản đồ phải chỉ tới; `ways` là lối đi của vùng đang đứng. */
  mark(ways) {
    const { chapter: c, game: { zones, town } } = this;
    if (!c) return null;
    const talk = this.phase !== 'quest', to = talk ? 'town' : c.aim.region;
    if (zones.id === to) return talk ? town.npcs.find((n) => n.id === c.giver) : null;
    if (zones.inTown && to === 'rift') return town.tear;
    const next = nextRegion(zones.id, to);
    return ways.find((o) => o.to === next) ?? null;
  }

  save() { const { at, met, done, from, known } = this; return { at, met, done, from, known }; }

  /** `won`: Malgrath đã ngã mà chưa sang vòng; main.js sang vòng ngay sau khi nạp nên lần ngã đó phải tính là cũ. */
  load(s, won = false) {
    if (!s) { this.infer(); this.from += Number(won); return; }
    const at = Math.max(0, Math.min(CHAPTERS.length, Math.trunc(s.at) || 0));
    Object.assign(this, { at, met: Boolean(s.met), done: Boolean(s.done), from: Number(s.from) || 0, known: Array.isArray(s.known) ? s.known : [] });
  }

  // Bản lưu có trước cốt truyện: vào từ chương đầu tiên chưa làm; chương nào đã làm rồi thì sau này chỉ kể, không thưởng.
  // Riêng Malgrath luôn phải hạ thêm một lần, không ai bị nhảy qua chương lật bài.
  infer() {
    this.known = CHAPTERS.filter((c) => c.id !== 'malgrath' && c.aim.have(this.game, this) >= c.aim.goal).map((c) => c.id);
    this.begin(CHAPTERS.findIndex((c) => !this.known.includes(c.id)));
  }
}
