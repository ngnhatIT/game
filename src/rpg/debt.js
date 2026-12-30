import { dist } from '../entities/actor.js';
import { nearestFree } from '../world/pathfinding.js';
import { REGIONS } from '../world/regions.js';
import { levelAt, newBand } from './events.js';

/** Nghĩa địa sau vết nứt: hạt giống cố định, nên huyệt đã khép vẫn đúng chỗ cũ khi quay lại hay tải lại ván. */
export const GRAVEYARD = { seed: 366, look: 'frost', tier: REGIONS.frost.tier, story: true };
export const PLOTS = 24;

const TAU = Math.PI * 2;
// Vành khép tới cách cụm huyệt xa nhất còn trống `wide`; chần chừ thì mỗi giây lấn thêm `creep`, không quá `late`. `grace`: giây đầu vành đứng yên cho người mới tới nhìn quanh. Tới huyệt cuối thì từ `last` về `end`, mỗi xẻng một đoạn.
const RIM = { grace: 6, wide: 11, late: 9, creep: 0.4, speed: 5, last: 13, end: 3.4, every: 0.5, burn: 0.07 };
const WAKE = 11, SQUAT = 4, GUESTS = ['ghoul', 'wraith', 'ghoul', 'skeleton']; // kẻ nằm nhờ trồi lên khi tới gần; mỗi cụm chừng này
const DIG = { every: 3, foes: 2 }; // cứ mấy xẻng thì thêm mấy con
const HOME = 4; // giây từ xẻng cuối tới lúc vết nứt trả người chơi về thành
const VOID = 0xb060ff, SOUL = 0x9ff0dc;

/**
 * Khe Nứt của chương Món Nợ: không thẻ, không đồng hồ. Vành hư không khép dần về huyệt nhỏ ở cuối nghĩa địa, đứng ngoài vành thì mất máu.
 * Bước nào đang làm, đã khép mấy cụm, mấy xẻng đều do `game.deeds` giữ và lưu; ở đây chỉ có vành `r`, tâm `at` và lũ nằm nhờ.
 */
export class Debt {
  constructor(game) { Object.assign(this, { game, map: null, at: null, r: 0, still: RIM.grace }); }

  get #job() { const { tale } = this.game.deeds; return tale?.id === 'debt' ? tale : null; }
  /** Vết nứt giữa thành đang gọi: chạm vào là vào thẳng, không qua bảng thẻ. */
  get calls() { return this.game.story.step?.region === 'rift' && this.game.story.chapter.id === 'debt'; }
  get inside() { const { zones } = this.game; return zones.id === 'rift' && Boolean(zones.current.map.story); }

  /** Vành đang khép: ký ức cũ phải đợi, đừng cắt ngang. */
  get closing() { return this.inside && this.still <= 0; }

  enter() {
    const { zones, actions } = this.game;
    if (!this.calls || !zones.inTown) return false;
    zones.openRift({ ...GRAVEYARD, depth: zones.depth });
    actions.travel('rift', 'start');
    return true;
  }

