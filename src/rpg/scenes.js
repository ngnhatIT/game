import { dist, yawTo } from '../entities/actor.js';
import { roomLevel } from '../entities/monsters.js';
import { toWorld } from '../world/dungeon.js';
import { findPath, nearestFree } from '../world/pathfinding.js';
import { levelAt, newBand } from './events.js';
import { spotsOf } from './pages.js';
import { CHAPTERS, ROMAN } from './story.js';

const TAU = Math.PI * 2;
/** Cảnh của chương nào diễn ở vùng nào; vật của cảnh đặt theo `spotsOf(map).stage`, hình ở `town/stage.js`. */
export const REGION = { knock: 'wild', gate: 'den', mire: 'swamp' };
const GROWN = 5; // từ cấp này thì mỗi đợt, mỗi nhóm đông hơn
const WATCH = { waves: 3, size: [5, 9], lose: [4, 6], rest: 4, every: 1.5, ring: [14, 18], near: 3, far: 20, grace: 5 };
const MOTHER = { pace: 1.9, near: 1.9, rap: 1.3, raps: 2, stand: 5.4, fall: 1.6, gone: 5 }; // giây: mỗi tiếng gõ, đứng nói, ngã xuống, tan hẳn
const REST = 90; // giây không sự kiện nào nổ sau cảnh ngoài trời
const PACK = [4, 6], LEADER = 'Kẻ Gõ Cuối Cùng';
const CLUES = [
  'Một chiếc giày trẻ con, kẹt dưới khe đá. Quanh khe là vết cào của nhiều bàn tay khác nhau. Không ai lấy được nó lên.',
  'Một chùm chìa khóa, gãy hết răng. Chìa nhà, chìa kho, chìa rương. Họ đã thử từng chiếc một vào ổ khóa cổng thành.',
  'Vạch khắc trên tường, mỗi sáng một vạch. Từ vạch thứ tư, nét khắc đổi sang tay người khác. Tới vạch thứ bảy thì thôi.',
];
const EGGS = [
  'Có một đứa ra đời mà không khóc. Ta vỗ ba cái, vẫn im.',
  'Đứa không khóc ấy, ta đợi. Tới lúc đặt xuống nó mới chịu cất tiếng.',
  'Mùa dịch, đứa không khóc được cái hòm cuối cùng. Ta vỗ ba cái nữa. Nó vẫn im.',
];

const no = (reason) => ({ ok: false, reason });
const blank = () => ({ hit: new Set(), last: 0, dead: false }); // vật đã chạm, vật chạm sau cùng, đã hạ người dẫn đầu
const band = (at, level, more) => ({ ...newBand(at.x, at.z, level), scene: true, ...more });

/**
 * Cảnh lớn của ba chương đầu, diễn ngay ngoài bãi. Truyện chỉ hỏi kết quả; vật đã chạm và đợt đang giữ của chương dở vào bản lưu, lượt chơi lại thì không.
 * `replaying`: chương đang chơi lại. `run`: lượt giữ cổng, cũng là `events.current` nên sự kiện khác tự đợi. `mother`: mẹ Gorrim, chỉ là hình diễn.
 */
export class Scenes {
  constructor(game) {
    Object.assign(this, { game, replaying: null, run: null, mother: null, mute: 0, from: 1, part: { gate: blank(), mire: blank() } });
  }

  /** Cảnh của chương `id` đang chờ làm hoặc đang diễn; chương không có cảnh thì không bao giờ. */
  on(id) {
    const { story } = this.game;
    return this.replaying === id || (Object.hasOwn(REGION, id) && story.chapter?.id === id && story.phase === 'quest' && story.have < story.chapter.aim.goal);
  }

  /** Cảnh mà việc chính đang chỉ tới. */
  get main() { return this.replaying ?? Object.keys(REGION).find((id) => this.on(id)) ?? null; }
  get region() { return REGION[this.main] ?? null; }
  get line() { return this.main ? this.lineOf(this.main) : ''; }
  /** Sự kiện, toán tuần tra và Đêm Huyết Nguyệt phải đợi. */
  get quiet() { return Boolean(this.run || this.game.deeds?.quiet || (this.game.story.digging && this.game.zones.id === REGION.knock)) || (this.game.zones.id === REGION.mire && this.on('mire')); }

