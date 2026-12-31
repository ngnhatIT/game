import { CELL } from '../core/config.js';
import { kindsWith, roster } from '../entities/packs.js';
import { toWorld } from '../world/dungeon.js';
import { lineClear } from '../world/pathfinding.js';
import { CRYPTS, REGIONS, nextRegion } from '../world/regions.js';

const IDS = Object.keys(REGIONS), FIELDS = IDS.filter((id) => !['town', 'rift'].includes(id) && !REGIONS[id].side); // hang dọn sạch thì không hồi nên không ai được chỉ tới đó để săn
const HOPS = {}, ROSTER = {}; // số cổng giữa hai vùng; các loại quái của mỗi bãi săn
for (const a of IDS) {
  HOPS[a] = {};
  for (const b of IDS) for (let at = a, n = 0; at; at = nextRegion(at, b), n++) HOPS[a][b] = n;
}
for (const id of FIELDS) ROSTER[id] = roster(id);

const gapOf = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearestOf = (list, from, test) => {
  let best = null, least = Infinity;
  for (const o of list ?? []) {
    if (!test(o)) continue;
    const l = gapOf(o, from);
    if (l < least) { best = o; least = l; }
  }
  return best;
};

/** Lối đi của vùng đang đứng, `spot` là vật để bước vào. Trong thành `game.gates` rỗng, hai cổng nằm ở `game.town` và dẫn tới vùng đang có sẵn cảnh. */
export function waysOf({ town, zones, gates }) {
  if (!zones.inTown) return gates.map((o) => ({ x: o.x, z: o.z, to: o.to, name: REGIONS[o.to].name, spot: o }));
  return [[town.portal, 'crypt1', zones.dungeon], [town.exit, 'wild', { id: zones.outside }]].map(([o, to, r]) => ({ x: o.x, z: o.z, to, name: REGIONS[r.id].name, spot: o }));
}

// Từ thành tới `to`: qua cổng, hoặc qua trụ đã mở nếu trụ bớt được hẳn một chặng. `stone` là vùng của trụ nên dùng.
function fromTown({ zones, waypoints }, to) {
  let legs = to === 'town' ? 0 : to === 'rift' ? 1 : 1 + HOPS[CRYPTS.includes(to) ? zones.dungeon?.id ?? 'crypt1' : zones.outside ?? 'wild'][to], stone = null;
  for (const id of waypoints?.open ?? []) if (id !== 'town' && 1 + HOPS[id][to] < legs) { legs = 1 + HOPS[id][to]; stone = id; }
  return { legs, stone };
}
// Số chặng từ chỗ đang đứng; `home`: nên mở cổng về thành thay vì đi bộ.
function journey(game, to) {
  const here = game.zones.id, town = fromTown(game, to);
  if (here === 'town') return { ...town, home: false };
  const walk = HOPS[here][to], home = HOPS[here].town + HOPS.town[to] === walk || 1 + town.legs < walk;
  return { legs: home ? 1 + town.legs : walk, stone: null, home };
}

export function lead(game, region, ways) {
  if (region === 'rift' && game.zones.inTown) return { kind: 'rift', at: game.town.tear, region: 'town' };
  const { stone, home } = journey(game, region);
  if (stone) return { kind: 'stone', at: game.town.stone.targets[0], to: stone, region, home };
  const { zones, waypoints } = game, post = zones.current?.map?.waypoint;
  // Đi ra xa, xuyên qua vùng mà trụ còn ngủ thì ghé đánh thức một lần: khỏi đi bộ lại cả vùng ở những chuyến sau. Hoang Dã sát thành nên khỏi.
  if (post && HOPS.town[zones.id] > 1 && HOPS.town[region] > HOPS.town[zones.id] && waypoints && !waypoints.open.has(zones.id)) return { kind: 'post', at: { x: toWorld(post.x), z: toWorld(post.z), name: 'Đánh thức trụ dịch chuyển' }, region };
  const to = nextRegion(zones.id, region), at = ways.find((o) => o.to === to);
  return at ? { kind: 'gate', at, to, region, home } : null;
}

