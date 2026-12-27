import { toWorld } from '../world/dungeon.js';
import { TYPES } from '../entities/types.js';
import { roster } from '../entities/packs.js';
import { generateItem, itemPower } from '../loot/items.js';

const MAX_ACTIVE = 3, OFFERS = 2, COLLECT_CHANCE = 0.45;
const PREY = ['knight', 'archer', 'brute', 'wraith', 'revenant']; // loại quái làm con mồi có tên của việc săn
const NAMES = ['Grumhold Xé Xác', 'Velsine Không Mắt', 'Thống Lĩnh Karr', 'Ozrik Nuốt Mộ', 'Mẹ Đỏ Ysolde', 'Draskar Gãy Kiếm', 'Hollun Lột Da', 'Đao Phủ Merek'];

// Cùng một việc nhưng mỗi NPC có lý do riêng để nhờ.
const WHY = {
  smith: {
    kill: (n, foe) => `Lò rèn cần yên tĩnh. Dọn giúp ta ${n} ${foe} ngoài kia.`,
    collect: (n, item) => `Ném vào lò thì lửa mới đủ nóng. Mang về ${n} ${item}.`,
    hunt: (name, camp) => `${name} đang giữ một món ta rèn năm xưa. Nó ở ${camp}.`,
  },
  merchant: {
    kill: (n, foe) => `Xe hàng không qua nổi. Hạ ${n} ${foe} thì đường mới thông.`,
    collect: (n, item) => `Có khách trả giá cao cho ${n} ${item}. Đừng hỏi là ai.`,
    hunt: (name, camp) => `${name} cướp đoàn buôn của tôi ở ${camp}. Tôi muốn đầu của nó.`,
  },
  seer: {
    kill: (n, foe) => `Lá bài đòi máu: ${n} ${foe} phải nằm xuống trước khi trăng lặn.`,
    collect: (n, item) => `Đem ta ${n} ${item}, ta sẽ đọc được điều chúng giấu.`,
    hunt: (name, camp) => `Ta thấy ${name} trong khói, ở ${camp}. Nó cũng thấy ngươi.`,
  },
};

export class Quests {
  constructor(rng, camps, depth = 1) {
    this.rng = rng;
    this.camps = camps;
    this.MAX_ACTIVE = MAX_ACTIVE;
    this.active = [];
    this.nextId = 1;
    this.restock(depth);
  }

  // Bãi của vùng vừa đặt chân tới; việc săn không trỏ vào nơi chưa từng tới.
  chart(camps) {
    this.camps = [...new Set([...this.camps, ...camps])];
  }

  // Hầm mới mở: việc đang làm giữ nguyên, việc trên bảng đổi theo độ khó mới.
  restock(depth) {
    this.depth = depth;
    this.board = { smith: [], merchant: [], seer: [] };
    for (const npc in this.board) this.#fill(npc);
  }

  offers(npc) { return this.board[npc] ?? []; }

  state(npc) {
    if (this.active.some((q) => q.npc === npc && q.done)) return 'ready';
    return this.active.length < MAX_ACTIVE && this.offers(npc).length ? 'offer' : null;
  }

  #fill(npc) {
    const list = this.board[npc];
    while (list.length < OFFERS) {
      // Hết loại vật phẩm chưa ai nhờ thì thôi việc thu thập, để không có hai việc trùng tên.
      const kinds = ['kill', 'collect', 'hunt'].filter((k) => !list.some((q) => q.kind === k) && (k !== 'collect' || this.#relicsLeft().length));
      list.push(this.#make(npc, this.rng.pick(kinds)));
    }
  }

  #taken(kind) { return [...this.active, ...Object.values(this.board).flat()].filter((q) => q.kind === kind); }

  // Chỉ nhờ diệt loại có mặt ở những vùng đã tới.
  #foes() {
    const seen = new Set(this.camps.map((c) => c.region));
    return [...new Set([...seen].flatMap(roster))].filter((type) => TYPES[type].quota);
  }

  #relicsLeft() {
    const taken = this.#taken('collect');
    return this.#foes().filter((type) => !taken.some((q) => q.type === type));
  }

