// Trận giả cho test chiêu: luật thật, hình và tiếng giả.
import assert from 'node:assert/strict';
import { SKILLS } from '../src/combat/skills.js';
import { Combat } from '../src/combat/combat.js';
import { Corpses } from '../src/combat/corpses.js';
import { Actor } from '../src/entities/actor.js';
import { Effects } from '../src/fx/effects.js';
import { BoneFx } from '../src/fx/boneFx.js';
import { BloodFx } from '../src/fx/bloodFx.js';
import { SkillTree } from '../src/rpg/tree.js';

const noop = () => {};
const sink = () => new Proxy({}, { get: () => noop });
export const openMap = () => ({ size: 72, cells: new Uint8Array(72 * 72).fill(1) });
const rig = () => ({ height: 1.9, flash: noop, group: { position: { set: noop }, rotation: {} } });
export const C = 72; // giữa bản đồ trống
export const DT = 1 / 60;

// Gọi nhầm tên hiệu ứng thì test phải đỏ, không được lọt vào game.
const strict = (Type) => new Proxy({}, { get: (_, key) => { assert.ok(key in Type.prototype, `${Type.name}.${String(key)} không tồn tại`); return noop; } });

// `learn`: {id nút: bậc} của cây kỹ năng, không qua luật cộng điểm.
export function world(powers, spots = [], learn = null) {
  const g = {
    time: 0, dungeon: openMap(), hits: [], list: [],
    rng: { next: () => 0.5, range: (a, b) => (a + b) / 2, chance: () => false },
    effects: strict(Effects), boneFx: strict(BoneFx), bloodFx: strict(BloodFx), particles: sink(), audio: sink(), lighting: sink(), ui: sink(), postfx: sink(), camera: { shake: noop },
    enemies: () => g.list,
  };
  g.combat = new Combat(g);
  const real = g.combat.hitEnemy;
  g.combat.hitEnemy = function hitEnemy(m, source, mult, opts) {
    const dealt = real.call(this, m, source, mult, opts);
    if (dealt) g.hits.push({ m, mult, at: g.time, shatter: m.diedShattered });
    return dealt;
  };
  const p = (g.player = new Actor(g, rig(), 0.5));
  p.place(C, C);
  Object.assign(p, { hp: 100, maxHp: 200, stats: { damage: 10, armor: 0, crit: 0, critDamage: 2 } });
  if (powers) p.powers = new Set(powers);
  if (learn) Object.assign(p, { tree: Object.assign(new SkillTree(), { ranks: { ...learn } }), energy: 100, maxEnergy: 100, game: g });
  g.corpses = new Corpses(g, { update: noop });
  g.minions = { active: [], calls: [], count: () => 0, cap: () => 4, summon(...a) { this.calls.push(a); return {}; }, dismiss: noop };
  g.heroes = [p];
  g.list = spots.map(([dx, dz, o]) => {
    const m = { x: C + dx, z: C + dz, r: 0.45, hp: 1e6, armor: 0, alive: true, rig: rig(), launched: 0, ...o };
    m.launch = (up) => { assert.ok(m.alive && up > 0); m.launched++; };
    m.die = () => { m.alive = false; m.diedShattered = m.shatter; };
    return m;
  });
  g.run = (seconds) => {
    for (const end = g.time + seconds; g.time < end;) { g.time += DT; p.stepAct(DT); g.combat.update(); g.corpses.update(); }
  };
  g.cast = (id, aim = { x: C, z: C }) => SKILLS.find((s) => s.id === id).cast(g, p, aim);
  return g;
}
export const mults = (g, m) => g.hits.filter((h) => h.m === m).map((h) => h.mult);
export const near = (a, b, tol = 0.05) => assert.ok(Math.abs(a - b) <= tol, `${a} khác ${b}`);
export const sum = (list) => list.reduce((a, b) => a + b, 0);
