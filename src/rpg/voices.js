import { hero } from '../classes/index.js';

// Lời boss nói thành phụ đề. Khóa ngoài là `boss.type`; `before` là khi người chơi chưa biết mình là ai, `known` là đã biết.
// Mỗi dịp (`engage`, `phase2`, `phase3`, `fall`, `slay`) là vài câu nói liền nhau; nhiều bộ thì đổi theo vòng. Thiếu thì lùi về `before`.
export const VOICES = {
  boss: {
    name: 'Malgrath',
    before: {
      engage: ['Quay lên. Chỗ này không phải của ngươi.', 'Ngoài kia lạnh. Nhưng vẫn hơn ở đây.'],
      phase2: ['Đừng bắt ta đứng dậy.', 'Sau lưng ta là cửa. Đừng hỏi cửa gì.'],
      fall: ['Ngươi đánh... có đau tay không?'],
      slay: ['Không. Không, không. Dậy đi.'],
    },
    known: {
      engage: ['Con cao lên rồi.', 'Ai bảo con xuống đây? Morwen à?'],
      phase2: ['Đừng dừng tay. Ta mà đứng không vững là chúng ra hết.'],
      fall: ['Con có lạnh không?'],
      slay: ['Lại phải đào con lên lần nữa rồi.'],
    },
    winter: {
      engage: ['Năm nay ta tới trễ. Con đợi có lâu không?'],
      'engage:keeper': ['Cái xẻng đó nặng. Con đừng vác một mình.', 'Ta tới trễ. Năm nay ta hết chỗ để đào.'],
      'engage:bell': ['Ta nghe chuông. Bảy mươi tư tiếng. Con đếm à?', 'Ta tới trễ. Năm nay ta hết chỗ để đào.'],
      phase2: ['Đưa ta chiếc đinh.', 'Một năm nữa thôi. Ta tính kỹ rồi.'],
      phase3: ['Thôi. Ta không đánh con nữa.', 'Để ta đóng nốt chiếc này rồi ta nằm.'],
      fall: ['Vậy năm nay... ai trả?'],
      slay: ['Thấy chưa. Ta đã bảo phải có người trả.'],
    },
    after: {
      engage: [['Con xuống thăm à. Khép cửa lại, gió.'], ['Lại là con. Ăn gì chưa?'], ['Đánh đi. Ngồi mãi ta tê chân.']],
      phase2: [['Mạnh tay vào. Đừng nương người già.'], ['Khá đấy. Vai thẳng lên.']],
      fall: [['Được rồi. Về ngủ đi con.'], ['Lên nhớ khép cửa.']],
      slay: [['Ngủ đi. Ta canh cho.']],
    },
    // Lần gặp đầu tiên sau khi biết sự thật, mỗi lớp nghe một câu khác.
    hero: {
      necromancer: { known: { engage: ['Con cao lên rồi.', 'Con gọi được chúng dậy, thì con cũng ru được chúng ngủ.'] } },
      barbarian: { known: { engage: ['Con cao lên rồi.', 'Phương bắc cho con ăn khá đấy. Ta nhìn vai con, ta mừng.'] } },
      sorceress: { known: { engage: ['Con cao lên rồi.', 'Lửa trong tay con cùng màu với cây đèn của ta.'] } },
      paladin: { known: { engage: ['Con cao lên rồi.', 'Tối nào ta cũng nghe con xin trời phạt ta. Con đọc kinh hay lắm.'] } },
      amazon: { known: { engage: ['Con cao lên rồi.', 'Tên con bắn vẫn thẳng. Gỗ hòm mà, không cong được.'] } },
    },
  },
  matron: {
    name: 'Mẹ Đầm Lầy',
    before: {
      engage: ['Lại gần đây... bùn còn ấm lắm.', 'Để ta xem mặt. Đứa nào ta cũng nhớ.'],
      phase2: ['Con ta... sẽ ăn ngươi trước.'],
      phase3: ['Cả đầm này là dạ dày của ta!'],
      fall: ['Khóc đi con. Đứa nào ra đời cũng phải khóc.'],
      slay: ['Nằm yên. Ta đắp bùn cho ấm.'],
    },
    known: {
      engage: ['Ta nhớ ngươi rồi. Đứa không khóc.', 'Ta đã vỗ ba cái.'],
      fall: ['Đứa nào cũng ta đón... giờ ai đón ta?'],
    },
  },
  colossus: {
    name: 'Khổng Lồ Tro',
    before: {
      engage: ['AI... ĐÁNH THỨC... LÒ NUNG?', 'CÒN... ĐI ĐƯỢC. VẪN... PHẢI BẾ.'],
      phase2: ['ĐẤT... LÀ XƯƠNG CỦA TA.'],
      phase3: ['CHÁY... CÙNG... TA!'],
      fall: ['XONG VIỆC... CHƯA?'],
      slay: ['NHẸ... QUÁ. TRẺ CON... LÚC NÀO... CŨNG NHẸ.'],
    },
    known: { engage: ['NGƯƠI... NGUỘI... TỪ LÂU RỒI.', 'SAO... CÒN ĐI?'] },
  },
  abbess: {
    name: 'Isolde',
    before: {
      engage: ['Quỳ xuống, con ta. Kinh chiều sắp bắt đầu.', 'Đừng nói gì cả. Ở đây không ai nghe thấy gì cả.'],
      phase2: ['Ngươi có nhận ra ta không... khi ta còn không nhận ra chính mình?'],
      phase3: ['Suỵt... Nghe chuông kìa.', 'Nhỏ thôi. Nhỏ mà không chịu thôi.'],
      fall: ['Bảy mươi tư... Ta cũng đếm. Đêm nào ta cũng đếm.'],
      slay: ['Im rồi. Ơn trời.'],
    },
    known: { engage: ['Ngươi mang cái chuông ấy tới tận đây sao.', 'Ta nghe thấy nó trong ngón tay ngươi.'] },
    hero: {
      paladin: {
        before: { engage: ['Con về trễ giờ kinh.', 'Chuông đâu? Sao con không kéo chuông?'], fall: ['Ngón tay con... Ta biết ngay từ bậc cửa.', 'Bảy mươi tư tiếng. Ta đếm cả.'], slay: ['Ngoan. Giờ thì im lặng.'] },
        known: { engage: ['Con biết rồi. Ta nhìn là ta biết.', 'Vậy con lên đây để kéo chuông, hay để hỏi tội?'], fall: ['Con kéo đều lắm. Ta chưa bao giờ khen con.'] },
      },
    },
  },
  captain: {
    name: 'Ysmay Vorr',
    before: {
      engage: ['Người trên cầu tàu kia. Tránh ra.', 'Đèn sáng rồi. Tàu tôi vào bến đây.'],
      phase2: ['Kéo chuông. Gọi hết lên boong.', 'Ba trăm mười hai người. Tôi hứa sáng nay họ được xuống.'],
      fall: ['Đèn vẫn sáng à... Vậy là vào được rồi.', 'Cho trẻ con xuống trước.'],
      slay: ['Dọn cầu tàu đi. Người ta còn phải xuống.'],
    },
    known: { engage: ['Áo ngươi khô. Vậy ngươi là người trên bờ.', 'Thả dây xuống. Ngoài này lạnh lắm.'] },
  },
  ferryman: {
    name: 'Người Lái Đò',
    before: {
      engage: ['Hai mươi hai. Hai mươi ba. Hai mươi bốn.', 'Còn một chỗ.'],
      phase2: ['Khách đứng xa quá.', 'Ta giữ dây cho khách lâu rồi.'],
      fall: ['Thôi. Ta không đếm nữa.', 'Chỗ ấy vẫn để trống. Muốn thì ngồi.'],
      slay: ['Đủ rồi. Chèo thôi.'],
    },
    known: { engage: ['Khách tới trễ hai mươi lăm năm.', 'Cả đò ngồi đợi. Không ai phàn nàn.'] },
  },
};

