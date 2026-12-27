// Ba hiệu ứng Cộng Hưởng của lớp, cùng khuôn với PAIRS trong combat/resonance.js.
import { dist } from '../../entities/actor.js';
// skills/shared.js gọi vòng về đây: chỉ được dùng tên này bên trong hàm.
import { smite } from '../../combat/skills/shared.js';

const SUNDER = { range: 9, most: 6, amp: 0.12, seconds: 4 };
const RUMBLE = { range: 9, most: 5, mult: 1, up: 6 };
const LUST = { heal: 0.05, haste: 0.2, pace: 0.12, seconds: 4 };
const around = (g, p, { range, most }) => g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, p) <= range + m.r).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, most);

export const PAIRS = [
  {
    id: 'bar_sunder', of: ['fury', 'arms'], name: 'Vỡ Giáp', color: '#e89a5a',
    desc: `${SUNDER.most} kẻ địch gần nhất nứt giáp, chịu thêm ${SUNDER.amp * 100}% sát thương trong ${SUNDER.seconds} giây.`,
    run(g, p, k) {
      for (const m of around(g, p, SUNDER)) {
        g.combat.expose(m, 'bar_sunder', SUNDER.amp * k, SUNDER.seconds);
        g.debris?.burst(m.x, 1.2, m.z, { kind: 'stone', count: 5, speed: 5, up: 4, color: 0x8a8078 });
        g.particles.emit({ x: m.x, y: 1.2, z: m.z, count: 14, color: 0xffc48a, color2: 0xff5a10, spread: 1, speed: 8, drag: 4, size: 0.12, life: 0.4 });
      }
      g.audio.play('shatter', p);
    },
  },
  {
    id: 'bar_rumble', of: ['arms', 'cry'], name: 'Đất Đáp Lời', color: '#d9b26a',
    desc: `Đá nhọn đội lên dưới chân ${RUMBLE.most} kẻ địch gần nhất, mỗi con ${RUMBLE.mult * 100}% sát thương và bị hất tung.`,
    run(g, p, k) {
      for (const m of around(g, p, RUMBLE)) {
        g.barFx?.crater(m.x, m.z, { radius: 1.5 });
        smite(g, p, m, RUMBLE.mult * k, { launch: RUMBLE.up });
      }
      g.audio.play('slam', p);
    },
  },
  {
    id: 'bar_lust', of: ['fury', 'cry'], name: 'Máu Nóng', color: '#ff7a5a',
    desc: `Hồi ${LUST.heal * 100}% máu tối đa, đánh thường nhanh hơn ${LUST.haste * 100}% và chạy nhanh hơn ${LUST.pace * 100}% trong ${LUST.seconds} giây.`,
    run(g, p, k) {
      g.combat.heal(p, p.maxHp * LUST.heal * k);
      p.buff('bar_lust', LUST.seconds, { name: 'Máu Nóng', color: '#ff7a5a', haste: LUST.haste * k, pace: LUST.pace * k });
      g.particles.emit({ x: p.x, y: 0.4, z: p.z, count: 30, color: 0xff3a1a, color2: 0x3a0404, radius: 0.7, spread: 0.3, dir: [0, 1, 0], speed: 4, drag: 1.4, size: 0.15, life: 0.8 });
      g.audio.play('drain', p);
    },
  },
];
