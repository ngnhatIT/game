import { CorpseView } from '../fx/corpseView.js';

export const CORPSE_LIFE = 12, CORPSE_MAX = 40;

// Xác là bản ghi riêng: con quái đã chết trở về pool và có thể sống lại ở chỗ khác.
export class Corpses {
  constructor(game, view = new CorpseView(game.scene)) {
    this.game = game;
    this.view = view;
    this.list = []; // cũ nhất đứng đầu
  }

  add(x, z) {
    if (this.list.length >= CORPSE_MAX) this.list.shift();
    this.list.push({ x, z, until: this.game.time + CORPSE_LIFE });
  }

  near(x, z, range) {
    let n = 0;
    for (const c of this.list) if ((c.x - x) ** 2 + (c.z - z) ** 2 <= range * range) n++;
    return n;
  }

  // Lấy tối đa n xác gần (x, z) nhất. Mỗi xác chỉ dùng được một lần.
  take(x, z, range, n) {
    const d = (c) => Math.hypot(c.x - x, c.z - z);
    const got = this.list.filter((c) => d(c) <= range).sort((a, b) => d(a) - d(b)).slice(0, n);
    if (!got.length) return got;
    this.list = this.list.filter((c) => !got.includes(c));
    const p = this.game.player, scent = p.tree?.rank('blood_scent') ?? 0;
    if (scent) p.energy = Math.min(p.maxEnergy, p.energy + 2 * scent * got.length);
    return got;
  }

  clear() {
    this.list.length = 0;
    this.view.update(this.list, this.game.time);
  }

  update() {
    while (this.list.length && this.list[0].until <= this.game.time) this.list.shift();
    this.view.update(this.list, this.game.time);
  }
}
