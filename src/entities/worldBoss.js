import { Abbess } from './abbess.js';
import { Boss } from './boss.js';
import { Captain } from './captain.js';
import { Colossus } from './colossus.js';
import { Ferryman } from './ferryman.js';
import { Matron } from './matron.js';
import { createRig } from './models.js';
import { menace } from './monsters.js';
import { loadModel } from './skinnedRig.js';
import { BossFx } from '../fx/bossFx.js';
import { matDrop } from '../loot/drops.js';
import { generateItem, itemPower } from '../loot/items.js';
import { rollUnique } from '../loot/uniques.js';

// Thêm boss mới là thêm một dòng ở đây.
const KINDS = {
  matron: (g, rig, fx) => new Matron(g, rig('matron'), fx),
  colossus: (g, rig, fx) => new Colossus(g, rig('colossus'), fx),
  abbess: (g, rig, fx) => new Abbess(g, rig('abbess'), fx, () => rig('abbess')),
  captain: (g, rig, fx) => new Captain(g, rig('captain'), fx, () => rig('skeleton')),
  ferryman: (g, rig, fx) => new Ferryman(g, rig('ferryman'), fx),
  malgrath: (g, rig) => new Boss(g, rig, g.zones.record('crypt3').map),
};
export const BOSS_IDS = Object.keys(KINDS);

/** Lần gặp đầu trong truyện: đồ rơi ở vùng Hồi Hai mạnh hơn hẳn vòng đang chơi, không nhân thêm thì boss gục trước khi kịp ra hết đòn. Hạ một lần rồi thì về số thường. */
export function debut(g, b) {
  const first = b?.def.debut;
  if (!first || g.feats?.n[`boss:${b.type}`] > (g.feats?.n[`rift:${b.type}`] ?? 0)) return b;
  b.maxHp = b.hp = Math.round((b.maxHp * first.hp) / (1 + 0.6 * Math.min(1, menace(g.zones.depth)))); // vòng sâu thì số gốc đã dày sẵn
  b.power *= first.power;
  return b;
}

/** Thưởng của boss vùng: chắc chắn một Huyền Thoại, hồn thạch, vàng. Rơi ngay lúc chết để đổi vùng không làm mất. */
export function rewardWorldBoss(g, b, { depth, tier }) {
  const { rng, drops } = g, power = itemPower(depth) + tier - 1;
  const item = (rarity) => drops.spawn(b.x, b.z, 0, generateItem(rng, power, rarity, { rarity }));
  const own = rollUnique(rng, b.type, power);
  if (own) drops.spawn(b.x, b.z, 0, own);
  else item(3);
  item(2);
  item(2);
  drops.spawn(b.x, b.z, 0, null, matDrop('soul', 5));
  for (let i = 0; i < 8; i++) drops.spawn(b.x, b.z, Math.round(rng.range(16, 28) * b.level), null);
}

/**
 * Boss của bản đồ đang đứng, dù là Malgrath trong hầm hay boss vùng.
 * Chế độ khác muốn thả boss vào bản đồ bất kỳ: `game.bosses.summon(id, {map, room, depth, tier, onDeath})`.
 */
export class Bosses {
  constructor(game, { rig = createRig, load = loadModel, fx = () => new BossFx(game.scene, game.particles) } = {}) {
    Object.assign(this, { game, makeRig: rig, load, makeFx: fx, made: {}, guest: null, turn: 0 });
  }

  /** Boss ở bản đồ đang đứng: đang ngủ, đang đánh hoặc vừa chết; null nếu không có. */
  get here() {
    const g = this.game;
    if (this.guest?.map === g.dungeon) return this.guest;
    return g.zones.bossHere ? g.boss : null;
  }

  /**
   * Thả boss `id` vào `room` của `map`: phòng của hầm (tính theo ô) hoặc `{cx, cz, radius}`. Bước vào phòng là vào trận.
   * Chờ tải model nên trả Promise: boss, hoặc null nếu trong lúc chờ đã có lệnh khác hoặc đổi vùng.
   * `onDeath(boss)` gọi đúng một lần sau khi đã cộng kinh nghiệm; nơi thả tự rơi đồ (xem `rewardWorldBoss`). `credit: false`: không kinh nghiệm, không vào sổ đếm.
   */
  async summon(id, { map = this.game.dungeon, room = map.boss, depth = this.game.zones.depth, tier = map.tier ?? 1, onDeath = () => {}, credit = true } = {}) {
    this.dismiss();
    const { turn } = this;
    const boss = await this.ready(id);
    if (turn !== this.turn) return null;
    boss.load(map, depth, { room, tier, onDeath: (b) => { if (credit) this.game.onKill?.(b); onDeath(b); } });
    return (this.guest = boss);
  }

  /** Nạp model và dựng sẵn boss `id` mà chưa thả. */
  async ready(id) {
    if (id !== 'malgrath') await this.load(id);
    this.fx ??= this.makeFx();
    if (!this.made[id]) (this.made[id] = KINDS[id](this.game, this.makeRig, this.fx)).rig.group.visible = false;
    return this.made[id];
  }

  /** Cất boss đang thả: hủy mọi đòn, trứng, vũng, cột còn treo. */
  dismiss() {
    this.turn++;
    const b = this.guest;
    this.guest = null;
    if (!b) return;
    b.reset();
    this.fx.clear(); // `reset` dựng lại đồ của bãi (đèn hiệu, con đò), rời bãi thì cất luôn
    b.alive = false; // ai đang nhắm nó phải buông ra
    b.rig.group.visible = false;
  }

  hide() {
    if (this.guest) this.guest.rig.group.visible = false;
  }

  /** Vừa tới vùng `record`: có bãi của boss mà vòng này chưa hạ thì đặt nó vào chỗ. */
  async settle(record) {
    const { arena, tier } = record.map, { zones: { depth }, scenes } = this.game, encore = Boolean(scenes?.encore(record));
    this.dismiss();
    if (!arena || scenes?.holds(record) || (record.memo.boss && !encore)) return null;
    const { memo } = record; // sang vòng mới thì `record.memo` là object khác
    const onDeath = (b) => {
      memo.boss = true;
      if (!encore) rewardWorldBoss(this.game, b, { depth, tier });
      scenes?.felled(record);
    };
    try {
      return debut(this.game, await this.summon(arena.boss, { map: record.map, room: arena, depth, tier, onDeath, credit: !encore }));
    } catch (error) { // mất mạng giữa chừng: chơi tiếp được, quay lại vùng là thử tải lại
      console.error(error);
      this.game.ui.toast('Không tải được boss vùng này. Hãy quay lại sau.', '#ff8a6a');
      return null;
    }
  }

  /** Thêm boss đang đánh và những thứ nó đẻ ra vào danh sách địch của khung này. */
  foes(list) {
    const b = this.here;
    if (!b?.alive || !b.engaged) return;
    list.push(b);
    for (const e of b.brood) if (e.alive) list.push(e);
  }

  update(dt) {
    this.here?.update(dt);
    if (this.guest) this.fx?.update(this.game.time);
  }
}
