// Bãi trống có quái thật, người chơi tối giản và hình giả, cho test hành vi từng loài.
import { Object3D, Scene } from 'three';
import { SkillTree } from '../src/rpg/tree.js';
import { makeRng } from '../src/core/rng.js';
import { Combat } from '../src/combat/combat.js';
import { Projectiles } from '../src/combat/projectiles.js';
import { Monsters } from '../src/entities/monsters.js';
import { Player } from '../src/entities/player.js';
import { C, openMap } from './world.js';

export const STEP = 1 / 60;
const quiet = () => new Proxy({}, { get: () => () => {} });

// Rig giả ghi lại những gì được tô lên người.
export const makeRig = () => ({
  group: new Object3D(), height: 2, dyed: null, tint: null, guard: null, update() {}, flash() {}, setGlow(k) { this.glow = k; }, setGuard(n) { this.guard = n; },
  setTint(hex) { this.tint = hex; }, setEdge(hex, k) { this.edge = k; }, dye(c) { this.dyed = c && c.getHex(); }, reset() { this.setTint(null); this.dye(null); },
});

export function field(region) {
  const map = { ...openMap(), rooms: [], start: { cx: 36, cz: 36 }, region };
  const g = {
    time: 0, scene: new Scene(), rng: makeRng(5), dungeon: map, zones: { depth: 1, dungeon: { map } }, enemyList: [],
    camera: { shake() {} }, audio: quiet(), particles: quiet(), lighting: quiet(), postfx: quiet(), drops: quiet(), debris: { burst() {} },
    effects: new Proxy({}, { get: (_, key) => (key === 'telegraph' ? () => ({ cancel() {} }) : key === 'createAura' ? () => new Object3D() : () => {}) }),
    ui: { damageNumber() {}, chat: { event() {} } }, actions: {},
  };
  g.enemies = () => g.enemyList;
  g.combat = new Combat(g);
  g.projectiles = new Projectiles(g);
  // Người chơi tối giản nhưng dùng đúng luật nhiễm lạnh thật.
  const p = (g.player = Object.assign(Object.create(Player.prototype), { game: g, tree: new SkillTree(), x: C, y: 0, z: C, yaw: 0, r: 0.5, hp: 1e6, maxHp: 1e6, alive: true, chillUntil: 0, mistUntil: 0, guardUntil: 0, dash: { time: 0 }, stats: { damage: 20, armor: 0, crit: 0, critDamage: 2, speed: 0 }, rig: makeRig(), flakeAt: 0, rime: null, wounded() {}, struck() {}, sharpen: () => 1, might: () => 1 }));
  g.heroes = [p];
  g.monsters = new Monsters(g, makeRig, { map });
  g.run = (seconds, each) => {
    for (let i = 0, n = Math.round(seconds / STEP); i < n; i++) {
      g.time += STEP;
      g.enemyList = g.monsters.active.filter((m) => m.alive);
      g.monsters.update(STEP);
      g.combat.update();
      each?.();
    }
  };
  return g;
}
