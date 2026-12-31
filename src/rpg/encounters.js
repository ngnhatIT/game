import { raidOf } from '../entities/packs.js';
import { generateItem, itemPower } from '../loot/items.js';
import { matDrop } from '../loot/drops.js';

// Năm gặp gỡ nhỏ dọc đường. `events.current` vẫn là thứ duy nhất giao diện đọc; hình nằm ở town/encounterView.js.
// Mỗi loại: `left` giây chờ, `lines` câu theo vùng (thiếu thì lấy `any`), `open` lúc bày ra, `use` lúc bấm F, `step` mỗi khung, `won` khi hạ hết `goal`.
const TAU = Math.PI * 2, RAID = 7, GRAVE = 4, FEUD = 5, BITE = 0.7, SPLIT = 6.5, TOUCH = 3, REACH = 8, ROUNDS = 3;
const wordOf = (table, region) => table[region] ?? table.any;
const levelOf = (e) => e.band.level;

/** Hỏi người chơi, dừng trận trong lúc đọc. Lựa chọn cuối là bước đi, cũng là phím Esc. */
export function ask(g, title, text, options) {
  const run = (o) => () => { g.paused = false; o.run?.(); };
  g.paused = true;
  g.ui.modal('meet', title, text, { crest: false, onEscape: run(options.at(-1)),
    buttons: options.map((o, i) => ({ label: o.label, run: run(o), cls: i === options.length - 1 ? 'plain-button' : 'iron-button' })) });
}

function tell(g, text) {
  g.ui.toast(text, '#e6d3a4');
  g.ui.chat?.system?.(text);
}

/** Thưởng rơi ngay tại chỗ. `item` là bậc đồ thấp nhất. */
export function give(g, e, { gold = 0, xp = 0, item, mats = {} }) {
  const { rng, drops } = g;
  for (let i = 0; i < gold; i++) drops.spawn(e.x, e.z, Math.round(rng.range(12, 22) * levelOf(e)), null);
  if (item !== undefined) drops.spawn(e.x, e.z, 0, generateItem(rng, itemPower(g.zones.depth) + (g.dungeon.tier ?? 1) - 1, item, {}));
  for (const id in mats) drops.spawn(e.x, e.z, 0, null, matDrop(id, mats[id]));
  if (xp) g.player.earn(Math.round(xp * levelOf(e)));
}

/** Quái trồi lên thành vòng quanh chỗ `e`; `goal` con thì xong. */
function raid(ev, e, types, n, elite = false) {
  const { rng } = ev.game, turn = rng.range(0, TAU);
  Object.assign(e, { phase: 'fight', have: 0, goal: n, left: 75 });
  return Array.from({ length: n }, (_, i) => {
    const a = turn + (i / n) * TAU, r = 3.4 + (i % 2) * 1.3;
    return ev.foe(types[i % 4 === 3 ? 1 : 0], ev.near(e.x + Math.sin(a) * r, e.z + Math.cos(a) * r), { elite: elite && i === 0 });
  });
}

