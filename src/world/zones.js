import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { generateDungeon, toWorld } from './dungeon.js';
import { buildLevel } from './level.js';
import { generateTown } from './town.js';
import { generateWild } from './wild.js';

// Ba vùng cùng nằm trong bộ nhớ; hầm và hoang dã đứng yên khi người chơi đi khỏi.
// Mỗi vùng đánh nhau có `monsters` và `drops` riêng do main.js gắn vào, đổi vùng là đổi luôn game.monsters, game.drops.
export class Zones {
  constructor(game, seed) {
    this.game = game;
    this.seed = seed;
    this.name = null;
    this.town = this.#build(generateTown(), 1);
    this.dungeon = this.#build(generateDungeon(seed), seed + 2);
    this.wild = this.#build(generateWild(seed + 5), seed + 6);
    this.depth = 1; // số hầm đã mở, dùng để tăng độ khó
    this.use('dungeon');
  }

  #build(map, seed) {
    const group = new THREE.Group();
    group.visible = false;
    this.game.scene.add(group);
    return { map, group, level: buildLevel(group, map, makeRng(seed)), back: null };
  }

  get current() { return this[this.name]; }
  get inTown() { return this.name === 'town'; }
  get inWild() { return this.name === 'wild'; }

  use(name) {
    if (this.name) this.current.group.visible = false;
    this.name = name;
    this.current.group.visible = true;
    const g = this.game, { map, monsters, drops } = this.current;
    g.dungeon = map;
    g.lighting?.setMap(map);
    if (monsters) Object.assign(g, { monsters, drops });
    this.rally();
  }

  // Phe người ở vùng đang đứng. Đồng đội chỉ đi hầm; ra hoang dã mà còn trong danh sách thì quái sẽ đuổi bóng của họ.
  rally() {
    const g = this.game;
    if (g.bots) g.heroes = [g.player, ...(this.inWild ? [] : g.bots), ...(g.minions?.active ?? [])];
  }

  // `back`: quay lại đúng chỗ đã rời hầm; không có thì về điểm xuất phát.
  enter(name, { back = false } = {}) {
    const g = this.game, p = g.player;
    if (!this.inTown) this.current.back = { x: p.x, z: p.z };
    if (this.name === 'dungeon' && g.boss.alive && g.boss.engaged) g.boss.disengage();
    if (this.inWild) g.events.clear();
    g.combat.clear();
    g.projectiles.clear();
    this.#sweep();
    this.#hideActors();
    p.mistUntil = p.guardUntil = 0;
    p.shield = 0; // combat.clear() vừa xóa lịch hết hạn của lá chắn
    this.use(name);
    const { start } = this.current.map, at = (back && this.current.back) || { x: toWorld(start.cx), z: toWorld(start.cz) };
    p.dest = p.target = p.loot = p.visit = p.act = null;
    p.place(at.x, at.z);
    g.minions?.regroup();
    g.audio.setMusic(this.inTown ? 'town' : 'explore');
    g.onZone?.(name);
  }

  // Hình gắn thẳng vào scene; vùng mới tự bật lại hình của mình ở lượt cập nhật kế.
  #hideActors() {
    const { monsters, drops } = this.current;
    monsters?.hide();
    this.game.minions?.hide();
    drops?.hide();
    for (const o of [this.game.boss, ...this.game.bots]) o.rig.group.visible = false;
  }

  // Hiệu ứng gắn thẳng vào scene mà các vùng chung hệ tọa độ: không dọn thì vết ở hầm hiện giữa thành.
  #sweep() {
    const { effects, decals, debris, corpses, boneFx, bloodFx } = this.game;
    corpses?.clear();
    boneFx?.clear();
    bloodFx?.clear();
    effects.clear();
    decals.clear();
    debris.clear();
  }

  newDungeon() {
    const g = this.game;
    this.#dispose(this.dungeon);
    this.depth++;
    this.seed = (this.seed * 48271 + 11) % 2147483647;
    const { monsters, drops } = this.dungeon;
    this.dungeon = Object.assign(this.#build(generateDungeon(this.seed), this.seed + 2), { monsters, drops });
    if (this.name === 'dungeon') this.use('dungeon');
    g.combat.clear();
    drops.clear();
    this.#sweep();
    monsters.load(this.dungeon.map, this.depth);
    g.boss.load(this.dungeon.map, this.depth);
    for (const b of g.bots) b.load(this.dungeon.map);
  }

  #dispose({ group }) {
    group.removeFromParent();
    const seen = new Set();
    group.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        if (!m || seen.has(m)) continue;
        seen.add(m);
        for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
        for (const u of Object.values(m.uniforms ?? {})) if (u.value?.isTexture) u.value.dispose();
        m.dispose();
      }
    });
  }
}
