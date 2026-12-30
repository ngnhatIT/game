import { Mesh } from 'three';
import { yawTo } from '../entities/actor.js';
import { sharp } from '../entities/monsters.js';
import { itemPower } from '../loot/items.js';
import { matDrop } from '../loot/drops.js';
import { rollGem } from '../loot/gems.js';
import { canStand, findPath, nearestFree } from '../world/pathfinding.js';
import { CELL } from '../core/config.js';
import { toWorld } from '../world/dungeon.js';
import { prop } from '../world/propModels.js';
import { Hoard } from '../town/hoard.js';
import { levelAt, newBand } from './events.js';

const TAU = Math.PI * 2;
// `hp`: máu ở cấp 1, thay hẳn máu của loài để con nào cũng trụ đủ lâu cho chiêu riêng ra hai ba lần.
const BIG = { level: 1.1, hp: 2500, scale: 1.55 }, ROVER = { level: 1.15, hp: 1350, scale: 1.45 };
const CLEAR = 24; // bãi riêng không nằm sát lối vào
const APART = 8; // cổng giữa phòng cuối: người vừa bước qua có chừng này chỗ trống
const ASIDE = 5; // kẻ giữ hầm đứng lệch khỏi tâm phòng, không đè lên cổng
const SEEN = 26, LEISURE = 1.5, AWAY = 40;

/**
 * Kẻ giữ hầm: đứng ở phòng cuối của hầm phụ cùng `guards`, hạ rồi thì cả vòng không trở lại.
 * `trick`: chiêu riêng trong TRICKS, lặp lại sau `every` giây; phụ tố và đòn của loài vẫn giữ.
 * `might`: hệ số sát thương cho con đánh nhanh hay bắn xa, để cấp 30 không uống thuốc vẫn trụ được.
 */
export const WARDENS = {
  sunken: { type: 'drowned', name: 'Osmund', title: 'Ông Từ Kéo Chuông', affixes: ['halo'], guards: ['ghoul', 'ghoul', 'ghoul', 'ghoul', 'wraith'], trick: 'chains', every: 9, line: 'Ông vẫn giữ sợi dây chuông. Đầu dây kia không còn chuông.' },
  foundry: { type: 'brute', might: 0.85, name: 'Hadrik', title: 'Thợ Cả Chưa Tan Ca', affixes: ['ember'], guards: ['knight', 'cultist', 'cultist', 'ghoul', 'ghoul'], trick: 'pour', every: 8, line: 'Lò nguội hai mươi lăm năm. Ông vẫn đợi mẻ cuối.' },
  ossuary: { type: 'cultist', might: 0.7, name: 'Mẹ Aldith', title: 'Người Xếp Xương', affixes: ['bond', 'burst'], guards: ['archer', 'archer', 'archer', 'archer'], trick: 'bones', every: 7, line: 'Bà đếm lại từ đầu mỗi khi có tiếng chân.' },
  icehall: { type: 'revenant', name: 'Torvald', title: 'Người Đi Sau Cùng', affixes: ['swift'], guards: ['shard', 'shard', 'shard', 'shard', 'shard'], trick: 'gale', every: 9, line: 'Đoàn đi qua đủ cả. Ông vẫn đứng ngoái lại.' },
  wreck: { type: 'siren', name: 'Bà Khách Khoang Ba', title: 'Người Giữ Chỗ', affixes: ['bond', 'burst'], guards: ['drowned', 'salter', 'salter', 'salter', 'salter'], trick: 'swell', every: 8, line: 'Chỗ này có người rồi. Chỗ nào cũng có người rồi.' },
  mine: { type: 'knight', name: 'Cai Bertil', title: 'Người Đẩy Chuyến Thứ Năm', affixes: ['iron'], guards: ['salter', 'salter', 'salter', 'hound', 'hound'], trick: 'haul', every: 8, line: 'Chuồng trục chở bốn người. Ông vẫn gọi người thứ năm.' },
  bridal: { type: 'wraith', name: 'Bà Maren', title: 'Thợ May Khăn Cưới', affixes: ['bond'], guards: ['cultist', 'cultist', 'siren', 'ghoul', 'ghoul'], trick: 'stitch', every: 7, line: 'Bà ngậm kim giữa răng, hỏi cô dâu cưới ngày nào.' },
};