  #arrive(j) {
    const { deeds, player: p, ui } = this.game, { steps } = deeds.places, [at] = steps['tale:debt:1'];
    Object.assign(this, { map: this.game.dungeon, at, spots: steps['tale:debt:0'], r: dist(p, at) + 8, since: 0, still: RIM.grace, seen: j.run.hit.size, dug: j.run.have, bands: new Map(), burnAt: 0, out: 0 });
    ui.banner('NGHĨA ĐỊA VALDRAK', 'Mùa đông năm ấy. Vành tím khép dần, đừng để nó vượt qua mình.');
  }

  /** Vành phải về tới đâu lúc này. */
  goal(j) {
    const s = j?.steps[j.at];
    if (!s) return 0;
    if (s.do === 'dig') return RIM.last - ((RIM.last - RIM.end) * j.run.have) / s.n;
    const far = this.spots.reduce((l, o, i) => (j.run.hit.has(i) ? l : Math.max(l, dist(o, this.at))), RIM.last - RIM.wide);
    return far + RIM.wide - Math.min(RIM.late, this.since * RIM.creep);
  }

  /** Gọi mỗi khung, ngay sau `deeds.update`. */
  update(dt) {
    const g = this.game, { player: p } = g;
    if (!this.inside) { this.map = null; return; }
    const j = this.#job;
    if (this.map !== g.dungeon) { if (!j) return; this.#arrive(j); }
    const s = j?.steps[j.at] ?? null;
    this.since += dt;
    if ((this.still -= dt) <= 0) this.r = Math.max(this.goal(j), this.r - RIM.speed * dt);
    if (!s) return this.#leave(dt);
    if (s.do === 'use') this.#names(j, s); else this.#digs(j, s);
    if (!p.alive || dist(p, this.at) <= this.r || g.time < this.burnAt) return;
    this.burnAt = g.time + RIM.every;
    g.combat.hurtHero(p, p.maxHp * RIM.burn);
    g.ui.toast('Ngoài vành tím là hư không. Chạy vào trong!', '#d3a2ff', 'rim');
  }

  #names(j, s) {
    const g = this.game, { hit } = j.run;
    if (this.seen !== hit.size) { // vừa có người được gọi tên: kẻ nằm nhờ phải trả chỗ
      this.seen = hit.size;
      this.since = 0;
      for (const [i, band] of this.bands) if (hit.has(i)) for (const m of g.monsters.active) if (m.alive && m.room === band) this.#dispel(m);
      const [i] = [...hit].slice(-1), at = this.spots[i];
      g.effects.shockwave(at.x, at.z, { radius: 7, color: SOUL, duration: 0.9 });
      g.audio.play('bell', at);
    }
    this.spots.forEach((at, i) => {
      if (hit.has(i) || this.bands.has(i) || dist(g.player, at) > WAKE) return;
      this.bands.set(i, this.#rise(at, SQUAT, 3));
      if (this.bands.size === 1) g.ui.toast(`Kẻ nằm nhờ trồi lên. Gọi đúng tên ${s.names[i]} thì chúng phải trả chỗ.`, '#9ff0dc');
    });
  }

  #digs(j, s) {
    const g = this.game, { have } = j.run;
    if (this.dug === have) return;
    this.dug = have;
    g.effects.shockwave(this.at.x, this.at.z, { radius: 2.4, color: 0xc9b08a, duration: 0.4 });
    if (have % DIG.every === 0) this.#rise(this.at, DIG.foes, this.goal(j) - 0.6);
  }

  #rise(at, n, r) {
    const g = this.game, band = { ...newBand(at.x, at.z, levelAt(g.dungeon, at.x, at.z, g.zones.depth)), deed: true };
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + at.x, m = g.deeds.raise(GUESTS[i % GUESTS.length], nearestFree(g.dungeon, at.x + Math.sin(a) * r, at.z + Math.cos(a) * r), { band });
      m.target = g.player;
      m.barren = true; // bóng nằm nhờ, không phải bầy săn
    }
    g.audio.play('roar', at);
    return band;
  }

  #dispel(m) {
    this.game.particles.emit({ x: m.x, y: 0.9, z: m.z, count: 20, color: SOUL, color2: 0x0a2a26, radius: 0.5, spread: 0.5, dir: [0, 1, 0], speed: 3, drag: 1.5, size: 0.26, life: 0.9 });
    m.byPlayer = false;
    m.die(m);
  }

  // Xẻng cuối: vành sập về một điểm, chuông rung, rồi vết nứt trả người chơi về giữa thành.
  #leave(dt) {
    const g = this.game, { at } = this;
    if (!this.out) {
      g.projectiles.clear();
      g.combat.clear();
      for (const m of g.monsters.active) if (m.alive) this.#dispel(m);
      g.audio.play('bell', at);
      g.effects.shockwave(at.x, at.z, { radius: 16, color: VOID, duration: 1.4 });
      g.lighting.flash(at.x, 2, at.z, 0xe8d8ff, 120, 1.2);
      g.camera.shake(0.5);
      g.ui.banner('HAI MƯƠI BỐN NGƯỜI ĐÃ NẰM XUỐNG', 'Ở rất xa bên trên, có tiếng chuông.');
    }
    this.out += dt;
    if (this.out < HOME || g.ui.hasModal || !g.player.alive) return;
    this.out = -Infinity; // chuyến về có lúc phải đợi màn tối, đừng gọi lần nữa
    g.actions.travel('town', 'start');
    g.ui.toast('Vết nứt giữa thành còn những khe khác, không phải của ngươi. Muốn thử thì chạm vào.', '#d3a2ff');
  }
}
