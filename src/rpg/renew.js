import { isPrecious } from '../loot/drops.js';
import { CRYPTS } from '../world/regions.js';

/** Malgrath đã ngã thì lần xuống hầm tới là hầm mới; `open` sinh hầm đó. */
export function renewDungeon(game, open) {
  const { boss, zones, story, player: p, rift, ui } = game;
  if (boss.alive) return;
  if (zones.treasureLeft) {
    // Chỉ chương còn phải hạ Malgrath mới được mở hầm đè lên đồ hiếm, không thì kẹt truyện.
    const aim = story.chapter?.aim;
    if (aim?.region !== 'crypt3' || story.have >= aim.goal) return ui.toast('Còn đồ hiếm dưới đất. Nhặt hết thì lần sau mới mở hầm mới.', '#ffd84a');
    const before = rift.left.length;
    for (const id of CRYPTS) {
      for (const d of zones.records[id]?.drops.active ?? []) {
        if (d.gold) p.gold += d.gold;
        else if (d.mat?.quest) game.onRelic(d.mat.quest);
        else if (d.mat) p.mats[d.mat.id] += d.mat.n;
        else if (isPrecious(d)) rift.left.push(d.item);
      }
    }
    ui.toast(`Gửi ${rift.left.length - before} món hiếm còn dưới hầm ở Vết Nứt trong thành`, '#ffd84a');
  }
  open(); // xóa sàn ba tầng
  ui.toast(`Vòng ${zones.depth}: mọi vùng khó thêm một bậc`, '#ffd84a');
}
