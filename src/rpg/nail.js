import { dist, yawTo } from '../entities/actor.js';
import { nearestFree } from '../world/pathfinding.js';
import { toWorld } from '../world/dungeon.js';

const NEAR = 2.8, PULL = 15, SLIP = 0.4; // đứng trong khoảng này thì đinh lên; giây để rút hết; rời ra thì đinh lún lại với phần tốc độ này
const REMIND = 7; // giây chưa bấm F thì nhắc lại, kẻo người chơi cứ chém mãi ông đang quỳ
const JERK = 0.07, WAVE = 4.2, CROWD = 14, RING = 8; // ông ghì lại mất chừng này; mỗi đợt quái; đông nhất; chỗ chúng trồi lên
const TUGS = [
  [0.24, 'Đừng. Nhổ nó ra thì năm nay không có ai trả.'],
  [0.5, 'Hai mươi bốn năm, năm nào ta cũng đóng kịp.'],
  [0.76, 'Tay ta tê rồi. Con kéo một mình đi.'],
];
const LAST = [
  'Chiếc đinh bật khỏi đá. Đầu kia ông vẫn nắm.',
  ['malgrath', 'Không chảy máu. Ta cứ tưởng nhổ ra thì cả thành chảy máu.'],
  ['malgrath', 'Cái huyệt sau ngai, ta đào cho ta đấy. Để ta ngồi xuống một lát đã.'],
];

/**
 * Giằng chiếc đinh thứ hai mươi lăm: phần cuối trận Malgrath của chương Mùa Đông. Còn 35% máu thì ông buông tay, quỳ giữ đinh
 * trên tim thành; người chơi bấm F rồi đứng giữ cho tới khi đinh bật ra, quái tràn vào giữa chừng.
 * `boss.grip`: 'held' còn đánh, 'open' đã buông tay, 'done' đinh đã bật. `k`: đinh đã lên bao nhiêu.
 */
export class Nail {
  constructor(game) { Object.assign(this, { game, k: 0, pulling: false, next: 0, tug: 0, told: false }); }

  /** Trận đang chờ là trận giằng đinh. */
  get on() { const { story } = this.game; return story?.chapter?.id === 'winter' && story.phase === 'quest'; }
  /** Đã tới lúc giằng: khung theo dõi, dẫn đường và thanh tiến độ đọc ở đây. */
  get live() { return this.game.boss?.grip === 'open'; }

  /** Viên đá tim thành, phía trên ngai một chút để thân ông không che. */
  static heart(map) {
    const { cx, cz } = map.boss;
    return nearestFree(map, toWorld(cx) - 2, toWorld(cz) - 2);
  }

  begin(boss) {
    const g = this.game;
    Object.assign(this, { at: Nail.heart(boss.map), k: 0, pulling: false, next: 0, tug: 0, told: false, idle: 0 });
    g.projectiles.clear();
    g.monsters.clearSummons();
    g.ui.banner('ÔNG BUÔNG TAY', 'Bấm F ở tim thành, đứng giữ để rút chiếc đinh');
    g.audio.play('bell', this.at);
  }

  use() {
    if (!this.live || this.pulling) return;
    this.pulling = true;
    this.next = this.game.time + 1;
    this.game.audio.play('equip', this.at);
  }

  #say(text) { const { voice } = this.game.story; Object.assign(voice, { name: 'Malgrath', queue: [text], until: 0 }); }

  /** Thay cho mọi đòn của boss từ lúc ông buông tay. */
  hold(boss, dt) {
    const g = this.game, { at } = this, { player: p } = g;
    if (boss.grip === 'done') {
      if (!this.told) { this.told = true; return g.ui.tale.play(LAST, () => {}); }
      if (!g.ui.hasModal) boss.rest();
      return;
    }
    const side = { x: at.x - 1.7, z: at.z - 1.7 }; // lùi lên trên khuôn hình, để thấy chiếc đinh; đã bắt đầu rút thì ông quỳ luôn tại chỗ, kẹt đường cũng không treo trận
    if (!this.pulling && dist(boss, side) > 0.5 && boss.travel(side.x, side.z, 5, dt)) return;
    boss.yaw = yawTo(boss, at);
    Object.assign(boss.anim, { state: 'stun', clip: null, t: 0.5 }); // quỳ gục trên đinh
    if (!this.pulling) {
      if ((this.idle += dt) >= REMIND) { this.idle = 0; g.ui.toast('Đánh ông không ích gì nữa. Tới chiếc đinh, bấm F.'); }
      return;
    }
    this.k += (dist(p, at) <= NEAR ? dt : -dt * SLIP) / PULL;
    if (this.k <= 0) { this.k = 0; this.pulling = false; return; }
    const tug = TUGS[this.tug];
    if (tug && this.k >= tug[0]) {
      this.tug++;
      this.k -= JERK;
      this.#say(tug[1]);
      g.effects.shockwave(at.x, at.z, { radius: 6, color: 0xff3a20, duration: 0.6 });
      g.audio.play('slam', at);
      g.camera.shake(0.5);
    }
    if (g.time >= this.next) {
      this.next = g.time + WAVE;
      const n = Math.min(3 + this.tug, CROWD - g.monsters.active.filter((m) => m.alive && !m.room).length);
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + g.time; g.monsters.summon(at.x + Math.sin(a) * RING, at.z + Math.cos(a) * RING, boss.packLevel); }
      if (n > 0) g.audio.play('roar', at);
    }
    if (this.k < 1) return;
    this.k = 1;
    this.pulling = false;
    boss.grip = 'done';
    boss.byPlayer = true;
    g.monsters.clearSummons();
    g.projectiles.clear();
    g.effects.shockwave(at.x, at.z, { radius: 12, color: 0xffc890, duration: 1.4 });
    g.lighting.flash(at.x, 2, at.z, 0xffc890, 120, 1);
    g.audio.play('shatter', at);
    g.camera.shake(0.7);
  }
}
