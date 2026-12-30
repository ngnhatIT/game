import { Object3D } from 'three';
import { Actor, dist, yawTo } from '../entities/actor.js';
import { raidOf, roster } from '../entities/packs.js';
import { SETTLERS } from '../town/settlers.js';
import { toWorld } from '../world/dungeon.js';
import { nearestFree } from '../world/pathfinding.js';
import * as data from './deedsData.js';
import { levelAt, newBand } from './events.js';
import { grant } from './gifts.js';
import { lead, prey, waysOf } from './guide.js';
import { dotted, PEN, placesOf } from './places.js';
import { CHAPTERS, nameOf, whereIs } from './story.js';
import { CRYPTS } from '../world/regions.js';
import { CHAPTER_STEPS, FAREWELL } from './story2.js';

const TAU = Math.PI * 2, GROWN = 5; // từ cấp này thì bầy đông hơn
const DIG = [0.42, 0.3]; // một xẻng đất: vung, thu
const NEAR = 2.8, DRAIN = 0.7; // đứng trong khoảng này thì vật được giữ; rời ra thì tụt, mỗi giây chừng này
const ARRIVE = 4, PITY = 3; // tới nơi; bao nhiêu con không rơi thì con kế chắc chắn rơi
const GUARD = { ring: [13, 17], far: 22, grace: 6, rest: 3, every: 0.9, gap: 30, hp: 100, hit: 3, hunters: 3 }; // hunters: cứ ba con thì một con tìm người chơi
const MOOR = { pull: 30, slack: 26, low: 0.35, hold: 1.2, rap: 0.07 }; // ba dây cùng căng thì chừng `pull` giây đò vào bến; một dây tự chùng hết sau `slack` giây, nước dâng thì nhanh hơn; rap: một cú gặm
const WARD = { pace: 3.4, rush: 5.6, leash: 8.5, lead: 4.5, scare: 6, hp: 1.6, mend: 0.04, reach: 2.6, ring: [10, 13], legs: [0.2, 0.5, 0.78] }; // legs: đoạn đường bị phục; lead: đi trước xa hơn thì khuất dưới thanh kỹ năng nên đứng chờ; rush: tụt sau người chơi thì chạy theo; mend: phần máu hồi mỗi giây lúc yên
const REST = 60; // giây không sự kiện nào nổ sau khi giữ hay đưa xong
const CAMP = 9; // quanh người đứng ngoài bãi thì quái không tới
const BESIDE = { x: -3.4, z: -2.6 }; // người đứng cạnh vật đang giữ: ngoài tầm F của người bấm vào vật
const HAIL = { every: 6, reach: 9, stun: 2.4 }; // gọi tên: quái gần đó đứng lại nghe
const LOAD = { relight: 1.3, calm: 0.8, gap: 1, near: 9, tail: 2.6, slow: -0.42 }; // mang vật: đứng yên bao lâu thì đèn cháy lại, dứt đòn bao lâu mới được thắp, hai lần rơi cách nhau; near: khách phải theo kịp; tail: thuyền trượt sau lưng; slow: phần bước chân mất đi khi kéo nặng
const TRACE = { path: 1.7, glyph: 1.25, sink: 1.1, sting: 0.08 }; // đi đúng nét: lệch quá chừng này thì lún hay nhòe, sau `sink` giây thì phải lùi
const BEAT = { open: 0.3, quick: 0.03 }; // bấm đúng nhịp: phần cuối của vòng là lúc bấm, mỗi nhịp trúng vòng quay nhanh thêm chừng ấy
const CLOSE = { ring: [8, 11], quiet: 1.4 }; // đứng im: bầy tới từ đâu; đào lén: bước ra bao lâu thì đất lặng hẳn
const CUT = 2; // lần xếp lại bước gần nhất; bản lưu thiếu số này thì bước còn đếm theo bảng cũ, xem `was` của từng việc
const SOFT = '#c9a86a', WARN = '#ff8a6a', GOOD = '#ffd98a';

const no = (reason) => ({ ok: false, reason });
const lines = (say) => (Array.isArray(say) && (say.length !== 2 || Array.isArray(say[1]) || / /.test(say[0])) ? say : [say]); // một lời, một cặp [id, lời] hay cả đoạn đều được; id thì không có dấu cách
const fresh = () => ({ hit: new Set(), have: 0, dry: 0, hold: null, foe: null, said: false });
/** Chuyện dở dang của bước `s` đọc từ bản lưu; số lạ hay quá mức thì cắt về mức của bước. */
const resume = (s, half) => {
  const n = s?.n ?? 1, run = fresh(), int = (v, most) => Math.max(0, Math.min(most, Math.trunc(v) || 0));
  if (['use', 'trail'].includes(s?.do) && !s.last && Array.isArray(half?.hit)) run.hit = new Set(half.hit.filter((i) => Number.isInteger(i) && i >= 0 && i < n));
  const order = s?.items?.map((v) => v.to) ?? (s?.path && [...Array(n).keys()]); // việc phải làm lần lượt: chỉ giữ phần đầu liền mạch
  if (order) { const k = order.findIndex((i) => !run.hit.has(i)); run.hit = new Set(order.slice(0, k < 0 ? n : k)); }
  if (['gather', 'chase', 'bear', 'dig'].includes(s?.do) || s?.beat) run.have = int(half?.have, (s.beat?.n ?? n) - 1);
  if (['guard', 'moor'].includes(s?.do)) run.wave = int(half?.wave, s.waves ?? 1);
  return run;
};
// Chữ viết bằng chân: mỗi chữ một nét liền trên ô 3 x 4, gốc ở chân trái. Trục chữ xoay theo máy quay nên nhìn vào là đọc được.
const GLYPHS = {
  H: [[0, 4], [0, 0], [0, 2], [2.6, 2], [2.6, 4], [2.6, 0]],
  B: [[0, 0], [0, 4], [2, 4], [2.6, 3.1], [0.2, 2.1], [2.9, 1.2], [2.2, 0], [0, 0]],
  C: [[2.8, 3.3], [1.5, 4], [0.3, 3.2], [0, 2], [0.3, 0.8], [1.5, 0], [2.8, 0.7]],
  N: [[0, 0], [0, 4], [2.8, 0], [2.8, 4]],
};
const drawn = (map, at, id) => {
  const size = 1.7, out = [];
  const put = ([u, v]) => { const a = (u - 1.4) * size, b = (v - 2) * size; return nearestFree(map, at.x + PEN + (a - b) * Math.SQRT1_2, at.z + PEN - (a + b) * Math.SQRT1_2); };
  GLYPHS[id].forEach((p, i, list) => { const [u, v] = list[i - 1] ?? p, n = i ? Math.ceil(Math.hypot(p[0] - u, p[1] - v) / 0.42) : 1; for (let k = 1; k <= n; k++) out.push(put([u + ((p[0] - u) * k) / n, v + ((p[1] - v) * k) / n])); });
  return out;
};
const aside = (p, a, b) => { // cách đoạn ab bao xa
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
};
export const LOCK = 'Đèo còn kín tuyết. Selvane chưa mở cổng bắc.';

/** Người đi cùng: có máu, quái đánh được, tự đi theo đường. Hình do `town/settlers.js` khoác lên sau. */
class Ward extends Actor {
  constructor(game, at) {
    super(game, { group: new Object3D(), height: 1.8, flash() {} }, 0.4);
    this.maxHp = this.hp = Math.round(game.player.maxHp * WARD.hp);
    this.escorted = true;
    this.stats = { armor: game.player.stats.armor };
    this.place(at.x, at.z);
  }

  die() { this.alive = false; this.hp = 0; }
}

/**
 * Bộ máy bước, dùng chung cho chương truyện và việc phụ viết tay. Mỗi việc là một `job` `{id, tale, def, at, run}`:
 * `at` là bước đang làm và là thứ duy nhất được lưu, `run` là chuyện dở dang của bước, bỏ đi lúc nào cũng làm lại được.
 * `held`: lượt giữ hay đưa người đang diễn, cũng là `events.current` nên chuyện khác tự đợi. `rev` tăng mỗi khi vật trong vùng đổi.
 */
export class Deeds {
  constructor(game, { deeds = data.DEEDS ?? [], chapters = CHAPTER_STEPS } = {}) {
    Object.assign(this, { game, defs: deeds, chapters, active: [], tale: null, closed: [], choice: {}, held: null, lingers: new Set(), rev: 0, where: null, acc: 0 });
    this.plan = [...CHAPTERS.map((c) => ({ key: `tale:${c.id}`, steps: this.stepsOf(c.id) })), ...deeds.map((d) => ({ key: d.id, steps: d.steps })), ...deeds.map((d) => ({ key: `${d.id}:stay`, steps: d.stay }))].filter((o) => o.steps); // `stay` xếp sau cùng để không dời chỗ của bước nào
  }

  stepsOf(chapter) { return this.chapters[chapter] ?? CHAPTERS.find((c) => c.id === chapter)?.steps ?? null; }
  def(id) { return this.defs.find((d) => d.id === id) ?? null; }
  #job(id) { return this.active.find((j) => j.id === id) ?? (this.tale?.id === id ? this.tale : null); }
  get jobs() { return this.tale ? [this.tale, ...this.active] : this.active; }
  get quiet() { return Boolean(this.held) || this.jobs.some((j) => j.run.hold); }

  /** Chương truyện đang làm còn một bước giữ, đưa người hay đánh boss ở chính vùng này. */
  get looming() { const { tale: j } = this; return Boolean(j?.steps.slice(j.at).some((s) => s.region === this.game.zones.id && ['guard', 'moor', 'escort', 'boss'].includes(s.do))); }

