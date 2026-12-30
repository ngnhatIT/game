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
import { placesOf } from './places.js';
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
const SOFT = '#c9a86a', WARN = '#ff8a6a', GOOD = '#ffd98a';

const no = (reason) => ({ ok: false, reason });
const lines = (say) => (Array.isArray(say) && Array.isArray(say[0]) ? say : [say]); // một lời hay cả đoạn đều được
const fresh = () => ({ hit: new Set(), have: 0, dry: 0, hold: null, foe: null, said: false });
/** Chuyện dở dang của bước `s` đọc từ bản lưu; số lạ hay quá mức thì cắt về mức của bước. */
const resume = (s, half) => {
  const n = s?.n ?? 1, run = fresh(), int = (v, most) => Math.max(0, Math.min(most, Math.trunc(v) || 0));
  if (s?.do === 'use' && Array.isArray(half?.hit)) run.hit = new Set(half.hit.filter((i) => Number.isInteger(i) && i >= 0 && i < n));
  if (['gather', 'dig'].includes(s?.do)) run.have = int(half?.have, n - 1);
  if (['guard', 'moor'].includes(s?.do)) run.wave = int(half?.wave, s.waves ?? 1);
  return run;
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
    if (s.do === 'boss' && this.game.nail?.live && this.#here(j)) return `Rút chiếc đinh khỏi tim thành: ${Math.floor(this.game.nail.k * 100)}%`;
    if (run.hold) return `${s.text}: ${Math.floor(run.hold.k * 100)}%`;
    const n = s.n ?? 1, have = s.do === 'use' ? run.hit.size : run.have;
    if (s.right != null) return s.text;
    if (['use', 'gather', 'dig'].includes(s.do) && n > 1) return `${s.text}: ${have}/${n}${run.left ? `, còn ${Math.ceil(run.left)} giây` : ''}`;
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
    const post = !this.held && this.jobs.find((o) => { const n = this.#here(o); return n?.do === 'guard' && n.npc === npc; });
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
    if (o.reward) {
      grant(g, o.reward);
      g.player.refreshStats?.();
    }
    this.#pass(j);
    if (o.lines?.length) g.ui.tale.play(o.lines);
  }

  // ---- Đi qua từng bước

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
        if (s.region !== zones.id || !(['use', 'guard', 'moor', 'dig'].includes(s.do) || (s.do === 'reach' && s.prop)) || !(this.lingers.has(`${key}:${i}`) || (done ? s.keep : j && (j.at === i || (j.at > i && s.keep))))) return;
        (this.places.steps[`${key}:${i}`] ?? []).forEach((at, k) => {
          const now = !done && j.at === i, spent = now && j.run.hit.has(k);
          if (spent && s.keep === false) return;
          const state = !now || s.do === 'reach' ? 'kept' : spent ? 'spent' : 'on';
          const id = `${key}:${s.prop}:${at.x},${at.z}`; // lắp đèn rồi giữ đèn là cùng một cái đèn, bước sau thế bước trước
          out.set(id, { id, prop: s.prop, name: s.names ? `${s.name} ${s.names[k]}` : s.name ?? 'Đồ vật', ...at, state, job: j, i: k, use: () => this.use(j, k), ...(s.do === 'dig' && { fill: () => (state === 'kept' ? 1 : j.run.have / s.n) }), ...(s.right != null && { fill: () => Number(k !== s.right || state !== 'on') }), ...(s.do === 'moor' && { rope: () => (state === 'kept' ? 1 : this.held?.job === j ? this.held.ropes[k].t : 0) }) });
        });
      });
    }
    for (const { s, key } of this.#stays()) if (s.prop) this.places.steps[key]?.forEach((at, i) => {
      const say = s.say?.[i];
      out.set(`${key}:${i}`, { id: `${key}:${i}`, prop: s.prop, name: s.name, ...at, state: 'kept', say, use: () => this.game.ui.tale.play(lines(say)) });
    });
    return [...out.values()];
  }

  /** Những lời đã nghe của việc: mở chuyện, câu ở từng vật, lời dọc đường, lời khép. */
  heard(d) {
    const j = this.active.find((o) => o.id === d.id), at = this.closed.includes(d.id) ? Infinity : j?.at ?? -1, out = at < 0 ? [] : [...d.open];
    d.steps.forEach((s, i) => {
      if (i > at) return;
      const say = [s.say ?? []].flat(), pick = i < at && s.options?.find((o) => o.id === this.choice[d.id]);
      if (s.do === 'use') out.push(...(i < at ? say : say.slice(0, j.run.hit.size)));
      else if (i < at) out.push(...(s.do === 'slay' && s.say ? [[s.name, s.say]] : s.do === 'escort' ? say.map((t) => (Array.isArray(t) ? t : [s.npc, t])) : typeof s.say === 'string' ? [s.say] : s.say ?? []), ...(s.lines ?? []), ...(pick ? [`Ngươi đã chọn: ${pick.name}`, ...(pick.lines ?? [])] : []));
    });
    return at === Infinity ? [...out, ...d.close] : out;
  }

  /** Vật thứ `i` của bước đang làm còn bấm được. */
  ready(j, i) {
    if (this.held?.ropes) return this.held.job === j && this.held.ropes[i].t < 0.7 && j.run.hold?.i !== i;
    return !this.held && Boolean(this.#here(j)) && !j.run.hit.has(i) && j.run.hold?.i !== i;
  }

  use(j, i) {
    const s = this.#here(j), { run } = j;
    if (!s || !this.ready(j, i)) return;
    if (s.do === 'guard') return this.#watch(j);
    if (s.do === 'moor') return this.#tie(j, i);
    if (s.do === 'dig') return this.#dig(j, s);
    const at = this.spots(j)[i];
    if (s.hold) {
      if (run.hold) run.hold = null;
      run.hold = { i, k: 0.01 };
      if (!run.woke?.has(i)) { (run.woke ??= new Set()).add(i); this.#ambush(j, at); } // buông ra rồi giữ lại thì không gọi thêm bầy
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
    j.run.hold = null;
    this.rev++;
    audio.play('equip', this.spots(j)[i]);
    const who = s.names?.[i] ?? s.who?.[order];
    if (who) { this.say(who, s.say[s.names ? i : order]); return then(); } // có người đáp thì nghe tiếng thôi, trận vẫn chạy
    if (s.right === i) then = () => {}; // chọn đúng thì không ai trách
    const say = s.say?.[s.right == null ? order : i]; // câu theo thứ tự chạm, không theo chỗ đặt, để chuyện luôn kể đúng mạch
    if (say) ui.tale.play(lines(say), () => { if (zones.id === at) then(); });
    else then();
  }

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
      if (!this.#hold(j, { x: mid('x'), z: mid('z'), ropes: spots.map((o, k) => ({ ...o, t: Number(Boolean(s.crew && !k)) })), pull: from / waves, wave: from, out: 0, size: 0, wait: 0, text: 'Dây nào chùng thì chạy tới buộc lại' })) return;
      g.audio.play('bell', g.player);
      g.ui.banner(j.def.name.toUpperCase(), s.crew ? 'Cả phố giữ một dây, ngươi lo hai dây. Đừng để quái cắn họ.' : 'Ba cọc, ba sợi dây. Dây còn căng thì đò còn vào.');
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
      if (was > 0 && !o.t) { g.audio.play('shatter', o); g.ui.toast('Một sợi dây tuột rồi. Chạy tới buộc lại!', WARN); }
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
    this.#calm();
  }

  #leave() {
    this.where = this.game.zones.id;
    this.lingers.clear();
    this.drop();
    this.sweep();
    for (const { run } of this.jobs) Object.assign(run, { hold: null, foe: null, woke: null });
    this.rev++;
  }

  #step(j, s, dt) {
    const g = this.game, { run } = j, { player: p } = g, free = !g.ui.hasModal;
    if (s.do === 'use') {
      if (run.hold) this.#stepHold(j, s, dt);
      else if (free && (run.hit.has(s.right) || run.hit.size >= Math.min(s.n ?? 1, this.spots(j).length))) this.#pass(j);
      else if (s.within && run.hit.size && (run.left = (run.left ?? s.within) - dt) <= 0) { // hết giờ thì mọi vật bật lại, làm từ đầu
        run.hit.clear();
        run.left = null;
        this.rev++;
        g.audio.play('shatter', p);
        g.ui.toast(s.lapse, WARN);
      }
    } else if (s.do === 'slay') { if (!run.foe?.alive) this.#prey(j, s); }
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
    const { hold } = j.run, at = this.spots(j)[hold.i], on = dist(this.game.player, at) <= NEAR;
    hold.k += (on ? dt : -dt * DRAIN) / s.hold;
    if (hold.k >= 1) this.#take(j, hold.i);
    else if (hold.k <= 0) { j.run.hold = null; this.rev++; }
  }

  #prey(j, s) {
    const g = this.game, [at] = this.spots(j), foe = this.raise(s.type, at, {}, { elite: true }), { room } = foe;
    foe.name = s.name;
    foe.maxHp = foe.hp = Math.round(foe.maxHp * 1.6);
    foe.rig.group.scale.setScalar(foe.def.elite ? 1.2 : 1.4);
    j.run.foe = foe;
    const kin = raidOf(g.zones.id), n = s.guards ?? 0;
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
    if (h?.ward) return to('wait', h.ward, { text: `Đi cùng ${h.ward.name}` });
    if (h?.ropes) {
      const loose = h.ropes.reduce((a, b) => (b.t < a.t ? b : a)), { hold } = j.run;
      return hold ? to('wait', h.ropes[hold.i], { text: 'Đứng yên mà buộc' }) : loose.t < MOOR.low * 1.5 ? to('stage', loose) : to('foe', near(this.foes())) ?? to('wait', loose, { text: 'Đứng gần dây sắp chùng' });
    }
    if (h) { const foes = this.foes(), raps = foes.filter((m) => m.raider && dist(m, h) < NEAR + 1); return to('foe', near(raps.length ? raps : foes)) ?? to('wait', h, { text: 'Đợi đợt kế' }); }
    if (npc && s?.do !== 'guard') return to('npc', this.target(npc), { npc, tale: true });
    if (s.do === 'use') return j.run.hold ? to('wait', spots[j.run.hold.i], { text: 'Đứng yên ở đây' }) : to('stage', near(spots.filter((_, i) => !j.run.hit.has(i))));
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
    return { jobs: active.map(row), tale: tale && row(tale), done: closed, choice };
  }

  /** Bản lưu cũ không có trường này; việc đã bỏ khỏi dữ liệu thì bỏ qua, bước quá số thì coi như xong. */
  load(s) {
    const list = (v) => (Array.isArray(v) ? v : []), clip = (at, steps) => Math.max(0, Math.min(steps.length, Math.trunc(at) || 0));
    this.closed = list(s?.done).filter((id) => this.def(id));
    this.choice = { ...s?.choice };
    this.active = list(s?.jobs).filter(([id]) => this.def(id) && !this.closed.includes(id))
      .map(([id, at, half]) => { const def = this.def(id); return { id, tale: false, key: id, def, steps: def.steps, at: clip(at, def.steps), run: resume(def.steps[clip(at, def.steps)], half) }; });
    const [id, at, half] = list(s?.tale), steps = id && this.stepsOf(id);
    this.tale = steps ? { id, tale: true, key: `tale:${id}`, def: CHAPTERS.find((c) => c.id === id), steps, at: clip(at, steps), run: resume(steps[clip(at, steps)], half) } : null;
    this.rev++;
  }
}

const nearHome = (map, x, z) => { const at = nearestFree(map, x, z); return { homeX: at.x, homeZ: at.z }; };