  lineOf(id) {
    if (id === 'knock') return !this.run ? 'Ra cổng thành ở Hoang Dã, thắp đèn canh cổng' : this.mother ? 'Có người đang tới cổng' : `Giữ cổng: đợt ${this.run.wave}/${WATCH.waves}`;
    const { hit, dead } = this.part[id];
    if (id === 'mire') return hit.size < 3 ? `Dập ổ trứng ở Đầm Lầy Sương Độc: ${hit.size}/3` : 'Hạ Mẹ Đầm Lầy';
    return hit.size < 3 ? `Tìm dấu vết trong Hang Quỷ Đói: ${hit.size}/3` : dead ? 'Dọn sạch Hang Quỷ Đói' : `Hạ ${LEADER}`;
  }

  /** Chỗ kế tiếp khi đã đứng ở vùng của cảnh, cùng dạng với `nextStop`. */
  goal() {
    const { game: { player: p, monsters, zones: { current: { map } } }, main: id } = this;
    const nearest = (list) => list.reduce((a, b) => (a && dist(a, p) <= dist(b, p) ? a : b), null), foe = (at) => at && { kind: 'foe', at };
    if (id === 'knock' && this.run) {
      const foes = this.foes(), raps = foes.filter((m) => this.knocks(m));
      return foe(nearest(raps.length ? raps : foes)) ?? { kind: 'wait', at: this.gate };
    }
    const at = nearest(spotsOf(map).stage.filter((_, i) => this.ready(id, i)));
    if (at) return { kind: 'stage', at };
    if (id === 'mire') return { kind: 'boss', at: { x: toWorld(map.arena.cx), z: toWorld(map.arena.cz) }, lair: map.arena };
    const left = monsters.active.filter((m) => m.alive && m.room);
    return foe(left.find((m) => m.room.lead) ?? nearest(left));
  }

  /** Vật thứ `i` của cảnh còn bấm được. */
  ready(id, i) { return this.on(id) && (id === 'knock' ? !this.run : !this.part[id].hit.has(i)); }

  use(id, i) {
    if (!this.ready(id, i)) return;
    if (id === 'knock') return this.watch();
    const { game: g } = this, part = this.part[id];
    part.hit.add(i);
    part.last = i;
    if (id === 'gate') return g.ui.tale.play([CLUES[i]], () => this.wake(i));
    g.audio.play('shatter', g.player);
    this.say('Mẹ Đầm Lầy', EGGS[part.hit.size - 1]);
    if (part.hit.size === 3) g.bosses.settle(g.zones.current);
  }

  // Chỉ lời boss là có nơi tắt hộ, nên cảnh tự hẹn giờ tắt câu của mình.
  say(name, text) {
    this.game.ui.tale.say(name, text);
    this.mute = this.game.time + 1.5 + text.split(' ').length * 0.24;
  }

  rise(type, at, room, opts) {
    const m = this.game.monsters.spawn(type, at.x, at.z, room, room.level, opts);
    m.rise();
    return m;
  }

  /** Dẹp quái của cảnh, chừa quái thường. Vừa rời vùng thì bầy cũ vẫn nằm ở ô ngoài trời. */
  sweep() { this.game.zones.wild.monsters.dismiss((m) => m.alive && m.room?.scene); }

  // ---- Chương I: giữ cổng

  get gate() { const [e] = this.game.zones.record(REGION.knock).map.exits; return { x: toWorld(e.x), z: toWorld(e.z) }; }
  foes() { return this.game.monsters.active.filter((m) => m.alive && m.room?.scene); }
  knocks(m) { return !m.target && dist(m, this.gate) <= WATCH.near; }

  watch() {
    const { game: g } = this;
    if (g.events.current) return g.player.deny(`Đang có chuyện khác: ${g.events.current.title}. Đợi xong đã.`);
    this.farewell();
    this.run = g.events.current = { kind: 'scene', title: 'Đêm Gõ Cửa', text: 'Đừng để quá nhiều kẻ cùng gõ cổng', ...this.gate, away: 0 };
    this.begin(this.from); // tắt trang giữa chừng thì canh tiếp từ đợt đang dở
    this.from = 1;
    g.guide?.follow();
    g.audio.play('bell', g.player);
    g.ui.banner('ĐÊM GÕ CỬA', 'Giữ cổng qua ba đợt. Đừng để quá nhiều kẻ cùng gõ.');
  }