  /** 'locked' chưa tới lúc, 'offer' đang chờ người nhận, 'active' đang làm, 'ready' về nhận thưởng, 'done' đã khép. */
  state(id) {
    const d = this.def(id), job = this.active.find((j) => j.id === id);
    if (this.closed.includes(id)) return 'done';
    if (job) return job.at >= d.steps.length ? 'ready' : 'active';
    return d && (!d.after || this.game.story.at > CHAPTERS.findIndex((c) => c.id === d.after)) ? 'offer' : 'locked';
  }

  step(id) { const j = this.#job(id); return j ? this.#now(j) : null; }
  #now(j) { return j.steps[j.at] ?? null; }
  #here(j) { const s = this.#now(j); return s?.region === this.game.zones.id ? s : null; }

  /** Dòng theo dõi của việc: bước hiện tại kèm số đếm. */
  line(id) {
    const j = this.#job(id), s = j && this.#now(j), { run, at } = j ?? {}, d = this.def(id);
    if (!j) return '';
    if (!s) return `Về gặp ${whereIs(d?.giver)}`;
    if (this.held?.job === j && s.do === 'guard') return `${s.text}: đợt ${this.held.wave}/${s.waves ?? 1}`;
    if (this.held?.job === j && s.do === 'moor') return `${s.text}: ${Math.floor(this.held.pull * 100)}%`;
    if (s.do === 'bear' && this.held?.job === j) {
      const h = this.held;
      if (h.out) return 'Đèn tắt. Dứt đòn rồi đứng yên mà thắp lại';
      if (h.down) return `${s.name} tuột tay rồi. Quay lại nhấc lên`;
      if (s.load) return `${s.text}: còn ${h.rest}/${s.load}`;
    }
    if (s.items) return `${s.text}: ${s.items[Math.min(run.hit.size, s.items.length - 1)].clue}`;
    if (s.beat) return `${s.text}: ${run.have}/${s.beat.n}`;
    if (s.weak && this.#here(j)) return run.hot ? 'Giáp đỏ rồi, đánh đi' : `${s.text}: giáp nguội, dụ hắn về cạnh lò`;
    if (s.noise && run.hold?.noise > 0.65) return s.hint;
    if (s.do === 'boss' && this.game.nail?.live && this.#here(j)) return `Rút chiếc đinh khỏi tim thành: ${Math.floor(this.game.nail.k * 100)}%`;
    if (run.hold) return `${s.text}: ${Math.floor(run.hold.k * 100)}%`;
    const n = s.n ?? 1, have = ['use', 'trail'].includes(s.do) ? run.hit.size : run.have;
    if (s.right != null) return s.text;
    if (['use', 'gather', 'trail', 'chase', 'bear', 'dig'].includes(s.do) && n > 1) return `${s.text}: ${have}/${n}${run.left ? `, còn ${Math.ceil(run.left)} giây` : ''}`;
    if (s.do === 'clear' && this.#here(j)) return `${s.text}: còn ${this.#left().length} con`;
    return j.steps[at].text;
  }

  // ---- Nhận, trả

  accept(id) {
    if (this.state(id) !== 'offer') return no('Việc này chưa nhận được');
    const d = this.def(id);
    this.active.push({ id, tale: false, key: id, def: d, steps: d.steps, at: 0, run: fresh() });
    this.#begin(this.active.at(-1));
    const { guide } = this.game;
    if (guide && !guide.on && !this.game.story.chapter) guide.id = id; // truyện còn dở thì V vẫn đi theo truyện, muốn làm việc này trước thì bấm vào nó
    return { ok: true, deed: d };
  }

  claim(id) {
    const d = this.def(id), g = this.game;
    if (this.state(id) !== 'ready') return no('Việc này chưa xong');
    this.active = this.active.filter((j) => j.id !== id);
    this.closed.push(id);
    this.rev++;
    grant(g, d.reward);
    g.feats?.bump('deeds'); // Người Đáng Tin đếm cả việc này
    return { ok: true, deed: d, reward: d.reward };
  }

  /** Việc của người này: 'tale' có chuyện để kể, 'ready', 'offer', null. */
  mark(npc) {
    if (this.game.story.waits(npc)) return 'tale';
    const j = this.#calls(npc);
    if (j) return j.tale ? 'tale' : 'ready';
    const of = (state) => this.defs.some((d) => d.giver === npc && this.state(d.id) === state);
    return of('ready') ? 'ready' : of('offer') ? 'offer' : null;
  }

  // Bước đang chờ nói chuyện với người này, ở ngay đây.
  #calls(npc) { return this.jobs.find((j) => { const s = this.#here(j); return s?.npc === npc && ['talk', 'choose', 'escort'].includes(s.do) && !this.held; }) ?? null; }

  /** Bấm F vào một người: bước đang chờ người này. Trả false nếu không có. Nhận và trả việc là phần của `Tale.talk`. */
  speak(npc) {
    const post = !this.held && this.jobs.find((o) => { const n = this.#here(o); return ['guard', 'bear'].includes(n?.do) && n.npc === npc; });
    if (post) { this.use(post, 0); return true; } // người đứng cạnh vật cần giữ: bấm vào ai cũng là bắt đầu giữ
    const j = this.#calls(npc), s = j && this.#now(j), { tale } = this.game.ui;
    if (!j) return false;
    const { at } = j, on = (fn) => (...a) => { if (this.jobs.includes(j) && j.at === at) fn(...a); };
    if (s.do === 'talk') tale.play(s.lines ?? [], on(() => this.#pass(j)));
    else if (s.do === 'choose') tale.ask(s.lines ?? [], s.options, npc, on((id) => this.#pick(j, id)));
    else this.#depart(j);
    return true;
  }

  #pick(j, id) {
    const o = this.#now(j).options.find((v) => v.id === id), g = this.game;
    this.choice[j.id] = id;
    if (j.id === 'crossing') g.story.fate = id;
    if (j.tale && o.reward) this.#pay(o.reward);
    this.#pass(j);
    if (o.lines?.length) g.ui.tale.play(o.lines);
  }

  #pay(reward) { grant(this.game, reward); this.game.player.refreshStats?.(); }

  // ---- Đi qua từng bước

  // Bước có `pick` chỉ dành cho ngả ấy. Bản lưu mất lựa chọn thì về hỏi lại.
  #settle(j) {
    const mine = this.choice[j.id];
    if (j.steps[j.at]?.pick && !mine) j.at = j.steps.findIndex((s) => s.do === 'choose');
    while (j.steps[j.at]?.pick && j.steps[j.at].pick !== mine) j.at++;
  }

  #begin(j) {
    const s = this.#now(j), g = this.game;
    j.run = fresh();
    this.rev++;
    if (s?.do === 'boss' && s.region === g.zones.id && !g.bosses?.here?.alive) g.bosses?.settle(g.zones.current);
  }

  #pass(j) {
    const g = this.game;
    this.litter = true; // đang ở giữa vòng nhặt đồ, để khung sau hãy dọn
    this.lingers.add(`${j.key}:${j.at}`);
    j.at++;
    this.#settle(j);
    if (!this.#now(j) && !j.tale) { // thưởng của ngả đã chọn: làm xong phần việc của ngả ấy mới nhận
      const o = j.steps.find((s) => s.do === 'choose')?.options.find((v) => v.id === this.choice[j.id]);
      if (o?.reward) this.#pay(o.reward);
    }
    this.#begin(j);
    g.audio.play('reveal', g.player);
    if (j.at < j.steps.length) g.ui.toast(this.line(j.id), GOOD);
    else if (j.tale) g.story.acc = 1; // khép ngay khung này, khung theo dõi khỏi nháy lại đích của cả chương
    else g.ui.feat('deed', j.def.name, `Xong việc. ${this.line(j.id)}`);
  }

  // Chương đang dở có bước thì việc của nó theo chương; chương đã xong bước thì giữ lại tới khi khép.
  #syncTale() {
    const { chapter: c, phase } = this.game.story, steps = c && this.stepsOf(c.id);
    if (!steps || phase === 'open') { if (this.tale) { this.tale = null; this.rev++; } return; }
    if (this.tale?.id === c.id) { if (!this.tale.fit) this.#fit(this.tale); return; } // nạp ván thì việc vào trước truyện, lúc này mới biết phán quyết
    this.tale = { id: c.id, tale: true, key: `tale:${c.id}`, def: c, steps, at: phase === 'close' ? steps.length : 0, run: fresh() };
    this.#fit(this.tale);
    this.#begin(this.tale);
  }

  /** Bước có `turn: [theo gì, {ngả: phần thay}]` thì đổi theo phán quyết ở chương Món Nợ ('verdict') hoặc theo cách đã khép một việc phụ. */
  #fit(j) {
    const { closed, choice, game: { story } } = this;
    j.fit = true;
    j.steps = j.steps.map((s) => (s.turn ? { ...s, ...s.turn[1][s.turn[0] === 'verdict' ? story.choice ?? 'keeper' : closed.includes(s.turn[0]) ? choice[s.turn[0]] ?? 'done' : ''] } : s));
  }

  /** Chương `id` có bước: đã đi hết chưa. Null là chương này không dùng bước. */
  through(id) {
    if (!this.stepsOf(id)) return null;
    return this.tale?.id === id && this.tale.at >= this.tale.steps.length;
  }

  /** Ai ra bến tiễn chuyến đò cuối, theo những việc phụ đã khép: `[{npc, line}]`, `npc` null là người ấy không tới. */
  get farewell() {
    return FAREWELL.flatMap(([npc, id, ways]) => {
      const line = this.closed.includes(id) && (ways[this.choice[id]] ?? ways.done);
      return line ? [{ npc: Array.isArray(line) ? npc : null, line }] : [];
    });
  }

  /** Bước đầu tiên kiểu `kind` của chương đang dở đã qua chưa. */
  passed(id, kind) { const i = this.tale?.id === id ? this.tale.steps.findIndex((s) => s.do === kind) : -1; return i >= 0 && this.tale.at > i; }

  get places() {
    const { map, id } = this.game.zones.current;
    return placesOf(map, id, this.plan, SETTLERS);
  }
  spots(j) { return this.places.steps[`${j.key}:${j.at}`] ?? []; }

  // Hệ quả của việc đã khép ở vùng này: người ở lại hay vật dựng thêm, theo ngả đã chọn.
  #stays() {
    const { id } = this.game.zones, out = [];
    for (const d of this.defs) if (d.stay && this.closed.includes(d.id)) d.stay.forEach((s, i) => { if (s.region === id && (!s.pick || s.pick === this.choice[d.id])) out.push({ s, key: `${d.id}:stay:${i}` }); });
    return out;
  }

  /** Người ngoài bãi đứng ở đâu lúc này, trong vùng đang đứng. Bước giữ có gọi tên ai thì người ấy ra đứng cạnh vật đang giữ. */
  stand(npc) {
    const def = SETTLERS[npc], own = this.places.folk[npc], j = this.jobs.find((o) => this.#here(o)?.npc === npc);
    if (j && this.#now(j).do === 'guard') { const [at] = this.spots(j); return nearestFree(this.game.dungeon, at.x + BESIDE.x, at.z + BESIDE.z); }
    if (j && this.#now(j).do === 'bear') { const at = this.spots(j)[j.run.have]; return nearestFree(this.game.dungeon, at.x + BESIDE.x / 2, at.z + BESIDE.z / 2); }
    if (own) return own[def.at?.(this.game) ?? 'start'];
    if (j) return this.spots(j).at(-1) ?? null;
    const left = this.#stays().find(({ s }) => s.npc === npc);
    return left ? this.places.steps[left.key]?.[0] ?? null : null;
  }

  /** Ai đang đứng ở vùng này: người của vùng, và khách mà một bước mời tới. Người đang được đưa đi thì vắng. */
  folk() {
    const g = this.game, out = [], { id } = g.zones, town = g.zones.inTown ? g.town?.npcs ?? [] : [];
    for (const npc in SETTLERS) if (SETTLERS[npc].region === id && (SETTLERS[npc].when?.(g) ?? true)) out.push(npc);
    for (const j of this.jobs) { const s = this.#here(j); if (s?.npc && !out.includes(s.npc) && !town.some((n) => n.id === s.npc)) out.push(s.npc); }
    for (const { s: { npc } } of this.#stays()) if (npc && !out.includes(npc)) out.push(npc);
    return out.filter((npc) => this.held?.npc !== npc);
  }

  /** Vật phải dựng ở vùng này: `state` 'on' bấm được, 'busy' đang giữ, 'spent' đã dùng, 'kept' ở lại mãi sau khi xong. */
  things() {
    const { zones, story } = this.game, out = new Map();
    for (const { key, steps } of this.plan) {
      const j = this.jobs.find((o) => o.key === key), tale = key.startsWith('tale:');
      const done = tale ? story.at > CHAPTERS.findIndex((c) => `tale:${c.id}` === key) : this.closed.includes(key);
      steps.forEach((s, i) => {
        if (s.region !== zones.id || !(['use', 'guard', 'moor', 'trail', 'bear', 'dig'].includes(s.do) || (['reach', 'chase', 'slay'].includes(s.do) && s.prop)) || !(this.lingers.has(`${key}:${i}`) || (done ? s.keep : j && (j.at === i || (j.at > i && s.keep))))) return;
        const all = this.places.steps[`${key}:${i}`] ?? [];
        if (s.do === 'bear') return this.#cargo(out, s, key, i, j, all, done);
        all.slice(0, s.do === 'trail' ? s.n : undefined).forEach((at, k) => {
          const now = !done && j.at === i, spent = now && j.run.hit.has(k);
          if (spent && s.keep === false) return;
          const state = !now || ['reach', 'chase', 'slay'].includes(s.do) ? 'kept' : spent ? 'spent' : s.path && k > j.run.hit.size ? 'wait' : 'on';
          const id = `${key}:${s.prop}:${at.x},${at.z}`; // lắp đèn rồi giữ đèn là cùng một cái đèn, bước sau thế bước trước
          out.set(id, { id, prop: s.prop, name: s.slots?.[k] ?? (s.names && `${s.name} ${s.names[k]}`) ?? s.name ?? 'Đồ vật', ...at, verb: () => (s.beat && j?.run.hold?.beat && j.run.have === s.beat.n - 1 && s.beat.cut) || s.verb, state, job: j, i: k, use: () => this.use(j, k), ...(s.do === 'dig' && { fill: () => (state === 'kept' ? 1 : j.run.have / s.n) }), ...(s.right != null && { fill: () => Number(k !== s.right || state !== 'on') }), ...(s.do === 'moor' && { verb: () => s.verb ?? 'Buộc dây', rope: () => (state === 'kept' ? 1 : this.held?.job === j ? this.held.ropes[k].t : 0) }) });
        });
      });
    }
    for (const { s, key } of this.#stays()) if (s.prop) this.places.steps[key]?.forEach((at, i) => {
      const say = s.say?.[i];
      out.set(`${key}:${i}`, { id: `${key}:${i}`, prop: s.prop, name: s.name, ...at, state: 'kept', say, verb: () => s.verb, use: () => (s.trade ? this.#trade(say) : s.link ? this.#cross(key, say) : this.game.ui.tale.play(lines(say))) });
    });
    return [...out.values()];
  }

  // Vật phải mang: nằm ở chỗ nhấc lên, hoặc chỗ vừa tuột tay; `post`: cọc dọc đường, đi qua thì sáng.
  #cargo(out, s, key, i, j, all, done) {
    const now = !done && j?.at === i, h = now && this.held?.job === j ? this.held : null, at = h ? h.down : all[j?.run.have ?? 0];
    if (now && at) out.set(`${key}:${i}:cargo`, { id: `${key}:${i}:cargo:${at.x},${at.z}`, prop: s.prop, name: s.name, x: at.x, z: at.z, state: 'on', job: j, i: 0, verb: () => s.verb, use: () => this.use(j, 0) });
    if (s.post) all.slice(1).forEach((p, k) => out.set(`${key}:${s.post}:${p.x},${p.z}`, { id: `${key}:${s.post}:${p.x},${p.z}`, prop: s.post, name: s.name, ...p, state: !now || k < j.run.have ? 'spent' : 'wait' }));
  }

  // Quầy lậu của Pell: hai món, nửa giá trong thành.
  #trade(say) {
    const { game: g } = this, { shop, player: p, ui, zones } = g, flask = Math.ceil(shop.potionCost / 2), whole = shop.gambleCost('ring', zones.depth), ring = Math.ceil(whole / 2);
    ui.tale.ask(lines(say), [
      { id: 'flask', name: `Bình máu, ${flask} vàng.`, sub: 'Nửa giá trong thành.' }, { id: 'ring', name: `Bốc một chiếc nhẫn, ${ring} vàng.`, sub: 'Nửa giá Bà Đồng. Đừng hỏi nhẫn của ai.' }, { id: 'none', name: 'Thôi.', sub: 'Lúc khác.' },
    ], 'pell', (id) => {
      if (id === 'none') return;
      const off = id === 'ring' ? whole - ring : shop.potionCost - flask;
      p.gold += off; // quầy tính giá đủ, phần bớt của Pell bù vào trước
      const r = id === 'ring' ? shop.gamble(p, 'ring', zones.depth) : shop.buyPotion(p);
      if (!r.ok) { p.gold -= off; return p.deny(r.reason.startsWith('Còn thiếu') ? 'Pell không bán chịu.' : r.reason); }
      g.audio.play('equip', p);
      ui.toast(r.item ? `Bốc được ${r.item.name}` : 'Pell nhét bình máu vào tay ngươi', GOOD);
      ui.inventory.refresh();
    });
  }

  // Lối cọc trong Đầm: hai đầu là hai vật `link` của cùng một việc.
  #cross(key, say) {
    const { game: g } = this, { player: p } = g;
    if (g.monsters.active.some((m) => m.alive && m.target === p && dist(m, p) < 14)) return p.deny('Đang bị đuổi, không dò cọc được');
    const ends = this.#stays().filter((o) => o.s.link && o.key.split(':')[0] === key.split(':')[0]).map((o) => this.places.steps[o.key][0]), to = ends.reduce((a, b) => (dist(b, p) > dist(a, p) ? b : a));
    const at = nearestFree(g.dungeon, to.x + 1.6, to.z + 1.6);
    p.dest = p.target = null;
    p.place(at.x, at.z);
    g.minions?.regroup?.();
    g.audio.play('dash', p);
    this.say('', lines(say)[0]);
  }

  /** Gục ở Đèo Băng hay hang băng mà Wulf còn giữ bếp trên đèo thì tỉnh dậy ở đó: tên vùng, không thì null. */
  get refuge() { return this.closed.includes('relief') && this.choice.relief === 'none' && ['frost', 'icehall'].includes(this.game.zones.id) ? 'frost' : null; }

  /** Những lời đã nghe của việc: mở chuyện, câu ở từng vật, lời dọc đường, lời khép. */
  heard(d) {
    const j = this.active.find((o) => o.id === d.id), at = this.closed.includes(d.id) ? Infinity : j?.at ?? -1, out = at < 0 ? [] : [...d.open];
    d.steps.forEach((s, i) => {
      if (i > at || (s.pick && s.pick !== this.choice[d.id])) return;
      const say = [s.say ?? []].flat(), pick = i < at && s.options?.find((o) => o.id === this.choice[d.id]);
      if (['use', 'trail', 'chase', 'bear'].includes(s.do)) out.push(...(i < at ? say : say.slice(0, s.beat ? 0 : ['use', 'trail'].includes(s.do) ? j.run.hit.size : j.run.have)).flatMap(lines));
      else if (i < at) out.push(...(s.do === 'slay' && s.say ? [[s.name, s.say]] : s.do === 'escort' ? say.map((t) => (Array.isArray(t) ? t : [s.npc, t])) : typeof s.say === 'string' ? [s.say] : s.say ?? []), ...(s.lines ?? []), ...(pick ? [`Ngươi đã chọn: ${pick.name}`, ...(pick.lines ?? [])] : []));
    });
    return at === Infinity ? [...out, ...d.close] : out;
  }

  /** Vật thứ `i` của bước đang làm còn bấm được. */
  ready(j, i) {
    if (this.held?.ropes) return this.held.job === j && this.held.ropes[i].t < 0.7 && j.run.hold?.i !== i;
    const s = this.#here(j), { run } = j;
    if (!s) return false;
    if (s.do === 'bear') return this.held ? this.held.job === j && Boolean(this.held.down) : true;
    if (s.path && i !== run.hit.size) return false;
    return !this.held && !run.hit.has(i) && (run.hold?.i !== i || Boolean(run.hold.beat));
  }

  use(j, i) {
    const s = this.#here(j), { run } = j;
    if (!s || !this.ready(j, i)) return;
    if (s.do === 'guard') return this.#watch(j);
    if (s.do === 'moor') return this.#tie(j, i);
    if (s.do === 'bear') return this.#lift(j);
    if (s.do === 'trail') return this.#trace(j, i);
    if (run.hold?.beat) return this.#strike(j, s);
    if (s.do === 'dig') return this.#dig(j, s);
    const at = this.spots(j)[i];
    if (s.items && s.items[run.hit.size].to !== i) return this.#miss(j, s, at);
    if (s.hold || s.beat) {
      if (run.hold) run.hold = null;
      run.hold = { i, k: 0.01, t: 0, beat: Boolean(s.beat) };
      if (s.rule && !run.told) { run.told = true; this.game.ui.toast(s.rule, SOFT); }
      if (s.still) this.#lure(s, at);
      else if (!s.noise && !run.woke?.has(i)) { (run.woke ??= new Set()).add(i); this.#ambush(j, at); } // buông ra rồi giữ lại thì không gọi thêm bầy
      this.rev++;
      return;
    }
    this.#take(j, i, () => this.#ambush(j, at));
  }

  // Mỗi lần bấm F là một xẻng.
  #dig(j, s) {
    const { player: p, audio } = this.game, { at } = j, [spot] = this.spots(j);
    if (p.act) return;
    p.yaw = yawTo(p, spot);
    p.perform('attack', ...DIG, () => {
      if (!this.jobs.includes(j) || j.at !== at || this.#here(j) !== s) return;
      audio.play('slam', spot);
      const said = s.say?.[++j.run.have];
      if (said) this.say(...said);
      if (j.run.have >= s.n) this.#pass(j);
    });
  }

  // Vật đã xong: nghe lời của nó rồi mới tới chuyện sau đó.
  #take(j, i, then = () => {}) {
    const s = this.#now(j), { ui, audio, zones } = this.game, order = j.run.hit.size, at = zones.id;
    j.run.hit.add(i);
    if (s.last) (j.run.lit ??= {})[i] = s.last;
    if (s.still) this.sweep(); // thợ gặt nghe kẻng thì bỏ liềm đi về
    j.run.hold = null;
    this.rev++;
    audio.play('equip', this.spots(j)[i]);
    const who = s.names?.[i] ?? s.who?.[order];
    if (who) { this.say(who, s.say[s.names ? i : order]); return then(); } // có người đáp thì nghe tiếng thôi, trận vẫn chạy
    if (s.right === i) then = () => {}; // chọn đúng thì không ai trách
    const say = order < (j.run.heard ?? 0) ? null : s.say?.[s.right == null ? order : i]; // câu theo thứ tự chạm, không theo chỗ đặt, để chuyện luôn kể đúng mạch
    j.run.heard = Math.max(j.run.heard ?? 0, order + 1); // lửa tắt phải thắp lại thì thôi kể lại
    if (say) ui.tale.play(lines(say), () => { if (zones.id === at) then(); });
    else then();
  }

  // Ghép sai chỗ: vật kêu lên, lần thứ hai trở đi thì có kẻ tới.
  #miss(j, s, at) {
    const { audio, ui } = this.game;
    audio.play('deny');
    ui.toast(s.wrong, WARN);
    if ((j.run.miss = (j.run.miss ?? 0) + 1) > 1 && !this.foes().length) this.#ambush(j, at);
  }

  // Người đi cùng thì nói dọc đường, còn lời kể thì dừng lại mà đọc.
  #tell(j, k) { const say = this.#now(j).say?.[k], [one, more] = lines(say); if (Array.isArray(one) && !more) this.say(nameOf(one[0]), one[1]); else if (say) this.game.ui.tale.play(lines(say)); }

  // ---- Quái của bước. Dấu `deed` trên bãi tách chúng khỏi bãi thường, khỏi cảnh và khỏi sự kiện.

  raise(type, at, more = {}, opts = {}) {
    const g = this.game, real = g.monsters.pools?.[type] ? type : raidOf(g.zones.id)[0];
    const level = levelAt(g.dungeon, at.x, at.z, g.zones.depth), band = more.band ?? { ...newBand(at.x, at.z, level), deed: true, ...more };
    const m = g.monsters.spawn(real, at.x, at.z, band, band.level, opts);
    m.rise();
    return m;
  }

  foes(test = () => true) { return this.game.zones.inTown ? [] : this.game.monsters.active.filter((m) => m.alive && m.room?.deed && test(m)); }
  #left() { return this.game.zones.inTown ? [] : this.game.monsters.active.filter((m) => m.alive && m.room && !m.room.deed); }

  /** Dẹp mọi quái của bước; vừa rời vùng thì bầy cũ vẫn nằm ở ô cảnh cũ. */
  sweep() { for (const slot of ['wild', 'dungeon']) this.game.zones[slot]?.monsters?.dismiss((m) => m.alive && m.room?.deed); }
  // Vật nhặt của bước đã qua còn nằm dưới đất.
  #sweepDrops() {
    const { drops } = this.game, wanted = (tag) => this.#now(this.#job(tag.slice(5)) ?? { steps: [], at: 0 })?.do === 'gather';
    this.litter = false;
    for (const d of [...(drops?.active ?? [])]) if (d.mat?.quest?.startsWith?.('deed:') && !wanted(d.mat.quest)) drops.remove(d);
  }

  #ambush(j, at) {
    const s = this.#now(j), g = this.game;
    if (!s?.ambush || g.zones.inTown) return;
    const { foes = raidOf(g.zones.id), n = 4 } = s.ambush, band = { ...newBand(at.x, at.z, levelAt(g.dungeon, at.x, at.z, g.zones.depth)), deed: true };
    for (let k = 0; k < n; k++) {
      const spot = nearestFree(g.dungeon, at.x + Math.sin((k / n) * TAU) * 4, at.z + Math.cos((k / n) * TAU) * 4);
      this.raise(foes[k % foes.length], spot, { band }).target = g.player;
    }
    g.audio.play('roar', at);
  }

  /** Quái ngã. `room` còn nguyên lúc này nên biết nó thuộc bước nào. */
  kill(m) {
    const g = this.game;
    if (g.rift?.inside) return;
    for (const j of [...this.jobs]) {
      const s = this.#here(j);
      if (!s) continue;
      if (s.do === 'slay' && j.run.foe === m) {
        if (s.say) this.say(s.name, s.say);
        this.#pass(j);
      } else if (s.do === 'chase' && j.run.foe === m) {
        const last = j.run.have >= s.n - 1;
        this.#tell(j, j.run.have);
        if (last) this.#pass(j);
        else Object.assign(j.run, { have: j.run.have + 1, foe: null, flee: false }); // một nhát quá nặng: nó vẫn chui đất sang chỗ kế
      } else if (s.do === 'boss' && m.boss && (m.type === s.boss || (s.boss === 'malgrath' && m.type === 'boss'))) this.#pass(j);
      else if (s.do === 'gather' && m.room && (!this.#kind(s) || m.type === this.#kind(s))) this.#shed(j, s, m);
    }
  }

  // Loại quái phải săn; loại không có ở vùng này thì con nào cũng rơi, để việc không kẹt.
  #kind(s) { return s.from && roster(s.region).includes(s.from) ? s.from : null; }

  #shed(j, s, m) {
    const { run } = j, g = this.game;
    if (!g.rng.chance(0.55) && ++run.dry < PITY) return;
    run.dry = 0;
    g.drops.spawn(m.x, m.z, 0, null, { ...s.item, n: 1, quest: `deed:${j.id}` });
  }

  /** Nhặt vật của việc `deed:<id>`. */
  collect(tag) {
    const j = this.#job(tag.slice(5)), s = j && this.#now(j);
    if (s?.do === 'gather' && ++j.run.have >= (s.n ?? 1)) this.#pass(j);
  }

  /** Bãi boss: vòng này đã hạ rồi mà bước cần hạ nữa thì thả lại, không thưởng lần hai. */
  encore({ id, map, memo }) { return Boolean(memo.boss) && this.jobs.some((j) => { const s = this.#now(j); return s?.do === 'boss' && s.region === id && map.arena?.boss === s.boss; }); }
  felled({ id, map }) { for (const j of [...this.jobs]) { const s = this.#here(j); if (s?.do === 'boss' && s.region === id && map.arena?.boss === s.boss) this.#pass(j); } }

  /** Đang giữ hay đưa người thì cổng không cho qua; cổng bắc của Đèo Băng khóa tới khi khép hồi một. */
  bars(target) {
    const { player: p, zones, story, free } = this.game;
    if (this.held && (target.to || ['portal', 'exit'].includes(target.kind))) { p.deny(`${this.held.title}: chưa xong. Muốn bỏ thì bấm T.`); return true; }
    if (target.to !== 'salt' || zones.id !== 'frost' || free || story.northern) return false;
    p.deny(LOCK);
    return true;
  }

  // ---- Giữ hoặc đưa: mỗi lúc chỉ một lượt

  #hold(j, more) {
    const { events, player, guide, scenes } = this.game;
    if (events.current?.phase === 'find' && !events.current.have) events.clear(); // gặp gỡ chưa ai đụng tới thì nhường chỗ, không bắt người chơi đứng đợi nó hết giờ
    if (events.current && events.current !== scenes?.run) { player.deny(`Đang có chuyện khác: ${events.current.title}. Đợi xong đã.`); return false; }
    if (this.held || scenes?.run) return false;
    this.held = events.current = { kind: 'scene', job: j, away: 0, title: j.def.name, text: '', ...more };
    this.rev++;
    if (guide?.job === 'story' || guide?.job === j) { if (guide.on) guide.halt(); } else if (guide) guide.id = j.tale ? 'story' : j.id;
    return true;
  }

  /** Dừng lượt đang diễn: quái của nó tan, người đi cùng về chỗ cũ, vật bấm lại được. */
  drop() {
    const { held: h } = this, g = this.game;
    if (!h) return;
    this.held = null;
    if (g.events.current === h) g.events.current = null;
    if (h.wave) h.job.run.wave = h.wave; // vỡ, gục hay bỏ đi thì lần sau làm tiếp từ đợt đang dở
    if (h.ropes) h.job.run.hold = null;
    if (h.ward) { h.ward.alive = false; g.heroes = g.heroes.filter((o) => o !== h.ward); }
    this.sweep();
    this.rev++;
  }

  #win(j) {
    for (const o of [this.game.events, this.game.moon]) if (o) o.clock = Math.max(o.clock, REST); // vừa xong chuyện lớn thì cho nghỉ
    this.drop();
    this.#pass(j);
  }

  #watch(j) {
    const s = this.#now(j), [at] = this.spots(j), g = this.game;
    const from = Math.max(0, (j.run.wave ?? 0) - 1); // tắt trang giữa chừng thì giữ tiếp từ đợt đang dở
    if (!this.#hold(j, { ...at, hp: GUARD.hp, wave: from, out: 0, size: 0, wait: 1.5, left: null, text: 'Đừng để chúng phá', prop: true })) return;
    j.run.wave = 0;
    g.audio.play('bell', g.player);
    g.ui.banner(j.def.name.toUpperCase(), `${s.name}: ${from ? `giữ tiếp từ đợt ${from + 1}/${s.waves ?? 1}` : `giữ qua ${s.waves ?? 1} đợt`}.`);
  }

  #stepGuard(j, s, dt) {
    const g = this.game, h = this.held, { player: p } = g, waves = s.waves ?? 1, foes = this.foes();
    if (this.#strayed(h, dt)) return;
    if (s.hail && (h.call = (h.call ?? 3) - dt) <= 0) {
      h.call = HAIL.every;
      this.say(nameOf(s.npc), s.hail[(h.told = (h.told ?? -1) + 1) % s.hail.length]);
      for (const m of foes) if (dist(m, h) < HAIL.reach) m.stunUntil = Math.max(m.stunUntil ?? 0, g.time + HAIL.stun);
      g.effects.shockwave(h.x, h.z, { radius: HAIL.reach, color: 0xe8d8a0, duration: 0.9 });
    }
    h.wait -= dt;
    h.rest = (h.rest ?? GUARD.gap) - dt;
    if (h.out < h.size) {
      if (h.wait <= 0) { this.#raider(s, h, h.out++); h.wait = GUARD.every; }
    } else if (h.wave < waves && (!h.wave || !foes.length || h.rest <= 0)) {
      if (h.size && !foes.length && !h.pause) { h.pause = true; h.wait = GUARD.rest; }
      if (h.wait > 0) return;
      Object.assign(h, { wave: h.wave + 1, out: 0, pause: false, rest: s.seconds ?? GUARD.gap, size: this.#many(s) });
      g.audio.play('roar', h);
    } else if (h.wave >= waves && !foes.length) return this.#win(j);
    this.#gnaw(h, foes, () => h, () => { h.hp -= GUARD.hit; });
    if (h.hp > 0) return;
    g.audio.play('shatter', h);
    g.camera.shake(0.4);
    g.ui.toast(`${s.name} vỡ mất rồi. Bấm lại để dựng lên, giữ tiếp từ đợt ${h.wave}.`, WARN);
    this.drop();
  }

  #many(s) { return Math.max(2, Math.round((s.size ?? 5) * (this.game.player.level < GROWN ? 0.7 : 1))); }

  // Đi xa chỗ đang giữ quá lâu thì bỏ dở.
  #strayed(h, dt) {
    const { player, ui } = this.game;
    if (dist(player, h) <= GUARD.far) { h.away = 0; return false; }
    if (!h.away) ui.toast('Đi xa quá. Quay lại!', WARN);
    if ((h.away += dt) < GUARD.grace) return false;
    ui.toast('Đã bỏ dở. Bấm lại để làm tiếp.', SOFT);
    this.drop();
    return true;
  }

  // Quái phá: `at(m)` là vật nó nhắm, `bite(m)` là một cú trúng.
  #gnaw(h, foes, at, bite) {
    for (const m of foes) {
      if (!m.raider) continue;
      const o = at(m);
      if (!m.target) m.calmUntil = Infinity; // chỉ đánh trả khi bị đánh
      if (m.target || dist(m, o) > NEAR + 0.4 || m.act || m.anim.state !== 'idle') continue;
      m.yaw = yawTo(m, o);
      m.perform('attack', 0.55, 0.85, () => { if (this.held === h) { bite(m); this.game.audio.play('bone', m); } });
    }
  }

  // ---- Buộc đò: ba cọc, dây tự chùng dần, đò chỉ vào khi dây còn căng. Không có gì vỡ, chỉ chậm lại.

  #tie(j, i) {
    const s = this.#now(j), g = this.game, spots = this.spots(j), waves = s.waves ?? 1, from = Math.max(0, (j.run.wave ?? 0) - 1);
    if (!this.held) {
      const mid = (k) => spots.reduce((sum, o) => sum + o[k], 0) / spots.length;
      if (!this.#hold(j, { x: mid('x'), z: mid('z'), ropes: spots.map((o, k) => ({ ...o, t: Number(Boolean(s.crew && !k)) })), pull: from / waves, wave: from, out: 0, size: 0, wait: 0, drain: s.drain, word: s.word, lost: s.lost, text: s.keep ?? 'Dây nào chùng thì chạy tới buộc lại' })) return;
      g.audio.play('bell', g.player);
      g.ui.banner(j.def.name.toUpperCase(), s.rule ?? (s.crew ? 'Cả phố giữ một dây, ngươi lo hai dây. Đừng để quái cắn họ.' : 'Ba cọc, ba sợi dây. Dây còn căng thì đò còn vào.'));
    }
    j.run.hold = { i, k: 0.01 };
    this.rev++;
  }

  #stepMoor(j, s, dt) {
    const g = this.game, h = this.held, { hold } = j.run, waves = s.waves ?? 1, foes = this.foes();
    if (this.#strayed(h, dt)) return;
    h.ropes.forEach((o, i) => {
      const was = o.t;
      if (hold?.i !== i && !(s.crew && !i)) o.t = Math.max(0, o.t - (dt / MOOR.slack) * (1 + h.pull));
      if (was > 0 && !o.t) { g.audio.play('shatter', o); g.ui.toast(s.loose ?? 'Một sợi dây tuột rồi. Chạy tới buộc lại!', WARN); }
    });
    if (hold) {
      const o = h.ropes[hold.i];
      hold.k += (dist(g.player, o) <= NEAR ? dt : -dt * DRAIN) / MOOR.hold;
      if (hold.k >= 1) { o.t = 1; g.audio.play('equip', o); g.effects.shockwave(o.x, o.z, { radius: 3, color: 0x9fe8dc, duration: 0.5 }); }
      if (hold.k >= 1 || hold.k <= 0) { j.run.hold = null; this.rev++; }
    }
    h.pull += (dt / MOOR.pull) * (h.ropes.filter((o) => o.t > 0).length / h.ropes.length) ** 1.5; // hai dây thì chỉ còn hơn nửa sức kéo
    if (h.pull >= 1) return this.#win(j);
    if (h.wave <= h.pull * waves) { // đò nhích được một đoạn là một bầy mới lên bờ
      Object.assign(h, { wave: h.wave + 1, out: 0, size: this.#many(s), wait: 1.5 });
      if (s.calls?.[h.wave - 1]) this.say(...s.calls[h.wave - 1]);
      g.audio.play('roar', h);
    }
    if (h.out < h.size && (h.wait -= dt) <= 0) { this.#raider(s, h, h.out++, s.crew && h.out % 5 < 3 ? 0 : h.out % h.ropes.length); h.wait = GUARD.every; }
    this.#gnaw(h, foes, (m) => h.ropes[m.post], (m) => { const o = h.ropes[m.post]; if (o.t) o.t = Math.max(0.01, o.t - MOOR.rap); });
  }

  // Mỗi con một bãi riêng để đánh một con không kéo cả đợt.
  #raider(s, h, i, post = 0) {
    const g = this.game, foes = s.foes ?? raidOf(g.zones.id), o = h.ropes?.[post] ?? h, at = g.events.spot(...GUARD.ring, h), a = i * 2.4;
    const m = this.raise(foes[i % foes.length], at, { march: true });
    m.raider = i % GUARD.hunters !== GUARD.hunters - 1;
    m.post = post;
    if (m.raider) Object.assign(m, nearHome(g.dungeon, o.x + Math.sin(a) * 1.5, o.z + Math.cos(a) * 1.5));
    else m.target = g.player;
  }

  #depart(j) {
    const s = this.#now(j), g = this.game, from = this.stand(s.npc), to = this.places.folk[s.npc]?.[s.to] ?? this.spots(j)[0];
    if (!from || !this.#hold(j, { npc: s.npc, text: 'Đi cùng, đừng để ai chạm vào', from, to, mark: { ...from, leg: 0 }, leg: 0, spoke: 0, long: Math.max(1, dist(from, to)) })) return;
    const h = this.held;
    h.ward = Object.assign(new Ward(g, from), { name: nameOf(s.npc), id: s.npc });
    g.heroes.push(h.ward);
    g.ui.banner(j.def.name.toUpperCase(), `${nameOf(s.npc)} đi cùng ngươi.`);
  }

  #stepEscort(j, s, dt) {
    const g = this.game, h = this.held, { ward: w } = h, { player: p } = g;
    if (!g.heroes.includes(w)) g.heroes.push(w); // lính vừa gọi là danh sách bị xếp lại
    Object.assign(h, { x: w.x, z: w.z });
    if (!w.alive) { // gục thì lùi về chỗ bị phục gần nhất, không bắt đi lại và nghe lại cả đoạn đường
      this.sweep();
      Object.assign(w, { alive: true, hp: w.maxHp });
      w.place(h.mark.x, h.mark.z);
      h.leg = h.mark.leg;
      return g.ui.toast(`${w.name} không đi nổi nữa, lùi về chỗ vừa bị phục. Quay lại đó đón.`, WARN);
    }
    const done = Math.max(0, Math.min(1, 1 - dist(w, h.to) / h.long));
    if (dist(w, h.to) < WARD.reach) return this.#win(j);
    if (s.say?.length > h.spoke && done >= (h.spoke + 0.3) / (s.say.length + 0.4)) { // câu dọc đường rải đều
      const said = lines(s.say[h.spoke++])[0];
      this.say(Array.isArray(said) ? nameOf(said[0]) : w.name, Array.isArray(said) ? said[1] : said);
    }
    const apart = dist(p, w), alone = apart > WARD.leash, behind = dist(p, h.to) + 2 < dist(w, h.to);
    if (done >= WARD.legs[h.leg] && !alone) {
      h.mark = { x: w.x, z: w.z, leg: h.leg };
      const n = p.level < GROWN ? 3 : 5, foes = s.foes ?? raidOf(g.zones.id);
      for (let i = 0; i < n; i++) this.raise(foes[i % foes.length], g.events.spot(...WARD.ring, w)).target = i % 2 ? w : p;
      g.audio.play('roar', w);
      h.leg++;
    }
    const scared = g.monsters.active.some((m) => m.alive && m.target && dist(m, w) < WARD.scare);
    const waits = alone || (!behind && apart > WARD.lead);
    h.still = waits && !scared ? (h.still ?? 0) + dt : 0;
    if (h.still > 1.5 && !(g.time < h.nagAt)) { h.nagAt = g.time + 8; g.ui.toast(`${w.name} đang đợi ngươi`, SOFT); }
    if (!scared) w.hp = Math.min(w.maxHp, w.hp + w.maxHp * WARD.mend * dt);
    if (scared || waits || !w.travel(h.to.x, h.to.z, behind ? WARD.rush : WARD.pace, dt)) w.idle();
    w.syncRig();
  }

  say(name, text) { this.game.scenes?.say(name, text); }

  // ---- Mang vật: đèn trúng đòn thì tắt, bao thì rơi từng phần, thuyền thì tuột dây. `run.have` là số chặng đã qua.

  #lift(j) {
    const s = this.#now(j), g = this.game, { player: p } = g, h = this.held, at = this.spots(j)[j.run.have];
    if (h) {
      h.down = null;
      h.hurt = p.lastHit;
      this.rev++;
      return g.audio.play('equip', p);
    }
    if (!this.#hold(j, { bear: s.lamp ? 'lamp' : s.load ? 'sack' : 'boat', npc: s.npc, x: p.x, z: p.z, hp: 100, rest: s.load, hurt: p.lastHit, tail: { x: at.x, z: at.z, yaw: 0 }, text: s.rule })) return;
    if (s.npc) { this.held.ward = Object.assign(new Ward(g, this.stand(s.npc)), { name: nameOf(s.npc), id: s.npc, invulnerable: true }); } // hồn thì không ai đánh được, chỉ lạc
    g.audio.play('equip', p);
    g.ui.banner(j.def.name.toUpperCase(), s.rule);
  }

  #stepBear(j, s, dt) {
    const g = this.game, h = this.held, { player: p } = g, { run } = j, spots = this.spots(j), next = spots[run.have + 1], w = h.ward;
    const still = Math.hypot(p.x - h.x, p.z - h.z) < 0.5 * dt, struck = p.lastHit > h.hurt + (s.load ? LOAD.gap : 0);
    Object.assign(h, { x: p.x, z: p.z });
    if (struck) h.hurt = p.lastHit;
    if (w) {
      const far = dist(w, p);
      if (h.out || far < 2.6 || !w.travel(p.x, p.z, far > 6 ? 7.4 : 5, dt)) w.idle();
      w.hp = w.maxHp * (h.hp / 100);
      w.syncRig();
    }
    if (h.down) {
      Object.assign(h, { x: h.down.x, z: h.down.z });
      this.#strayed(h, dt);
      return;
    }
    if (s.heavy) {
      const { tail } = h, d = dist(tail, p);
      if (d > LOAD.tail) { tail.yaw = yawTo(tail, p); tail.x += Math.sin(tail.yaw) * (d - LOAD.tail); tail.z += Math.cos(tail.yaw) * (d - LOAD.tail); }
      p.buffs.tow = { name: s.verb, color: SOFT, pace: LOAD.slow, until: g.time + 0.2 };
      if (struck) {
        h.down = nearestFree(g.dungeon, tail.x, tail.z);
        this.rev++;
        g.audio.play('shatter', p);
        return g.ui.toast(`Trúng đòn, ${s.name.toLowerCase()} tuột khỏi tay. Dẹp chúng rồi bấm F nhấc lên lại.`, WARN);
      }
    }
    if (s.load && struck) {
      h.hp = (--h.rest / s.load) * 100;
      g.audio.play('bone', p);
      if (h.rest > 0) g.ui.toast(s.spill.replace('{n}', h.rest), WARN);
      else {
        run.have = 0;
        g.ui.toast(s.gone, WARN);
        return this.drop();
      }
    }
    if (s.lamp) {
      if (struck && !h.out) {
        Object.assign(h, { out: true, hp: 0 });
        g.audio.play('shatter', p);
        g.ui.toast('Trúng đòn, đèn tắt rồi. Dẹp chúng, đứng yên một nhịp thì thắp lại được.', WARN);
      }
      if (h.out) {
        h.hp = still && g.time - p.lastHit > LOAD.calm ? h.hp + (dt / LOAD.relight) * 100 : 0;
        if (h.hp < 100) return;
        Object.assign(h, { out: false, hp: 100 });
        g.audio.play('equip', p);
        g.effects.shockwave(p.x, p.z, { radius: 5, color: 0xffc46a, duration: 0.7 });
      }
    }
    if (dist(p, next) > ARRIVE) return;
    if (w && dist(w, p) > LOAD.near) { if (!(g.time < h.nagAt)) { h.nagAt = g.time + 6; g.ui.toast(`Đợi ${w.name} theo kịp đã`, SOFT); } return; }
    run.have++;
    this.rev++;
    g.audio.play('reveal', next);
    const over = run.have >= s.n;
    this.#tell(j, run.have - 1);
    if (over) this.#win(j);
    else this.#ambush(j, p);
  }

  // ---- Đi đúng nét: lần theo giọt sáp trên đất cứng, hay lấy chân viết một chữ

  #trace(j, i) {
    const s = this.#now(j), g = this.game, spots = this.spots(j), pts = s.path ? dotted(g.dungeon, spots[i], spots[i + 1], 1.6, 0.9) : drawn(g.dungeon, spots[i], s.glyphs[i]);
    if (!this.#hold(j, { trace: { i, pts, at: -1 }, x: spots[i].x, z: spots[i].z, hp: 100, sink: 0, text: s.rule })) return;
    g.audio.play('equip', spots[i]);
    if (!j.run.told) g.ui.banner(j.def.name.toUpperCase(), s.rule);
    j.run.told = true;
    if (i) this.#ambush(j, spots[i]);
  }

  #stepTrace(j, s, dt) {
    const g = this.game, h = this.held, { trace: t } = h, { pts, i } = t, { player: p } = g;
    if (t.at < 0 || !s.path) { if (this.#strayed(h, dt)) return; } else Object.assign(h, { x: p.x, z: p.z });
    while (t.at + 1 < pts.length && dist(p, pts[t.at + 1]) < (s.path ? 1.5 : 1)) t.at++;
    if (t.at === pts.length - 1) {
      this.drop();
      return this.#take(j, i);
    }
    if (t.at < 0) return; // còn chưa đứng vào đầu nét
    const off = Math.min(...[t.at - 1, t.at].filter((k) => k >= 0).map((k) => aside(p, pts[k], pts[k + 1]))) > (s.width ?? (s.path ? TRACE.path : TRACE.glyph));
    h.sink = Math.max(0, h.sink + (off ? dt / TRACE.sink : -dt * 1.5));
    h.hp = Math.max(0, 1 - h.sink) * 100;
    if (off && s.path) p.buffs.tow = { name: 'Lún bùn', color: WARN, pace: LOAD.slow, until: g.time + 0.2 };
    if (h.sink < 1) return;
    h.sink = 0;
    g.audio.play('deny');
    g.ui.toast(s.slip, WARN);
    if (!s.path) { t.at = -1; return; }
    p.hp = Math.max(1, p.hp - p.maxHp * TRACE.sting);
    p.dest = p.target = null;
    p.place(pts[t.at].x, pts[t.at].z);
  }

  // ---- Rượt kẻ có tên: cạn một phần máu là nó chạy sang chỗ kế, `run.have` là chỗ nó đang đứng

  #stepChase(j, s) {
    const g = this.game, { run } = j, { foe } = run, next = this.spots(j)[run.have + 1];
    if (!foe?.alive) return this.#prey(j, s);
    const most = (foe.maxHp * (s.n - run.have)) / s.n, floor = most - foe.maxHp / s.n;
    if (!run.flee) {
      if (!foe.target) foe.hp = Math.min(foe.hp, most); // bỏ đuổi thì nó liếm vết thương, nhưng không lành quá chỗ này
      if (!next || foe.hp > floor) return;
      run.flee = true;
      Object.assign(foe, { homeX: next.x, homeZ: next.z, act: null, token: false });
      g.ui.toast(s.bolt, SOFT);
      this.#tell(j, run.have);
    }
    Object.assign(foe, { hp: Math.max(foe.hp, floor), target: null, calmUntil: Infinity, hastedUntil: Infinity });
    if (dist(foe, next) > 2.5) return;
    Object.assign(foe, { calmUntil: 0, hastedUntil: 0 });
    run.flee = false;
    run.have++;
    this.#ambush(j, next);
  }

  // ---- Mỗi khung

  update(dt) {
    const g = this.game, { zones, player: p } = g;
    this.#syncTale();
    if (this.litter) this.#sweepDrops();
    if (this.where !== zones.id || !p.alive) this.#leave();
    if (this.held && g.events.current !== this.held) this.drop(); // boss tỉnh dậy, hoặc chuyện khác đã giành chỗ
    if (!p.alive) return;
    for (const j of [...this.jobs]) { const s = this.#here(j); if (s) this.#step(j, s, dt); }
    if ((this.acc += dt) < 0.4) return;
    this.acc = 0;
    if (g.shop) g.shop.dear = this.closed.includes('stakes') && this.choice.stakes === 'exile' ? 1.15 : 1; // không còn ai đánh lươn: phố nam đói, thứ gì cũng lên giá
    this.#calm();
  }

  #leave() {
    this.where = this.game.zones.id;
    this.lingers.clear();
    this.drop();
    this.sweep();
    for (const { run } of this.jobs) Object.assign(run, { hold: null, foe: null, woke: null, flee: false, hot: false, ...(run.lit && { lit: null, hit: new Set() }) });
    this.rev++;
  }

  #step(j, s, dt) {
    const g = this.game, { run } = j, { player: p } = g, free = !g.ui.hasModal;
    if (s.do === 'use') {
      if (s.last) this.#smother(j, s, dt);
      if (run.hold) this.#stepHold(j, s, dt);
      else if (free && (run.hit.has(s.right) || run.hit.size >= Math.min(s.items?.length ?? s.n ?? 1, this.spots(j).length))) this.#pass(j);
      else if (s.within && run.hit.size && (run.left = (run.left ?? s.within) - dt) <= 0) { // hết giờ thì mọi vật bật lại, làm từ đầu
        run.hit.clear();
        run.left = null;
        this.rev++;
        g.audio.play('shatter', p);
        g.ui.toast(s.lapse, WARN);
      }
    } else if (s.do === 'bear') { if (this.held?.job === j) this.#stepBear(j, s, dt); }
    else if (s.do === 'trail') { if (this.held?.job === j) this.#stepTrace(j, s, dt); else if (free && run.hit.size >= s.n) this.#pass(j); }
    else if (s.do === 'chase') this.#stepChase(j, s);
     else if (s.do === 'slay') { if (!run.foe?.alive) this.#prey(j, s); else if (s.weak) this.#stepWeak(j, s); }
    else if (s.do === 'guard') { if (this.held?.job === j) this.#stepGuard(j, s, dt); }
    else if (s.do === 'moor') { if (this.held?.job === j) this.#stepMoor(j, s, dt); }
    else if (s.do === 'escort') { if (this.held?.job === j) this.#stepEscort(j, s, dt); }
    else if (s.do === 'reach') {
      if (!run.said && dist(p, this.spots(j)[0]) > ARRIVE) return;
      if (!run.said && s.say) { run.said = true; return g.ui.tale.play([...lines(s.say), ...(s.seen ? this.farewell.map((o) => o.line) : [])], () => {}); }
      if (free) this.#pass(j);
    } else if (s.do === 'boss') { if (s.ever && (g.feats?.n[`boss:${s.boss}`] ?? 0) > (g.feats?.n[`rift:${s.boss}`] ?? 0)) this.#pass(j); }
    else if (s.do === 'clear') { if (!this.#left().length) this.#pass(j); }
    else if (s.do === 'gather' && !g.monsters.active.some((m) => m.alive && m.room && (!this.#kind(s) || m.type === this.#kind(s)))) this.#stir(j); // hầm đã dọn thì không hồi, còn bãi ngoài trời hồi lại có thể ra loài khác
  }

  #stepHold(j, s, dt) {
    const { hold } = j.run, { player: p } = this.game, at = this.spots(j)[hold.i], near = dist(p, at) <= NEAR;
    if (s.beat) return this.#stepBeat(j, s, dt, near);
    const stir = s.still && (Math.hypot(p.x - (hold.x ?? p.x), p.z - (hold.z ?? p.z)) > 0.5 * dt || Boolean(p.act)), on = near && !stir;
    Object.assign(hold, { x: p.x, z: p.z });
    hold.t += dt;
    if (stir && hold.t > 0.5) return this.#rouse(j, s);
    if (s.still) for (const m of this.game.monsters.active) if (m.alive && !m.room?.deed && dist(m, at) < 24) Object.assign(m, { target: null, calmUntil: this.game.time + 0.5, ...(m.target && { act: null, token: false }) }); // kẻ qua đường cũng tưởng là bù nhìn, không thì đứng im là chịu đòn oan
    hold.k += (on ? dt : s.noise ? 0 : -dt * DRAIN) / s.hold; // đào lén thì huyệt đào dở vẫn còn đó
    if (s.noise) {
      hold.noise = Math.max(0, (hold.noise ?? 0) + (near ? dt / s.noise : -dt / CLOSE.quiet));
      if (hold.noise >= 1) {
        hold.noise = 0;
        this.game.audio.play('roar', at);
        this.game.ui.toast(s.caught, WARN);
        if (s.ambush) this.#ambush(j, at);
        else hold.k = 0;
      }
      if (dist(p, at) > 14) hold.k = 0;
    }
    if (hold.k >= 1) this.#take(j, hold.i);
    else if (hold.k <= 0) { j.run.hold = null; this.rev++; }
  }

  // Lửa thắp rồi vẫn bị tuyết hay gió dập: `run.lit` là số giây còn lại của từng ngọn, đủ ngọn cùng cháy mới qua.
  #smother(j, s, dt) {
    const { run } = j, spots = this.spots(j), g = this.game;
    if (run.hit.size >= s.n) return;
    for (const i of [...run.hit]) {
      if ((run.lit[i] -= dt) > 0) continue;
      run.hit.delete(i);
      this.rev++;
      g.audio.play('shatter', spots[i]);
      g.ui.toast(s.loose, WARN);
    }
  }

  // Giả làm bù nhìn: bầy tới đi quanh, chỉ khi người chơi nhúc nhích mới nhận ra.
  #lure(s, at) {
    const g = this.game, { foes, n } = s.ambush;
    if (this.foes().length) return this.#rouse();
    for (let i = 0; i < n; i++) {
      const m = this.raise(foes[i % foes.length], g.events.spot(...CLOSE.ring, at), { march: true }), a = i * 2.4;
      Object.assign(m, nearHome(g.dungeon, at.x + Math.sin(a) * 3.6, at.z + Math.cos(a) * 3.6), { calmUntil: Infinity });
    }
  }

  #rouse(j, s) {
    const g = this.game;
    for (const m of this.foes()) Object.assign(m, { calmUntil: 0, target: g.player });
    if (!j) return;
    j.run.hold = null;
    this.rev++;
    g.audio.play('roar', g.player);
    g.ui.toast(s.caught, WARN);
  }

  // Giáp nguội thì không thủng: chỉ lúc đứng cạnh lò mới đánh được.
  #stepWeak(j, s) {
    const g = this.game, { run } = j, { foe } = run, [at] = this.spots(j), hot = dist(foe, at) <= s.weak;
    if (!foe.target && dist(g.player, at) < s.weak) foe.target = g.player; // đứng cạnh lò là hắn tự tìm tới, dù bị vách che mắt
    run.hot = hot;
    if (hot) { if (foe.invulnerable) { foe.reveal(); g.ui.toast('Giáp hắn đỏ lên rồi. Đánh!', GOOD); } } else if (foe.target?.alive) Object.assign(foe, { invulnerable: true, veilUntil: Infinity });
    if (!run.told && foe.target) { run.told = true; g.ui.toast(s.rule, SOFT); }
    if (hot && !(g.time < run.glowAt)) { run.glowAt = g.time + 0.7; g.effects.beam(at, foe, { color: 0xff7a2a, color2: 0x501000, duration: 0.5, width: 0.25 }); }
  }

  // ---- Bấm đúng nhịp: vòng quanh vật đầy dần, bấm lúc nó vừa khép

  #stepBeat(j, s, dt, near) {
    const { run } = j, { hold } = run, { every, spill } = s.beat;
    if (!near) { run.hold = null; this.rev++; return this.game.ui.toast('Buông tay rồi. Bấm lại để làm tiếp.', SOFT); }
    hold.t += dt;
    const k = hold.t / (every * (1 - BEAT.quick * run.have));
    if (k >= 1 && spill) return this.#slip(j, s);
    hold.k = Math.max(0.01, k % 1);
    hold.open = hold.k >= 1 - BEAT.open;
  }

  #strike(j, s) {
    const g = this.game, { run } = j, { hold } = run, at = this.spots(j)[hold.i];
    if (hold.t < 0.25) return; // tay còn chưa rời phím
    if (!hold.open) return this.#slip(j, s);
    run.have++;
    Object.assign(hold, { t: 0, k: 0.01, open: false });
    g.audio.play(s.beat.sound ?? 'equip', at);
    g.effects.shockwave(at.x, at.z, { radius: 3, color: 0xffd98a, duration: 0.45 });
    const cue = s.cues?.[run.have];
    if (cue) this.say(...(Array.isArray(cue) ? [nameOf(cue[0]), cue[1]] : ['', cue]));
    if (run.have >= s.beat.n) this.#take(j, hold.i);
    else if (run.have === s.beat.n >> 1) this.#ambush(j, at);
  }

  #slip(j, s) {
    const g = this.game, { run } = j;
    run.have = Math.max(0, run.have - 1);
    Object.assign(run.hold, { t: 0, k: 0.01, open: false });
    g.audio.play('deny');
    g.ui.toast(s.beat.miss, WARN);
  }

  #prey(j, s) {
    const g = this.game, at = this.spots(j)[s.do === 'chase' ? j.run.have : 0], foe = this.raise(s.type, s.weak ? g.events.spot(s.weak + 4, s.weak + 7, at) : at, s.do === 'chase' ? { march: true } : {}, { elite: true }), { room } = foe;
    foe.name = s.name;
    foe.maxHp = foe.hp = Math.round(foe.maxHp * 1.6);
    if (s.do === 'chase') foe.hp = Math.round((foe.maxHp * (s.n - j.run.have)) / s.n);
    foe.rig.group.scale.setScalar(foe.def.elite ? 1.2 : 1.4);
    j.run.foe = foe;
    const kin = raidOf(g.zones.id), n = j.run.have ? 0 : s.guards ?? 0;
    for (let i = 0; i < n; i++) this.raise(kin[i % kin.length], nearestFree(g.dungeon, at.x + Math.sin((i / n) * TAU) * 3, at.z + Math.cos((i / n) * TAU) * 3), { band: room });
  }

  #stir(j) {
    const g = this.game, { mid } = this.places.marks, kind = this.#kind(this.#now(j)), kin = kind ? [kind] : raidOf(g.zones.id);
    for (let i = 0; i < 5; i++) this.raise(kin[i % kin.length], nearestFree(g.dungeon, mid.x + Math.sin(i * 1.26) * 3, mid.z + Math.cos(i * 1.26) * 3));
  }

  // Quanh người đứng ngoài bãi là chỗ yên: bầy thường bỏ đi. Quái của bước, của cảnh và của sự kiện thì không đụng tới.
  #calm() {
    const g = this.game;
    if (g.zones.inTown || this.held || g.events.current) return;
    const common = (m) => m.alive && !m.quest && !m.boss && g.monsters.rooms.includes(m.room);
    for (const npc of this.folk()) {
      const at = this.stand(npc);
      if (!at) continue;
      if (this.cleared !== g.dungeon) g.monsters.dismiss((m) => common(m) && Math.hypot(m.homeX - at.x, m.homeZ - at.z) < CAMP);
      for (const m of g.monsters.active) if (common(m) && dist(m, at) < CAMP - 2) { m.target = null; m.token = false; m.calmUntil = g.time + 3; }
    }
    this.cleared = g.dungeon;
  }

  // ---- Dẫn đường

  /** Chỗ kế tiếp phải tới của việc, cùng dạng `nextStop`. */
  stop(id, ways = waysOf(this.game)) {
    const j = this.#job(id), g = this.game, { zones, player: p } = g, d = this.def(id);
    if (!j) return null;
    const s = this.#now(j), npc = s ? s.npc : d?.giver, home = SETTLERS[d?.giver]?.region ?? 'town';
    // Malgrath của vòng này đã ngã: hầm mới chỉ mở khi bước vào lại từ thành.
    const region = !s ? home : s.region === 'crypt3' && s.do === 'boss' && g.boss?.alive === false && CRYPTS.includes(zones.id) ? 'town' : s.region;
    if (zones.id !== region) return lead(g, region, ways);
    const near = (list) => list.reduce((a, b) => (a && dist(a, p) <= dist(b, p) ? a : b), null), to = (kind, at, more) => at && { kind, at, region, ...more };
    const h = this.held?.job === j ? this.held : null, spots = s ? this.spots(j) : [];
    if (s?.do === 'bear') {
      if (!h || h.down) return to('stage', h?.down ?? spots[j.run.have]);
      return h.out ? to('wait', p, { text: 'Đứng yên mà thắp đèn' }) : to('camp', spots[j.run.have + 1]);
    }
    if (h?.trace) return to('camp', h.trace.pts[h.trace.at + 1] ?? h.trace.pts.at(-1), { near: 0.8 }); // giọt kế chỉ tính khi đứng sát, xem #trail
    if (s?.do === 'trail') return to('stage', s.path ? spots[j.run.hit.size] : near(spots.filter((_, i) => !j.run.hit.has(i))));
    if (s?.do === 'chase') return j.run.foe?.alive ? to('foe', j.run.foe) : to('camp', spots[j.run.have]);
    if (h?.ward) return to('wait', h.ward, { text: `Đi cùng ${h.ward.name}` });
    if (h?.ropes) {
      const loose = h.ropes.reduce((a, b) => (b.t < a.t ? b : a)), { hold } = j.run;
      return hold ? to('wait', h.ropes[hold.i], { text: s.linger ?? 'Đứng yên mà buộc' }) : loose.t < MOOR.low * 1.5 ? to('stage', loose) : to('foe', near(this.foes())) ?? to('wait', loose, { text: s.linger ?? 'Đứng gần dây sắp chùng' });
    }
    if (h) { const foes = this.foes(), raps = foes.filter((m) => m.raider && dist(m, h) < NEAR + 1); return to('foe', near(raps.length ? raps : foes)) ?? to('wait', h, { text: 'Đợi đợt kế' }); }
    if (npc && s?.do !== 'guard') return to('npc', this.target(npc), { npc, tale: true });
    if (s.items && !j.run.hold && dist(p, near(spots)) < 9) return to('wait', p, { text: 'Đọc bảng rồi chọn chỗ' }); // câu đố thì không chỉ thẳng vào đáp án
    if (s.do === 'use') return j.run.hold ? to('wait', spots[j.run.hold.i], { text: s.beat ? 'Vòng khép thì bấm F' : s.noise && j.run.hold.noise > 0.65 ? 'Bước ra, đợi lặng' : 'Đứng yên ở đây' }) : to('stage', near(spots.filter((_, i) => !j.run.hit.has(i))));
    if (['guard', 'dig'].includes(s.do)) return to('stage', spots[0]);
    if (s.do === 'moor') return to('stage', near(spots));
    if (s.do === 'slay') return j.run.foe?.alive ? to('foe', j.run.foe) : to('camp', spots[0]);
    if (s.do === 'reach') return to('camp', spots[0]);
    if (s.do === 'boss') {
      if (g.nail?.live) return to(g.nail.pulling ? 'wait' : 'stage', g.nail.at, { text: 'Đứng yên mà kéo' });
      const boss = g.bosses?.here, lair = (boss?.alive && boss.room) || zones.current.map.arena;
      return lair ? to('boss', { x: toWorld(lair.cx), z: toWorld(lair.cz) }, { lair }) : null;
    }
    if (s.do === 'clear') return to('foe', near(this.#left()));
    const relic = near((g.drops?.active ?? []).filter((o) => o.mat?.quest === `deed:${id}`));
    return relic ? to('loot', relic) : prey(g, (m) => m.room && (!this.#kind(s) || m.type === this.#kind(s))) ?? to('camp', this.places.marks.mid);
  }

  /** Người để bấm F: người trong thành, người đang đứng ngoài bãi, không thì chỉ là chỗ đứng. */
  target(npc) {
    const { zones, town } = this.game;
    return (zones.inTown && town.npcs.find((n) => n.id === npc)) || zones.current.site?.targets.find((o) => o.id === npc) || town?.guests?.targets.find((o) => o.id === npc) || (npc === 'malgrath' && this.game.boss?.grip ? this.game.boss : this.stand(npc));
  }

  // ---- Lưu

  // Đang dở bước thì ghi cả vật đã chạm, số đã nhặt, đợt đang giữ; bước chưa có gì thì chỉ hai số như cũ.
  save() {
    const { active, tale, closed, choice, held } = this;
    const row = (j) => {
      const { hit, have } = j.run, wave = held?.job === j && held.wave > 1 ? held.wave : j.run.wave ?? 0;
      return [j.id, j.at, ...(hit.size || have || wave ? [{ hit: [...hit], have, wave }] : [])];
    };
    return { jobs: active.map(row), tale: tale && row(tale), done: closed, choice, cut: CUT };
  }

  /** Bản lưu cũ không có trường này; việc đã bỏ khỏi dữ liệu thì bỏ qua, bước quá số thì coi như xong. */
  load(s) {
    const old = !(s?.cut >= CUT), list = (v) => (Array.isArray(v) ? v : []), now = ({ was, steps }, at) => (old && was ? was[Math.max(0, Math.trunc(at) || 0)] ?? steps.length : at), clip = (at, steps) => Math.max(0, Math.min(steps.length, Math.trunc(at) || 0));
    this.closed = list(s?.done).filter((id) => this.def(id));
    this.choice = { ...s?.choice };
    this.active = list(s?.jobs).filter(([id]) => this.def(id) && !this.closed.includes(id))
      .map(([id, at, half]) => { const def = this.def(id), j = { id, tale: false, key: id, def, steps: def.steps, at: clip(now(def, at), def.steps) }; this.#settle(j); return Object.assign(j, { run: resume(this.#now(j), half) }); });
    const [id, at, half] = list(s?.tale), steps = id && this.stepsOf(id);
    this.tale = steps ? { id, tale: true, key: `tale:${id}`, def: CHAPTERS.find((c) => c.id === id), steps, at: clip(at, steps), run: resume(steps[clip(at, steps)], half) } : null;
    this.rev++;
  }
}

const nearHome = (map, x, z) => { const at = nearestFree(map, x, z); return { homeX: at.x, homeZ: at.z }; };
