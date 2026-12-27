import { Pool } from '../core/pool.js';
import { cellAt, toCell } from '../world/dungeon.js';
import { createProjectileVisual } from '../fx/visuals.js';

export class Projectiles {
  constructor(game) {
    this.game = game;
    this.pool = new Pool(() => {
      const visual = createProjectileVisual();
      game.scene.add(visual.group);
      return { visual };
    });
  }

  // `hit`: tùy chọn chuyển thẳng cho hitEnemy (làm chậm, đẩy lùi).
  // `onHit(m)`: đạn của phe người vừa làm `m` mất máu.
  // source là người chơi/bot thì đạn trúng địch theo `mult`; ngược lại trúng phe người với `damage`, `owner` là con đã bắn.
  fire({ x, z, y = 1.1, yaw, speed, color, size = 0.3, source = null, mult = 1, damage = 0, owner = null, life = 2.5, hit = undefined, onHit = null }) {
    const p = this.pool.acquire();
    Object.assign(p, { x, z, y, vx: Math.sin(yaw) * speed, vz: Math.cos(yaw) * speed, color, size, source, mult, damage, owner, life, hit, onHit });
    p.visual.set(color, size);
    p.visual.group.visible = true;
    p.visual.group.rotation.y = yaw;
    p.visual.group.position.set(x, y, z);
  }

  clear() {
    while (this.pool.active.length) this.remove(this.pool.active[0]);
  }

  remove(p) {
    p.visual.group.visible = false;
    this.pool.release(p);
  }

  burst(p) {
    this.game.particles.emit({
      x: p.x, y: p.y, z: p.z, count: 14, color: p.color, color2: 0x111111, spread: 1, speed: 4, drag: 4, size: 0.18, life: 0.4,
    });
    this.remove(p);
  }

  update(dt) {
    const g = this.game, list = this.pool.active;
    // Duyệt lùi vì release hoán đổi phần tử cuối vào chỗ trống.
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];
      if (!p) return; // viên vừa rồi hạ boss, boss chết dọn sạch đạn ngay giữa vòng lặp
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.life -= dt;
      p.visual.group.position.set(p.x, p.y, p.z);
      p.visual.update(g.time);
      if (p.life <= 0 || cellAt(g.dungeon, toCell(p.x), toCell(p.z)) !== 1) { this.burst(p); continue; }
      const targets = p.source ? g.enemies() : g.heroes;
      for (const t of targets) {
        if (!t.alive || Math.hypot(t.x - p.x, t.z - p.z) > t.r + p.size * 0.6) continue;
        if (p.source) { if (g.combat.hitEnemy(t, p.source, p.mult, p.hit)) p.onHit?.(t); }
        else if (t.invulnerable) { t.graze?.(); continue; }
        else g.combat.hurtHero(t, p.damage, p.owner);
        this.burst(p);
        break;
      }
    }
  }
}