  begin(wave, wait = 0) { Object.assign(this.run, { wave, wait, out: 0, size: Infinity }); }

  /** Cảnh dừng giữa chừng: cổng mở khóa ngay, đèn canh bấm lại được từ đợt một. */
  drop() {
    const { events } = this.game;
    this.sweep();
    if (events.current === this.run) events.current = null;
    this.run = null;
    this.farewell();
  }

  /** Bà đi khỏi: `stage.js` gắn `clear` lúc dựng hình, gọi thẳng vì vùng vừa rời không còn được cập nhật. */
  farewell() {
    this.mother?.clear?.();
    this.mother = null;
  }

  stepWatch(dt) {
    const { game: g, run: e, gate } = this, { player: p } = g, grown = Number(p.level >= GROWN);
    if (dist(p, gate) <= WATCH.far) e.away = 0;
    else {
      if (!e.away) g.ui.toast('Đi xa cổng quá. Quay lại!', '#ff8a6a');
      if ((e.away += dt) >= WATCH.grace) {
        g.ui.toast('Đã bỏ canh. Thắp lại đèn để canh từ đầu.', '#c9a86a');
        return this.drop();
      }
    }
    e.wait -= dt;
    if (e.out < e.size && e.wait <= 0) {
      if (!e.out) Object.assign(e, { size: WATCH.size[grown], lose: WATCH.lose[grown] }); // tính theo cấp lúc đợt bắt đầu
      this.raise(e.out++);
      e.wait += WATCH.every;
    }
    const foes = this.foes();
    let raps = 0;
    for (const m of foes) {
      if (!m.target) m.calmUntil = Infinity; // chỉ đánh trả khi bị đánh; đuổi xa rồi bỏ cuộc cũng không được tự tìm người
      if (!this.knocks(m)) continue;
      raps++;
      if (m.act || m.anim.state !== 'idle') continue;
      m.yaw = yawTo(m, gate);
      m.perform('attack', 0.55, 0.85, () => g.audio.play('bone', m));
    }
    if (raps >= e.lose) {
      this.sweep();
      g.audio.play('slam', gate);
      g.camera.shake(0.4);
      g.ui.toast('Chốt cổng sắp bung. Giữ lại đợt này!', '#ff8a6a');
      return this.begin(e.wave, WATCH.rest);
    }
    if (e.out < e.size || foes.length) return;
    if (e.wave < WATCH.waves) return this.begin(e.wave + 1, WATCH.rest);
    e.text = ''; // bà thì cứ để gõ
    const at = g.events.spot(...WATCH.ring, gate);
    this.mother = { ...at, yaw: yawTo(at, gate), t: 0, fade: 0, path: findPath(g.dungeon, at.x, at.z, gate.x, gate.z), anim: { state: 'walk', clip: null, t: 0, speed: MOTHER.pace / 5 } };
  }

  // Mỗi con một bãi riêng để đánh một con không kéo cả đợt; chỗ của nó là một điểm trước cổng nên nó tự đi tới.
  raise(i) {
    const { game: g, gate } = this, at = g.events.spot(...WATCH.ring, gate);
    const m = this.rise('ghoul', at, band(at, roomLevel(0, g.zones.depth, g.dungeon.tier), { march: true }));
    // Năm chỗ dàn hàng ngang trước cổng. Đi về chỗ thì dừng sớm tới 1 đơn vị, nên chỗ phải cách cổng dưới `near` - 1.
    Object.assign(m, { homeX: gate.x + ((i * 2) % 5 - 2) * 0.6, homeZ: gate.z + 1.5 });
  }

