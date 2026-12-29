import { el, flag, put } from './dom.js';

const VETERAN = 5; // bản lưu từ cấp này thì không cần dạy
const PATIENCE = 25; // giây; không làm theo thì thôi, không treo mãi
const skilled = (p) => p.skills.some((s) => s?.cd > 0);
const worn = (p) => Object.values(p.inventory.equipment).map((i) => i?.id ?? '').join();
const better = ({ inventory: { bag, equipment } }, by = 0) => bag.some((i) => i && i.rarity >= (equipment[i.slot]?.rarity ?? -1) + by);

// `when`: đúng lúc để nhắc. `done(p, at, game)`: đã làm, so với mốc `at` = `mark(p)`.
export const HINTS = [
  { id: 'move', when: () => true, mark: (p) => ({ x: p.x, z: p.z }), done: (p, at) => Math.hypot(p.x - at.x, p.z - at.z) > 1.5,
    text: (wasd) => (wasd ? 'Giữ W A S D để đi' : 'Bấm chuột trái xuống đất để đi') },
  { id: 'attack', when: (p, danger) => danger, done: (p) => p.act?.state === 'attack', text: (wasd) => (wasd ? 'Giữ chuột trái để đánh về phía con trỏ' : 'Bấm chuột trái vào quái để đánh, giữ để đánh liên tục') },
  { id: 'skill', when: (p, danger) => danger && p.skills.some((s) => s && s.cost <= p.energy), done: skilled, text: (wasd) => `Bấm ${wasd ? '1' : 'Q'} để tung chiêu về phía con trỏ` },
  { id: 'dash', when: (p, danger, g) => danger && g.time - (p.lastHit ?? -9) < 3, done: (p) => p.dash.time > 0, text: () => 'Bấm Space để lướt khỏi vòng đỏ' },
  { id: 'point', when: (p, danger) => !danger && p.tree.points > 0, mark: (p) => p.tree.points, done: (p, at) => p.tree.points < at, text: () => 'Có điểm kỹ năng: bấm K để cộng' },
  { id: 'guide', when: (p, danger, g) => !danger && Boolean(g.guide?.stop) && (g.story?.met || g.quests.active.length > 0), done: (p, at, g) => Boolean(g.guide?.on), text: () => 'Bấm V, hoặc bấm tên việc ở mép phải, để tự đi tới nơi' },
  { id: 'leave', when: (p, danger, g) => g.zones?.inTown && p.level < 3 && !p.tree.points, done: (p, at, g) => g.zones?.inTown === false, text: () => 'Nhận việc ở người có dấu !, rồi vào cổng xanh lục ra săn quái (M: bản đồ)' },
  { id: 'gear', when: (p, danger) => !danger && better(p), mark: worn, done: (p, at) => worn(p) !== at, text: () => 'Túi có đồ mới: bấm I rồi bấm vào món đồ để mặc' },
];

/** Nhắc phím cho người mới; mỗi lời một lần đời, nhớ trong cài đặt. */
export class Hints {
  constructor(settings, root) {
    this.settings = settings;
    this.node = root && el('div', 'hint', root);
    this.node?.setAttribute('role', 'status');
    this.now = null;
    this.marks = new Map();
  }

  learn(ids) { this.settings.set('seen', [...new Set([...this.settings.seen, ...ids])]); }

  /** Có bản lưu cấp cao thì coi như đã biết hết. */
  welcome(saved) { if (saved?.level >= VETERAN) this.learn(HINTS.map((h) => h.id)); }

  // Đã làm chưa. Mốc điểm kỹ năng và đồ mặc đi theo từng khung hình: lên cấp thêm điểm không được che mất việc vừa cộng.
  met(h, game) {
    const p = game.player;
    if (!this.marks.has(h)) this.marks.set(h, h.mark?.(p));
    const met = h.done(p, this.marks.get(h), game);
    if (!met && h.mark && h.id !== 'move') this.marks.set(h, h.mark(p));
    return met;
  }

