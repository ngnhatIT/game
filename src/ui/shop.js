import './shop.css';
import { GEMS } from '../loot/gems.js';
import { itemPower, itemStats, mainStat, potentialOf, RARITIES, rerollable, SLOTS, STAT_LABELS, formatStat } from '../loot/items.js';
import { POWERS } from '../loot/powers.js';
import { IMPRINT_RARITY, imprintCost, rerollCost, WORK } from '../rpg/forge.js';
import { MATERIALS } from '../rpg/materials.js';
import { craftRange, RECIPES, SETS } from '../rpg/sets.js';
import { compareStats, el, flag, fullName, itemColor, lackOf, num, panelKey, previewUpgrade, put, rebuild, shortBy } from './dom.js';
import { ICONS } from './icons.js';
import { paintItem, paintMat } from './itemArt.js';
import { gemEffect, gemNote, powerNote, setNote, statTable } from './inventory.js';
import { questCard } from './quests.js';

const KEEPERS = {
  smith: { title: 'Thợ Rèn', line: 'Thép tốt không cứu được kẻ chậm tay. Nhưng nó giúp.' },
  merchant: { title: 'Thương Nhân', line: 'Chủ cũ của mấy chiếc nhẫn này không quay lại đòi đâu.' },
  seer: { title: 'Bà Đồng', line: 'Bài không nói dối. Chỉ có người lật bài là hay tự dối mình.' },
};
const TABS = { goods: 'Cửa hàng', errands: 'Nhiệm vụ', craft: 'Chế đồ', bench: 'Khắc và khảm' };
const SMITH_ONLY = ['craft', 'bench'];
const LEAVE_DISTANCE = 3.2, SUSPENSE = 1150;
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const icon = (cls, parent, name) => { const n = el('span', cls, parent); n.innerHTML = ICONS[name]; return n; };
const ware = (cls, parent, item) => paintItem(el('span', cls, parent), item, item.slot);
const tint = (n, item) => n.style.setProperty('--r', itemColor(item));

// Dãy khấc dùng chung cho cấp rèn, hai loại bình và bảo hiểm.
function notches(parent, cls) {
  const box = el('div', `notches ${cls}`, parent);
  box.setAttribute('aria-hidden', 'true');
  return (filled, total) => {
    while (box.childElementCount < total) el('i', '', box);
    [...box.children].forEach((n, i) => flag(n, 'full', i < filled));
  };
}

