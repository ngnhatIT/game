import * as THREE from 'three';
import { makeRng } from '../core/rng.js';
import { generateDungeon, toWorld } from './dungeon.js';
import { buildLevel } from './level.js';
import { generateTown } from './town.js';

// Hai vùng cùng nằm trong bộ nhớ; hầm ngục đứng yên khi người chơi về thành.
export class Zones {
  constructor(game, seed) {
    this.game = game;
    this.seed = seed;
    this.name = null;
    this.town = this.#build(generateTown(), 1);
    this.dungeon = this.#build(generateDungeon(seed), seed + 2);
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

  use(name) {
    if (this.name) this.current.group.visible = false;
    this.name = name;
    this.current.group.visible = true;
    this.game.dungeon = this.current.map;
    this.game.lighting?.setMap(this.current.map);
  }

  // `back`: quay lại đúng chỗ đã rời hầm; không có thì về điểm xuất phát.
  enter(name, { back = false } = {}) {
    const g = this.game, p = g.player;
    if (this.name === 'dungeon') {
      this.dungeon.back = { x: p.x, z: p.z };
      if (g.boss.alive && g.boss.engaged) g.boss.disengage();
    }
    g.combat.clear();
    g.projectiles.clear();
    this.#sweep();
    p.shield = 0; // combat.clear() vừa xóa lịch hết hạn của lá chắn
    this.use(name);
    const { start } = this.current.map, at = (back && this.current.back) || { x: toWorld(start.cx), z: toWorld(start.cz) };
    p.dest = p.target = p.loot = p.visit = p.act = null;
    p.place(at.x, at.z);
    g.setDungeonVisible(!this.inTown);
    g.audio.setMusic(this.inTown ? 'town' : 'explore');
    g.onZone?.(name);
  }

  // Hiệu ứng gắn thẳng vào scene mà hai vùng chung hệ tọa độ: không dọn thì vết ở hầm hiện giữa thành.
  #sweep() {
    const { effects, decals, debris } = this.game;
    effects.clear();
    decals.clear();
    debris.clear();
  }

  newDungeon() {
    const g = this.game;
    this.#dispose(this.dungeon);
    this.depth++;
    this.seed = (this.seed * 48271 + 11) % 2147483647;
    this.dungeon = this.#build(generateDungeon(this.seed), this.seed + 2);
    if (!this.inTown) this.use('dungeon');
    g.combat.clear();
    g.drops.clear();
    this.#sweep();
    g.monsters.load(this.dungeon.map, this.depth);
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