  update(dt, game) {
    const { seen } = this.settings, p = game.player;
    if (this.now) {
      if ((this.left -= dt) <= 0 || this.met(this.now, game)) this.now = null;
    } else if (seen.length < HINTS.length && p.alive) {
      const danger = game.enemyList.some((m) => m.alive && Math.hypot(m.x - p.x, m.z - p.z) < 12);
      for (const h of HINTS) {
        if (seen.includes(h.id)) continue;
        if (this.met(h, game)) { this.learn([h.id]); break; } // tự làm được trước khi kịp nhắc thì khỏi nhắc
        if (this.now || !h.when(p, danger, game)) continue;
        this.now = h;
        this.left = PATIENCE;
      }
      if (this.now) this.learn([this.now.id]);
    }
    if (!this.node) return;
    if (this.now) put(this.node, this.now.text(game.controlMode === 'wasd'));
    flag(this.node, 'on', Boolean(this.now));
  }
}

const BY_TYPE = {
  ghoul: 'Xác Sống yếu nhưng đông. Đừng để bị vây: lướt ra rồi dùng chiêu diện rộng.',
  cultist: 'Tà Giáo Đồ đánh từ xa. Áp sát hạ chúng trước, hoặc nấp sau tường.',
  knight: 'Hiệp Sĩ vung đòn chậm và mạnh. Thấy vùng đỏ thì lướt ra, đòn xong hãy đánh trả.',
  archer: 'Xạ Thủ Xương bắn theo vạch đỏ. Bước ngang khỏi vạch rồi áp sát, bắt nó phải lùi thay vì bắn.',
  hound: 'Chó Săn Xương vòng ra sau lưng rồi lao thẳng. Quay lưng vào tường, thấy dải đỏ thì né sang bên.',
  drowned: 'Kẻ Chết Đuối ném mỏ neo theo đường thẳng. Bước ngang khỏi vạch, nó hụt tay là hở sườn.',
  salter: 'Xác Muối chết để lại vũng muối làm chậm. Đòn nặng làm nó vỡ nhanh, rồi đừng đứng trên xác nó.',
  siren: 'Sóng hát của San Hô Hát lan thành vòng. Lướt xuyên qua vành sóng, đừng lùi theo nó.',
  brute: 'Đồ Tể giơ dao rất lâu. Ra khỏi vòng đỏ cho nó đập trượt, rồi dồn đòn khi vòng xanh hiện dưới chân nó.',
  wraith: 'Oan Hồn đang mờ thì không trúng đòn. Đợi nó hiện hình rồi giết trước, vì nó hồi máu cho cả bầy.',
  revenant: 'Lữ Khách Chết Cóng xoay người rất chậm. Vòng ra sau lưng, làm nó choáng, hoặc đánh vỡ khiên băng rồi dồn đòn.',
  shard: 'Mảnh Khóc chết thì vỡ ra vòng băng. Giết từ xa, hoặc hạ xong thì bước lùi ngay.',
};

/** Gục vì ai, và một điều làm được ngay lần sau; điều cụ thể nhất được chọn trước. */
export function deathReport({ player: p }, foe) {
  const cause = foe?.name ? `${foe.name}${foe.boss ? '' : foe.elite ? ' (tinh anh)' : ''} đã hạ bạn.` : 'Bạn đã cạn máu.';
  const tip = p.potions > 0 && p.potion.cd <= 0 ? `Bạn còn ${p.potions} bình máu chưa uống. Bấm G khi máu xuống dưới một nửa.`
    : p.tree.points > 0 ? `Bạn còn ${p.tree.points} điểm kỹ năng chưa cộng. Bấm K để dùng.`
      : better(p, 1) ? 'Trong túi có món có thể tốt hơn đồ đang mặc. Bấm I để so.'
        : foe?.boss ? 'Boss đánh theo nhịp: né vùng đỏ, đợi nó đứng lại rồi dồn sát thương.'
          : BY_TYPE[foe?.type] ?? (p.potions ? 'Thấy vùng đỏ thì lướt ra trước, đánh trả sau.' : 'Bạn đã hết bình máu. Thương Nhân trong thành có bán.');
  return { cause, tip };
}
