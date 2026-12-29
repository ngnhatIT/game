import { activeBoss } from '../entities/boss.js';
import { CRYPTS, REGIONS } from '../world/regions.js';

// Luật của trụ dịch chuyển. Trụ đã mở nhớ ở đây chứ không ở `memo`: sang vòng mới vẫn còn.
export class Waypoints {
  constructor(game) {
    this.game = game;
    this.open = new Set(['town']);
  }

  list() {
    const { id: at } = this.game.zones;
    return Object.values(REGIONS).filter((r) => r.waypoint).map(({ id, name }) => ({ id, name, open: this.open.has(id), here: id === at }));
  }

  unlock(id) {
    if (!REGIONS[id]?.waypoint || this.open.has(id)) return false;
    this.open.add(id);
    return true;
  }

  /** Đi được tới đó ngay lúc này không; bảng dùng chung nên lời báo không lệch với luật. */
  check(id) {
    const { player, zones } = this.game;
    const reason = !player.alive ? 'Đã gục thì không dịch chuyển được'
      : activeBoss(this.game) ? 'Không thể dịch chuyển khi đang đánh boss'
        : id === zones.id ? 'Bạn đang ở đây'
          : !this.open.has(id) ? 'Chưa mở: phải đi ngang hoặc chạm vào trụ ấy một lần' : '';
    return reason ? { ok: false, reason } : { ok: true };
  }

  travel(id) {
    const r = this.check(id);
    if (!r.ok) return r;
    if (CRYPTS.includes(id) && !CRYPTS.includes(this.game.zones.id)) this.game.actions.renew(); // như bước vào cổng ở thành
    this.game.actions.travel(id, 'waypoint');
    return r;
  }
}
