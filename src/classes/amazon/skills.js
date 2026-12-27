import { growth, numsOf, pct, windUp } from '../../combat/skills/shared.js';

const FREE = { id: 'ama_shot', name: 'Mũi Tên Phép', cost: 12, cooldown: 0.6, nums: (r) => ({ k: growth(r) }),
  cast(g, p) {
    const { k } = numsOf(p, FREE);
    windUp(g, p, ['cast', 0.2, 0.25], { radius: 2, color: 0xc8ff7a, color2: 0x201008 }, () => {
      g.projectiles.fire({ x: p.x, z: p.z, yaw: p.yaw, speed: 20, color: 0x9ad0ff, source: p, mult: 1.6 * k });
    });
  },
  desc: ({ k }) => `Gây ${pct(1.6 * k)} sát thương.` };

export const SKILLS = [FREE];
