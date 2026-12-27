import { GEMS } from '../loot/gems.js';
import { OUTFITS } from '../loot/outfits.js';
import { SETS } from './sets.js';
import { CLASSES, hero } from '../classes/index.js';

const BURST = { kills: 12, seconds: 4 }, GRIM = 0.25;
const looks = (g) => g.player.wardrobe?.owned.size ?? 0;
const worn = (g) => Object.values(g.player.inventory.equipment).filter(Boolean);
const beaten = (g) => g.zones.depth > 1 || !g.boss.alive; // hạ Malgrath mới sang được vòng 2
const most = (list) => list.reduce((a, b) => Math.max(a, b), 0);
const gemLevel = ({ player: p }) => most([...worn({ player: p }).flatMap((i) => i.sockets ?? []), ...Object.keys(p.mats).filter((id) => p.mats[id] > 0)].map((id) => GEMS[id]?.level ?? 0));

export const SPANS = { short: 'Ngắn', mid: 'Vừa', long: 'Dài' };
// `have`: tên một bộ đếm, hoặc hàm đọc thẳng trạng thái game (thiếu trường thì ra 0).
export const FEATS = [
  { id: 'blood', span: 'short', name: 'Vết Máu Đầu Tiên', text: 'Hạ 100 quái', goal: 100, have: 'kills', reward: { gold: 200 } },
  { id: 'crown', span: 'short', name: 'Kẻ Săn Vương Miện', text: 'Hạ 10 tinh anh', goal: 10, have: 'elites', reward: { mats: { steel: 6 } } },
  { id: 'storm', span: 'short', name: 'Một Nhát, Mười Hai Mạng', text: `Hạ ${BURST.kills} quái trong ${BURST.seconds} giây`, goal: BURST.kills, have: 'burst', reward: { mats: { bone: 12 } } },
  { id: 'master', span: 'short', name: 'Thuộc Lòng', text: 'Đưa một chiêu lên bậc 5', goal: 5, have: (g) => most(Object.values(g.player.tree.ranks)), reward: { gold: 250 } },
  { id: 'clad', span: 'short', name: 'Đủ Giáp Trụ', text: 'Mặc đồ ở cả 8 ô', goal: 8, have: (g) => worn(g).length, reward: { mats: { ruby1: 1 } } },
  { id: 'jewel', span: 'short', name: 'Mắt Đá', text: 'Khảm một viên ngọc vào đồ đang mặc', goal: 1, have: (g) => worn(g).flatMap((i) => i.sockets ?? []).filter(Boolean).length, reward: { mats: { emerald1: 1 } } },
  { id: 'errand', span: 'short', name: 'Người Đáng Tin', text: 'Trả 3 nhiệm vụ', goal: 3, have: 'deeds', reward: { mats: { cloth: 10 } } },
  { id: 'malgrath', span: 'short', name: 'Hầm Mộ Đã Lặng', text: 'Hạ Malgrath', goal: 1, have: (g) => Number(beaten(g)), reward: { mats: { soul: 2 }, title: 'Kẻ Hạ Malgrath' } },

  { id: 'thousand', span: 'mid', name: 'Nghìn Nấm Mồ', text: 'Hạ 1.000 quái', goal: 1000, have: 'kills', reward: { gold: 900 } },
  { id: 'hunter', span: 'mid', name: 'Bộ Sưu Tập Đầu Lâu', text: 'Hạ 100 tinh anh', goal: 100, have: 'elites', reward: { mats: { soul: 4 }, title: 'Thợ Săn Tinh Anh' } },
  { id: 'grim', span: 'mid', name: 'Bên Miệng Huyệt', text: `Hạ 40 quái khi máu dưới ${GRIM * 100}%`, goal: 40, have: 'grim', reward: { mats: { onyx1: 2 }, title: 'Kẻ Bên Miệng Huyệt' } },
  { id: 'streak', span: 'mid', name: 'Không Ngừng Tay', text: 'Chuỗi hạ gục 50', goal: 50, have: (g) => g.player.streak?.count ?? 0, reward: { mats: { topaz1: 2 } } },
  { id: 'set', span: 'mid', name: 'Trọn Bộ', text: 'Mặc 4 món cùng một bộ', goal: 4, have: (g) => most(Object.keys(SETS).map((id) => g.player.sets?.[id] ?? 0)), reward: { mats: { soul: 3 } } },
  { id: 'codex', span: 'mid', name: 'Kho Lời Nguyền', text: 'Cất 6 quyền năng vào Kho', goal: 6, have: (g) => g.player.aspects.length, reward: { gold: 1200 } },
  { id: 'rift1', span: 'mid', name: 'Bước Qua Vết Nứt', text: 'Khép một Khe Nứt kịp giờ', goal: 1, have: (g) => g.rift?.best ?? 0, reward: { mats: { sapphire2: 1 } } },
  { id: 'rift5', span: 'mid', name: 'Quen Với Hư Vô', text: 'Khép Khe Nứt bậc 5 kịp giờ', goal: 5, have: (g) => g.rift?.best ?? 0, reward: { mats: { soul: 5 }, title: 'Lữ Khách Hư Vô' } },
  { id: 'looks4', span: 'mid', name: 'Áo Mới Cho Người Cũ', text: 'Mở 4 bộ trang phục', goal: 4, have: looks, reward: { mats: { cloth: 14 } } },

  { id: 'reaper', span: 'long', name: 'Mùa Gặt', text: 'Hạ 10.000 quái', goal: 10000, have: 'kills', reward: { gold: 5000, title: 'Người Gặt' } },
  { id: 'peak', span: 'long', name: 'Đỉnh Cao', text: 'Đạt cấp 30', goal: 30, have: (g) => g.player.level, reward: { mats: { ruby2: 1, onyx2: 1 }, get title() { return CLASSES[hero.id].peak; } } },
  { id: 'essence', span: 'long', name: 'Vượt Lên Xác Phàm', text: 'Nhận 50 điểm Tinh Hoa', goal: 50, have: (g) => g.player.paragon?.level ?? 0, reward: { mats: { emerald3: 1 }, title: 'Tinh Hoa Bất Tử' } },
  { id: 'bosses', span: 'long', name: 'Ba Ngai Vàng', text: 'Hạ 3 loại boss khác nhau', goal: 3, have: (g, n) => Object.keys(n).filter((k) => k.startsWith('boss:')).length, reward: { mats: { soul: 8 }, title: 'Kẻ Diệt Chúa Tể' } },
  { id: 'thrones', span: 'long', name: 'Bốn Ngai Đổ', text: 'Hạ đủ 4 loại boss, kể cả Nữ Tu Viện Trưởng', goal: 4, have: (g, n) => Object.keys(n).filter((k) => k.startsWith('boss:')).length, reward: { mats: { soul: 12, sapphire2: 1 }, title: 'Kẻ Lật Ngai' } },
  { id: 'flawless', span: 'long', name: 'Không Tì Vết', text: 'Ghép được một viên ngọc Hoàn Mỹ', goal: 1, have: (g) => Number(gemLevel(g) >= 3), reward: { mats: { topaz2: 2 } } },
  { id: 'mythic', span: 'long', name: 'Chạm Vào Thần Thoại', text: 'Mặc một món Thần Thoại', goal: 1, have: (g) => worn(g).filter((i) => i.rarity >= 4).length, reward: { gold: 4000, title: 'Kẻ Mang Thần Thoại' } },
  { id: 'rift15', span: 'long', name: 'Đáy Của Hư Vô', text: 'Khép Khe Nứt bậc 15 kịp giờ', goal: 15, have: (g) => g.rift?.best ?? 0, reward: { mats: { sapphire3: 1, soul: 10 }, title: 'Chúa Tể Khe Nứt' } },
  { id: 'haste', span: 'long', name: 'Nhanh Hơn Bóng Tối', text: 'Khép 10 Khe Nứt khi còn hơn 4 phút', goal: 10, have: (g) => g.rift?.swift ?? 0, reward: { gold: 3000, title: 'Tia Chớp Đen' } },
  { id: 'looksAll', span: 'long', name: 'Mười Lớp Da', text: `Mở đủ ${Object.keys(OUTFITS).length} bộ trang phục`, goal: Object.keys(OUTFITS).length, have: looks, reward: { mats: { soul: 6 }, title: 'Kẻ Mười Mặt' } },
];

