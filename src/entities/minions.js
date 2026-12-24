import { createRig } from './models.js';

// Lính triệu hồi của người chơi.
export class Minions {
  constructor(game, makeRig = createRig) {
    this.game = game;
    this.makeRig = makeRig;
    this.active = [];
  }

  count(type) { return this.active.filter((m) => m.alive && m.type === type).length; }
  cap(type) { return 0; }
  summon(type, x, z, { life = 0, blast = 0 } = {}) { return null; }
  dismiss(type) {}
  clear() {}
  regroup() {}
  hide() {}
  update(dt) {}
}
