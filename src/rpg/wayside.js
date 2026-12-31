import { cellAt, toCell, toWorld } from '../world/dungeon.js';
import { canStand, findPath } from '../world/pathfinding.js';
import { REGIONS } from '../world/regions.js';
import { SETTLERS } from '../town/settlers.js';
import { FOLK } from './errands.js';
import { placesOf } from './places.js';
import { nameOf } from './story.js';

const TICK = 0.4, NEAR = 9, SIGN = 8, PAPER = 14, FIRST = 45, LEFT = 6; // mét: nghe người gọi, đọc biển gỗ, thấy tờ giấy, thấy tờ giấy đầu tiên, đi quá thì thôi
const QUIET = 20, AGAIN = 150; // giây giữa hai lời bất kỳ, và trước khi cùng một người gọi lại
const ONWAY = new Set(['den', 'ferry']); // truyện chính đã dẫn vào hai hầm này
const FAR = 12, GAP = 5;

// Câu gọi của người có chuyện cần nhờ, nói khi người chơi đi ngang.
const HAILS = {
  latehome: 'Này, bạn ơi. Bạn có đi dọc đường này không? Trời sắp tối rồi.',
  rings: 'Khoan, khoan. Bạn có thấy con chó nào tha một cái túi da không?',
  fifteenth: 'Cẩn thận vũng ấy. Ngươi ăn gì chưa? Ta nấu dư một suất.',
  stakes: 'Đi khẽ thôi. Dưới kia có ba mươi cây cọc, tôi mới đếm được hai chín.',
  mould: 'Ngươi quen Gorrim à? Vậy đứng lại một lát. Ta nợ lão một cái khuôn.',
  waterline: 'Đỡ hộ một đầu đòn gánh đi. Ta đứng đây từ sáng.',
  emptyslot: 'Xin dừng chân. Dưới hầm còn một ngăn chưa có tên.',
  readnames: 'Bạn biết đọc không? Tôi có một trang, đọc một mình thì run.',
  rope: 'Đừng đi một mình qua đèo. Lần trước tôi buộc dây bảy người.',
  relief: 'Ai đấy? Tổ hai lên đổi gác phải không?',
  boat: 'Bạn có thấy chiếc thuyền nào nằm trên muối không? Bốn chỗ, sơn xanh.',
  letters: 'Bạn đi về phía cầu tàu à? Cầm giúp tôi mấy lá thư.',
  lastround: 'Vào ngồi đi. Bốn mươi cốc trả tiền rồi, mà chưa ai uống.',
  teacher: 'Em kia, vào hàng đi. À không. Xin lỗi, ta nhìn nhầm.',
};
const SIGNS = {
  sunken: 'Nhà Thờ Chìm, theo mũi tên. Có nét dao khắc thêm bên dưới: đừng ngồi hàng ghế đầu.',
  foundry: 'Xưởng Đúc. Chữ nghỉ bị gạch, có người viết đè lên: còn nóng.',
  ossuary: 'Hầm Cốt Nữ Tu. Bên dưới kẻ sẵn một ô trống, vừa một cái tên.',
  icehall: 'Hang Gió Khóc. Một sợi thừng buộc vào cọc, kéo về phía ấy, đứt ngang.',
  wreck: 'Xác Tàu Hi Vọng. Biển đóng bằng xu. Từ phía ấy có tiếng chuông tàu, đánh chậm.',
};

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), cache = new WeakMap();

/**
 * Vật đặt cạnh đường chính của vùng, suy từ bản đồ đã sinh nên lần nào vào cũng ở đúng chỗ và không dời thứ gì có trước:
 * `page`: tờ giấy đầu tiên ở Hoang Dã, `signs`: biển gỗ chỉ vào hầm phụ ở quãng đường gần hầm ấy nhất.
 */
export function roadOf(map, region, plan) {
  if (cache.has(map)) return cache.get(map);
  const out = { page: null, signs: [] }, exits = map.exits ?? [], start = { x: toWorld(map.start.cx), z: toWorld(map.start.cz) };
  cache.set(map, out);
  const { steps, folk } = placesOf(map, region, plan, SETTLERS), at = (e) => ({ x: toWorld(e.x), z: toWorld(e.z) });
  const taken = [...Object.values(steps).flat(), ...Object.values(folk).flatMap(Object.values), ...exits.map(at), ...[map.waypoint, map.chest, ...(map.shrines ?? [])].filter(Boolean).map(at)];
  const route = (e) => {
    const to = at(e), list = [start];
    for (const p of findPath(map, start.x, start.z, to.x, to.z, 0.5)) { const a = list.at(-1), n = Math.ceil(gap(a, p)); for (let i = 1; i <= n; i++) list.push({ x: a.x + ((p.x - a.x) * i) / n, z: a.z + ((p.z - a.z) * i) / n }); }
    return list;
  };
  // Lề đường cạnh điểm `p`: đứng được, không đè lên thứ gì bấm F được.
  const verge = (p) => {
    for (const r of [2, 2.6, 3.4]) for (let i = 0; i < 8; i++) {
      const o = { x: p.x + Math.sin(i * 0.785) * r, z: p.z + Math.cos(i * 0.785) * r };
      if (canStand(map, o.x, o.z, 0.9) && cellAt(map, toCell(o.x), toCell(o.z)) === 1 && taken.every((k) => gap(k, o) >= GAP)) { taken.push(o); return o; }
    }
    return null;
  };
  const den = exits.find((e) => e.to === 'den');
  if (region === 'wild' && den) for (const p of route(den)) if (gap(p, start) > 16 && (out.page = verge(p))) break;
  const ways = exits.slice(1).filter((e) => !REGIONS[e.to]?.side).flatMap(route);
  for (const e of exits) {
    if (!REGIONS[e.to]?.side || ONWAY.has(e.to) || !ways.length) continue;
    const hall = at(e), near = ways.filter((p) => gap(p, start) > 8).sort((a, b) => gap(a, hall) - gap(b, hall));
    if (!near.length || gap(near[0], hall) < FAR) continue; // cổng hầm đã nằm sát đường
    for (const p of near) { const spot = verge(p); if (spot) { out.signs.push({ ...spot, to: e.to, yaw: Math.atan2(hall.x - spot.x, hall.z - spot.z) }); break; } }
  }
  return out;
}

