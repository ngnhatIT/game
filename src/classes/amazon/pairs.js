// Ba hiệu ứng Cộng Hưởng của lớp, cùng khuôn với PAIRS trong combat/resonance.js.
import { later } from '../../combat/skills/shared.js';
import { LEAF, VOLT, JADE, around, shock, thunderclap } from './skills.js';

const FALL = { range: 11, most: 5, mult: 1.1 }, WAKE = { range: 5, mult: 0.8 }, EYE = { range: 12, most: 8, amp: 0.12, crit: 0.15, seconds: 4 };

export const PAIRS = [
  {
    id: 'ama_skyfall', of: ['bow', 'javelin'], name: 'Tên Sấm', color: '#f0e06a',
    desc: `Tên mang sét rơi xuống ${FALL.most} kẻ địch gần nhất, mỗi con chịu ${Math.round(FALL.mult * 100)}% sát thương và bị Nhiễm Điện.`,
    run(g, p, k) {
      around(g, p, FALL.range, FALL.most).forEach((m, i) => {
        g.huntFx?.drop(m.x, m.z, { color: VOLT, size: 1.4, len: 7, lean: 0.1, delay: i * 0.06 });
        later(g, p, 0.33 + i * 0.06, () => {
          if (!m.alive) return;
          g.huntFx?.arc(m.x + 0.6, 10, m.z, m.x, 0, m.z, { width: 0.8, life: 0.25 });
          thunderclap(g, m.x, m.z, 1.4);
          shock(g, p, m, FALL.mult * k);
        });
      });
    },
  },
  {
    id: 'ama_flash', of: ['javelin', 'instinct'], name: 'Bóng Chớp', color: '#a8f0d0',
    desc: `Hồi ngay một lượt lướt; quái trong ${WAKE.range} mét bị sét giật, chịu ${WAKE.mult * 100}% sát thương.`,
    run(g, p, k) {
      if (p.dash) p.dash.charges = Math.min(p.dash.max, p.dash.charges + 1);
      g.effects.shockwave(p.x, p.z, { radius: WAKE.range, color: JADE, duration: 0.4 });
      g.audio.play('dash', p);
      for (const m of around(g, p, WAKE.range, 10)) shock(g, p, m, WAKE.mult * k, { x: p.x, z: p.z, y: 1.4 });
    },
  },
  {
    id: 'ama_sight', of: ['bow', 'instinct'], name: 'Mắt Rừng', color: '#b8f090',
    desc: `Trong ${EYE.seconds} giây bạn có thêm ${EYE.crit * 100}% tỷ lệ chí mạng, và ${EYE.most} kẻ địch gần nhất chịu thêm ${EYE.amp * 100}% sát thương.`,
    run(g, p, k) {
      p.buff('ama_sight', EYE.seconds, { name: 'Mắt Rừng', color: '#b8f090', crit: EYE.crit });
      const flow = g.combat.during(EYE.seconds, () => {});
      around(g, p, EYE.range, EYE.most).forEach((m, i) => {
        g.combat.expose(m, 'eye', EYE.amp * k, EYE.seconds);
        if (i < 3) g.huntFx?.ring(m, { radius: m.r + 0.6, color: LEAF, duration: EYE.seconds, flow });
      });
      g.audio.play('curse', p);
    },
  },
];