export class ShopPanel {
  constructor(game, root) {
    this.game = game;
    this.isOpen = false;
    this.npc = null;
    this.slot = 'weapon'; // món đang đặt trên đe, dùng chung cho tab rèn và tab khắc
    this.timer = 0;
    this.from = { x: 0, z: 0 };
    const panel = (this.panel = el('section', 'shop iron', root));
    panel.tabIndex = -1;
    panel.inert = true;
    const head = el('header', '', panel);
    this.emblem = el('span', 'emblem', head);
    const who = el('div', 'who', head);
    this.title = el('h2', '', who);
    this.line = el('p', '', who);
    this.purse = el('span', 'purse', head);
    const close = el('button', 'close', head, '×');
    close.setAttribute('aria-label', 'Đóng cửa hàng');
    close.addEventListener('click', () => this.close());
    const bar = el('div', 'tabs', panel);
    bar.setAttribute('role', 'tablist');
    this.tabs = Object.entries(TABS).map(([key, name]) => {
      const b = el('button', 'tab', bar, name);
      b.setAttribute('role', 'tab');
      b.addEventListener('click', () => { this.choose(key); this.refresh(); this.game.audio?.play('ui'); });
      return { key, b };
    });
    this.mark = el('i', 'mark', this.tabs[1].b);
    this.body = el('div', 'shop-body', panel);
    this.note = el('div', 'shop-note', panel);
    this.note.setAttribute('role', 'status');

    // Chuột không chiếm focus, để Space vẫn là lướt (cùng cách với túi đồ).
    panel.addEventListener('mousedown', (e) => e.preventDefault());
    panel.addEventListener('keydown', (e) => panelKey(e, panel, this.body));
    // Bấm ra ngoài làm bảng mất focus, Esc vẫn phải đóng được.
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.isOpen) this.close(); });
  }

  open(id) {
    if (!KEEPERS[id] || (this.isOpen && this.npc === id)) return;
    const { player, ui, audio } = this.game;
    ui.quests.close();
    ui.tree.close();
    this.npc = id;
    this.from.x = player.x;
    this.from.z = player.z;
    this.panel.setAttribute('aria-label', `Cửa hàng: ${KEEPERS[id].title}`);
    this.panel.dataset.npc = id;
    this.emblem.innerHTML = ICONS[id];
    put(this.title, KEEPERS[id].title);
    put(this.line, this.game.story?.hush(id) ?? KEEPERS[id].line);
    for (const { key, b } of this.tabs) b.hidden = SMITH_ONLY.includes(key) && id !== 'smith';
    if (!this.worn[this.slot]) this.slot = Object.keys(SLOTS).find((s) => this.worn[s]) ?? 'weapon';
    // Chưa giữ việc nào mà người này đang có dấu ! thì mở thẳng chỗ nhận việc: người mới chưa có vàng để mua gì.
    const { quests } = this.game, state = quests?.state?.(id);
    this.choose(state === 'ready' || (state === 'offer' && !quests.active.length) ? 'errands' : 'goods');
    if (!this.isOpen) {
      this.isOpen = true;
      this.panel.classList.add('on');
      this.panel.inert = false;
      // Túi mở kèm để bán và mặc đồ ngay tại chỗ.
      this.openedBag = !ui.inventory.isOpen;
      if (this.openedBag) ui.inventory.toggle();
      else audio?.play('ui');
      ui.inventory.refresh(); // nút phân giải chỉ mở khi đứng ở Thợ Rèn
    }
    this.refresh();
    this.panel.focus({ preventScroll: true });
  }

  choose(tab) {
    this.stopDraw();
    for (const { key, b } of this.tabs) b.setAttribute('aria-selected', String(key === tab));
    this.say('');
    this.body.replaceChildren();
    this.body.scrollTop = 0;
    this.redraw = this[tab === 'goods' ? this.npc : tab](this.body);
  }

  close() {
    if (!this.isOpen) return;
    const { ui, audio } = this.game;
    this.stopDraw();
    this.isOpen = false;
    this.panel.classList.remove('on');
    if (this.panel.contains(document.activeElement)) document.activeElement.blur();
    this.panel.inert = true;
    if (this.openedBag && ui.inventory.isOpen) ui.inventory.toggle();
    else audio?.play('ui');
    ui.inventory.refresh();
  }

  // Gọi mỗi khung hình: đi xa, gục hoặc rời thành thì đóng.
  update() {
    if (!this.isOpen) return;
    const { player, zones } = this.game;
    if (!player.alive || !zones.inTown || Math.hypot(player.x - this.from.x, player.z - this.from.z) > LEAVE_DISTANCE) this.close();
  }

  refresh() {
    if (!this.isOpen) return;
    put(this.purse, `${num(this.game.player.gold)} vàng`);
    const state = this.game.quests?.state?.(this.npc);
    put(this.mark, state === 'ready' ? '?' : state === 'offer' ? '!' : '');
    this.redraw();
  }

  say(text, bad = false) {
    put(this.note, text);
    flag(this.note, 'bad', bad);
  }

  // Trả về true khi giao dịch xong.
  settle(result, sound, text) {
    const ok = Boolean(result?.ok);
    this.say(ok ? text : result?.reason ?? 'Giao dịch không thành', !ok);
    this.game.audio?.play(ok ? sound : 'deny');
    this.refresh();
    return ok;
  }

  get worn() { return this.game.player.inventory.equipment; }
  get bagFull() { return this.game.player.inventory.bag.includes(null) ? '' : 'Túi đồ đã đầy'; }

  // Nút giao dịch, `cost` null là việc không tốn vàng. Thiếu điều kiện thì vẫn focus được để đọc ra lý do, nên không dùng `disabled`.
  deal(parent, onDeal) {
    const b = el('button', 'deal', parent), label = el('span', '', b), price = el('b', '', b), lack = el('small', '', b);
    let why = '';
    b.addEventListener('click', () => {
      if (why) { this.say(why, true); this.game.audio?.play('deny'); } else onDeal();
    });
    return (text, cost, what, block = '') => {
      why = block || shortBy(cost, this.game.player.gold);
      put(label, text);
      const paid = cost == null ? '' : `${num(cost)} vàng`;
      put(price, paid);
      put(lack, why);
      b.setAttribute('aria-disabled', String(Boolean(why)));
      b.setAttribute('aria-label', `${text} ${what}${paid && `, ${paid}`}${why ? `. ${why}` : ''}`);
    };
  }

  buy(i, item) {
    this.settle(this.game.actions.shop.buy(this.npc, i), 'buy', `Đã mua ${fullName(item)}`);
  }

  // ---- Nhiệm vụ: việc trả được lên đầu, rồi việc mới, rồi việc đang dở ----
  errands(body) {
    const { quests, actions } = this.game, title = KEEPERS[this.npc].title;
    return () => rebuild(body, () => {
      const active = quests?.active ?? [], mine = active.filter((q) => q.npc === this.npc), max = quests?.MAX_ACTIVE ?? 3;
      const offers = quests?.offers(this.npc) ?? [];
      const act = (card, label, quest, run, sound, done, block) => this.deal(card, () => {
        this.settle(run(), sound, `${done}: ${quest.title}`);
      })(label, null, quest.title, block);

      const ready = mine.filter((q) => q.done), doing = mine.filter((q) => !q.done);
      if (ready.length) el('h3', 'shelf-title', body, 'Đã xong, chờ nhận thưởng');
      for (const q of ready) act(questCard(body, q, title), 'Trả việc', q, () => actions.quest.claim(q.id), 'reveal', 'Đã nhận thưởng');
      if (offers.length) {
        const head = el('h3', 'shelf-title', body, 'Đang cần người');
        el('small', '', head, `Bạn đang giữ ${active.length}/${max} việc`);
      }
      offers.forEach((q, i) => act(questCard(body, q, title, true), 'Nhận', q, () => actions.quest.accept(this.npc, i), 'buy', 'Đã nhận', active.length >= max ? `Đã giữ đủ ${max} việc` : ''));
      if (doing.length) el('h3', 'shelf-title', body, 'Đang làm dở');
      for (const q of doing) questCard(body, q, title);
      if (!body.childElementCount) el('p', 'sold-out', body, `${title} chưa có việc gì để giao.`);
    });
  }

  // ---- Chế đồ: mỗi bộ một khối, công thức nằm dưới hiệu ứng của bộ ----
  craft(body) {
    return () => rebuild(body, () => {
      const { player, actions } = this.game;
      for (const id in SETS) {
        const box = el('section', 'set', body);
        setNote(box, id, this.worn);
        for (const recipe of RECIPES.filter((r) => r.set === id)) {
          const row = el('article', 'rack-row', box);
          row.style.setProperty('--r', SETS[id].color);
          ware('ware', row, recipe);
          const info = el('div', 'info', row);
          el('h4', 'rare', info, recipe.name);
          const main = mainStat(recipe.slot), [low, high] = craftRange(recipe, itemPower(this.game.zones.depth)).map((v) => formatStat(main, v));
          el('div', 'meta', info, `${SLOTS[recipe.slot]}. ${STAT_LABELS[main]} ${low} đến ${high}, thêm 2 dòng ngẫu nhiên`);
          this.matChips(info, recipe.mats);
          this.deal(row, () => this.settle(actions.craft(recipe.id), 'upgrade', `Đã chế ${recipe.name}, món đồ nằm trong túi`))(
            'Chế', recipe.gold, recipe.name, lackOf(recipe, player) || this.bagFull);
        }
      }
    });
  }

  matChips(parent, mats) {
    const chips = el('div', 'chips', parent);
    for (const m in mats) {
      const have = this.game.player.mats?.[m] ?? 0, chip = el('span', 'mat', chips, `${MATERIALS[m].name} `);
      chip.style.setProperty('--m', MATERIALS[m].color);
      el('em', have < mats[m] ? 'down' : 'up', chip, `${have}/${mats[m]}`);
    }
  }

  // Tám ô đang mặc để chọn món đặt lên đe. Trả về hàm vẽ lại.
  pegs(parent, verb) {
    const box = el('div', 'pegs', parent);
    const all = Object.entries(SLOTS).map(([key, name]) => {
      const b = el('button', 'peg', box), picture = el('span', '', b);
      el('span', 'peg-name', b, name);
      b.addEventListener('click', () => { this.slot = key; this.say(''); this.refresh(); });
      return [key, b, picture];
    });
    return () => {
      for (const [key, b, picture] of all) {
        const item = this.worn[key];
        paintItem(picture, item, key);
        b.setAttribute('aria-pressed', String(key === this.slot));
        b.setAttribute('aria-label', `${verb} ${SLOTS[key]}: ${item ? fullName(item) : 'chưa mặc'}`);
        flag(b, 'empty', !item);
        b.style.setProperty('--r', item ? itemColor(item) : '');
      }
    };
  }

  // ---- Khắc và khảm: chọn món đang mặc, rồi khảm ngọc, tôi lại một dòng, khắc quyền năng ----
  bench(body) {
    const pegs = this.pegs(el('section', 'bench', body), 'Chế tác'), work = el('div', '', body);
    return () => {
      pegs();
      rebuild(work, () => this.benchRows(work, this.worn[this.slot]));
    };
  }

  benchRows(box, item) {
    const { player, actions } = this.game, { slot } = this, { forge } = actions;
    const title = (text, side = '') => el('small', '', el('h3', 'shelf-title', box, text), side);
    const row = (color) => { const r = el('article', 'rack-row', box); r.style.setProperty('--r', color); return r; };
    if (item) {
      const head = el('div', 'bench-head', box), left = potentialOf(item);
      tint(head, item);
      el('h3', 'rare', head, fullName(item));
      if (item.rarity) {
        el('span', 'meta', head, `Tiềm Lực ${left}`);
        notches(head, 'heat')(left, Math.max(left, potentialOf({ rarity: item.rarity })));
      }
      powerNote(box, item, Object.values(player.book));
    } else el('p', 'sold-out', box, `Chưa mặc ${SLOTS[slot].toLowerCase()}. Mặc một món vào ô này rồi quay lại.`);

    title('Ngọc', item?.sockets ? 'Khảm và tháo tùy ý, không mất ngọc' : item ? 'Món này không có lỗ khảm' : '');
    item?.sockets?.forEach((id, at) => {
      const gem = GEMS[id], r = row(gem?.color ?? '#6a6050');
      paintMat(el('span', 'ware', r), id);
      const info = el('div', 'info', r);
      el('h4', gem ? 'rare' : 'meta', info, gem ? gem.name : 'Lỗ khảm trống');
      if (gem) {
        el('div', 'meta', info, gemEffect(id, slot));
        this.deal(r, () => this.settle(forge.socket(slot, at, null), 'equip', `Đã tháo ${gem.name}`))('Tháo', null, gem.name);
      }
    });
    const owned = Object.keys(GEMS).filter((id) => player.mats[id] > 0), free = item?.sockets?.indexOf(null) ?? -1;
    if (!owned.length) el('p', 'meta', box, 'Túi ngọc trống. Tinh anh và boss hay làm rơi ngọc.');
    for (const id of owned) {
      const gem = GEMS[id], n = player.mats[id], r = row(gem.color);
      paintMat(el('span', 'ware', r), id);
      const info = el('div', 'info', r);
      el('h4', 'rare', info, `${gem.name} ×${n}`);
      el('div', 'meta', info, `${SLOTS[slot]}: ${gemEffect(id, slot)}`);
      if (item?.sockets) this.deal(r, () => this.settle(forge.socket(slot, Math.max(0, free), id), 'equip', `Đã khảm ${gem.name}`))(free < 0 ? 'Thay' : 'Khảm', null, gem.name);
      if (gem.next) this.deal(r, () => this.settle(forge.merge(id), 'upgrade', `Đã ghép thành ${GEMS[gem.next].name}`))('Ghép 3', null, gem.name, n < 3 ? `Thiếu ${3 - n} viên` : '');
    }
    if (!item) return;

    const lines = rerollable(item), short = (work, cost) => (potentialOf(item) < WORK[work] ? 'Hết Tiềm Lực' : lackOf(cost, player));
    if (lines.length) {
      const cost = rerollCost(item);
      title('Tôi lại một dòng', `Mỗi lần tốn ${WORK.reroll} Tiềm Lực, ra dòng ngẫu nhiên. Trùng dòng cũ thì số không giảm`);
      this.matChips(box, cost.mats);
      for (const key of lines) {
        const r = row(itemColor(item)), text = `${STAT_LABELS[key]} ${formatStat(key, item.stats[key])}`;
        el('div', 'info', r, text);
        this.deal(r, () => {
          const done = forge.reroll(slot, key);
          this.settle(done, 'upgrade', done.ok ? `Dòng mới: ${STAT_LABELS[done.key]} ${formatStat(done.key, item.stats[done.key])}` : '');
        })('Tôi lại', cost.gold, text, short('reroll', cost));
      }
    }
    if (item.rarity < IMPRINT_RARITY) return;
    const cost = imprintCost(item);
    title('Khắc quyền năng', `Tốn ${WORK.imprint} Tiềm Lực, thay quyền năng đang có`);
    this.matChips(box, cost.mats);
    if (!player.aspects.length) el('p', 'meta', box, 'Kho Quyền Năng trống. Phân giải một món Huyền Thoại để giữ lại quyền năng của nó.');
    for (const p of POWERS.filter((o) => player.aspects.includes(o.id))) {
      const r = row(RARITIES[3].color), info = el('div', 'info', r), other = Object.values(this.worn).some((o) => o && o !== item && o.power === p.id);
      el('h4', 'rare', info, p.name);
      el('div', 'meta', info, `${player.book[p.skill]?.name ?? ''}. ${p.desc}`);
      this.deal(r, () => this.settle(forge.imprint(slot, p.id), 'upgradeMax', `${item.name} mang quyền năng ${p.name}`))(
        'Khắc', cost.gold, p.name, item.power === p.id ? 'Đang mang' : other ? 'Món khác đang mang' : short('imprint', cost));
    }
  }

  // ---- Thợ Rèn: đe ở trên, giá vũ khí ở dưới ----
  smith(body) {
    const { shop } = this.game;
    const forge = el('section', 'forge', body), pegs = this.pegs(forge, 'Rèn');
    const work = el('div', 'work', forge);
    const name = el('h3', 'rare', work), mark = notches(work, 'heat'), table = el('div', 'rows forged', work);
    const act = el('div', 'work-act', work);
    const deal = this.deal(act, () => {
      const r = this.game.actions.shop.upgrade(this.slot);
      if (!this.settle(r, r.item?.plus >= 10 ? 'upgradeMax' : 'upgrade', `Đã rèn ${r.ok ? fullName(r.item) : ''}`)) return;
      this.strike(work);
    });

    el('h3', 'shelf-title', body, 'Trên giá');
    const rack = el('div', 'rack', body);

    return () => {
      pegs();
      const { slot } = this, item = this.worn[slot], next = item && previewUpgrade(shop, item);
      put(name, item ? fullName(item) : `Chưa mặc ${SLOTS[slot].toLowerCase()}`);
      name.style.setProperty('--r', item ? itemColor(item) : 'var(--bone-dim)');
      mark(item?.plus ?? 0, 10);
      table.replaceChildren();
      if (!next && act.contains(document.activeElement)) this.panel.focus({ preventScroll: true });
      act.hidden = !next;
      if (!item) el('p', '', table, 'Mặc một món vào ô này rồi đặt lên đe.');
      else if (!next) el('p', '', table, 'Đã rèn tới cực hạn. Lửa nào cũng không nung thêm được nữa.');
      else {
        for (const r of compareStats(next, item)) {
          el('span', '', table, r.label);
          el('b', '', table, formatStat(r.key, itemStats(item)[r.key] ?? 0));
          el('b', r.delta ? 'after' : 'same', table, r.delta ? `→ ${r.value}` : '');
          el('em', r.up ? 'up' : 'down', table, r.delta);
        }
        deal(`Rèn lên +${next.plus}`, shop.upgradeCost(item), item.name);
      }
      rebuild(rack, () => this.rackRows(rack));
    };
  }

  rackRows(rack) {
    const { shop } = this.game;
    let any = false;
    shop.stock.smith.forEach((item, i) => {
      if (!item) return;
      any = true;
      const row = el('article', 'rack-row', rack), worn = this.worn[item.slot];
      tint(row, item);
      ware('ware', row, item);
      const info = el('div', 'info', row);
      el('h4', 'rare', info, fullName(item));
      el('div', 'meta', info, `${SLOTS[item.slot]} ${RARITIES[item.rarity].name}`);
      const chips = el('div', 'chips', info);
      for (const r of compareStats(item, worn)) {
        const chip = el('span', r.lost ? 'lost' : '', chips, `${r.label} ${r.value} `);
        if (r.delta) el('em', r.up ? 'up' : 'down', chip, r.delta);
      }
      gemNote(info, item);
      powerNote(info, item, Object.values(this.game.player.book));
      this.deal(row, () => this.buy(i, item))('Mua', shop.price(item), fullName(item), this.bagFull);
    });
    if (!any) el('p', 'sold-out', rack, 'Giá trống trơn. Đã bán hết.');
  }

  strike(node) {
    if (calm.matches) return;
    const spark = el('div', 'sparks', node);
    for (let i = 0; i < 14; i++) {
      const s = el('i', '', spark), a = Math.PI * (1.08 + (i / 13) * 0.84), d = 3 + (i * 7 % 5);
      s.style.setProperty('--dx', `${(Math.cos(a) * d).toFixed(2)}rem`);
      s.style.setProperty('--dy', `${(Math.sin(a) * d).toFixed(2)}rem`);
    }
    setTimeout(() => spark.remove(), 700);
  }

  // ---- Thương Nhân: khay nhung bên trái, món đang ngắm bên phải, đai bình ở dưới ----
  merchant(body) {
    const { shop } = this.game;
    let picked = 0;
    const counter = el('section', 'counter', body), tray = el('div', 'tray', counter), look = el('article', 'look', counter);
    // Một khay cho mỗi loại bình; `key` là số bình đang mang trên người chơi. Trả về hàm vẽ lại.
    const belt = (art, name, meta, key, buy, done) => {
      const box = el('section', 'belt', body);
      icon('flask', box, art);
      const info = el('div', 'info', box);
      el('h3', '', info, name);
      el('div', 'meta', info, meta);
      const have = el('div', 'have', info), mark = notches(info, `vials ${art}`);
      const deal = this.deal(box, () => this.settle(buy(), 'buy', done));
      return () => {
        const n = this.game.player[key] ?? 0;
        const most = shop.potionMax(this.game.player);
        put(have, `Trên đai: ${n} / ${most}`);
        mark(n, most);
        deal('Mua', shop.potionCost, name.toLowerCase(), n >= most ? 'Đai bình đã đầy' : '');
      };
    };
    const belts = [
      belt('potion', 'Bình máu', 'Hồi 45% máu tối đa, hồi chiêu 6 giây', 'potions', () => this.game.actions.shop.potion(), 'Thêm một bình vào đai'),
      belt('ether', 'Bình năng lượng', 'Hồi 45% năng lượng tối đa, hồi chiêu 6 giây', 'energyPotions', () => this.game.actions.shop.energyPotion(), 'Thêm một bình năng lượng vào đai'),
    ];

    return () => {
      const { stock } = shop;
      if (!stock.merchant[picked]) picked = stock.merchant.findIndex(Boolean);
      rebuild(tray, () => stock.merchant.forEach((item, i) => {
        if (!item) return;
        const b = el('button', 'gem', tray);
        tint(b, item);
        ware('', b, item);
        el('span', 'gem-price', b, num(shop.price(item)));
        b.setAttribute('aria-pressed', String(i === picked));
        b.setAttribute('aria-label', `Xem ${fullName(item)}, ${RARITIES[item.rarity].name}, ${num(shop.price(item))} vàng`);
        b.addEventListener('click', () => { picked = i; this.refresh(); });
      }));
      rebuild(look, () => {
        const item = stock.merchant[picked];
        if (!item) return el('p', 'sold-out', look, 'Khay trống. Đã bán hết trang sức.');
        const index = picked;
        this.describe(look, item);
        this.deal(look, () => this.buy(index, item))('Mua', shop.price(item), fullName(item), this.bagFull);
      });
      for (const draw of belts) draw();
    };
  }

  describe(parent, item) {
    const worn = this.worn[item.slot];
    tint(parent, item);
    el('h3', 'rare', parent, fullName(item));
    el('div', 'meta', parent, `${SLOTS[item.slot]} ${RARITIES[item.rarity].name}`);
    statTable(parent, item, worn ?? null);
    gemNote(parent, item);
    powerNote(parent, item, Object.values(this.game.player.book));
    el('div', 'meta', parent, worn ? `So với: ${fullName(worn)}` : `Chưa mang ${SLOTS[item.slot].toLowerCase()}`);
    if (item.flavor) el('p', 'flavor', parent, item.flavor);
  }

  // ---- Bà Đồng: mỗi ô đồ một lá bài úp ----
  seer(body) {
    const { shop, zones } = this.game;
    const row = el('div', 'cards', body);
    this.fate = el('article', 'fate', body);
    this.fate.setAttribute('aria-live', 'polite');
    el('p', '', this.fate, 'Chọn một lá. Món đồ thuộc loại ghi trên bài, độ hiếm thì không ai biết trước.');
    const pity = el('section', 'pity', body), text = el('p', '', pity), mark = notches(pity, 'candles');

    this.cards = Object.entries(SLOTS).map(([slot, label]) => {
      const b = el('button', 'card', row), turn = el('span', 'card-turn', b);
      const back = el('span', 'card-back', turn);
      icon('sigil', back, 'seer');
      const front = el('span', 'card-front', turn), foot = el('span', 'card-foot', b);
      const card = { slot, b, front, name: el('span', 'card-name', foot, label), price: el('b', '', foot), lack: el('small', '', foot), why: '' };
      icon('omen', back, slot);
      b.addEventListener('click', () => this.draw(card));
      return card;
    });

    return () => {
      for (const c of this.cards) {
        const cost = shop.gambleCost(c.slot, zones.depth);
        c.why = this.bagFull || shortBy(cost, this.game.player.gold);
        put(c.price, `${num(cost)} vàng`);
        put(c.lack, c.why);
        c.b.setAttribute('aria-disabled', String(Boolean(c.why)));
        c.b.setAttribute('aria-label', `Lật bài ${SLOTS[c.slot]}, ${num(cost)} vàng${c.why ? `. ${c.why}` : ''}`);
      }
      const max = shop.PITY_MAX, missed = Math.min(shop.pity, max), left = max - missed;
      mark(missed, max);
      put(text, left > 0 ? `Bảo hiểm: trượt ${missed} / ${max}. Thêm ${left} lần trượt nữa thì lá kế tiếp chắc chắn là Huyền Thoại.` : 'Nến đã thắp đủ: lá kế tiếp chắc chắn là Huyền Thoại.');
      flag(pity, 'due', left <= 0);
    };
  }

  // Chỉ trả vàng lúc bài lật: đóng bảng giữa chừng thì chưa mất gì.
  draw(card) {
    if (this.timer) return;
    if (card.why) { this.game.audio?.play('deny'); return this.say(card.why, true); }
    card.b.classList.remove('shown', 'legend');
    card.b.classList.add('rising');
    this.panel.classList.add('hush');
    this.say('Lá bài nhấc khỏi mặt bàn...');
    this.game.audio?.play('gamble');
    this.timer = setTimeout(() => { this.stopDraw(); this.reveal(card); }, calm.matches ? 250 : SUSPENSE);
  }

  reveal(card) {
    const result = this.game.actions.shop.gamble(card.slot), item = result?.item;
    if (!this.settle(result, item?.rarity >= 3 ? 'legendary' : 'reveal', '') || !item) return;
    tint(card.b, item);
    card.front.replaceChildren();
    ware('', card.front, item);
    el('span', 'rare', card.front, item.name);
    el('small', '', card.front, RARITIES[item.rarity].name);
    card.b.classList.add('shown');
    card.b.classList.toggle('legend', item.rarity >= 3);
    this.fate.replaceChildren();
    this.describe(this.fate, item);
    this.fate.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
    // Chữ hiện sau khi bài lật xong, không lộ kết quả sớm.
    if (!calm.matches) this.fate.animate([{ opacity: 0 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], 1000);
  }

  stopDraw() {
    clearTimeout(this.timer);
    this.timer = 0;
    this.panel.classList.remove('hush');
    this.panel.querySelector('.rising')?.classList.remove('rising');
  }
}