/** Thế giới gọi người chơi rẽ ngang: người có chuyện cất tiếng khi đi ngang, biển gỗ chỉ vào hầm phụ, và lúc tự đi thì ghé một thứ cạnh đường rồi đi tiếp. */
export class Wayside {
  constructor(game) { Object.assign(this, { game, acc: 0, next: 0, told: new Map(), passed: new Set(), now: null, where: null, used: false }); }

  get road() { const { zones: { current, id }, deeds } = this.game; return roadOf(current.map, id, deeds.plan); }

  // Người mới còn đang ở chương đầu thì không ai gọi: phút đầu chỉ có một việc.
  get #calm() {
    const { game: g } = this, p = g.player;
    return g.story.at > 0 && p.alive && !g.ui.hasModal && !g.events.current && !g.activeBoss && !g.enemyList?.some((m) => m.alive && m.target === p && gap(m, p) < 14);
  }

  update(dt) {
    if ((this.acc += dt) < TICK) return;
    this.acc = 0;
    const { game: g, told } = this, { player: p, zones } = g;
    this.#arrive();
    if (this.at !== undefined && this.at !== g.story.at) this.next = g.time + QUIET; // vừa khép một chương thì để yên cho câu chuyện lắng xuống
    this.at = g.story.at;
    if (g.time < this.next || !this.#calm) return;
    const call = zones.inTown ? this.#board() : this.#roadside();
    if (!call || g.time < (told.get(call.key) ?? 0)) return;
    this.next = g.time + QUIET;
    told.set(call.key, g.time + (call.once ? Infinity : AGAIN));
    g.scenes.say(call.name, call.text);
  }

  #arrive() { const { id } = this.game.zones; if (this.where !== id) Object.assign(this, { where: id, used: false, now: null }); }

  // Trong thành: người giữ bảng việc nhắc tên người đang nhờ.
  #board() {
    const { game: g, told } = this, n = g.town.npcs.find((o) => gap(o, g.player) < NEAR && g.time >= (told.get(o.id) ?? 0) && !g.deeds.mark(o.id) && g.quests.state(o.id) === 'offer'), q = n && g.quests.offers(n.id).find((o) => FOLK[o.by]);
    if (!q) return null;
    const { name, trade, place } = FOLK[q.by];
    return { key: n.id, name: nameOf(n.id), text: `${name}, ${trade} ở ${place}, đang tìm người giúp. Ghé ta hỏi nếu ngươi rảnh tay.` };
  }

  #roadside() {
    const { game: g } = this, { deeds, player: p, zones } = g;
    for (const npc of deeds.folk()) {
      const at = deeds.stand(npc), d = at && gap(at, p) < NEAR && deeds.mark(npc) === 'offer' && deeds.defs.find((o) => o.giver === npc && deeds.state(o.id) === 'offer');
      if (d && g.time >= (this.told.get(npc) ?? 0)) return { key: npc, name: nameOf(npc), text: HAILS[d.id] ?? 'Này, dừng chân một lát được không?' };
    }
    if (REGIONS[zones.id].side || !zones.current.map.exits) return null;
    const sign = this.road.signs.find((o) => gap(o, p) < SIGN && !g.been.has(o.to) && !this.told.has(o.to));
    return sign && { key: sign.to, once: true, name: 'Biển gỗ', text: SIGNS[sign.to] ?? `${REGIONS[sign.to].name}. ${REGIONS[sign.to].sub}` };
  }

  // Thứ đáng ghé cạnh đường: mảnh thư trong tầm mắt; chưa từng nhận chuyện nào thì cả người đang gọi.
  #find() {
    const { game: g, passed } = this, { deeds, player: p, zones } = g, site = zones.current.site?.targets ?? [];
    const first = !g.story.pages.length, page = site.find((o) => o.kind === 'page' && !passed.has(o) && gap(o, p) < (first ? FIRST : PAPER));
    if (page) return { key: page, at: page, text: 'Có tờ giấy bên đường. F để xem, V để đi tiếp' };
    if (deeds.active.length || deeds.closed.length) return null;
    const who = site.find((o) => o.kind === 'npc' && !passed.has(o.id) && gap(o, p) < FIRST && deeds.mark(o.id) === 'offer');
    return who && { key: who.id, at: who, text: `${who.name} gọi ngươi. F để nghe, V để đi tiếp` };
  }

  /** Chỗ ghé của người đang tự đi: mỗi lần vào vùng nhiều nhất một chỗ, bấm V lần nữa hay đi khỏi là thôi. `on`: đang tự đi. */
  aside(on) {
    const { game: g } = this, { zones } = g;
    this.#arrive();
    if (this.used || zones.inTown || !g.story.at || zones.id === 'rift' || g.deeds.held || g.scenes.run) return null;
    const was = this.now, found = this.#find();
    if (was && found?.key !== was.key) { this.pass(); return null; } // đã xem hay đã nhận
    if (!on && !(was && gap(found.at, g.player) < LEFT)) return null;
    this.now = found;
    return found && { kind: 'aside', at: found.at, region: zones.id, text: found.text };
  }

  pass() {
    if (!this.now) return;
    this.passed.add(this.now.key);
    Object.assign(this, { now: null, used: true });
  }
}
