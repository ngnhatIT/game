import { toCell, toWorld } from '../world/dungeon.js';
import { findPath, lineClear, moveCircle } from '../world/pathfinding.js';

export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);

export function turn(e, yaw, rate, dt) {
  const diff = Math.atan2(Math.sin(yaw - e.yaw), Math.cos(yaw - e.yaw));
  e.yaw += diff * Math.min(1, rate * dt);
}

// Tìm đường đắt nên cả bầy chia nhau hạn mức mỗi khung; ai chưa tới lượt thì đi tiếp đường cũ.
const PATHS_PER_FRAME = 3;
const quota = { time: -1, left: 0 };
function takePath(time) {
  if (quota.time !== time) {
    quota.time = time;
    quota.left = PATHS_PER_FRAME;
  }
  return quota.left-- > 0;
}

// Phần chung của mọi thực thể sống: vị trí, máu, hành động đang diễn, đi theo đường A*.
export class Actor {
  constructor(game, rig, radius) {
    this.game = game;
    this.rig = rig;
    this.r = radius;
    this.x = this.y = this.z = this.yaw = 0;
    this.hp = this.maxHp = 1;
    this.alive = true;
    this.lastHit = -99;
    this.anim = { state: 'idle', clip: null, t: 0, speed: 1 }; // clip: động tác riêng, trống thì theo state
    this.act = null;
    this.path = [];
    this.repath = 0;
    this.goalX = this.goalZ = Infinity;
    this.thrifty = false; // true: tìm đường trong hạn mức chung
  }

  place(x, z) {
    this.x = x;
    this.y = 0;
    this.z = z;
    this.path.length = 0;
    this.repath = 0;
    this.syncRig();
  }

  syncRig() {
    this.rig.group.position.set(this.x, this.y, this.z);
    this.rig.group.rotation.y = this.yaw;
  }

  launch() {} // chỉ quái thường bị hất tung

  // Diễn một hành động: `fn` chạy sau `windup` giây, rồi hồi thế `recover` giây.
  // Rig quy ước đòn chạm ở t = 0.45 nên hai nửa được co giãn riêng.
  perform(state, windup, recover, fn, clip = null) {
    this.act = { state, clip, windup, recover, fn, time: 0, fired: false };
  }

  stepAct(dt) {
    const a = this.act;
    if (!a) return false;
    a.time += dt;
    this.anim.state = a.state;
    this.anim.clip = a.clip;
    this.anim.t = a.time < a.windup
      ? (a.time / a.windup) * 0.45
      : Math.min(1, 0.45 + ((a.time - a.windup) / a.recover) * 0.55);
    if (!a.fired && a.time >= a.windup) {
      a.fired = true;
      a.fn?.();
    }
    if (this.act === a && a.time >= a.windup + a.recover) this.act = null;
    return true;
  }

  idle() {
    this.anim.state = 'idle';
    this.anim.clip = null;
  }

  step(dx, dz, dt) {
    this.anim.state = 'walk';
    this.anim.clip = null;
    return moveCircle(this.game.dungeon, this, dx * dt, dz * dt);
  }

  // Đi tới (tx, tz). Trả về false khi đã tới nơi hoặc không có đường.
  travel(tx, tz, speed, dt) {
    const d = this.game.dungeon;
    this.repath -= dt;
    // Hết đường mà đích đã đổi thì tìm lại ngay, nếu không lệnh đi một ô bị bỏ qua.
    if (this.repath <= 0 || Math.hypot(tx - this.goalX, tz - this.goalZ) > (this.path.length ? 2.5 : 0.3)) {
      const clear = lineClear(d, this.x, this.z, tx, tz, this.r);
      if (clear || !this.thrifty || takePath(this.game.time)) {
        this.goalX = tx;
        this.goalZ = tz;
        this.repath = 0.4 + Math.random() * 0.4; // lệch pha để cả bầy không cùng tìm đường một khung hình
        this.path = clear ? [{ x: tx, z: tz }] : findPath(d, this.x, this.z, tx, tz, this.r);
      }
    }
    while (this.path.length && Math.hypot(this.path[0].x - this.x, this.path[0].z - this.z) < Math.max(0.15, speed * dt)) this.path.shift();
    const p = this.path[0];
    if (!p) return false;
    const yaw = yawTo(this, p);
    turn(this, yaw, 14, dt);
    this.anim.speed = speed / 5;
    const { x, z } = this;
    this.step(Math.sin(yaw) * speed, Math.cos(yaw) * speed, dt);
    if (Math.hypot(this.x - x, this.z - z) < speed * dt * 0.5) {
      // Cạ góc tường: lách về tâm ô, từ đó luôn sang được ô kế tiếp.
      const cx = toWorld(toCell(x)) - x, cz = toWorld(toCell(z)) - z, k = Math.min(1, (speed * dt) / (Math.hypot(cx, cz) || 1));
      moveCircle(d, this, cx * k, cz * k);
    }
    return true;
  }
}
