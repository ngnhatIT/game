import { Pool } from '../core/pool.js';
import { createDropVisual } from '../fx/visuals.js';
import { generateItem, RARITIES } from './items.js';
import { MATERIALS, rollMaterials } from '../rpg/materials.js';
import { canStand } from '../world/pathfinding.js';

// Đồ Hiếm trở lên không tự biến mất và giữ hầm cũ mở cho tới khi được nhặt.
export const isPrecious = (d) => d.item?.rarity >= 2;
export const matDrop = (id, n) => ({ id, n, ...MATERIALS[id] });

const LAND = 0.45; // thời gian bay, bằng LAND trong fx/visuals.js
const MAX = 70, LIFETIME = 240;
const CHANCE = { ghoul: 0.14, cultist: 0.2, knight: 1 };

export class Drops {
  constructor(game) {
    this.game = game;
    this.pool = new Pool(() => {
      const visual = createDropVisual();
      game.scene.add(visual.group);
      return { visual, gold: 0, item: null, mat: null };
    });
  }

  get active() {
    return this.pool.active;
  }

  spawn(x, z, gold, item, mat = null) {
    const g = this.game, list = this.active;
    if (list.length >= MAX) this.remove(list.reduce((a, b) => (this.rank(b) < this.rank(a) ? b : a)));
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
    d.visual.set(item ? item.slot : mat ? 'mat' : 'gold', item ? RARITIES[item.rarity].color : mat ? mat.color : '#ffcf4a', item ? item.rarity : 0);
    d.visual.group.visible = true;
    d.visual.group.position.set(x, 0, z);
    if (item) g.audio.play(item.rarity === 3 ? 'legendary' : 'drop', d);
    if (item?.rarity === 3) g.combat.after(LAND, () => { g.lighting.flash(tx, 2, tz, 0xff8000, 70, 0.8); g.camera.shake(0.25); });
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

  fromMonster(m) {
    const { rng } = this.game, mats = m.room ? rollMaterials(rng, m) : {};
    for (const id in mats) this.spawn(m.x, m.z, 0, null, matDrop(id, mats[id]));
    if (m.elite || rng.chance(0.65)) this.spawn(m.x, m.z, Math.round(rng.range(4, 14) * m.level * (m.elite ? 5 : 1)), null);
    if (m.room && rng.chance(CHANCE[m.type])) this.spawn(m.x, m.z, 0, generateItem(rng, m.level, m.elite ? 1 : 0));
  }

  fromBoss(b) {
    const { rng } = this.game;
    this.spawn(b.x, b.z, 0, generateItem(rng, 2.6, 3));
    for (let i = 0; i < 4; i++) this.spawn(b.x, b.z, 0, generateItem(rng, 2.6, 1));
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
      g.ui.toast('Túi đồ đã đầy. Chuột phải vào món đồ để bán.', '#ff8a6a');
      return false;
    }
    this.remove(d);
    g.audio.play('equip', g.player);
    g.ui.toast(`Nhặt được: ${item.name}`, RARITIES[item.rarity].color);
    if (item.rarity === 3) g.ui.chat.event('legendary', { who: 'Bạn', item });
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
