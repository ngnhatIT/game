import { xpNeed } from '../rpg/level.js';

const KEY = 'ham-mo-malgrath', VERSION = 1; // đổi hình dạng bản lưu thì tăng VERSION

const thinCamp = (q) => (q.camp ? { ...q, camp: { region: q.camp.region, name: q.camp.name } } : q);
const padded = (list, n) => [...list, ...Array(Math.max(0, n - list.length)).fill(null)];
const filled = (o) => Object.keys(o).length > 0;

/** Tiến trình cần giữ. Địa hình sinh lại từ seed; quái, lính và đồ dưới đất thì không lưu. */
export function snapshot({ time, player: p, zones, boss, den, waypoints, quests, shop, rift, feats, story, moon, deeds, scenes, been, actShown, marked, guide }) {
  const { level, xp, gold, potions, energyPotions, mats, aspects, boon, gifts, owed, inventory, tree } = p, { records } = zones;
  return {
    v: VERSION, time, seed: zones.seed, wildSeed: zones.wildSeed, depth: zones.depth, won: !boss.alive,
    player: { level, xp, gold, potions, energyPotions, mats, aspects, boon, gifts: gifts && Object.keys(gifts).length ? gifts : undefined, owed: owed?.length ? owed : undefined, bag: inventory.bag, equipment: inventory.equipment },
    tree: { points: tree.points, ranks: tree.ranks, slots: tree.slots },
    waypoints: [...waypoints.open], been: been && [...been],
    memos: Object.fromEntries(Object.values(records).filter((r) => r.id !== 'rift' && filled(r.memo)).map((r) => [r.id, r.memo])),
    den: { cleared: Boolean(records.den?.map.cleared), rewarded: den.rewarded },
    quests: {
      nextId: quests.nextId, recent: quests.recent?.length ? quests.recent : undefined, active: quests.active.map(thinCamp),
      board: Object.fromEntries(Object.entries(quests.board).map(([npc, list]) => [npc, list.map(thinCamp)])),
      regions: [...new Set(quests.camps.map((c) => c.region))],
    },
    shop: { stock: shop.stock, pity: shop.pity },
    paragon: p.paragon?.save(), rift: rift?.save(), feats: feats?.save(), wardrobe: p.wardrobe?.save(), story: story?.save(), moon: moon?.save(), deeds: deeds?.save(), scenes: story && scenes?.save(),
    actShown, marked, track: guide?.id ?? undefined, // việc đang theo dõi
  };
}

/** Đặt tiến trình vào game vừa dựng; `time`, `seed`, `wildSeed`, `depth` đã dùng lúc dựng, `won` do main.js lo. */
export function restore({ player: p, zones, den, waypoints, quests, shop, rift, feats, story, moon, deeds, scenes, guide }, s) {
  // Bản lưu cũ thiếu ô đồ, nguyên liệu, ô túi, ô chiêu mới: phần thiếu giữ giá trị của ván mới.
  const { bag, equipment, mats, gifts, ...rest } = s.player, { slots, ...tree } = s.tree;
  Object.assign(p, rest);
  Object.assign(p.mats, mats);
  p.gifts = { ...gifts };
  Object.assign(p.inventory.equipment, equipment);
  p.inventory.bag = padded(bag, p.inventory.bag.length);
  Object.assign(p.tree, tree, { slots: padded(slots, p.tree.slots.length) });
  p.xpNext = xpNeed(p.level);
  p.paragon?.load(s.paragon);
  rift?.load(s.rift);
  feats?.load(s.feats);
  p.wardrobe?.load(s.wardrobe);
  p.refreshStats();
  p.hp = p.maxHp;
  p.energy = p.maxEnergy;
  for (const id of s.waypoints) waypoints.unlock(id);
  for (const id in s.memos) zones.record(id).memo = s.memos[id];
  if (s.den.cleared) zones.record('den').map.cleared = true;
  den.rewarded = s.den.rewarded;
  // Bãi săn phải là đúng object trong bản đồ, vì quái và mốc đường đọc thẳng từ đó.
  const camps = s.quests.regions.flatMap((id) => zones.record(id).map.rooms.filter((r) => r.kind === 'normal'));
  const real = (list) => list.map((q) => (q.camp ? { ...q, camp: camps.find((c) => c.region === q.camp.region && c.name === q.camp.name) } : q))
    .filter((q) => !['hunt', 'clear', 'elite'].includes(q.kind) || q.camp); // bản mới bỏ bãi này thì chỉ mất một việc gắn với bãi
  quests.nextId = s.quests.nextId;
  quests.recent = s.quests.recent ?? [];
  quests.chart(camps);
  quests.active = real(s.quests.active);
  for (const npc in quests.board) quests.board[npc] = real(s.quests.board[npc]);
  Object.assign(shop, s.shop);
  moon?.load(s.moon);
  deeds?.load(s.deeds); // trước truyện: truyện hỏi bước đã đi tới đâu
  story?.load(s.story, s.won); // sau cùng: bản lưu cũ suy ra chương từ những thứ vừa nạp ở trên
  scenes?.load?.(s.scenes);
  if (guide) guide.id = (story?.phase === 'close' ? 'story' : s.track) ?? null; // truyện chờ khép đi trước; việc không còn thì Guide tự về cốt truyện
}

/** Mỗi lớp một ô lưu; Tử Linh Sư giữ khóa cũ nên bản lưu trước khi có lớp vẫn chơi tiếp được. */
const keyOf = (cls) => (cls === 'necromancer' ? KEY : `${KEY}:${cls}`);

/** Một ô lưu trong trình duyệt. `data` là null khi chưa có gì để chơi tiếp. */
export class SaveSlot {
  constructor(storage, cls = 'necromancer') {
    this.storage = storage;
    this.key = keyOf(cls);
    this.data = this.raw = null;
    this.off = !storage;
    if (this.off) return;
    try {
      this.raw = storage.getItem(this.key);
      this.data = JSON.parse(this.raw);
    } catch { /* bản lưu hỏng: xử lý như sai phiên bản ở dưới */ }
    if (this.raw !== null && this.data?.v !== VERSION) this.setAside();
  }

  /** Bản lưu không dùng được: cất sang khóa khác chứ không xóa. */
  setAside() {
    try {
      this.storage.setItem(`${this.key}-hong`, this.raw);
      this.storage.removeItem(this.key);
    } catch { this.off = true; }
    this.data = this.raw = null;
    this.broken = true;
  }

  /** Trả về lời báo nếu từ giờ không lưu được nữa. */
  write(game) {
    if (this.off) return null;
    try {
      // Thẻ khác vừa ghi: ghi đè sẽ xóa mất tiến trình bên đó.
      if (this.storage.getItem(this.key) !== this.raw) {
        this.off = true;
        return 'Game đang mở ở thẻ khác, thẻ này ngừng lưu. Tải lại trang để chơi tiếp ở đây.';
      }
      // JSON biến Infinity thành null, bàn thờ đã dùng sẽ dùng lại được.
      const raw = JSON.stringify(snapshot(game), (_, v) => (v === Infinity ? 1e300 : v));
      this.storage.setItem(this.key, raw);
      this.raw = raw;
      return null;
    } catch {
      this.off = true;
      return 'Trình duyệt không cho lưu, tải lại trang sẽ mất tiến trình';
    }
  }

  clear() {
    this.off = true;
    this.storage.removeItem(this.key);
  }
}