const spotOf = (r) => ({ x: toWorld(r.cx), z: toWorld(r.cz) }), roomGap = (r, p) => gapOf(spotOf(r), p);

// Đã ở đúng vùng: con gần nhất còn sống; bãi vừa dọn thì ghé lần lượt những bãi trống lâu nhất, bãi ở xa sẽ tự hồi. Chưa bãi nào trống thì tới bãi xa nhất: đi khỏi đây thì bầy mới có chỗ kéo về.
export function prey({ zones, monsters, player }, test) {
  if (zones.inTown) return null; // bầy của vùng vừa rời vẫn còn trong danh sách
  const region = zones.id, foe = nearestOf(monsters?.active, player, (m) => m.alive && test(m));
  if (foe) return { kind: 'foe', at: foe, region };
  if (!ROSTER[region]) return null;
  const rooms = monsters?.rooms ?? [];
  let room = null;
  for (const r of rooms) if (r.clearedAt != null && roomGap(r, player) > 8 && !(room?.clearedAt <= r.clearedAt)) room = r;
  room ??= rooms.reduce((a, r) => (a && roomGap(a, player) >= roomGap(r, player) ? a : r), null);
  return room && { kind: 'camp', at: spotOf(room), region };
}

/** Quái `m` có tính cho việc vặt `q` không. */
const wants = (q, m) => (q.kind === 'elite' ? m.elite : q.kind === 'clear' ? m.room === q.camp : !q.type || m.type === q.type);

const HERD = 5; // bầy nhập thêm vào bãi còn loài khác
/** Việc cần một loài mà vùng này hết sạch nó: kéo một bầy về bãi được giao, đang đứng gần đó thì về bãi trống gần nhất ngoài tầm mắt. Gọi mỗi giây. */
export function herd({ zones, monsters, quests, player, rng }) {
  const here = zones.id;
  if (!ROSTER[here]) return;
  for (const q of quests.active) {
    const { type, kind, done, camp } = q, clear = kind === 'clear', elite = kind === 'elite';
    if (done || !(type || clear || elite) || kind === 'hunt' || (type && !ROSTER[here].includes(type)) || (ROSTER[camp?.region] && camp.region !== here)) continue;
    if (monsters.active.some((m) => m.alive && wants(q, m))) continue;
    const away = monsters.rooms.filter((r) => roomGap(r, player) > monsters.apart), bare = away.filter((r) => r.left <= 0);
    const room = away.includes(camp) ? camp : !clear && nearestOf((bare.length ? bare : away).map((r) => ({ ...spotOf(r), r })), player, () => true)?.r;
    if (!room) continue; // người chơi còn đứng quá gần mọi bãi: dẫn đường đang chỉ tới bãi xa nhất
    const more = room.left > 0 ? HERD : 0;
    if (!more) monsters.populate(room, type ? rng.pick(kindsWith(here, type)) : undefined);
    const add = elite ? 1 : type ? more : 0;
    for (let i = 0; i < add; i++) {
      const { x, z } = spotOf(room), at = monsters.seat(room, x, z, 0.9);
      if (at) monsters.spawn(type ?? rng.pick(ROSTER[here]), at.x, at.z, room, room.level, { elite });
    }
  }
}

