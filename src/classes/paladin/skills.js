import { growth, numsOf, pct, windUp } from '../../combat/skills/shared.js';

const FREE = { id: 'pal_smite', name: 'Thánh Kích', cost: 12, cooldown: 0.6, nums: (r) => ({ k: growth(r) }),
  cast(g, p) {
    const { k } = numsOf(p, FREE);
    windUp(g, p, ['attack', 0.2, 0.25], { radius: 2, color: 0xffd070, color2: 0x201008 }, () => {
      g.combat.sweep(p, { type: 'cone', x: p.x, z: p.z, yaw: p.yaw, radius: 3.4, arc: 2 }, 1.8 * k, { knock: 0.5 });
    });
  },
  desc: ({ k }) => `Gây ${pct(1.8 * k)} sát thương.` };

export const SKILLS = [FREE];