/** Kẻ có tên ngoài trời, mỗi vùng hai. Hồi một đứng ở bãi riêng (`camp`: bãi xa thứ mấy, 0 gần nhất, 1 xa nhất); Hồi Hai đi lang từ bãi này sang bãi khác. */
export const ROVERS = {
  wild: [
    { type: 'ghoul', camp: 0.35, hp: 1200, name: 'Người Thứ Sáu Mươi Hai', title: 'Kẻ Tới Cổng Muộn', affixes: ['rage'], guards: ['ghoul', 'ghoul', 'ghoul'], trick: 'knock', every: 7, line: 'Selvane đếm được sáu mươi mốt. Ông đứng sau gốc cây.' },
    { type: 'brute', camp: 0.8, hp: 900, name: 'Chín Móng', title: 'Kẻ Nhổ Đinh Hòm', affixes: ['iron'], guards: ['archer', 'archer', 'ghoul'], trick: 'bones', every: 8, line: 'Hắn nhổ đinh ở nắp hòm, đem đóng lại vào thân cây.' },
  ],
  swamp: [
    { type: 'cultist', camp: 0.4, hp: 1700, name: 'Bà Vú Hạnh', title: 'Người Ru Dưới Nước', affixes: ['halo'], guards: ['ghoul', 'ghoul', 'ghoul', 'ghoul'], trick: 'lull', every: 9, line: 'Bao nhiêu cái nôi thả xuống, bà ru đủ bấy nhiêu.' },
    { type: 'ghoul', camp: 0.85, hp: 1700, name: 'Cậu Lặn', title: 'Kẻ Đi Tìm Bà Đỡ', affixes: ['swift', 'leech'], guards: ['hound', 'hound', 'ghoul'], trick: 'trail', every: 7, line: 'Cậu lội xuống kéo bà đỡ lên. Đầm giữ luôn cả cậu.' },
  ],
  ash: [
    { type: 'knight', camp: 0.4, hp: 1700, name: 'Tổ Trưởng Oda', title: 'Người Gọi Tên Vào Lò', affixes: ['burst'], guards: ['cultist', 'ghoul', 'ghoul', 'ghoul'], trick: 'embers', every: 8, line: 'Ông gọi từng tên. Tới tên mình, ông cũng bước vào.' },
    { type: 'hound', camp: 0.85, hp: 1900, name: 'Mạt Sắt', title: 'Con Chó Dưới Đe', affixes: ['ember', 'swift'], guards: ['hound', 'hound'], trick: 'dash', every: 6, line: 'Nó ngủ được khi Gorrim đập búa. Búa đã dừng lâu rồi.' },
  ],
  abbey: [
    { type: 'cultist', camp: 0.4, hp: 1700, name: 'Sơ Beda', title: 'Người Giật Dây Chuông', affixes: ['bond'], guards: ['cultist', 'archer', 'archer'], trick: 'toll', every: 9, line: 'Sơ giật chuông tới sáng. Không ai bảo sơ thôi.' },
    { type: 'brute', camp: 0.85, hp: 1500, name: 'Ông Fenn Điếc', title: 'Người Đứng Dưới Tháp', affixes: ['rage'], guards: ['knight', 'ghoul', 'ghoul'], trick: 'cargo', every: 8, line: 'Cả thành nghe chuông nhỏ. Ông hỏi, không ai chịu đáp.' },
  ],
  frost: [
    { type: 'shard', camp: 0.4, hp: 2100, name: 'Sơ Tilde', title: 'Người Quỳ Sau Cùng', affixes: ['halo'], guards: ['shard', 'shard', 'shard', 'shard'], trick: 'gale', every: 8, line: 'Các sơ khác đứng dậy cả rồi. Không ai lay vai sơ.' },
    { type: 'revenant', camp: 0.85, hp: 1350, name: 'Phu Khiêng Dag', title: 'Người Khiêng Hòm Rỗng', affixes: ['iron'], guards: ['wraith', 'archer', 'archer'], trick: 'chains', every: 9, line: 'Cỗ hòm nhẹ quá. Ông không dám mở ra xem.' },
  ],
  mill: [
    { type: 'brute', camp: 0.4, hp: 1500, name: 'Ông Cả Cối', title: 'Kẻ Đẩy Cối Đêm Lặng Gió', affixes: ['iron'], guards: ['ghoul', 'ghoul', 'ghoul', 'ghoul'], trick: 'sails', every: 9, line: 'Đêm nào hết gió, ông ghé vai đẩy. Chưa ai bảo ông nghỉ.' },
    { type: 'ghoul', camp: 0.85, hp: 1700, name: 'Mụ Liềm', title: 'Người Gặt Sau Cùng', affixes: ['swift'], guards: ['hound', 'hound', 'archer'], trick: 'sweep', every: 7, line: 'Cả đội về hết rồi. Mụ còn nợ nửa luống.' },
  ],
  salt: [
    { type: 'salter', might: 0.65, name: 'Bà Tám Gánh', title: 'Người Gánh Muối Đêm', affixes: ['leech'], guards: ['salter', 'hound', 'hound'], trick: 'spill', every: 7, line: 'Đôi quang gánh không còn, vai bà vẫn lệch.' },
    { type: 'hound', name: 'Vện', title: 'Con Chó Đợi Chủ', affixes: ['swift', 'rage'], guards: ['hound', 'hound', 'hound'], trick: 'dash', every: 6, line: 'Nó ngửi từng người đi qua. Chưa phải ai cả.' },
  ],
  harbor: [
    { type: 'drowned', name: 'Tư Bốc Vác', title: 'Phu Cầu Tàu Số Bảy', affixes: ['halo'], guards: ['ghoul', 'ghoul', 'ghoul', 'ghoul'], trick: 'cargo', every: 8, line: 'Hàng còn dưới nước. Hắn vẫn vác lên đủ chuyến.' },
    { type: 'archer', might: 0.65, name: 'Lính Gác Ines', title: 'Người Bắn Pháo Hiệu', affixes: ['blink'], guards: ['archer', 'ghoul', 'ghoul'], trick: 'sweep', every: 7, line: 'Cô bắn mãi mà không tàu nào trả lời.' },
  ],
  coral: [
    { type: 'siren', name: 'Cô Dâu Lidia', title: 'Người Đợi Chuyến Sớm', affixes: ['blink'], guards: ['siren', 'salter', 'salter'], trick: 'gale', every: 9, line: 'San hô mọc đúng hình tấm khăn che mặt.' },
    { type: 'knight', name: 'Ông Soát Vé', title: 'Kẻ Đếm Hàng', affixes: ['rage'], guards: ['cultist', 'cultist', 'ghoul', 'ghoul', 'ghoul'], trick: 'swell', every: 8, line: 'Không vé thì đứng lại. Có vé cũng đứng lại.' },
  ],
};