  stepMother(dt) {
    const { mother: m, gate } = this, { anim } = m;
    m.t += dt;
    const next = (state) => { anim.state = state; m.t = 0; };
    if (anim.state === 'walk') {
      const [q] = m.path, l = q && dist(m, q), v = MOTHER.pace * dt;
      if (!q || dist(m, gate) < MOTHER.near) return next('attack');
      if (l <= v) return void m.path.shift();
      m.yaw = yawTo(m, q);
      m.x += ((q.x - m.x) / l) * v;
      m.z += ((q.z - m.z) / l) * v;
    } else if (anim.state === 'attack') {
      anim.t = (m.t % MOTHER.rap) / MOTHER.rap;
      if (anim.t >= 0.45 && anim.t - dt / MOTHER.rap < 0.45) this.game.audio.play('bone', m);
      if (m.t < MOTHER.rap * MOTHER.raps) return;
      next('idle');
      this.say('Mẹ Gorrim', 'Gorrim. Lò còn đỏ, vậy là con còn thức. Khuya rồi, mẹ về ngủ đây.');
    } else if (anim.state === 'idle') {
      if (m.t >= MOTHER.stand) next('dead');
    } else {
      anim.t = Math.min(1, m.t / MOTHER.fall);
      m.fade = Math.max(0, (m.t - MOTHER.gone + 2) / 2);
      if (this.run && anim.t === 1) {
        this.run = this.game.events.current = null;
        this.finish('knock');
      }
      if (m.t >= MOTHER.gone) this.farewell();
    }
  }

  /** Đang canh thì cổng thành không cho vào: bấm lệch một cái là mất cả ba đợt. */
  bars(target) {
    if (!this.run || target.to !== 'town') return false;
    this.game.player.deny('Canh xong mới vào được. Muốn bỏ thì bấm T.');
    return true;
  }

  // ---- Chương II: dấu vết trong hang

  wake(i) {
    const { game: g } = this;
    if (g.zones.id !== REGION.gate) return; // gấp câu kể khi cổng về thành vừa mở
    const { dungeon: d, player: p } = g, at = spotsOf(d).stage[i], n = PACK[Number(p.level >= GROWN)];
    const room = band(at, levelAt(d, at.x, at.z, g.zones.depth));
    for (let k = 0; k < n; k++) this.rise('ghoul', nearestFree(d, at.x + Math.sin((k / n) * TAU) * 3, at.z + Math.cos((k / n) * TAU) * 3), room).target = p;
    g.audio.play('roar', at);
  }

  // Kiểm mỗi khung chứ không đợi có quái chết: rời đi rồi quay lại với hang trống cũng phải chốt được.
  stepDen() {
    const { game: g } = this, { hit, last, dead } = this.part.gate, { dungeon: d } = g;
    if (hit.size < 3) return;
    const left = g.monsters.active.filter((m) => m.alive && m.room);
    if (!dead && !left.some((m) => m.room.lead)) {
      const spot = spotsOf(d).stage[last], at = nearestFree(d, spot.x, spot.z - 3);
      const m = this.rise('knight', at, band(at, levelAt(d, at.x, at.z, g.zones.depth), { lead: true }), { elite: true });
      m.name = LEADER;
      m.barren = this.replaying === 'gate';
    }
    if (!dead || left.length) return;
    g.den.close();
    this.finish('gate');
  }

  /** Gọi ngay sau `den.kill`. */
  kill(m) {
    if (!m.room?.lead) return;
    this.part.gate.dead = true;
    this.say(LEADER, 'Cổng mở rồi à? Cho bọn trẻ vào trước.');
  }

  // ---- Chương III: `Bosses.settle` hỏi ba câu này

  /** Chưa dập đủ ổ trứng thì bãi còn trống. */
  holds({ id }) { return id === REGION.mire && this.on('mire') && this.part.mire.hit.size < 3; }
  /** Vòng này đã hạ rồi: thả lại để diễn, không thưởng. */
  encore(record) { const { id, memo } = record; return (id === REGION.mire && this.replaying === 'mire' && Boolean(memo.boss)) || Boolean(this.game.deeds?.encore(record)); }
  /** Gọi sau khi đã vào sổ đếm nên `on` đã tắt; còn ở 'quest' tức là vừa xong chính cảnh này. */
  felled(record) {
    const { story, deeds } = this.game, { id } = record;
    deeds?.felled(record);
    if (id === REGION.mire && (this.replaying === 'mire' || (story.chapter?.id === 'mire' && story.phase === 'quest'))) this.finish('mire');
  }

  // ---- Lưu: chỉ cảnh của chương đang dở