/** Tới lúc Morwen kể thì người chơi mới biết mình là ai; Malgrath còn đổi giọng thêm hai lần nữa. */
export function stageOf({ at = 0, met = false } = {}) {
  if (at < 5 || (at === 5 && !met)) return 'before';
  return at === 7 && met ? 'winter' : at > 7 ? 'after' : 'known';
}

export function linesFor(type, cue, story, turn = 0) {
  const v = VOICES[type], stage = stageOf(story);
  if (!v) return [];
  const own = v.hero?.[hero.id], late = stage !== 'before' && 'known';
  const said = own?.[stage]?.[cue] ?? v[stage]?.[`${cue}:${story.choice}`] ?? v[stage]?.[cue] ?? own?.[late]?.[cue] ?? v[late]?.[cue] ?? own?.before?.[cue] ?? v.before[cue] ?? [];
  return Array.isArray(said[0]) ? said[turn % said.length] : said;
}

const spoken = (text) => 1.5 + text.split(' ').length * 0.24; // giây giữ một câu trên màn hình

/** Nhìn boss đang đánh mà biết lúc nào phải nói, nên các file boss không cần biết tới cốt truyện. */
export class Voice {
  constructor(game) {
    Object.assign(this, { game, foe: null, phase: 1, queue: [], until: 0 });
  }

  say(foe, cue) {
    const { game: g } = this;
    if (g.zones.id === 'rift') return; // bóng trong Khe Nứt chỉ là bóng
    this.name = VOICES[foe.type]?.name;
    this.queue = [...linesFor(foe.type, cue, g.story, g.zones.depth)];
    this.until = 0;
  }

  /** Người vừa nói xong còn dặn với theo: `[[tên, câu], ...]`, không dừng game. */
  tail(lines) { Object.assign(this, { queue: lines, until: 0 }); }

  update() {
    const { game: g, foe } = this, b = g.activeBoss ?? null;
    if (b && b !== foe) {
      this.foe = b;
      this.phase = b.phase;
      this.say(b, 'engage');
    } else if (foe && !foe.alive && foe.hp <= 0) this.#end('fall'); // boss bị cất đi lúc đổi vùng thì còn nguyên máu
    else if (foe && !g.player.alive) this.#end('slay');
    else if (foe && !b) this.foe = null;
    else if (foe && b.phase > this.phase) this.say(b, `phase${(this.phase = b.phase)}`);
    if (!this.until && !this.queue.length || g.time < this.until || (this.queue.length && g.ui.hasModal)) return;
    const said = this.queue.shift() ?? '', [name, text] = Array.isArray(said) ? said : [this.name, said];
    this.until = text && g.time + spoken(text);
    g.ui.tale?.say(name, text);
  }

  #end(cue) {
    this.say(this.foe, cue);
    this.foe = null;
  }
}
