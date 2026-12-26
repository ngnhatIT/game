import { RARITIES } from '../loot/items.js';
import { POWERS } from '../loot/powers.js';
import { imprint, mergeGems, reroll, salvage, sell, socket } from './forge.js';
import { MATERIALS } from './materials.js';

/** Các lệnh túi đồ và chế tác cho `game.actions`. `traded(result)`: tính lại chỉ số và vẽ lại túi khi thành công. */
export function gearActions(game, traded) {
  const { player } = game;
  const refuse = (text) => { game.ui.toast(text, '#ff8a6a'); game.audio.play('deny'); };
  const atSmith = () => game.ui.shop.isOpen && game.ui.shop.npc === 'smith';
  const awaySmith = 'Phân giải đồ ở chỗ Thợ Rèn';
  // Làm một việc trên từng món rác; ô túi không dồn lại nên chỉ số vẫn đúng.
  const sweep = (act) => player.inventory.junk.map((i) => act(player, i)).filter((r) => r.ok);
  const melted = (list) => {
    const mats = {};
    for (const r of list) for (const id in r.mats) mats[id] = (mats[id] ?? 0) + r.mats[id];
    for (const id in mats) game.ui.gained(`+${mats[id]} ${MATERIALS[id].name}`, MATERIALS[id].color);
    game.audio.play('upgrade');
    game.ui.inventory.refresh();
  };
  return {
    sell(i) {
      if (!player.inventory.bag[i]) return;
      const r = sell(player, i);
      if (!r.ok) return refuse(r.reason);
      game.audio.play('gold');
      game.ui.toast(`Đã bán ${r.item.name}: +${r.gold} vàng`, RARITIES[r.item.rarity].color);
      game.ui.inventory.refresh();
    },
    sellJunk() {
      const list = sweep(sell);
      if (!list.length) return refuse('Không có đồ rác để bán');
      game.audio.play('gold');
      game.ui.toast(`Đã bán ${list.length} món rác: +${list.reduce((n, r) => n + r.gold, 0)} vàng`, '#dcb75a');
      game.ui.inventory.refresh();
    },
    salvage(i) {
      if (!player.inventory.bag[i]) return;
      if (!atSmith()) return refuse(awaySmith);
      const r = salvage(player, i);
      if (!r.ok) return refuse(r.reason);
      if (r.aspect) game.ui.toast(`Kho Quyền Năng có thêm: ${POWERS.find((p) => p.id === r.aspect).name}`, RARITIES[3].color);
      melted([r]);
    },
    salvageJunk() {
      if (!atSmith()) return refuse(awaySmith);
      const list = sweep(salvage);
      if (!list.length) return refuse('Không có đồ rác để phân giải');
      game.ui.toast(`Đã phân giải ${list.length} món rác`, '#c9a86a');
      melted(list);
    },
    lock(ref) {
      const { bag, equipment } = player.inventory, item = ref.slot ? equipment[ref.slot] : bag[ref.index];
      if (!item) return;
      item.locked = !item.locked;
      game.audio.play('ui');
      game.ui.inventory.refresh();
    },
    sortBag() {
      player.inventory.sort();
      game.audio.play('ui');
      game.ui.inventory.refresh();
    },
    forge: {
      reroll: (slot, key) => traded(reroll(game.rng, player, slot, key)),
      imprint: (slot, id) => traded(imprint(player, slot, id)),
      socket: (slot, at, id) => traded(socket(player, slot, at, id)),
      merge: (id) => traded(mergeGems(player, id)),
    },
  };
}