function forTale(game, ways) {
  const { story, zones, bosses, scenes, deeds } = game, c = story.chapter, here = zones.id, stage = scenes?.region;
  if (stage) {
    if (here !== stage) return lead(game, stage, ways);
    const to = scenes.goal();
    return to && { ...to, region: stage };
  }
  if (!c) return null;
  if (story.step) return deeds.stop(c.id, ways);
  const talk = story.phase !== 'quest';
  // Malgrath của vòng này đã ngã: hầm mới chỉ mở khi bước vào lại từ thành.
  const aim = story.region ?? (talk ? 'town' : c.aim.region);
  const region = !talk && aim === 'crypt3' && CRYPTS.includes(here) && game.boss?.alive === false ? 'town' : aim;
  if (here !== region) {
    if (zones.inTown && region === 'rift') return { kind: 'rift', at: story.mark(ways), region: 'town' };
    return lead(game, region, ways);
  }
  if (talk) return { kind: 'npc', at: story.mark(ways), npc: c.giver, region, tale: true };
  if (story.digging) return { kind: 'stage', at: story.mark(ways), region };
  const boss = bosses?.here, lair = boss ? boss.alive && boss.room : zones.current?.map.arena;
  if (lair && !zones.current.memo.boss) return { kind: 'boss', at: { x: toWorld(lair.cx), z: toWorld(lair.cz) }, lair, region };
  return prey(game, (m) => m.room);
}

/**
 * Chỗ kế tiếp phải tới của một việc, `job` là 'story' hoặc một nhiệm vụ. Vệt dưới đất, bản đồ và tự đi đều hỏi ở đây.
 * Trả về `{kind, at: {x, z}, region: vùng cuối cùng phải tới, to?: vùng ngay sau lối này, home?: nên mở cổng về thành}`,
 * `kind`: gate, stone, rift, npc, foe, camp, loot, boss, post (trụ còn ngủ trên đường đi), aside (thứ cạnh đường đáng ghé, xem wayside.js), stage (vật bấm F của cảnh), wait (đứng đợi ở đó). Null khi chưa có gì để chỉ.
 */
export function nextStop(game, job, ways = waysOf(game)) {
  if (job === 'story') return forTale(game, ways);
  if (job.steps) return game.deeds.stop(job.id, ways);
  const { zones, town, drops, player } = game, here = zones.id, q = job;
  if (q.done) {
    if (!q.npc) return null;
    if (here !== 'town') return lead(game, 'town', ways);
    return { kind: 'npc', at: town.npcs.find((n) => n.id === q.npc), npc: q.npc, region: 'town' };
  }
  if (q.kind === 'hunt') {
    const region = q.camp?.region ?? 'wild';
    if (region !== here) return lead(game, region, ways);
    const foe = game.monsters?.active.find((m) => m.alive && m.quest === q.id);
    return { kind: foe ? 'foe' : 'camp', at: foe ?? q.target ?? { x: toWorld(q.camp.cx), z: toWorld(q.camp.cz) }, region };
  }
  const relic = q.kind === 'collect' && !zones.inTown && nearestOf(drops?.active, player, (d) => d.mat?.quest === q.id);
  if (relic) return { kind: 'loot', at: relic, region: here };
  if (q.camp && q.camp.region !== here && ROSTER[q.camp.region]) return lead(game, q.camp.region, ways); // người nhờ đã nói rõ bãi nào
  const own = q.camp && nearestOf(game.monsters?.active, player, (m) => m.alive && m.room === q.camp && wants(q, m));
  if (own) return { kind: 'foe', at: own, region: here };
  const fits = (id) => !q.type || ROSTER[id].includes(q.type), found = prey(game, (m) => wants(q, m));
  if (found?.kind === 'foe') return found;
  if (ROSTER[here] && fits(here)) return q.camp?.region === here && roomGap(q.camp, player) > 8 ? { kind: 'camp', at: spotOf(q.camp), region: here } : found;
  let region = null, least = Infinity;
  for (const id of FIELDS) {
    if (!fits(id)) continue;
    const { legs } = journey(game, id);
    if (legs < least) { region = id; least = legs; }
  }
  return region && lead(game, region, ways);
}

/** Trụ đã mở gần vùng `region` nhất, tính theo số cổng. */
export function nearestPost({ waypoints }, region) {
  let best = null;
  for (const id of waypoints?.open ?? []) if (id !== 'town' && !(HOPS[best]?.[region] <= HOPS[id][region])) best = id;
  return best;
}

