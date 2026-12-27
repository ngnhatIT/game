// Ba hiệu ứng Cộng Hưởng của lớp, cùng khuôn với PAIRS trong combat/resonance.js.
import { dist } from '../../entities/actor.js';
import { bless, pillar } from './skills.js';

const LANCE = { most: 5, range: 10, mult: 1 }, CLASH = { radius: 5, shield: 0.08, hold: 0.8 }, HYMN = { range: 9, heal: 0.06, weak: 0.2, seconds: 4 };
const foes = (g, p, r) => g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, p) <= r + m.r);

export const PAIRS = [
  {
    id: 'skylance', of: ['zeal', 'wrath'], name: 'Lôi Kiếm', color: '#ffb84a',
    desc: `Cột sáng giáng xuống ${LANCE.most} kẻ địch gần nhất, mỗi con ${LANCE.mult * 100}% sát thương.`,
    run(g, p, k) {
      for (const m of foes(g, p, LANCE.range).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, LANCE.most)) pillar(g, p, m.x, m.z, 1, LANCE.mult * k, { volume: 0.25 });
    },
  },
  {
    id: 'bulwark', of: ['zeal', 'ward'], name: 'Tường Đồng', color: '#ffe0a0',
    desc: `Hất lùi quái trong ${CLASH.radius} mét, giữ chân chúng 0,8 giây và đắp cho bạn lá chắn bằng ${CLASH.shield * 100}% máu tối đa.`,
    run(g, p, k) {
      for (const m of foes(g, p, CLASH.radius)) {
        const d = dist(m, p) || 1;
        if (!m.heavy) m.shove?.(((m.x - p.x) / d) * 1.5, ((m.z - p.z) / d) * 1.5);
        g.combat.hold(m, CLASH.hold);
      }
      const amount = p.maxHp * CLASH.shield * k;
      bless(g, p, amount, Math.max(amount, p.shield || 0), 5);
      g.audio.play('slam', p);
    },
  },
  {
    id: 'hymn', of: ['wrath', 'ward'], name: 'Thánh Ca', color: '#a8ccff',
    desc: `Bạn và đồng đội trong ${HYMN.range} mét hồi ${HYMN.heal * 100}% máu; quái trong vòng đánh yếu đi ${HYMN.weak * 100}% trong ${HYMN.seconds} giây.`,
    run(g, p, k) {
      for (const h of g.heroes) if (h.alive && dist(h, p) <= HYMN.range) g.combat.heal(h, h.maxHp * HYMN.heal * k);
      for (const m of foes(g, p, HYMN.range)) g.combat.weaken(m, HYMN.weak, HYMN.seconds);
      g.holyFx?.pulse(p.x, p.z, { radius: HYMN.range, color: 0x6aa0ff });
      g.audio.play('toll', p);
    },
  },
];