export const ENCOUNTERS = {
  convoy: {
    title: 'Đoàn Xe Bị Vây', name: 'Người đánh xe', left: 80, gone: 'Tiếng kêu ở chỗ cỗ xe đã im.',
    lines: {
      any: 'Có người kêu cứu sau cỗ xe đổ.', wild: 'Một cỗ xe đổ ngang đường. Dưới gầm có người kêu.', swamp: 'Xe lún tới trục. Người đánh xe đứng trên nóc thùng.',
      ash: 'Xe chở nước đổ giữa tro. Có người còn giữ dây cương.', abbey: 'Xe chở nến lật trước cổng viện. Có người nấp sau bánh.', frost: 'Xe kẹt trong tuyết. Có người đốt cả thùng hàng để giữ ấm.',
      salt: 'Xe chở muối gãy trục. Người đánh xe ném muối vào lũ đang vây.', harbor: 'Xe chở lưới bị chặn trên lối ra cảng. Có người kêu.', coral: 'Một cỗ xe lạc giữa hàng san hô. Người trên xe chưa hóa đá.',
      mill: 'Xe chở thóc đổ nghiêng bên ruộng lúa. Có người gõ vào thành xe cầu cứu.',
    },
    open(ev, e) { for (const m of raid(ev, e, raidOf(ev.game.dungeon.region), RAID)) m.target = null; }, // chúng đang bận với cỗ xe, tới gần mới quay lại
    won(ev, e) {
      Object.assign(e, { phase: 'find', left: 60, goal: 0, text: 'Hết rồi. Người đánh xe đang gọi ngươi.' });
      tell(ev.game, 'Người đánh xe thò đầu ra, đếm lại ngón tay.');
    },
    use(ev, e) {
      const g = ev.game;
      ask(g, 'Người Đánh Xe', 'Tôi còn một rương hàng với cái mạng. Mạng thì tôi xin giữ. Rương thì tùy ngươi.', [
        { label: 'Lấy rương hàng', run() { give(g, e, { gold: 5, item: 1, xp: 45 }); ev.end('Anh ta tự tay khiêng rương xuống. Không nói thêm câu nào.'); } },
        { label: 'Giữ lấy mà về', run() { give(g, e, { xp: 110, mats: { soul: 1, cloth: 3 } }); g.player.potions = Math.max(g.player.potions, Math.min(g.shop.potionMax(g.player), g.player.potions + 2)); /* không vượt sức chứa của đai */ ev.end('Anh ta dúi cho ngươi hai bình máu, rồi hỏi tên để về kể lại.'); } },
      ]);
    },
  },
  knocking: {
    title: 'Tiếng Gõ Dưới Đất', name: 'Nấm mồ mới đắp', left: 75, gone: 'Tiếng gõ dưới đất thưa dần rồi hết.',
    lines: {
      any: 'Có tiếng gõ từ dưới đất. Ba tiếng, rồi đợi.', swamp: 'Bùn phập phồng. Bên dưới có người gõ vào ván.', ash: 'Tro trên nấm mồ rung theo từng tiếng gõ.',
      abbey: 'Một nấm mồ trong vườn viện đang gõ. Đúng nhịp kinh chiều.', frost: 'Dưới lớp băng có tiếng gõ. Băng nứt theo.', salt: 'Muối trên nấm mồ nhảy lên theo tiếng gõ.',
      harbor: 'Có ai chôn một cái hòm quá gần nước. Nó đang gõ.', coral: 'Một nấm mồ nhỏ giữa hàng người. Bên dưới có tiếng gõ.',
      mill: 'Giữa ruộng có khoảnh đất không mọc lúa. Đất đang gõ.',
    },
    use(ev, e) {
      const g = ev.game;
      ask(g, 'Nấm Mồ Đang Gõ', 'Ba tiếng, rồi im. Đất còn mới, chưa ai kịp dựng bia.', [
        { label: 'Đào lên', run() {
          ev.view?.burst();
          if (g.rng.chance(0.5)) { give(g, e, { gold: 4, item: 2, xp: 40 }); return ev.end('Trong hòm không có ai. Chỉ có đồ của một người sợ bị cướp.'); }
          raid(ev, e, ['ghoul', 'ghoul'], GRAVE, true);
          e.text = 'Nắp hòm bật ra. Nó không gõ một mình.';
        } },
        { label: 'Gõ trả ba tiếng', run() { give(g, e, { xp: 70, mats: { soul: 1 } }); ev.end('Bên dưới gõ lại một tiếng, khẽ thôi. Rồi yên hẳn.'); } },
        { label: 'Để yên' },
      ]);
    },
    won(ev, e) { give(ev.game, e, { gold: 5, item: 2, xp: 80 }); ev.end('Ngươi lấp lại. Lần này không còn tiếng gõ.'); },
  },
  feud: {
    title: 'Chúng Đánh Lẫn Nhau', left: 75, gone: 'Hai bầy tan vào bóng tối, chưa bên nào thắng.', far: true,
    lines: {
      any: 'Hai bầy đang xé nhau. Đợi chúng mệt, hoặc nhảy vào giữa.', wild: 'Chó săn quay ra cắn xạ thủ. Đợi chúng mệt, hoặc nhảy vào giữa.', swamp: 'Xác sống níu áo oan hồn, không cho đi. Cứ đứng xa mà xem cũng được.',
      ash: 'Đồ tể chém cả bầy của mình. Đợi chúng mệt, hoặc nhảy vào giữa.', abbey: 'Hai bầy giành nhau một bậc thềm. Đứng xa mà xem cũng được.', frost: 'Mảnh khóc bám lên người chết cóng. Đợi chúng mệt, hoặc nhảy vào giữa.',
    },
    open(ev, e) {
      const [many, some] = raidOf(ev.game.dungeon.region);
      Object.assign(e, { phase: 'fight', goal: FEUD * 2, bite: 0 });
      e.sides = [many, some].map((type, s) => Array.from({ length: FEUD }, (_, i) => {
        const m = ev.foe(type, ev.near(e.x + (s ? 2.4 : -2.4), e.z + (i - 2) * 1.7), {});
        m.target = null;
        m.rig.setEdge?.(s ? 0x58c8ff : 0xffa040, 0.7); // hai màu viền để biết phe nào với phe nào
        return m;
      }));
    },
    // Quái không biết đánh nhau: mượn bước chân và cú vung có sẵn, còn vết thương thì tính ở đây.
    step(ev, e, dt) {
      const g = ev.game, p = g.player, mine = (m) => m.alive && m.room === e.band, sides = e.sides;
      for (const s of sides) for (let i = s.length - 1; i >= 0; i--) if (!mine(s[i])) s.splice(i, 1);
      if (!sides[0].length && !sides[1].length) return ev.won();
      const near = Math.hypot(e.x - p.x, e.z - p.z) < SPLIT || sides.some((s) => s.some((m) => m.byPlayer || Math.hypot(m.x - p.x, m.z - p.z) < TOUCH));
      if (near || !sides[0].length || !sides[1].length) {
        if (!e.joined) { e.joined = true; e.text = 'Chúng thấy ngươi rồi.'; for (const s of sides) for (const m of s) m.target = p; }
        return;
      }
      for (let k = 0; k < 2; k++) for (const m of sides[k]) {
        let best = null, far = Infinity;
        for (const o of sides[1 - k]) { const d = Math.hypot(o.x - m.x, o.z - m.z); if (d < far) { far = d; best = o; } }
        m.target = best;
      }
      if ((e.bite -= dt) > 0) return;
      e.bite = BITE;
      const k = g.rng.int(0, 1), m = g.rng.pick(sides[k]), o = m.target;
      if (!o || Math.hypot(o.x - m.x, o.z - m.z) > REACH) return;
      o.hp -= o.maxHp * 0.34;
      o.lastHit = g.time;
      o.rig.flash?.(0.3);
      g.particles.emit({ x: o.x, y: 1, z: o.z, count: 9, color: 0x7a0c0c, color2: 0x180202, blend: 'normal', spread: 0.8, speed: 4, gravity: 14, size: 0.16, life: 0.7 });
      if (o.hp <= 0) o.die(m);
    },
    // Xen vào sớm thì nhiều con hơn, công nhiều hơn; đợi chúng giết nhau thì chỉ được phần nhặt lại.
    won(ev, e) { const brave = e.have >= FEUD; give(ev.game, e, { gold: brave ? 6 : 3, item: brave ? 2 : 1, xp: 25 + 9 * e.have }); ev.end(brave ? 'Cả hai bầy nằm lẫn vào nhau.' : 'Chúng tự làm gần hết việc của ngươi.'); },
  },
  hanged: {
    title: 'Người Treo Bên Đường', name: 'Thây treo', left: 80, gone: 'Gió thôi thổi. Chỗ treo người giờ chỉ còn sợi dây.',
    lines: {
      any: 'Một thây treo còn đeo thư trước ngực.', swamp: 'Một thây treo trên mặt bùn, thư bọc trong da ếch.', frost: 'Một thây treo đóng băng, bức thư còn khô.', mill: 'Một thây treo trên cánh cối gãy, gió đưa qua đưa lại. Cổ đeo thư.', salt: 'Một thây treo đã ướp muối. Bức thư vẫn đọc được.', harbor: 'Một thây treo trên cột buồm gãy, cổ đeo thư.',
    },
    letters: {
      wild: 'Tôi ra ngoài tìm bò. Nếu ai thấy con bò, xin dắt về cho vợ tôi.', swamp: 'Tôi chỉ đường sai cho một đứa bé. Đừng ai gỡ tôi xuống vội.', ash: 'Tôi giữ cửa lò. Tôi có nghe họ gọi tên.',
      abbey: 'Tôi kéo chuông đêm ấy. Tay tôi vẫn còn nghe rung.', frost: 'Chúng tôi rút thăm xem ai nhường áo. Tôi thắng.', salt: 'Tôi bán nước lấy xu. Xu thì không uống được.',
      harbor: 'Tôi thấy tàu vào mà không phất cờ. Ai xuống bến sau tôi thì phất giùm.', coral: 'Tôi bỏ hàng. Tôi chỉ muốn ngồi một lát.', mill: 'Tôi trộn cám vào bột bán cho nhà thờ. Bọn trẻ vẫn khen bánh ngon.',
    },
    use(ev, e) {
      const g = ev.game;
      ask(g, 'Bức Thư Trước Ngực', wordOf({ any: 'Ai gỡ tôi xuống, xin đặt mặt về phía nhà.', ...this.letters }, g.dungeon.region), [
        { label: 'Cắt dây, đặt nằm xuống', run() { ev.view?.fall(); give(g, e, { xp: 75, item: 1, mats: { soul: 1 } }); ev.end('Trong tay áo rơi ra một món. Như thể để dành cho người gỡ dây.'); } },
        { label: 'Lục túi', run() {
          give(g, e, { gold: 5 });
          if (!g.rng.chance(0.6)) return ev.end('Trong túi có vàng. Mắt nó vẫn nhìn theo ngươi.');
          raid(ev, e, raidOf(g.dungeon.region), 5, true);
          e.text = 'Có kẻ dùng cái thây làm mồi.';
        } },
        { label: 'Đi tiếp' },
      ]);
    },
    won(ev, e) { give(ev.game, e, { gold: 3, item: 2, xp: 60 }); ev.end('Bọn rình mồi nằm quanh gốc cọc.'); },
  },
  wager: {
    title: 'Bàn Cược Của Kẻ Lạ', name: 'Kẻ lạ', left: 80, gone: 'Kẻ lạ dọn bàn đi mất. Nến còn bốc khói.',
    lines: { any: 'Có người bày bàn giữa bãi, thắp một cây nến, xếp hai cái ghế.', harbor: 'Có người bày bàn trên cầu tàu, xúc xắc làm bằng răng.', coral: 'Có người bày bàn giữa hàng người đợi. Không ai ngồi, trừ hắn.', frost: 'Có người bày bàn giữa tuyết. Nến của hắn không lay.' },
    use(ev, e) {
      const g = ev.game, p = g.player, stake = Math.round(35 * levelOf(e)), again = () => {
        if (++e.round < ROUNDS) return this.use(ev, e);
        ev.view?.vanish();
        ev.end('Ba ván rồi. Kẻ lạ úp chén, thổi nến.');
      };
      e.round ??= 0;
      ask(g, 'Bàn Cược', `Ván ${e.round + 1} trên ${ROUNDS}. Hắn đẩy ba cái chén ra: "Vàng của ngươi, hay máu của ngươi?"`, [
        { label: `Đặt ${stake} vàng`, run: () => {
          if (p.gold < stake) { g.ui.toast('Hắn liếc túi ngươi rồi lắc đầu.', '#e6d3a4'); return; }
          p.gold -= stake;
          if (g.rng.chance(0.45)) { p.gold += Math.round(stake * 2.4); tell(g, `Đúng chén. Hắn trả ${Math.round(stake * 2.4)} vàng, đếm chậm từng đồng.`); } else tell(g, 'Chén rỗng. Hắn gạt vàng vào tay áo.');
          again();
        } },
        { label: 'Đặt một phần ba máu', run: () => {
          p.hp = Math.max(1, p.hp - p.maxHp / 3);
          if (g.rng.chance(0.5)) { give(g, e, { item: 2 }); tell(g, 'Dưới chén có một món. Hắn bảo của người ngồi trước để lại.'); } else tell(g, 'Hắn nhấp một ngụm, chê nhạt.');
          again();
        } },
        { label: 'Đứng dậy' },
      ]);
    },
  },
};

export const lineOf = (kind, region) => wordOf(ENCOUNTERS[kind].lines, region);