  save() {
    const id = this.game.story.chapter?.id, { hit, last, dead } = this.part[id] ?? {};
    if (this.replaying === id || !this.on(id)) return undefined;
    if (id === 'knock') { const wave = this.run?.wave ?? this.from; return wave > 1 ? { id, wave } : undefined; }
    return hit.size ? { id, hit: [...hit], last, dead } : undefined;
  }

  load(s) {
    if (s?.id === 'knock') this.from = Math.max(1, Math.min(WATCH.waves, Math.trunc(s.wave) || 1));
    else if (Object.hasOwn(this.part, s?.id ?? '') && Array.isArray(s.hit)) {
      const hit = s.hit.filter((i) => [0, 1, 2].includes(i));
      this.part[s.id] = { hit: new Set(hit), last: hit.includes(s.last) ? s.last : hit[0] ?? 0, dead: Boolean(s.dead) };
    }
  }

  // ---- Xong cảnh, chơi lại

  finish(id) {
    const { game: g } = this;
    if (id !== 'gate') for (const o of [g.events, g.moon]) o.clock = Math.max(o.clock, REST); // vừa xong chuyện lớn thì cho nghỉ
    if (this.replaying !== id) {
      if (id === 'knock') g.story.guarded = true; // hang và đầm đã có dấu riêng
      return;
    }
    const at = CHAPTERS.findIndex((c) => c.id === id);
    this.replaying = null;
    g.audio.play('reveal');
    g.ui.feat('tale', `${ROMAN[at]}: ${CHAPTERS[at].name}`, 'Cảnh đã diễn lại xong');
  }

  /** Diễn lại cảnh của một chương đã qua; cảnh khác đang chơi lại thì bị thay. */
  replay(id) {
    const { game: g, replaying: old } = this;
    if (!Object.hasOwn(REGION, id) || CHAPTERS.findIndex((c) => c.id === id) >= g.story.at) return no('Chương này chưa có cảnh để chơi lại');
    if (g.activeBoss) return no('Đang đấu boss. Đợi xong trận đã.');
    if (g.events.current) return no('Đang có chuyện khác. Đợi xong đã.');
    this.replaying = id;
    if (old) this.tidy(old);
    if (id !== 'knock') this.part[id] = blank();
    if (id === 'mire' && g.zones.id === REGION.mire) g.bosses.settle(g.zones.current);
    if (g.guide) g.guide.id = 'story';
    return { ok: true };
  }

  stop() {
    const { game: g, replaying: id } = this;
    if (!id) return no('Không có cảnh nào đang chơi lại');
    if (g.activeBoss) return no('Đang đấu boss. Đợi xong trận đã.');
    this.replaying = null;
    this.tidy(id);
    return { ok: true };
  }

  // Trả vùng của cảnh vừa bỏ về như khi không có cảnh.
  tidy(id) {
    const { game: g } = this, { zones } = g;
    if (id === 'knock') { if (this.run) this.drop(); return; }
    if (id === 'mire') { if (zones.id === REGION.mire) g.bosses.settle(zones.current); return; }
    if (zones.id === REGION.gate) this.sweep(); // vào lại hang là bầy được xếp mới
    // Cảnh đã hoãn việc chốt sạch. Rời hang rồi thì từng bãi vẫn nhớ còn mấy con chưa chết.
    const map = zones.records.den?.map;
    if (map?.stocked === zones.depth && map.rooms.every((r) => r.kind !== 'normal' || r.left <= 0)) g.den.close(map);
  }

  /** Gọi mỗi khung, kể cả trong thành: rời vùng hay gục thì lượt giữ cổng phải dừng ngay. */
  update(dt) {
    const { game: g, run } = this, here = g.zones.id;
    if (this.mute && g.time >= this.mute) {
      this.mute = 0;
      if (!(g.story.voice.until > g.time)) g.ui.tale.say('', ''); // boss đang nói thì để nguyên
    }
    if (run && (g.events.current !== run || here !== REGION.knock || !g.player.alive)) this.drop();
    if (here !== REGION.knock) this.farewell();
    if (this.mother) this.stepMother(dt);
    else if (this.run) this.stepWatch(dt);
    if (here === REGION.gate && this.on('gate')) this.stepDen();
  }
}
