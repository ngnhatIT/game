import { fromSteps, generateItem, itemPower, mainStat, SLOTS, toSteps } from '../loot/items.js';

export const POTION_MAX = 5, PLUS_MAX = 10, PITY_MAX = 15;
const LEGEND_CHANCE = 0.05, PLUS_GAIN = 0.08;
const GAMBLE_COST = { weapon: 260, offhand: 240, helm: 230, armor: 240, gloves: 220, boots: 220, amulet: 240, ring: 220 };
const SHELF = { smith: ['weapon', 'offhand', 'helm', 'armor', 'gloves', 'boots'], merchant: ['amulet', 'ring'] };
const fail = (reason) => ({ ok: false, reason });

// Giá canh theo thu nhập đo được ở drops.js: khoảng 3.300 vàng một lượt hầm 1, tính cả bán đồ.
export class Shop {
  constructor(rng) {
    this.rng = rng;
    this.stock = { smith: [], merchant: [] };
    this.pity = 0; // số lần liền ở Bà Đồng chưa ra Huyền Thoại
    this.depth = 1;
    this.POTION_MAX = POTION_MAX;
    this.PITY_MAX = PITY_MAX;
  }

  restock(depth) {
    const { rng } = this;
    this.depth = depth;
    for (const npc in SHELF) {
      const rarities = npc === 'smith' ? [rng.int(0, 1), 2] : [0, 1, 2];
      this.stock[npc] = SHELF[npc].flatMap((slot) => rarities.map((r) =>
        generateItem(rng, itemPower(depth), 0, { slot, rarity: Math.min(2, r + rng.chance(0.2)) })));
    }
  }

  price(item) {
    return Math.ceil((item.value * 4 * (this.favor ?? 1) * (this.dear ?? 1)) / 5) * 5; // `favor`: phần bớt sau khi giấu kín chuyện, xem streets.js; `dear`: phố nam đói thì giá lên, xem rpg/deeds.js
  }

  buy(player, npcId, index) {
    const list = this.stock[npcId], item = list?.[index];
    if (!item) return fail('Món này không còn trên quầy');
    const cost = this.price(item);
    if (player.gold < cost) return fail(`Còn thiếu ${cost - player.gold} vàng`);
    if (!player.inventory.add(item)) return fail('Túi đồ đã đầy, hãy bán bớt');
    player.gold -= cost;
    list.splice(index, 1);
    return { ok: true, item };
  }

  upgradeCost(item) {
    return Math.round((40 + (item.base?.value ?? item.value) * 0.35) * (item.plus + 1));
  }

  // Sửa thẳng item.stats để túi đồ và chỉ số luôn khớp; bên gọi tự refreshStats.
  upgrade(player, slot) {
    const item = player.inventory.equipment[slot];
    if (!item) return fail(`Chưa mặc món nào ở ô ${SLOTS[slot] ?? 'này'}`);
    if (item.plus >= PLUS_MAX) return fail(`${item.name} đã đạt cấp tối đa +${PLUS_MAX}`);
    const cost = this.upgradeCost(item);
    if (player.gold < cost) return fail(`Còn thiếu ${cost - player.gold} vàng`);

    const key = mainStat(slot), { stats } = item;
    item.base ??= { main: stats[key], value: item.value };
    player.gold -= cost;
    item.plus++;
    // Món yếu bị làm tròn mất phần tăng, nên mỗi cấp cộng ít nhất một đơn vị hiển thị.
    const steps = Math.max(toSteps(key, stats[key]) + 1, toSteps(key, item.base.main * (1 + PLUS_GAIN * item.plus)));
    stats[key] = fromSteps(key, steps);
    item.value += Math.floor(cost * 0.3); // thay món đã nâng thì gỡ lại được một phần, không bao giờ lãi
    return { ok: true, item };
  }

  gambleCost(slot, depth = this.depth) {
    return Math.round((GAMBLE_COST[slot] * (1 + (depth - 1) * 0.25)) / 5) * 5;
  }

  gamble(player, slot, depth = this.depth) {
    if (!Object.hasOwn(SLOTS, slot)) return fail('Bà Đồng không nhận ô đồ này');
    const cost = this.gambleCost(slot, depth), { rng } = this;
    if (player.gold < cost) return fail(`Còn thiếu ${cost - player.gold} vàng`);
    if (!player.inventory.bag.includes(null)) return fail('Túi đồ đã đầy, hãy bán bớt');
    const legend = this.pity >= PITY_MAX || rng.chance(LEGEND_CHANCE);
    const item = generateItem(rng, itemPower(depth), 0, { slot, rarity: legend ? 3 : rng.chance(0.28) ? 2 : 1 });
    this.pity = legend ? 0 : this.pity + 1;
    player.gold -= cost;
    player.inventory.add(item);
    return { ok: true, item };
  }

  get potionCost() {
    return Math.round((40 + 10 * this.depth) * (this.dear ?? 1));
  }

  buyPotion(player) {
    return this.buyFlask(player, 'potions', 'bình máu');
  }

  buyEnergyPotion(player) {
    return this.buyFlask(player, 'energyPotions', 'bình năng lượng');
  }

  /** Sức chứa mỗi loại bình, tính cả phúc phần vĩnh viễn. */
  potionMax(player) { return POTION_MAX + (player.gifts?.potions ?? 0); }

  // Hai loại bình cùng giá, cùng hạn mức, đếm riêng ở `player[key]`.
  buyFlask(player, key, name) {
    const most = this.potionMax(player);
    if ((player[key] ?? 0) >= most) return fail(`Chỉ mang được ${most} ${name}`);
    if (player.gold < this.potionCost) return fail(`Còn thiếu ${this.potionCost - player.gold} vàng`);
    player.gold -= this.potionCost;
    player[key] = (player[key] ?? 0) + 1;
    return { ok: true };
  }
}