  #make(npc, kind) {
    const { rng } = this, rich = 1 + (this.depth - 1) * 0.35, why = WHY[npc][kind];
    const q = { id: this.nextId++, npc, kind, have: 0, done: false };
    const reward = (gold, xp, mats, item = false) => ({ gold: Math.round((gold * rich) / 5) * 5, xp: Math.round(xp * rich), mats, item });
    if (kind === 'hunt') {
      const taken = this.#taken('hunt');
      const free = (list, key) => { const left = list.filter((v) => !taken.some((o) => o[key] === v)); return left.length ? left : list; };
      const camp = rng.pick(free(this.camps, 'camp')), name = rng.pick(free(NAMES, 'name'));
      return Object.assign(q, {
        name, camp, foe: rng.pick(PREY), goal: 1, title: `Săn ${name}`, desc: why(name, camp.name), target: { x: toWorld(camp.cx), z: toWorld(camp.cz) },
        reward: reward(260, 170, { steel: 3, soul: 1 }, true),
      });
    }
    if (kind === 'collect') {
      const type = rng.pick(this.#relicsLeft()), { relic, mat } = TYPES[type], goal = relic.few ? rng.int(3, 4) : rng.int(6, 9);
      return Object.assign(q, { type, goal, title: `Thu ${relic.name}`, desc: why(goal, relic.name), reward: reward(170, 110, { [mat[0]]: relic.few ? 4 : 6 }) });
    }
    const type = rng.pick([null, ...this.#foes()]), { name: foe, quota, mat } = type ? TYPES[type] : { ...TYPES.ghoul, name: 'quái vật' }, goal = rng.int(...quota);
    return Object.assign(q, { type, goal, title: `Diệt ${foe}`, desc: why(goal, foe), reward: reward(150, 100, { [mat[0]]: mat[0] === 'bone' ? 5 : 4 }) });
  }

  accept(npc, index) {
    const quest = this.offers(npc)[index];
    if (!quest) return { ok: false, reason: 'Việc này không còn nữa' };
    if (this.active.length >= MAX_ACTIVE) return { ok: false, reason: `Chỉ nhận được ${MAX_ACTIVE} việc cùng lúc` };
    this.board[npc].splice(index, 1);
    this.active.push(quest);
    this.#fill(npc);
    return { ok: true, quest };
  }

  abandon(id) {
    const i = this.active.findIndex((q) => q.id === id);
    if (i < 0) return { ok: false, reason: 'Không có việc này' };
    return { ok: true, quest: this.active.splice(i, 1)[0] };
  }

  // Vật phẩm quái này rơi ra cho các việc thu thập; chỉ tính khi người chơi nhặt.
  relics(m) {
    return this.active.filter((q) => q.kind === 'collect' && !q.done && q.type === m.type && this.rng.chance(COLLECT_CHANCE)).map((q) => ({ ...TYPES[q.type].relic, n: 1, quest: q.id }));
  }

  collect(id) {
    const q = this.active.find((o) => o.id === id);
    if (!q || q.done) return null;
    q.done = ++q.have >= q.goal;
    return q;
  }

  // Trả về các việc vừa nhích lên.
  kill(m) {
    return this.active.filter((q) => {
      if (q.done || q.kind === 'collect') return false;
      if (q.kind === 'hunt' ? m.quest !== q.id : q.type && q.type !== m.type) return false;
      q.done = ++q.have >= q.goal;
      return true;
    });
  }

  claim(player, id) {
    const quest = this.active.find((q) => q.id === id), { inventory } = player;
    if (!quest?.done) return { ok: false, reason: 'Việc này chưa xong' };
    const { gold, xp, mats, item: gift } = quest.reward;
    if (gift && !inventory.bag.includes(null)) return { ok: false, reason: 'Túi đồ đã đầy, hãy bán bớt' };
    this.active.splice(this.active.indexOf(quest), 1);
    player.gold += gold;
    for (const k in mats) player.mats[k] += mats[k];
    const item = gift ? generateItem(this.rng, itemPower(this.depth), 2) : null;
    if (item) inventory.add(item);
    return { ok: true, quest, item, xp }; // bên gọi cộng xp vì lên cấp kéo theo hình và tiếng
  }
}