// Chiêu riêng. Tất cả đi qua `combat.strike` nên có vạch đỏ, và tự hủy khi chủ gục hay choáng.
const line = (m, yaw, length, width) => ({ type: 'line', x: m.x, z: m.z, yaw, length, width });
const boom = (g, at, color, n = 14) => {
  g.particles.emit({ x: at.x, y: 0.2, z: at.z, count: n, color, color2: 0x181420, radius: 0.8, spread: 0.6, speed: 4.5, up: 3, gravity: 9, size: 0.2, life: 0.7 });
  g.audio.play('slam', { x: at.x, z: at.z, volume: 0.45 });
};
const along = (g, s, color) => { for (let d = 1; d < s.length; d += 1.6) g.particles.emit({ x: s.x + Math.sin(s.yaw) * d, y: 0.15, z: s.z + Math.cos(s.yaw) * d, count: 5, color, color2: 0x181420, radius: s.width * 0.4, spread: 0.3, dir: [0, 1, 0], speed: 3.5, gravity: 7, size: 0.2, life: 0.6 }); };
// Goòng chạy tay không người đẩy: chỉ là hình, đòn nằm ở vạch đỏ. `until` để goòng tự biến mất khi trận bị bỏ dở.
let cart = null;
export function roll(g, m, s, due, model = prop('hall_mine_sarcophagus0')) {
  if (!model) return;
  g.combat.after(due - 0.32, () => {
    cart ??= new Mesh(model.geometry, model.material);
    g.scene.add(cart); // không gắn theo cha của `m`: người chơi chạy xa thì hình nó bị gỡ khỏi cảnh, cha là null
    cart.rotation.y = s.yaw + TAU / 4;
    g.audio.play('chain', { x: s.x, z: s.z, volume: 0.6 });
    g.combat.during(0.64, (k) => { // ngắn hơn khoảng cách hai chuyến, vì cả ba chuyến dùng chung một goòng
      const d = k * s.length, x = s.x + Math.sin(s.yaw) * d, z = s.z + Math.cos(s.yaw) * d;
      cart.visible = k < 1;
      cart.until = g.time + 0.1;
      cart.position.set(x, Math.abs(Math.sin(k * 26)) * 0.06, z);
      g.particles.emit({ x, y: 0.12, z, count: 2, color: 0xffc070, color2: 0x5a2010, radius: 0.5, spread: 0.6, speed: 3, up: 1.5, gravity: 9, size: 0.1, life: 0.35 });
    });
  }, m);
}
const TRICKS = {
  // Gõ ba tiếng: trái, phải, rồi thẳng mặt.
  knock(g, m, t) {
    const yaw = yawTo(m, t);
    [0.75, -0.75, 0].forEach((a, i) => {
      const s = { type: 'cone', x: m.x, z: m.z, yaw: yaw + a, radius: 6, arc: 1.3 };
      g.combat.strike(s, 1 + i * 0.55, m.damage * 0.8, m, () => { boom(g, { x: m.x + Math.sin(s.yaw) * 3, z: m.z + Math.cos(s.yaw) * 3 }, 0x9a8468, 18); g.camera.shake(0.15); }, i > 0);
    });
    return 1;
  },
  // Ru: hai đứa dưới bùn ngồi dậy ngoài một vòng nước bao quanh bà.
  lull(g, m) {
    const s = { type: 'circle', x: m.x, z: m.z, radius: 4 };
    g.combat.strike(s, 1.3, m.damage, m, () => {
      boom(g, s, 0x6fae7a, 30);
      if (g.monsters.active.filter((o) => o.alive && !o.room).length < 4) for (const a of [1.6, -1.6]) g.monsters.summon(m.x + Math.sin(m.yaw + a) * 3, m.z + Math.cos(m.yaw + a) * 3, m.level * 0.8);
    });
    return 1.3;
  },
  // Bùn sôi chạy một hàng tới chân người rồi vượt quá.
  trail(g, m, t) {
    const yaw = yawTo(m, t);
    for (let i = 0; i < 6; i++) {
      const s = { type: 'circle', x: m.x + Math.sin(yaw) * (1.8 + i * 2), z: m.z + Math.cos(yaw) * (1.8 + i * 2), radius: 1.5 };
      g.combat.strike(s, 0.8 + i * 0.2, m.damage * 0.9, m, () => boom(g, s, 0x7fae4a), i > 0);
    }
    return 1;
  },
  // Than rơi rải rác quanh người, không cụm nào đè lên cụm nào.
  embers(g, m, t) {
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4, r = i ? 1.9 * Math.sqrt(i * 1.6) : 0, s = { type: 'circle', x: t.x + Math.sin(a) * r, z: t.z + Math.cos(a) * r, radius: 1.35 };
      g.combat.strike(s, 1 + (i % 3) * 0.4, m.damage * 0.8, m, () => { boom(g, s, 0xff9a3a); if (i < 3) g.audio.play('explosion', { x: s.x, z: s.z, volume: 0.4 }); }, i > 0);
    }
    return 1.2;
  },
  // Chuông đánh từ ngoài vào trong: đợi vành ngoài tắt rồi lùi ra.
  toll(g, m) {
    [[6, 9], [3, 6], [0, 3]].forEach(([inner, outer], i) => {
      const s = { type: 'ring', x: m.x, z: m.z, inner, outer };
      g.combat.strike(s, 1.2 + i * 0.7, m.damage * 0.85, m, () => { g.effects.shockwave(m.x, m.z, { radius: outer, color: 0xe8d8a0, duration: 0.35 }); g.audio.play('bell', { x: m.x, z: m.z, volume: 0.6 }); }, i > 0);
    });
    return 1.6;
  },
  // Ba đường xích xòe quạt: đứng giữa hai đường là thoát.
  chains(g, m, t) {
    const yaw = yawTo(m, t);
    [-0.62, 0, 0.62].forEach((a, i) => { const s = line(m, yaw + a, 11, 1.3); g.combat.strike(s, 1.25, m.damage * 0.7, m, () => { along(g, s, 0x7fc4cc); if (!i) g.audio.play('slam', s); }, i > 0); });
    return 1.25;
  },
  // Rót gang: bốn rãnh lửa chữ thập, rồi bốn rãnh chéo.
  pour(g, m, t) {
    const yaw = yawTo(m, t);
    for (let i = 0; i < 8; i++) { const s = line(m, yaw + (i % 4) * (TAU / 4) + (i > 3 ? TAU / 8 : 0), 10, 1.5); g.combat.strike(s, i > 3 ? 2 : 1.2, m.damage * 0.6, m, () => { along(g, s, 0xff8a3a); if (i % 4 === 0) g.audio.play('explosion', { x: m.x, z: m.z, volume: 0.6 }); }, i % 4 > 0); }
    return 2;
  },
  // Xương trồi quanh chân: một cụm đúng chỗ đang đứng, năm cụm vây ngoài, chừa một khe.
  bones(g, m, t) {
    const gap = g.rng.range(0, TAU);
    for (let i = 0; i < 6; i++) {
      const a = gap + i * (TAU / 6), s = i ? { type: 'circle', x: t.x + Math.sin(a) * 3.4, z: t.z + Math.cos(a) * 3.4, radius: 1.5 } : { type: 'circle', x: t.x, z: t.z, radius: 1.8 };
      g.combat.strike(s, i ? 1.5 : 1.1, m.damage * 0.9, m, () => { g.effects.boneSpikes(s.x, s.z, { radius: s.radius, duration: 0.8 }); g.audio.play('bone', { x: s.x, z: s.z, volume: 0.4 }); }, i > 1);
    }
    return 1.1;
  },
  // Gió quét vành ngoài: phải chạy vào sát người nó.
  gale(g, m) {
    const s = { type: 'ring', x: m.x, z: m.z, inner: 3.4, outer: 8.5 };
    g.combat.strike(s, 1.6, m.damage * 0.8, m, () => {
      for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, r = 4 + (i % 4) * 1.7; g.particles.emit({ x: m.x + Math.sin(a) * r, y: 0.4, z: m.z + Math.cos(a) * r, count: 2, color: 0xcfeaff, color2: 0x20405c, radius: 0.4, spread: 0.2, dir: [Math.cos(a), 0.4, -Math.sin(a)], speed: 7, drag: 2, size: 0.26, life: 0.7 }); }
      g.audio.play('mist', { x: m.x, z: m.z });
    });
    return 1.6;
  },
  // Sóng tạt từng làn song song: làn lẻ trước, làn chẵn sau.
  swell(g, m, t) {
    const yaw = yawTo(m, t), c = Math.cos(yaw), n = Math.sin(yaw);
    for (let i = -3; i <= 3; i++) {
      const late = i % 2 === 0, s = { type: 'line', x: m.x + c * i * 2, z: m.z - n * i * 2, yaw, length: 12, width: 1.7 };
      g.combat.strike(s, late ? 2 : 1.2, m.damage * 0.75, m, () => { along(g, s, 0x6fd8e0); if (!i || i === 1) g.audio.play('mist', { x: s.x, z: s.z, volume: 0.6 }); }, i !== 0 && i !== 1);
    }
    return 2;
  },
  // Đổ muối ba vũng quanh người mục tiêu: chỉ chậm, không đau.
  spill(g, m, t) {
    for (let i = 0; i < 3; i++) { const a = g.rng.range(0, TAU), s = { type: 'circle', x: t.x + Math.sin(a) * i * 1.6, z: t.z + Math.cos(a) * i * 1.6, radius: 2 }; g.combat.strike(s, 0.9 + i * 0.25, m.damage * 0.5, m, () => { g.monsters.brine(s.x, s.z); boom(g, s, 0xffd8dc, 8); }, i > 0); }
    return 0.9;
  },
  // Lao một mạch dài qua người mục tiêu, để lại vệt báo trước.
  dash(g, m, t) {
    const s = line(m, yawTo(m, t), 10, 1.5), from = { x: m.x, z: m.z };
    g.combat.strike(s, 0.85, m.damage, m, () => {
      along(g, s, 0xd8c8b0);
      const far = findPath(g.dungeon, from.x, from.z, from.x + Math.sin(s.yaw) * 8, from.z + Math.cos(s.yaw) * 8, m.r).at(-1);
      if (far) m.place(far.x, far.z);
    });
    return 0.85;
  },
  // Thả hàng: năm kiện rơi nối nhau, đuổi theo chân người.
  cargo(g, m, t) {
    const drop = (i) => {
      const s = { type: 'circle', x: t.x, z: t.z, radius: 1.9 };
      g.combat.strike(s, 0.95, m.damage * 0.75, m, () => { boom(g, s, 0x9a8468); g.camera.shake(0.12); }, i > 0);
    };
    drop(0);
    for (let i = 1; i < 5; i++) g.combat.after(i * 0.45, () => drop(i), m);
    return 1;
  },
  // Cánh cối: bốn vạch chữ thập quay dần quanh nó, đứng ở khe giữa hai cánh rồi xoay theo.
  sails(g, m, t) {
    const yaw = yawTo(m, t), side = g.rng.chance(0.5) ? 1 : -1;
    const blow = (turn) => {
      for (let i = 0; i < 4; i++) {
        const s = line(m, yaw + i * (Math.PI / 2) + side * turn * 0.5, 10, 1.7);
        g.combat.strike(s, 1, m.damage * 0.7, m, () => { along(g, s, 0xe8c878); if (!i) g.audio.play('slash3', { x: m.x, z: m.z, volume: 0.7 }); }, i > 0);
      }
    };
    blow(0);
    for (const turn of [1, 2]) g.combat.after(turn * 0.8, () => blow(turn), m); // vạch nhịp sau chỉ hiện khi nhịp trước sắp bổ xuống
    return 2.6;
  },
  // Ba chuyến goòng cắt ngang chỗ người đứng, chuyến sau chạy ngược chuyến trước.
  haul(g, m, t) {
    const yaw = yawTo(m, t) + TAU / 4, dx = Math.sin(yaw), dz = Math.cos(yaw), side = g.rng.chance(0.5) ? 3 : -3;
    [0, side, -side].forEach((off, i) => {
      const x = t.x - dz * off, z = t.z + dx * off, flip = i % 2 ? -1 : 1;
      const reach = (k) => { let d = 0; while (d < 9 && canStand(g.dungeon, x + dx * k * (d + 1), z + dz * k * (d + 1), 0.4)) d++; return d; };
      const from = reach(-flip), s = { type: 'line', x: x - dx * flip * from, z: z - dz * flip * from, yaw: yaw + (flip < 0 ? TAU / 2 : 0), length: from + reach(flip), width: 2 }, due = 1.1 + i * 0.65;
      if (s.length < 3) return;
      g.combat.strike(s, due, m.damage * 0.8, m, () => { along(g, s, 0xffd8cc); g.camera.shake(0.12); g.audio.play('slam', { x, z, volume: 0.6 }); }, i > 0);
      roll(g, m, s, due);
    });
    return 1.5;
  },
  // Mũi khâu: sợi chỉ đỏ đâm chéo qua lại, mũi sau nối đúng đuôi mũi trước, đi xuyên qua chỗ người đứng.
  stitch(g, m, t) {
    const yaw = yawTo(m, t), side = g.rng.chance(0.5) ? 2.6 : -2.6, dx = Math.sin(yaw), dz = Math.cos(yaw);
    const hole = (i) => { const d = 0.6 + i * 2.3, w = i % 2 ? side : -side; return { x: m.x + dx * d + dz * w, z: m.z + dz * d - dx * w }; };
    for (let i = 0; i < 6; i++) {
      const a = hole(i), b = hole(i + 1), s = { type: 'line', x: a.x, z: a.z, yaw: yawTo(a, b), length: Math.hypot(b.x - a.x, b.z - a.z), width: 1.25 };
      g.combat.strike(s, 0.9 + i * 0.2, m.damage * 0.7, m, () => { along(g, s, 0xe03a50); g.effects.beam(a, b, { color: 0xff2a4a, color2: 0x4a0410, duration: 0.5, width: 0.4 }); g.audio.play('shoot', { x: b.x, z: b.z, volume: 0.4 }); }, i > 0);
    }
    return 1.2;
  },
  // Pháo hiệu quét quạt: năm vạch nối nhau từ trái sang phải.
  sweep(g, m, t) {
    const yaw = yawTo(m, t), side = g.rng.chance(0.5) ? 1 : -1;
    for (let i = 0; i < 5; i++) { const s = line(m, yaw + side * (i - 2) * 0.3, 13, 1.2); g.combat.strike(s, 0.9 + i * 0.28, m.damage * 0.65, m, () => { along(g, s, 0xffb060); g.audio.play(m.type === 'archer' ? 'shoot' : 'slash2', { x: m.x, z: m.z, volume: 0.5 }); }, i > 0); }
    return 1.4;
  },
};

