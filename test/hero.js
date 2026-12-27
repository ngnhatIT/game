// Trận giả nhưng người chơi thật, dùng cho test cảm giác đánh và test từng lớp.
import './sim.js'; // gỡ GLB để Player dựng được trong Node
import { CLASSES } from '../src/classes/index.js';
import { Player } from '../src/entities/player.js';
import { C, DT, world } from './world.js';

/** Các lớp đã làm xong cây kỹ năng; lớp còn là khung thì chưa bị soi. */
export const READY = Object.keys(CLASSES).filter((id) => Object.values(CLASSES[id].layout).every((b) => b.skills.length));

export const quiet = () => new Proxy({}, { get: () => () => {} });

// Trận giả nhưng người chơi thật.
export function hero(powers = [], spots = [], ranks = {}, slots = [], cls = 'necromancer') {
  const g = world(null, spots);
  Object.assign(g, {
    shots: [], controlMode: 'click', hovered: null, decals: quiet(), debris: quiet(), scene: { add() {} }, interactAt: () => null, projectiles: { pool: { active: [] }, fire(o) { g.shots.push(o); } },
    ui: { ...Object.fromEntries(['damageNumber', 'toast', 'showDeath', 'levelUp', 'banner'].map((k) => [k, () => {}])), dropAt: () => null },
    input: { held: new Set(), pressed: new Set(), mouse: { down: false, clicked: false }, ground: { x: C, z: C + 5 } },
  });
  g.effects = new Proxy({}, { get: (_, k) => (k === 'createAura' ? () => ({ position: { set() {} }, rotation: {} }) : k === 'telegraph' ? () => ({ cancel() {} }) : () => {}) });
  g.dungeon.start = { cx: 36, cz: 36 };
  const p = (g.player = new Player(g, cls));
  g.heroes = [p];
  const rig = { tint: null, glow: 1, scale: 1 };
  Object.assign(p, {
    trail: quiet(),
    rig: { height: 2, group: { position: { set() {} }, rotation: {}, scale: { setScalar(s) { rig.scale = s; } } }, weaponBase: {}, weaponTip: {}, update() {}, flash() {}, reset() {}, setOutfit() {}, setTint(t) { rig.tint = t; }, setGlow(k) { rig.glow = k; } },
  });
  p.place(C, C);
  Object.assign(p.aim, g.input.ground);
  g.minions.clear = () => {};
  g.ui.chat = { event() {} };
  Object.assign(p.tree.ranks, ranks);
  slots.forEach((id, i) => { p.tree.slots[i] = id; });
  p.refreshStats();
  Object.assign(p, { hp: 1000, maxHp: 1000, energy: 100, maxEnergy: 100, powers: new Set(powers) });
  const tick = (seconds = DT) => { for (const end = g.time + seconds - 1e-9; g.time < end;) { g.time += DT; p.update(DT); g.combat.update(); g.input.pressed.clear(); } };
  return { g, p, rig, tick };
}
