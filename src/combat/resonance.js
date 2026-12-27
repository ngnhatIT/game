// Cộng Hưởng: tung chiêu một nhánh rồi trong 3 giây tung chiêu nhánh khác thì kích một hiệu ứng theo cặp. Có sẵn từ đầu, không cần học.
import { dist } from '../entities/actor.js';
import { NODES } from '../rpg/tree.js';
import { CLASSES } from '../classes/index.js';
import { PAIRS as BARBARIAN } from '../classes/barbarian/pairs.js';
import { PAIRS as SORCERESS } from '../classes/sorceress/pairs.js';
import { PAIRS as PALADIN } from '../classes/paladin/pairs.js';
import { PAIRS as AMAZON } from '../classes/amazon/pairs.js';
// shared.js cũng gọi ngược về đây: chỉ được dùng các tên này bên trong hàm.
import { BLOOD, SOUL, smite, ward } from './skills/shared.js';

export const WINDOW = 3, RECHARGE = 8;
// Chiêu cho sẵn bấm liên tục nên không tính, kẻo Cộng Hưởng tự nổ mà người chơi không hề ghép.
const MUTE = new Set(Object.values(CLASSES).map((c) => c.free));
const GAIN = 0.02, GAIN_MAX = 20; // mỗi điểm ở nhánh ÍT điểm hơn của cặp

const STAKES = { range: 9, most: 5, mult: 1, heal: 0.01 };
const CLASP = { radius: 4.5, hold: 1, shield: 0.08, seconds: 5, hands: 7 };
const THREAD = { range: 9, most: 8, amp: 0.1, seconds: 4 };

const around = (g, p, range, most) => g.enemies().filter((m) => m.alive && !m.invulnerable && dist(m, p) <= range + m.r).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, most);

const NECROMANCER = [
  {
    id: 'stakes', of: ['bone', 'blood'], name: 'Cọc Huyết', color: '#e8604c',
    desc: `${STAKES.most} kẻ địch gần nhất bị cọc máu đâm xuyên, mỗi con ${STAKES.mult * 100}% sát thương và hồi cho bạn ${STAKES.heal * 100}% máu.`,
    run(g, p, k) {
      for (const m of around(g, p, STAKES.range, STAKES.most)) {
        g.boneFx.stake(m.x, m.z);
        g.decals?.add(m.x, m.z, { kind: 'blood', radius: 1.4, color: 0x5a0606, life: 6, yaw: m.x });
        if (smite(g, p, m, STAKES.mult * k, { color: BLOOD })) g.combat.heal(p, p.maxHp * STAKES.heal);
      }
      g.audio.play('boneCage', p);
    },
  },
  {
    id: 'clasp', of: ['bone', 'summon'], name: 'Vòng Tay Mồ', color: '#8fe0c4',
    desc: `Tay xương trồi quanh bạn, níu chân quái trong 4,5 mét ${CLASP.hold} giây và đắp cho bạn khiên bằng ${CLASP.shield * 100}% máu tối đa.`,
    run(g, p, k) {
      for (let i = 0; i < CLASP.hands; i++) {
        const a = (i / CLASP.hands) * Math.PI * 2;
        g.boneFx.grave(p.x + Math.sin(a) * 2.6, p.z + Math.cos(a) * 2.6, { duration: CLASP.hold });
      }
      for (const m of around(g, p, CLASP.radius)) g.combat.hold(m, CLASP.hold);
      const shield = p.maxHp * CLASP.shield * k;
      ward(g, p, shield, Math.max(shield, p.shield || 0), CLASP.seconds); // không gọt khiên dày hơn đang có
      g.audio.play('raise', p);
    },
  },
  {
    id: 'thread', of: ['blood', 'summon'], name: 'Dây Oan', color: '#d58be0',
    desc: `Dây máu khâu tối đa ${THREAD.most} kẻ địch quanh bạn vào nhau, chúng chịu thêm ${THREAD.amp * 100}% sát thương trong ${THREAD.seconds} giây.`,
    run(g, p, k) {
      let last = p;
      for (const m of around(g, p, THREAD.range, THREAD.most)) {
        g.combat.expose(m, 'thread', THREAD.amp * k, THREAD.seconds);
        g.effects.beam(last, m, { color: 0xc01040, color2: 0x2a0418, duration: 0.8 });
        last = m;
      }
      g.boneFx.curse(p.x, p.z, { radius: 4, color: 0xc01040, duration: 0.9 });
      g.audio.play('curse', p);
    },
  },
];

/** Cặp của từng lớp: {id, of: [nhánh, nhánh], name, color, desc, run(g, p, k)}. */
export const PAIRS_OF = () => ({ necromancer: NECROMANCER, barbarian: BARBARIAN, sorceress: SORCERESS, paladin: PALADIN, amazon: AMAZON }); // hàm: pairs.js cũng có thể import vòng về đây

export const pairOf = (a, b) => Object.values(PAIRS_OF()).flat().find(({ of }) => a !== b && of.includes(a) && of.includes(b)) ?? null;

export const newEcho = () => ({ branch: null, until: 0, ready: 0 });

/** Nhánh đang chờ ghép; null khi hết hạn hoặc Cộng Hưởng còn hồi. */
export const waiting = (echo, now) => (echo?.branch && now < echo.until && now >= echo.ready ? echo.branch : null);

/** Ghi một chiêu vừa tung, trả về cặp vừa kích (hoặc null). Kích xong thì phải ghép lại từ đầu. */
export function note(echo, skill, now) {
  if (MUTE.has(skill)) return null;
  const { branch } = NODES[skill], pair = waiting(echo, now) && pairOf(echo.branch, branch);
  Object.assign(echo, pair ? { branch: null, ready: now + RECHARGE } : { branch, until: now + WINDOW });
  return pair;
}

export const powerOf = (tree, pair) => 1 + GAIN * Math.min(GAIN_MAX, ...pair.of.map((b) => tree?.spent(b) ?? 0));

/** Gọi ở đúng nhịp tung: chiêu bị lướt ngắt giữa chừng không tính. */
export function resonate(g, p) {
  const skill = p.act?.skill;
  if (!skill) return;
  const pair = note((p.echo ??= newEcho()), skill.id, g.time);
  if (!pair) return;
  pair.run(g, p, powerOf(p.tree, pair));
  g.effects.shockwave(p.x, p.z, { radius: 3, color: pair.id === 'clasp' ? SOUL : 0xa01030, duration: 0.45 });
  g.camera.shake(0.2);
  g.ui.toast(`Cộng Hưởng: ${pair.name}`, pair.color);
}

/** `free`: tên chiêu cho sẵn của lớp. */
export const hintOf = (free) => `Tung chiêu của hai nhánh khác nhau trong ${WINDOW} giây, trừ ${free}. Hồi ${RECHARGE} giây, mạnh thêm theo điểm ở nhánh thấp hơn.`;
export const partners = (branch) => Object.keys(Object.values(CLASSES).find((c) => branch in c.branches).branches).filter((b) => b !== branch);
