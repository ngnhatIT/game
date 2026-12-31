import { Pool } from '../core/pool.js';
import { createDropVisual } from '../fx/visuals.js';
import { artOf, matArt, SHEETS } from './art.js';
import { GEMS, rollGem } from './gems.js';
import { generateItem, itemPower, MYTHIC, MYTHIC_CHANCE, MYTHIC_DEPTH, RARITIES, rollRarity } from './items.js';
import { MATERIALS, rollMaterials } from '../rpg/materials.js';
import { rollUnique } from './uniques.js';
import { TYPES } from '../entities/types.js';
import { canStand } from '../world/pathfinding.js';

// Đồ Hiếm trở lên không tự biến mất và giữ hầm cũ mở cho tới khi được nhặt.
export const isPrecious = (d) => d.item?.rarity >= 2;
export const matDrop = (id, n) => ({ id, n, ...(MATERIALS[id] ?? GEMS[id]) });

const LAND = 0.45; // thời gian bay, bằng LAND trong fx/visuals.js
const MAX = 70, LIFETIME = 240;

export class Drops {
  constructor(game) {
    this.game = game;
    this.pool = new Pool(() => {
      const visual = createDropVisual();
      visual.group.visible = false;
      game.scene.add(visual.group);
      return { visual, gold: 0, item: null, mat: null };
    });
    // Tạo sẵn đống vàng và mỗi gói hình một món: postfx.warm() vẽ thử chúng lúc nạp nên món đầu tiên rơi không khựng.
    for (const art of [null, ...Object.values(SHEETS).map((s) => s.ids[0])]) this.pool.acquire().visual.set(art ? 'helm' : 'gold', '#ffffff', 0, art);
    while (this.active.length) this.pool.release(this.active[0]);
  }

  get active() {
    return this.pool.active;
  }

  spawn(x, z, gold, item, mat = null) {
    const g = this.game, list = this.active;
    if (list.length >= MAX) this.remove(list.reduce((a, b) => (this.rank(b) < this.rank(a) ? b : a)));
    if (gold && g.player?.gifts?.find) gold = Math.round(gold * (1 + g.player.gifts.find)); // phúc phần vĩnh viễn
    const d = this.pool.acquire();
    let tx = x, tz = z;
    for (let i = 0; i < 12; i++) {
      const a = Math.random() * 6.28, r = 0.6 + Math.random() * 1.8;
      if (canStand(g.dungeon, x + Math.sin(a) * r, z + Math.cos(a) * r, 0.4)) {
        tx = x + Math.sin(a) * r;
        tz = z + Math.cos(a) * r;
        break;
      }
    }
    Object.assign(d, { x, z, fromX: x, fromZ: z, tx, tz, gold, item, mat, born: g.time });
    d.visual.set(item ? item.slot : mat ? 'mat' : 'gold', item ? RARITIES[item.rarity].color : mat ? mat.color : '#ffcf4a', item ? item.rarity : 0,
      item ? artOf(item) : mat && !mat.quest ? matArt(mat.id) : null); // vật nhiệm vụ có thể trùng id nguyên liệu
    d.visual.group.visible = true;
    d.visual.group.position.set(x, 0, z);
    if (item) g.audio.play(item.rarity >= 3 ? 'legendary' : 'drop', d);
    if (item?.rarity >= 3) g.combat.after(LAND, () => { g.lighting.flash(tx, 2, tz, RARITIES[item.rarity].color, item.rarity === MYTHIC ? 110 : 70, 0.8); g.camera.shake(item.rarity === MYTHIC ? 0.5 : 0.25); });
    return d;
  }

  clear() {
    while (this.active.length) this.remove(this.active[0]);
  }

  hide() {
    for (const d of this.active) d.visual.group.visible = false;
  }

  // Đầy thì bỏ thứ ít giá trị nhất, cũ nhất trước.
  rank(d) {
    return (d.item ? 1 + d.item.rarity : d.mat ? 0.5 : 0) * 1e6 + d.born;
  }

  remove(d) {
    d.visual.group.visible = false;
    d.item = d.mat = null;
    d.gold = 0;
    this.pool.release(d);
  }