/** Dòng chỉ đường dưới tên việc: còn bao xa, hoặc phải sang vùng nào. */
export function stopText(game, stop) {
  if (!stop) return '';
  const steps = `${Math.max(1, Math.round(gapOf(stop.at, game.player)))} bước`;
  if (stop.home) return stop.region === 'town' ? 'Về thành Valdrak (T)' : `Về thành (T), rồi tới ${REGIONS[stop.region].name}`;
  if (stop.kind === 'wait' && gapOf(stop.at, game.player) < REACH) return stop.text ?? 'Đợi ở cổng';
  const direct = stop.region === stop.to || stop.at.name === REGIONS[stop.region]?.name; // cổng về lại vùng vừa rời mang luôn tên vùng ấy
  const beyond = !direct && stop.region !== 'town' ? `, rồi tới ${REGIONS[stop.region].name}` : '';
  if (stop.kind === 'stone') return `Trụ tới ${REGIONS[stop.to].name}, ${steps}${beyond}`;
  if (stop.kind === 'post' || stop.kind === 'aside') return `${stop.at.name}, ${steps}${beyond}`;
  if (stop.kind !== 'gate') return `Cách ${steps}`;
  const post = !direct && game.zones.inTown && nearestPost(game, stop.region); // trụ không bớt đường nhưng người chơi vẫn cần biết nó ở đâu
  return `${stop.at.name}, ${steps}${beyond}${post ? `. Trụ gần nhất: ${REGIONS[post].name}` : ''}`;
}

const REACH = 2.4, SEE = 10, NEAR = 10; // chạm được cổng hay người; thấy quái cần diệt; quái đã để ý mình
const THINK = 0.25, CALM = 1.5, STALL = 4, RETRY = 1.2;
const AGAIN = 'V để đi tiếp', SOFT = '#c9a86a', WARN = '#ffb04a';

/** Khoảng cách tới mép bãi đấu; âm là đã ở trong. Phòng của Malgrath là hình chữ nhật tính theo ô. */
const edge = ({ radius, x, z, w, h }, at, p) => (radius ? gapOf(at, p) - radius : Math.max(x * CELL - p.x, p.x - (x + w) * CELL, z * CELL - p.z, p.z - (z + h) * CELL));

/** Việc đang theo dõi và lái tự đi. `on`: đang bật; `fighting`: đã tới nơi, nhường tay cho người chơi đánh. */
export class Guide {
  constructor(game) {
    Object.assign(this, { game, id: null, on: false, fighting: false, stop: null, acc: 0, dest: null, spell: null, warned: null });
  }

  /** Việc đang theo dõi: việc đã chọn, không thì cốt truyện, không thì việc đầu danh sách. */
  get job() {
    const { quests, story, scenes, deeds } = this.game;
    return quests.active.find((q) => q.id === this.id) ?? deeds?.active.find((j) => j.id === this.id) ?? (story.chapter || scenes?.replaying ? 'story' : quests.active[0] ?? deeds?.active[0] ?? null);
  }

  /** Tên việc đang theo dõi và bước đang dở của nó, null nếu không có việc. */
  get brief() {
    const { job, game: { story, scenes, deeds } } = this;
    if (!job) return null;
    if (job === 'story') return [story.chapter?.name ?? 'Diễn lại cảnh', scenes?.replaying ? scenes.line : story.line];
    return job.steps ? [job.def.name, deeds.line(job.id)] : [job.title, ''];
  }

  /** Bấm một việc: theo dõi và đi luôn; bấm lại việc đang đi thì dừng. */
  toggle(id = null) {
    const was = this.job;
    if (id !== null) this.id = id;
    if (this.on && this.job === was) return this.halt('Đã dừng tự đi', SOFT);
    this.start();
  }

