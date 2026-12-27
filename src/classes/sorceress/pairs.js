// Ba hiệu ứng Cộng Hưởng của lớp, cùng khuôn với PAIRS trong combat/resonance.js.
import { dist } from '../../entities/actor.js';
import { FIRE } from '../../combat/skills/shared.js';
import { burn, chill } from './skills.js';

const STEAM = { radius: 5.5, mult: 1.6 }, FORK = { range: 10, most: 5, mult: 1.1 }, HUSH = { radius: 6.5, amp: 0.12, seconds: 4 };

const around = (g, p, range, most = 40) => g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, p) <= range + m.r).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, most);

export const PAIRS = [
  {
    id: 'sor_steam', of: ['fire', 'ice'], name: 'Sốc Nhiệt', color: '#d8e6ea',
    desc: `Hơi nước nổ tung quanh bạn, gây ${STEAM.mult * 100}% sát thương trong ${String(STEAM.radius).replace('.', ',')} mét, đẩy lùi, vừa đốt cháy vừa làm chậm.`,
    run(g, p, k) {
      g.sorFx?.steam(p.x, p.z, { radius: STEAM.radius });
      for (const m of around(g, p, STEAM.radius)) {
        g.combat.expose(m, 'burn', 0, 4);
        chill(g, p, m, STEAM.mult * k, { knock: 1.8, launch: 4 });
      }
      g.audio.play('mist', p);
      g.audio.play('explosion', { x: p.x, z: p.z, volume: 0.5 });
    },
  },
  {
    id: 'sor_firebolt', of: ['fire', 'storm'], name: 'Thiên Hỏa', color: '#ffb45a',
    desc: `Sét cháy giáng xuống ${FORK.most} kẻ địch gần nhất, mỗi con ${Math.round(FORK.mult * 100)}% sát thương và bén lửa.`,
    run(g, p, k) {
      for (const m of around(g, p, FORK.range, FORK.most)) {
        g.sorFx?.sky(m.x, m.z, { radius: 1.4, color: FIRE });
        burn(g, p, m, FORK.mult * k, { launch: 4 });
      }
      g.audio.play('lightning', p);
    },
  },
  {
    id: 'sor_superconduct', of: ['ice', 'storm'], name: 'Siêu Dẫn', color: '#a8c4ff',
    desc: `Hơi lạnh dẫn điện đóng băng mọi kẻ địch trong ${String(HUSH.radius).replace('.', ',')} mét, và chúng chịu thêm ${HUSH.amp * 100}% sát thương trong ${HUSH.seconds} giây.`,
    run(g, p, k) {
      g.sorFx?.nova(p.x, p.z, { radius: HUSH.radius, duration: 0.25 });
      g.sorFx?.field({ x: p.x, z: p.z }, { radius: HUSH.radius, duration: 0.6 });
      for (const m of around(g, p, HUSH.radius)) {
        g.combat.expose(m, 'superconduct', HUSH.amp * k, HUSH.seconds);
        chill(g, p, m, 0.4 * k, { hard: true });
      }
      g.audio.play('shatter', p);
    },
  },
];
