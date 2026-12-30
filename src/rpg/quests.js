import { toWorld } from '../world/dungeon.js';
import { TYPES } from '../entities/types.js';
import { roster } from '../entities/packs.js';
import { generateItem, itemPower } from '../loot/items.js';
import { FOLK, TURNS } from './errands.js';

const MAX_ACTIVE = 3, OFFERS = 2, COLLECT_CHANCE = 0.45, TURN_CHANCE = 0.4, BONUS = 1.3; // chừng này số việc có khúc ngoặt; phải săn thêm một con thì vàng và kinh nghiệm nhân lên
const PREY = ['knight', 'archer', 'brute', 'wraith', 'revenant']; // loại quái làm con mồi có tên của việc săn
const NAMES = ['Grumhold Xé Xác', 'Velsine Không Mắt', 'Thống Lĩnh Karr', 'Ozrik Nuốt Mộ', 'Mẹ Đỏ Ysolde', 'Draskar Gãy Kiếm', 'Hollun Lột Da', 'Đao Phủ Merek'];

const npcFolk = (npc) => Object.keys(FOLK).filter((id) => FOLK[id].npc === npc);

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
    const { rng } = this, rich = 1 + (this.depth - 1) * 0.35, busy = [...this.active, ...Object.values(this.board).flat()].map((q) => q.by);
    const idle = npcFolk(npc).filter((id) => !busy.includes(id)), by = rng.pick(idle.length ? idle : npcFolk(npc)), who = FOLK[by], why = who[kind];
    const q = { id: this.nextId++, npc, by, kind, have: 0, done: false };
    const turns = TURNS[kind].flatMap((t, i) => (t.npc === npc ? [] : [i]));
    if (rng.chance(TURN_CHANCE)) q.turn = rng.pick(turns);
    const reward = (gold, xp, mats, item = false) => ({ gold: Math.round((gold * rich) / 5) * 5, xp: Math.round(xp * rich), mats, item });
    if (kind === 'hunt') {
      const prey = this.#prey();
      return Object.assign(q, {
        ...prey, title: `Săn ${prey.name}`, desc: why(prey.name, prey.camp.name),
        reward: reward(260, 170, { steel: 3, soul: 1 }, true),
      });
    }
    if (kind === 'collect') {
      const type = rng.pick(this.#relicsLeft()), { relic, mat } = TYPES[type], goal = relic.few ? rng.int(3, 4) : rng.int(6, 9);
      return Object.assign(q, { type, goal, title: `Thu ${relic.name} cho ${who.name}`, desc: why(goal, relic.name), reward: reward(170, 110, { [mat[0]]: relic.few ? 4 : 6 }) });
    }
    const type = rng.pick([null, ...this.#foes()]), { name: foe, quota, mat } = type ? TYPES[type] : { ...TYPES.ghoul, name: 'quái vật' }, goal = rng.int(...quota);
    const camp = rng.pick(this.camps.filter((c) => !type || roster(c.region).includes(type)));
    return Object.assign(q, { type, goal, camp, title: `Diệt ${foe} cho ${who.name}`, desc: why(goal, foe, camp.name), reward: reward(150, 100, { [mat[0]]: mat[0] === 'bone' ? 5 : 4 }) });
  }

  // Con mồi có tên ở một bãi chưa việc nào nhắm tới; `not`: bãi vừa tới xong.
  #prey(not = null) {
    const { rng } = this, taken = this.#taken('hunt'), free = (list, key) => { const left = list.filter((v) => !taken.some((o) => o[key] === v)); return left.length ? left : list; };
    const camp = rng.pick(free(this.camps.length > 1 ? this.camps.filter((c) => c !== not) : this.camps, 'camp'));
    return { name: rng.pick(free(NAMES, 'name')), camp, foe: rng.pick(PREY), goal: 1, target: { x: toWorld(camp.cx), z: toWorld(camp.cz) } };
  }

  // Đủ số rồi: xong, hoặc tới khúc ngoặt. `news` là lời kể cho người chơi, bên gọi đọc rồi xóa.
  #finish(q) {
    const { turn, kind } = q, t = turn == null ? null : TURNS[kind]?.[turn];
    q.done = !t || kind === 'collect';
    if (!t) return;
    delete q.turn;
    q.turned = { kind, i: turn };
    if (kind === 'collect') Object.assign(q, { npc: t.npc, news: t.say });
    else {
      const prey = this.#prey(q.camp), { reward: r } = q, more = (v) => Math.round((v * BONUS) / 5) * 5;
      Object.assign(q, { ...prey, kind: 'hunt', have: 0, title: `Săn ${prey.name}`, news: t.say(prey.name, prey.camp.name), reward: { ...r, gold: more(r.gold), xp: more(r.xp) } });
    }
    q.desc = q.news;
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
    if (++q.have >= q.goal) this.#finish(q);
    return q;
  }

  // Trả về các việc vừa nhích lên.
  kill(m) {
    return this.active.filter((q) => {
      if (q.done || q.kind === 'collect') return false;
      if (q.kind === 'hunt' ? m.quest !== q.id : q.type && q.type !== m.type) return false;
      if (++q.have >= q.goal) this.#finish(q);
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