/** Sổ Thử Thách. Bộ đếm nhận từ `game.onKill` và lúc trả nhiệm vụ, còn lại tự đọc trạng thái mỗi giây. */
export class Feats {
  constructor(game) {
    this.game = game;
    this.n = {};
    this.done = new Set(); // đã đạt; chỉ số chuỗi hay đồ mặc có tụt xuống cũng không mất
    this.paid = new Set();
    this.title = '';
    this.recent = [];
    this.acc = 0;
  }

  bump(key, by = 1) { this.n[key] = (this.n[key] ?? 0) + by; }

  kill(m) {
    const { time, player: p } = this.game;
    this.bump('kills');
    if (m.elite) this.bump('elites');
    if (m.boss) {
      const id = m.id ?? m.type ?? m.name;
      this.bump(`boss:${id}`);
      if (this.game.rift?.inside) this.bump(`rift:${id}`); // phần cốt truyện trừ ra; không mang đầu `boss:` kẻo thử thách đếm thành loại boss mới
    }
    if (p.hp < p.maxHp * GRIM) this.bump('grim');
    this.recent = [...this.recent.filter((t) => t > time - BURST.seconds), time].slice(-BURST.kills);
    this.n.burst = Math.max(this.n.burst ?? 0, this.recent.length);
  }