export class Wardens {
  constructor(game) {
    this.game = game;
    this.foes = [];
    this.bands = [];
  }

  get memo() { return this.game.zones.current.memo; }

  /** Kẻ có tên đang giao chiến gần nhất, cho thanh tên lớn; null là không có. */
  get here() {
    const p = this.game.player;
    let best = null, bestD = SEEN;
    for (const m of this.foes) {
      const d = Math.hypot(m.x - p.x, m.z - p.z);
      if (m.alive && m.warden && m.target && m.awake && d < bestD) { best = m; bestD = d; }
    }
    return best;
  }

  /** Vùng vừa vào: đặt kẻ có tên chưa hạ trong vòng này. Gọi lại bao nhiêu lần cũng được. */
  settle(record) {
    this.foes = record.monsters?.active.filter((m) => m.alive && m.warden) ?? [];
    this.bands = this.bands.filter((b) => b.boss.alive && b.boss.warden); // bầy của ô cảnh khác vẫn giữ, chỉ đứng yên
    if (record.memo.hoard && !record.memo.looted) {
      record.memo.hoard = this.#clear(record.memo.hoard, record.map); // rương để lại từ trước khi phòng cuối có thêm cổng
      this.#leave(record);
    }
    if (!record.monsters || record.map.region !== record.id) return;
    const def = WARDENS[record.id];
    if (def && !record.memo.warden && !this.foes.length) this.#guard(record, record.map.end, def, BIG);
    ROVERS[record.id]?.forEach((d, i) => { if (!record.memo[`rover${i}`] && !this.foes.some((m) => m.warden === d)) (d.camp == null ? this.#rove(record, d) : this.#stand(record, d)); });
  }

  // Bầy của phòng cuối nhường chỗ cho kẻ giữ hầm và hộ vệ.
  #guard({ map, monsters }, room, def, size) {
    const p = this.game.player, cx = toWorld(room.cx), cz = toWorld(room.cz);
    monsters.dismiss((m) => m.room === room && !m.quest);
    Object.assign(room, { clearedAt: null, pack: 'warden' });
    const near = Math.hypot(p.x - cx, p.z - cz) < APART, keep = near ? APART : 2.5;
    const back = Math.atan2(cx - toWorld(map.start.cx), cz - toWorld(map.start.cz));
    // Quét vòng từ phía xa cửa hầm: chỗ đầu tiên đứng được và không sát người vừa tới.
    const seat = (r, from, reach) => {
      for (let i = 0; i < 48; i++) {
        const a = from + Math.ceil(i / 2) * (i % 2 ? 0.26 : -0.26), at = monsters.seat(room, cx + Math.sin(a) * reach, cz + Math.cos(a) * reach, r);
        if (at && Math.hypot(at.x - cx, at.z - cz) >= 2.5 && (!near || Math.hypot(at.x - p.x, at.z - p.z) >= keep)) return at;
      }
      return null;
    };
    const reach = near ? APART + 1 : ASIDE, at = seat(1, back, reach) ?? { x: cx + Math.sin(back) * 3, z: cz + Math.cos(back) * 3 };
    room.px = at.x;
    room.pz = at.z;
    this.#crown(monsters.spawn(def.type, at.x, at.z, room, room.level * size.level, { elite: true, yaw: back + Math.PI, affixes: def.affixes }), def, size);
    def.guards.forEach((type, i) => {
      const q = seat(0.6, back + (i - (def.guards.length - 1) / 2) * 0.55, reach + (i % 2 ? 1.6 : -0.6));
      if (q) monsters.spawn(type, q.x, q.z, room, room.level, { yaw: back + Math.PI });
    });
  }

  // Bãi cố định: bản đồ vùng cũ không đổi cả ván nên lần nào nó cũng đứng đúng chỗ ấy.
  #stand(record, def) {
    const { map, monsters } = record, doors = [{ x: map.start.cx, z: map.start.cz }, map.waypoint, ...map.exits].filter(Boolean);
    const camps = monsters.rooms.filter((r) => doors.every((d) => Math.hypot(r.cx - d.x, r.cz - d.z) * CELL > CLEAR));
    const room = camps[Math.floor(def.camp * camps.length)];
    if (room) this.#guard(record, room, def, ROVER);
  }

  #rove({ map, monsters }, def) {
    const g = this.game, { player: p } = g;
    const camps = map.rooms.filter((r) => r.kind === 'normal' && Math.hypot(toWorld(r.cx) - p.x, toWorld(r.cz) - p.z) > AWAY);
    if (!camps.length) return;
    const camp = g.rng.pick(camps), x = toWorld(camp.cx), z = toWorld(camp.cz);
    const band = Object.assign(newBand(x, z, levelAt(map, x, z, g.zones.depth)), { path: [], camps: map.rooms.filter((r) => r.kind === 'normal') });
    const put = (type, dx, dz, k, opts) => { const at = nearestFree(map, x + dx, z + dz); return Object.assign(monsters.spawn(type, at.x, at.z, band, band.level * k, opts), { dx, dz }); };
    band.boss = this.#crown(put(def.type, 0, 0, ROVER.level, { elite: true, affixes: def.affixes }), def, ROVER);
    band.team = [band.boss, ...def.guards.map((type, i) => { const a = (i / def.guards.length) * TAU; return put(type, Math.sin(a) * 2.6, Math.cos(a) * 2.6, 1); })];
    this.bands.push(band);
  }