  start() {
    const { game: g } = this, p = g.player;
    this.on = false;
    if (this.stop?.kind === 'aside' && gapOf(this.stop.at, p) < REACH + 1) this.game.wayside.pass(); // đã dừng ở đó rồi: bấm V là đi tiếp
    this.think();
    if (!g.running || !p.alive) return;
    const no = !this.job ? 'Chưa nhận việc nào để đi' : !this.stop ? 'Chưa rõ phải đi đâu' : this.#barred();
    if (no) return p.deny(no);
    for (const panel of g.ui.panels) if (panel.isOpen) (panel.close ?? panel.toggle).call(panel);
    p.target = p.loot = p.dest = p.visit = null;
    this.on = true;
    this.ride();
    this.spell = p.act;
    g.audio.play('ui');
    g.ui.toast('Tự đi: bấm V hoặc điều khiển để dừng', SOFT, 'guide');
  }

  halt(text = '', color = WARN) {
    const p = this.game.player;
    if (p.dest === this.dest) p.dest = null;
    this.on = this.fighting = false;
    this.dest = null;
    if (text) this.game.ui.toast(text, color, 'guide');
  }

  /** Cảnh vừa bắt đầu: theo dõi cảnh, thôi tự đi và thôi cả động tác mở cổng mà nó đang niệm. */
  follow() {
    const p = this.game.player;
    if (p.act && p.act === this.spell) p.act = null;
    if (this.on) this.halt();
    this.id = 'story';
  }

  // Vào lượt chạy mới: mọi mốc tính lại từ đây.
  ride() {
    const { time, player: p } = this.game;
    Object.assign(this, { fighting: false, since: time, wait: 0, still: 0, x: p.x, z: p.z, dest: null, spell: null });
  }