  have(f) { return Math.min(f.goal, this.done.has(f.id) ? f.goal : typeof f.have === 'string' ? this.n[f.have] ?? 0 : f.have(this.game, this.n)); }
  get ready() { return this.done.size - this.paid.size; }

  update(dt) {
    if ((this.acc += dt) < 1) return;
    this.acc = 0;
    const fresh = FEATS.filter((f) => !this.done.has(f.id) && this.have(f) >= f.goal);
    if (!fresh.length) return;
    for (const f of fresh) this.done.add(f.id);
    // Bản lưu cũ đạt sẵn nhiều thứ một lúc: gộp thành một lời báo.
    this.game.ui.feat('deed', fresh.length > 1 ? `${fresh.length} thử thách đã đạt` : fresh[0].name, 'Nhận thưởng trong Sổ Thử Thách (B)');
    this.game.audio.play('reveal');
  }

  claim(id) {
    const f = FEATS.find((x) => x.id === id), { player: p } = this.game;
    if (!f || !this.done.has(id) || this.paid.has(id)) return { ok: false, reason: 'Chưa nhận được phần thưởng này' };
    this.paid.add(id);
    const { gold = 0, mats = {}, title } = f.reward;
    p.gold += gold;
    for (const m in mats) p.mats[m] = (p.mats[m] ?? 0) + mats[m];
    if (title && !this.title) this.title = title;
    return { ok: true, feat: f };
  }

  /** Đeo hoặc gỡ danh hiệu đã nhận. */
  wear(id) {
    const title = FEATS.find((f) => f.id === id)?.reward.title;
    if (!title || !this.paid.has(id)) return;
    this.title = this.title === title ? '' : title;
  }

  save() { return { n: this.n, done: [...this.done], paid: [...this.paid], title: this.title }; }

  load({ n = {}, done = [], paid = [], title = '' } = {}) {
    const known = (list) => new Set(list.filter((id) => FEATS.some((f) => f.id === id)));
    Object.assign(this, { n, done: known(done), paid: known(paid), title, recent: [] });
  }
}