  // Đồ quái và boss rơi: tính may mắn của người chơi, và chỉ ở đây mới có thể ra Thần Thoại.
  loot(power, min) {
    const { rng, player, zones } = this.game;
    let rarity = rollRarity(rng, min, player.stats.luck);
    if (rarity === 3 && zones.depth >= MYTHIC_DEPTH && rng.chance(MYTHIC_CHANCE)) rarity = MYTHIC;
    return generateItem(rng, power, 0, { rarity });
  }

  fromMonster(m) {
    const { rng } = this.game, mats = m.room ? rollMaterials(rng, m) : {};
    for (const id in mats) this.spawn(m.x, m.z, 0, null, matDrop(id, mats[id]));
    if (m.elite || rng.chance(0.65)) this.spawn(m.x, m.z, Math.round(rng.range(4, 14) * m.level * (m.elite ? 5 : 1)), null);
    if (m.room && rng.chance(TYPES[m.type].drop)) this.spawn(m.x, m.z, 0, this.loot(m.level, m.elite ? 1 : 0));
    if (m.room && rng.chance(m.elite ? 0.14 : 0.012)) this.spawn(m.x, m.z, 0, null, matDrop(rollGem(rng), 1));
  }

  fromBoss(b) {
    const { rng } = this.game;
    const power = itemPower(this.game.zones.depth) + 1.1;
    this.spawn(b.x, b.z, 0, rollUnique(rng, b.type, power) ?? this.loot(power, 3));
    for (let i = 0; i < 4; i++) this.spawn(b.x, b.z, 0, this.loot(power, 1));
    for (let i = 0; i < 2; i++) this.spawn(b.x, b.z, 0, null, matDrop(rollGem(rng), 1));
    for (let i = 0; i < 6; i++) this.spawn(b.x, b.z, rng.int(40, 90), null);
  }

  nearestItem(x, z, range) {
    let best = null, bestD = range;
    for (const d of this.active) {
      const l = Math.hypot(d.x - x, d.z - z);
      if (d.item && l < bestD) { best = d; bestD = l; }
    }
    return best;
  }

  pickUp(d) {
    const g = this.game, { item } = d;
    if (!g.player.inventory.add(item)) {
      g.ui.toast('Túi đồ đã đầy. Mở túi bán bớt đồ rác.', '#ff8a6a', undefined, 'bag');
      return false;
    }
    this.remove(d);
    g.audio.play('equip', g.player);
    g.ui.gained(`+1 ${item.name}`, RARITIES[item.rarity].color);
    if (item.rarity >= 3) g.ui.chat.event('legendary', { who: 'Bạn', item });
    g.ui.inventory.refresh();
    return true;
  }

  update(dt) {
    const g = this.game, p = g.player, list = this.active;
    for (let i = list.length - 1; i >= 0; i--) {
      const d = list[i], age = g.time - d.born, t = Math.min(1, age / LAND);
      let y = 0;
      if (t < 1) {
        d.x = d.fromX + (d.tx - d.fromX) * t;
        d.z = d.fromZ + (d.tz - d.fromZ) * t;
        y = Math.sin(t * Math.PI) * 1.6;
      } else if ((d.gold || d.mat) && p.alive) {
        const dx = p.x - d.x, dz = p.z - d.z, l = Math.hypot(dx, dz);
        if (l < 0.7) {
          if (d.mat) {
            const { id, name, color, quest } = d.mat;
            if (quest) g.onRelic(quest);
            else p.mats[id] += d.mat.n;
            g.ui.gained(`+${d.mat.n} ${name}`, color);
            g.audio.play('drop', p);
          } else {
            p.gold += d.gold;
            g.ui.damageNumber(p.x, 2, p.z, d.gold, 'gold');
            g.audio.play('gold', p);
          }
          this.remove(d);
          continue;
        }
        if (l < 3.2) {
          const v = Math.min(l, 12 * dt) / l;
          d.x += dx * v;
          d.z += dz * v;
        }
      }
      if (age > LIFETIME && !isPrecious(d)) { this.remove(d); continue; }
      d.visual.group.visible = Math.abs(d.x - p.x) < 32 && Math.abs(d.z - p.z) < 32;
      d.visual.group.position.set(d.x, y, d.z);
      d.visual.update(g.time);
    }
  }
}
