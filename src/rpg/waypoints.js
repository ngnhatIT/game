// Khung tạm: luật của trụ dịch chuyển. Chưa đi được đâu, chờ bản thật.
export class Waypoints {
  constructor(game) {
    this.game = game;
    this.open = new Set(['town']);
  }

  list() { return []; }
  unlock(id) { return false; }
  travel(id) { return { ok: false, reason: 'Trụ còn ngủ yên' }; }
}