  #crown(m, def, { hp: base, scale }) {
    const hp = def.hp ?? base;
    m.brunt = 1;
    m.damage *= (def.might ?? 1) / Math.sqrt(sharp(m.level, m.dire, m.far)); // kẻ có tên đã chỉnh sức riêng nên chỉ nhận một phần
    m.warden = def;
    m.name = `${def.name}, ${def.title}`;
    m.maxHp = m.hp = Math.round((m.maxHp / (m.def.hp * (m.def.elite ? 1 : m.def.champ ?? 7))) * hp);
    m.rig.group.scale.setScalar(m.def.elite ? scale * 0.85 : scale);
    m.trickAt = 0;
    this.foes.push(m);
    return m;
  }

  kill(m) {
    const def = m.warden;
    if (!def) return;
    const g = this.game, { rng, drops, zones } = g, { memo, id } = zones.current, side = def === WARDENS[id];
    m.warden = null; // xác được dùng lại cho con khác
    this.foes = this.foes.filter((f) => f !== m);
    memo[side ? 'warden' : `rover${ROVERS[id]?.indexOf(def)}`] = true;
    drops.spawn(m.x, m.z, 0, drops.loot(this.power, 2));
    for (let i = side ? 7 : 4; i > 0; i--) drops.spawn(m.x, m.z, Math.round(rng.range(14, 26) * m.level), null);
    if (side) {
      g.feats?.bump(`warden:${id}`);
      memo.hoard = this.#clear(m, zones.current.map);
      this.#leave(zones.current);
    }
    g.audio.play('legendary', m);
    g.ui.banner(def.name.toUpperCase(), side ? 'Đã nằm xuống. Có một chiếc rương ở lại.' : 'Đã thôi đi.');
  }

  // Gục ngay trên cổng thì rương dạt ra, không thì bấm F mở rương lại thành qua cổng.
  #clear({ x, z }, map) {
    for (const e of map.exits) {
      const ex = toWorld(e.x), ez = toWorld(e.z);
      if (Math.hypot(x - ex, z - ez) >= 3) continue;
      for (let i = 0; i < 16; i++) {
        const a = Math.atan2(x - ex, z - ez) + (i / 16) * TAU, qx = ex + Math.sin(a) * 3.5, qz = ez + Math.cos(a) * 3.5;
        if (canStand(map, qx, qz, 0.9)) return { x: qx, z: qz };
      }
    }
    return { x, z };
  }

  // Rương là một phần của cảnh vùng: cảnh dựng lại thì đặt lại.
  #leave(record) {
    const { site } = record;
    if (site && !site.parts.some((o) => o instanceof Hoard)) site.parts.push(new Hoard(this.game, record));
  }

  get power() { return itemPower(this.game.zones.depth) + (this.game.dungeon.tier ?? 1) - 1; }

  /** Mở rương kẻ giữ hầm để lại; mở rồi thì cả vòng không mở được nữa. */
  open() {
    const { drops, rng, audio, ui } = this.game, { memo } = this, at = memo.hoard;
    if (!at || memo.looted) return;
    memo.looted = true;
    drops.spawn(at.x, at.z, 0, drops.loot(this.power, 2));
    drops.spawn(at.x, at.z, 0, drops.loot(this.power, 1));
    drops.spawn(at.x, at.z, 0, null, matDrop(rollGem(rng), 1));
    audio.play('reveal', at);
    ui.toast('Rương của kẻ giữ hầm đã mở', '#ffcf7a');
  }

  update(dt) {
    const g = this.game, now = g.time;
    if (cart?.visible && now > cart.until) cart.visible = false;
    for (const m of this.foes) {
      const { warden: def, target: t } = m;
      if (!def || !m.alive || !m.awake || !t?.alive) continue;
      if (!m.trickAt) { // lần đầu thấy người
        m.trickAt = now + 3;
        if (def === WARDENS[g.zones.id]) g.feats?.bump(`met:${g.zones.id}`); // hải đồ ghi tên kẻ giữ hầm từ lúc này
        g.ui.banner(def.name.toUpperCase(), def.line);
        g.audio.play('roar', { x: m.x, z: m.z, volume: 0.8 });
      }
      if (now < m.trickAt || m.act || m.invulnerable || now < m.stunUntil || !m.sees || Math.hypot(t.x - m.x, t.z - m.z) > 14) continue; // 14: kẻ bắn xa lùi quá 11 vẫn phải tung được
      m.trickAt = now + def.every;
      m.yaw = yawTo(m, t);
      const wind = TRICKS[def.trick](g, m, t);
      m.perform('cast', wind, 0.9, null);
      m.coolUntil = now + wind + 1.4;
    }
    for (const band of this.bands) if (this.foes.includes(band.boss)) this.#walk(band, dt);
  }

  // Đi từ bãi này sang bãi khác. Quái tự về `home` nên chỉ cần dời `home`; đang đánh nhau thì thôi.
  #walk(band, dt) {
    const g = this.game, { player: p, dungeon: map } = g, team = band.team;
    for (let i = team.length - 1; i >= 0; i--) if (!team[i].alive || team[i].room !== band) team.splice(i, 1); // đã chết, có thể đang là con khác
    if (!team.length || team.some((m) => m.target && m.awake)) return;
    if (!band.path.length) {
      const next = g.rng.pick(band.camps);
      band.path = findPath(map, band.px, band.pz, toWorld(next.cx), toWorld(next.cz), 0.8);
      if (!band.path.length) return;
    }
    const [q] = band.path, dx = q.x - band.px, dz = q.z - band.pz, l = Math.hypot(dx, dz), v = Math.min(l, LEISURE * dt);
    if (l < 0.3) band.path.shift();
    else { band.px += (dx / l) * v; band.pz += (dz / l) * v; }
    const hidden = Math.hypot(band.px - p.x, band.pz - p.z) > 36;
    for (const m of team) {
      const x = band.px + m.dx, z = band.pz + m.dz;
      if (!canStand(map, x, z, m.r)) continue;
      m.homeX = x;
      m.homeZ = z;
      if (hidden && !m.awake) m.place(x, z);
    }
  }
}