  // Lý do không tự đi được lúc này. Rời Khe Nứt dở là mất lượt nên không bao giờ tự làm.
  #barred() {
    const { activeBoss, rift, zones, scenes, deeds } = this.game;
    if ((scenes?.run || deeds?.held) && this.stop && this.stop.region !== zones.id) return deeds?.held ? 'Việc ở đây chưa xong, không tự đi khỏi được' : 'Đang giữ cổng, không tự đi khỏi đây được';
    if (activeBoss) return 'Đang đấu boss, không tự đi được';
    return rift?.inside && !rift.run.done && this.stop && this.stop.region !== zones.id ? 'Đang trong Khe Nứt: khép khe xong mới đi tiếp' : '';
  }

  think() {
    this.acc = 0;
    this.here = this.game.zones.id;
    this.stop = this.job && (this.game.wayside?.aside(this.on) ?? nextStop(this.game, this.job));
  }

  /** Gọi ngay sau `player.update`. */
  update(dt) {
    const { zones } = this.game, moved = this.here !== zones.id;
    if ((this.acc += dt) >= THINK || moved) this.think();
    if (!this.on) return;
    if (!this.game.player.alive) return this.halt();
    if (moved) {
      if (this.fighting) return this.halt(); // người chơi tự rời bãi
      this.ride();
    }
    if (this.fighting) this.#guard(dt);
    else this.#drive(dt);
  }

  // Người chơi vừa tự ra lệnh gì đó.
  get #taken() {
    const p = this.game.player;
    return p.wish || p.target || p.loot || p.dash.time > 0 || (p.act && p.act !== this.spell) || (p.dest && p.dest !== this.dest);
  }

  get #busy() { return this.game.ui.hasModal || this.game.ui.panels.some((o) => o.isOpen); }

  get #hunted() {
    const { enemyList, player: p } = this.game;
    return enemyList.some((m) => m.alive && m.target === p && gapOf(m, p) < NEAR);
  }

  // Đã thấy thứ phải đánh: quái cần diệt, bầy của nó, hoặc mép bãi boss.
  get #arrived() {
    const { game: g, stop } = this, p = g.player;
    if (stop?.kind === 'boss') return edge(stop.lair, stop.at, p) < 3;
    if (stop?.kind !== 'foe') return false;
    const l = gapOf(stop.at, p);
    return (l < SEE && lineClear(g.dungeon, p.x, p.z, stop.at.x, stop.at.z, 0.2)) || (l < SEE * 2 && this.#hunted);
  }

  yield(text) {
    const p = this.game.player;
    if (p.dest === this.dest) p.dest = null;
    this.fighting = true;
    this.calm = 0;
    this.game.ui.toast(text, SOFT, 'guide');
  }

  // Nhường tay: hết quái, hết lệnh một lát thì đi tiếp.
  #guard(dt) {
    const { game: g } = this, p = g.player;
    if (this.#taken || p.act || p.dest || this.#busy || g.activeBoss || g.time - p.lastHit < 2 || this.#hunted || this.#arrived) this.calm = 0;
    else if ((this.calm += dt) > CALM) this.ride();
  }

  #drive(dt) {
    const { game: g, stop } = this, p = g.player;
    if (this.#taken) return this.halt(`Đã dừng tự đi. ${AGAIN}`, SOFT);
    if (this.#arrived) return this.yield(stop?.kind === 'boss' ? 'Tới bãi đấu. Tự bước vào khi đã sẵn sàng' : 'Tới nơi. Dọn xong sẽ tự đi tiếp');
    if (p.lastHit > this.since) return this.halt(`Bị đánh, dừng tự đi. ${AGAIN}`);
    const barred = this.#barred();
    if (barred) return this.halt(barred);
    if (this.#busy || g.zones.settling) { // bảng đang mở hoặc vừa đặt chân tới: đứng chờ
      p.dest = this.dest = null;
      return;
    }
    if (Math.hypot(p.x - this.x, p.z - this.z) > 1) Object.assign(this, { x: p.x, z: p.z, still: 0 });
    else if ((this.still += dt) > STALL) return this.halt(`Không đi tiếp được. ${AGAIN}`);
    this.wait -= dt;
    if (!stop || p.act) return;
    if (stop.home) return this.#portal();
    if (gapOf(p, stop.at) < (stop.near ?? REACH) && stop.kind !== 'loot') return this.#arrive();
    if (this.wait > 0 || (p.dest && gapOf(this.goal, stop.at) < 1.5)) return;
    p.setDest(stop.at);
    this.dest = p.dest;
    this.goal = { x: stop.at.x, z: stop.at.z };
    this.wait = THINK;
  }

  #portal() {
    const { game: g } = this, p = g.player;
    if (this.#hunted) return this.yield('Còn quái quanh đây. Dọn xong sẽ mở cổng');
    p.dest = this.dest = null;
    if (this.warned !== g.zones.current && p.inventory.bag.includes(null) && g.drops.active.some((d) => d.item?.rarity >= 3)) {
      this.warned = g.zones.current; // nhắc một lần; bấm V lần nữa là chấp nhận bỏ lại
      return this.halt(`Còn đồ Huyền Thoại dưới đất. ${AGAIN}`);
    }
    if (this.wait > 0) return;
    this.wait = RETRY;
    g.actions.townPortal();
    this.spell = p.act;
  }

  #arrive() {
    const { game: g, stop } = this, { ui, actions } = g, p = g.player;
    p.dest = this.dest = null;
    if (stop.kind === 'wait') this.still = 0; // đợi bao lâu cũng không phải là kẹt
    if (stop.kind === 'wait' || ['camp', 'post'].includes(stop.kind) || this.wait > 0) return;
    this.wait = RETRY;
    p.yaw = Math.atan2(stop.at.x - p.x, stop.at.z - p.z);
    if (stop.kind === 'gate') return actions.interact(stop.at.spot);
    if (stop.kind === 'stone') return void g.waypoints.travel(stop.to);
    if (stop.kind === 'stage') return this.halt('Tới nơi. Bấm F', SOFT);
    if (stop.kind === 'aside') return this.halt(stop.text, SOFT);
    this.halt();
    // Việc phụ thì vào thẳng chỗ trả việc; người ấy còn chuyện chính để kể thì nghe trước đã.
    if (stop.kind === 'npc' && !stop.tale && !g.story.waits(stop.npc)) ui.shop.open(stop.npc);
    else actions.interact(stop.at);
  }
}
