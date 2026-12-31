import { HITS } from '../../combat/combo.js';

export default {
  id: 'paladin', name: 'Thánh Kỵ Sĩ', rig: 'paladin', role: 'Khiên và hào quang',
  blurb: 'Đức tin là một tấm khiên. Khi khiên vỡ thì còn cây búa.',
  base: { damage: 22, armor: 60, crit: 0.1, critDamage: 1.8, maxHp: 290 },
  /* Đòn thường: số đo như đòn chung, chỉ khác hình. Nhịp 1 khiên nện tóe lửa và khựng hình, nhịp 2 mũi đâm trắng xanh, nhịp 3 bổ nứt đất. */
  strike(g, p, { mult, radius, arc, knock, heavy, bash }) {
    const { x, z, yaw } = p, sin = Math.sin(yaw), cos = Math.cos(yaw), hit = g.combat.sweep(p, { type: 'cone', x, z, yaw, radius, arc }, mult, { knock });
    if (hit) p.energy = Math.min(p.maxEnergy, p.energy + (heavy ? 11 : 7));
    const at = { x: x + sin * 1.7, z: z + cos * 1.7 }, dust = (count, speed) => g.particles.emit({ ...at, y: 0.2, count, color: 0x8a7e6c, color2: 0x201c18, blend: 'normal', radius: 0.5, spread: 0.7, dir: [sin * 0.6, 0.7, cos * 0.6], speed, drag: 2, gravity: 3, size: 0.5, life: 0.7 });
    if (bash) {
      g.holyFx?.clang(at.x, 1.35, at.z, { radius: hit ? 1.7 : 1.05, duration: 0.26 });
      dust(9, 4);
      if (!hit) return;
      g.particles.emit({ ...at, y: 1.3, count: 16, color: 0xffd890, color2: 0x6a3408, dir: [sin, 0.35, cos], spread: 0.6, speed: 9, gravity: 9, drag: 2.4, size: 0.12, life: 0.45, radius: 0.25 });
      g.combat.hitStop(0.045);
      g.camera.shake(0.16);
      return;
    }
    if (!heavy) return g.effects.slash(x, z, yaw, { radius: radius * 1.12, arc: 0.5, color: 0xd4e4ff, duration: 0.2 });
    g.effects.slash(x, z, yaw, { radius, arc: arc + 0.2, color: p.gleam, duration: 0.24 });
    g.holyFx?.crater(at.x, at.z, { radius: 1.2, last: 6, height: 0.4, yaw });
    g.decals?.add(at.x, at.z, { kind: 'crack', radius: 1.6, color: p.gleam, life: 6, yaw });
    g.debris?.burst(at.x, 0.2, at.z, { kind: 'stone', count: 6, speed: 3.6, up: 4, color: 0x6a5c48 });
    dust(20, 5);
    g.audio.play('slam', { ...at, volume: 0.5 });
    g.camera.shake(0.28);
  },
  speed: 7.2, reach: 2.6, hits: HITS.map((h, i) => (i ? h : { ...h, sound: 'shield', bash: true })), gleam: 0xffb648, dash: [0xffc870, 0x4a3208, 0x9a7a2a],
  free: 'pal_smite', peak: 'Đại Thánh Kỵ Sĩ',
  branches: { zeal: 'Thánh Chiến', wrath: 'Hào Quang Phạt', ward: 'Hào Quang Hộ' },
  colors: { zeal: '#ffd45a', wrath: '#ff8f5a', ward: '#9fc4ff' },
  layout: {
    zeal: {
      skills: [['pal_smite', 0], ['pal_zeal', 1], ['pal_charge', 2], ['pal_hammer', 3], ['pal_blade', 4], ['pal_dawn', 5]],
      passives: [
        ['zeal_edge', 0, 'Lưỡi Kiếm Sám Hối', '+3% tỷ lệ chí mạng mỗi bậc.'],
        ['zeal_fervor', 1, 'Nhiệt Thành', 'Hạ quái xong, bạn gây thêm 6% sát thương mỗi bậc trong 4 giây.'],
        ['zeal_weight', 2, 'Sức Nặng Đức Tin', '+7% sát thương mỗi bậc lên quái đang chậm hoặc choáng.'],
        ['zeal_giant', 3, 'Diệt Cự Ma', '+6% sát thương mỗi bậc lên tinh anh và boss.'],
      ],
      key: ['zeal_key', 'Nhát Thứ Bảy', 'Cứ bảy lần bạn đánh trúng, lần thứ bảy gọi một cột sáng giáng xuống kẻ đó, gây 160% sát thương trong 2 mét. Nhiều nhất 1 lần mỗi giây.'],
    },
    wrath: {
      skills: [['pal_fire', 0], ['pal_fist', 1], ['pal_might', 2], ['pal_freeze', 3], ['pal_conviction', 4], ['pal_judge', 5]],
      passives: [
        ['wrath_oil', 0, 'Dầu Thánh', 'Mọi hào quang, Thiên Phạt và Ngày Phán Xét gây thêm 6% sát thương mỗi bậc.'],
        ['wrath_reach', 1, 'Vòng Ấn Rộng', 'Hào quang rộng thêm 0,6 mét mỗi bậc.'],
        ['wrath_storm', 2, 'Sấm Truyền', 'Quái trúng Thiên Phạt hoặc Ngày Phán Xét chịu thêm 5% sát thương mỗi bậc trong 4 giây.'],
        ['wrath_anger', 3, 'Cơn Giận Chính Trực', 'Còn hào quang đang bật thì gây thêm 5% sát thương mỗi bậc.'],
      ],
      key: ['wrath_key', 'Trời Không Ngủ', 'Khi có hào quang đang bật, cứ 2 giây một tia sét thánh giáng xuống một kẻ địch trong vòng, gây 110% sát thương.'],
    },
    ward: {
      skills: [['pal_shield', 0], ['pal_vigor', 1], ['pal_thorns', 2], ['pal_prayer', 3], ['pal_redeem', 4], ['pal_salvation', 5]],
      passives: [
        ['ward_plate', 0, 'Giáp Truyền Đời', '+14 giáp mỗi bậc.'],
        ['ward_faith', 1, 'Đức Tin Thành Thép', 'Gây thêm 6% sát thương mỗi bậc khi đang có lá chắn.'],
        ['ward_life', 2, 'Thân Thể Thánh Hiến', '+5% máu tối đa mỗi bậc.'],
        ['ward_calm', 3, 'Tĩnh Nguyện', '+6 năng lượng tối đa và +0,7 năng lượng hồi mỗi giây, mỗi bậc.'],
      ],
      key: ['ward_key', 'Không Thể Lay Chuyển', 'Máu xuống dưới 35% thì tự dựng lá chắn bằng 30% máu tối đa trong 6 giây. Hồi 30 giây.'],
    },
  },
  upgrades: {
    pal_smite: [['pal_smite_long', 'Choáng Váng', 'Choáng lâu thêm 0,6 giây.'], ['pal_smite_wave', 'Dội Khiên', 'Cú đập phóng một luồng sáng dài 7 mét ra sau mục tiêu, gây 60% của đòn gốc.']],
    pal_zeal: [['pal_zeal_seven', 'Bảy Nhát', 'Chém 7 nhát thay vì 5.'], ['pal_zeal_sip', 'Máu Tử Đạo', 'Mỗi nhát có trúng hồi 0,8% máu tối đa.']],
    pal_charge: [['pal_charge_path', 'Vệt Thánh Hỏa', 'Để lại vệt lửa thánh 3 giây trên đường húc, mỗi nửa giây gây 35% sát thương, tăng theo bậc chiêu.'], ['pal_charge_quick', 'Không Kìm Cương', 'Mỗi quái bị húc trúng giảm 0,7 giây hồi chiêu, tối đa 3,5 giây.']],
    pal_hammer: [['pal_hammer_twin', 'Song Búa', 'Ném hai búa đối diện nhau, mỗi búa gây 60% sát thương.'], ['pal_hammer_follow', 'Búa Theo Chủ', 'Vòng xoáy lấy bạn làm tâm và đi theo bạn.']],
    pal_blade: [['pal_blade_stay', 'Cắm Sâu', 'Kiếm đứng lại lâu thêm 3 giây.'], ['pal_blade_pull', 'Đất Thánh Gọi', 'Mỗi nhịp sáng kéo quái thường lại gần kiếm 1,5 mét.']],
    pal_dawn: [['pal_dawn_long', 'Ngày Chưa Tắt', 'Mỗi mạng hạ được kéo dài thêm 0,5 giây, tối đa 5 giây.'], ['pal_dawn_heal', 'Nắng Lành', 'Mỗi nhát sáng có trúng hồi 1,5% máu tối đa cho bạn và đồng đội gần bên.']],
    pal_fire: [['pal_fire_brand', 'Dấu Sắt Nung', 'Quái bị lửa thánh đốt chịu thêm 10% sát thương.'], ['pal_fire_core', 'Tâm Lò', 'Quái cách bạn không quá 3,5 mét bị đốt mạnh hơn 60%.']],
    pal_fist: [['pal_fist_more', 'Trời Vỡ', 'Tỏa ra 12 tia thánh thay vì 8.'], ['pal_fist_feed', 'Lộc Trời', 'Sét đánh trúng hồi 3 năng lượng mỗi quái, tối đa 9.']],
    pal_might: [['pal_might_crit', 'Tay Thép', '+8% tỷ lệ chí mạng khi hào quang còn bật.'], ['pal_might_alone', 'Độc Đấu', 'Trong vòng chỉ có một kẻ địch thì gây thêm 25% sát thương.']],
    pal_freeze: [['pal_freeze_deep', 'Đông Sâu', 'Mỗi đợt đóng băng giữ chân lâu thêm 0,6 giây.'], ['pal_freeze_brittle', 'Băng Giòn', 'Quái trong vòng băng chịu thêm 12% sát thương.']],
    pal_conviction: [['pal_conviction_weak', 'Run Rẩy', 'Quái trong vòng gây ít hơn 18% sát thương.'], ['pal_conviction_deep', 'Lời Buộc Tội', 'Ở trong vòng càng lâu càng yếu: mỗi giây chịu thêm 3% sát thương, tối đa 15%.']],
    pal_judge: [['pal_judge_mark', 'Dấu Kẻ Tội Đồ', 'Quái trúng cột sáng chịu thêm 20% sát thương trong 6 giây.'], ['pal_judge_quick', 'Ngày Gần Kề', 'Hồi chiêu ngắn hơn 25%.']],
    pal_shield: [['pal_shield_bash', 'Khiên Rực', 'Thánh Kích gây thêm 40% sát thương khi Thánh Thuẫn còn đó.'], ['pal_shield_long', 'Lời Thề Dài', 'Kéo dài thêm 4 giây.']],
    pal_vigor: [['pal_vigor_dash', 'Bước Chân Gió', 'Lướt hồi nhanh hơn 35%.'], ['pal_vigor_slow', 'Gió Cuốn', 'Cú dồn đà làm chậm quái 2 giây.']],
    pal_thorns: [['pal_thorns_splash', 'Gai Nở', 'Gai phản đòn nổ lan, gây 50% cho mọi quái khác trong 3 mét.'], ['pal_thorns_iron', 'Vỏ Sắt', '+40 giáp khi hào quang còn bật.']],
    pal_prayer: [['pal_prayer_wide', 'Chuông Ngân', 'Sóng cầu nguyện rộng thêm 2 mét.'], ['pal_prayer_full', 'Lòng Tĩnh', 'Năng lượng từ 60 trở lên thì gây thêm 12% sát thương.']],
    pal_redeem: [['pal_redeem_two', 'Siêu Độ', 'Mỗi nhịp hóa giải 2 xác.'], ['pal_redeem_ward', 'Ơn Dư', 'Máu hồi dư thành lá chắn, tối đa 20% máu tối đa.']],
    pal_salvation: [['pal_salvation_wide', 'Mái Vòm Lớn', 'Vòm rộng thêm 2 mét.'], ['pal_salvation_rise', 'Phục Sinh', 'Cú nổ khi vòm khép mạnh hơn 60%.']],
  },
  alters: { pal_fire: ['wrath_reach'], pal_might: ['wrath_reach'], pal_freeze: ['wrath_reach'], pal_conviction: ['wrath_reach'], pal_vigor: ['wrath_reach'], pal_thorns: ['wrath_reach'], pal_prayer: ['wrath_reach'], pal_redeem: ['wrath_reach'] },
  powers: [
    { id: 'pal_smite_disc', skill: 'pal_smite', name: 'Khiên Bay', desc: 'Thánh Kích ném theo một tấm khiên sáng nảy qua tối đa 5 kẻ địch, mỗi lần chạm gây 90% sát thương, tăng theo bậc chiêu.' },
    { id: 'pal_zeal_wave', skill: 'pal_zeal', name: 'Kiếm Khí Thánh Đường', desc: 'Mỗi nhát Cuồng Tín phóng một lưỡi sáng bay 8 mét, gây 45% sát thương cho mọi quái trên đường, tăng theo bậc chiêu.' },
    { id: 'pal_charge_twice', skill: 'pal_charge', name: 'Hai Hồi Kèn', desc: 'Xung Phong xong được húc thêm một lần nữa ngay, miễn phí, trong 3 giây.' },
    { id: 'pal_hammer_ring', skill: 'pal_hammer', name: 'Vành Búa', desc: 'Búa Thánh không bay ra xa nữa mà quay quanh bạn ở 3 mét suốt 6 giây. Tối đa 4 búa cùng lúc.' },
    { id: 'pal_blade_three', skill: 'pal_blade', name: 'Tam Kiếm Thẩm Phán', desc: 'Ba thanh kiếm rơi nối nhau thành tam giác quanh điểm ngắm, mỗi thanh gây 45% sát thương của Thiên Kiếm.' },
    { id: 'pal_dawn_fall', skill: 'pal_dawn', name: 'Hoàng Hôn Rực Lửa', desc: 'Khi Sứ Giả Bình Minh hết giờ, ánh sáng sụp xuống nổ trong 7 mét, gây 500% sát thương, tăng theo bậc chiêu, và hồi 25% máu tối đa.' },
    { id: 'pal_fire_burst', skill: 'pal_fire', name: 'Giàn Thiêu Sống', desc: 'Quái chết trong vòng Lửa Thánh nổ tung, gây 110% sát thương trong 3 mét.' },
    { id: 'pal_fist_twice', skill: 'pal_fist', name: 'Hai Bàn Tay Trời', desc: 'Thiên Phạt giáng thêm một tia xuống kẻ địch khác gần đó, gây 70% của tia đầu và cũng tỏa tia thánh.' },
    { id: 'pal_might_shout', skill: 'pal_might', name: 'Lời Hiệu Triệu', desc: 'Bật Uy Lực kèm tiếng thét gây 180% sát thương trong vòng và khiến quái đánh yếu đi 25% trong 5 giây. Tối đa 8 giây một lần.' },
    { id: 'pal_freeze_shatter', skill: 'pal_freeze', name: 'Tượng Băng Vỡ', desc: 'Quái chết trong vòng Băng Thánh vỡ thành mảnh băng, gây 90% sát thương và làm chậm trong 3,5 mét.' },
    { id: 'pal_conviction_execute', skill: 'pal_conviction', name: 'Bản Án Cuối', desc: 'Quái thường trong vòng còn dưới 15% máu bị xử ngay bằng một cột sáng.' },
    { id: 'pal_judge_hunt', skill: 'pal_judge', name: 'Không Ai Trốn Được', desc: 'Các cột sáng phụ của Ngày Phán Xét tự tìm kẻ địch trong 11 mét thay vì rơi thành hình thập tự.' },
    { id: 'pal_shield_orbit', skill: 'pal_shield', name: 'Vành Khiên', desc: 'Những tấm khiên quanh người đập vào quái trong 3 mét, mỗi nửa giây gây 45% sát thương, tăng theo bậc chiêu.' },
    { id: 'pal_vigor_trail', skill: 'pal_vigor', name: 'Dấu Chân Thánh', desc: 'Chạy khi có Cường Kiện để lại dấu chân sáng, mỗi dấu nổ sau 0,6 giây, gây 70% sát thương trong 2 mét.' },
    { id: 'pal_thorns_storm', skill: 'pal_thorns', name: 'Rừng Gai Trả Nợ', desc: 'Cứ sáu lần phản đòn, gai nổ ra cả vòng hào quang, gây 220% sát thương.' },
    { id: 'pal_prayer_echo', skill: 'pal_prayer', name: 'Điệp Khúc', desc: 'Mỗi sóng cầu nguyện vang lại lần nữa sau 0,5 giây, gây 60% của sóng đầu.' },
    { id: 'pal_redeem_nova', skill: 'pal_redeem', name: 'Linh Hồn Báo Ơn', desc: 'Xác được siêu độ nổ thành ánh sáng, gây 150% sát thương trong 3,5 mét.' },
    { id: 'pal_salvation_walk', skill: 'pal_salvation', name: 'Nhà Nguyện Di Động', desc: 'Vòm Cứu Rỗi đi theo bạn thay vì đứng yên một chỗ.' },
  ],
  uniques: {
    boss: ['pal_judge_hunt', 'pal_hammer_ring'], matron: ['pal_prayer_echo', 'pal_thorns_storm'],
    colossus: ['pal_smite_disc', 'pal_fire_burst'], abbess: ['pal_freeze_shatter', 'pal_salvation_walk'],
    captain: ['pal_charge_twice', 'pal_dawn_fall'], ferryman: ['pal_vigor_trail', 'pal_redeem_nova'],
  },
  weapons: {
    bases: ['Trường Kiếm', 'Chùy Thánh', 'Kiếm Hành Lễ', 'Búa Phán Quyết'],
    legends: [['Lời Thề Của Aldric', 'Ông giữ lời tới hơi thở cuối. Cây chùy thì vẫn đang giữ.'], ['Chuông Sớm', 'Mỗi cú nện là một hồi chuông gọi mặt trời dậy.']],
    myth: ['Bình Minh, Cây Chùy Đầu Tiên', 'Đêm đầu tiên kết thúc vì có người đã giơ nó lên.'],
  },
  // Phần cộng thẳng vào chỉ số nhân vật; các nội tại còn lại do nơi dùng tự đọc bậc.
  bonus: (t) => ({
    crit: 0.03 * t.rank('zeal_edge'), armor: 14 * t.rank('ward_plate'), lifeShare: 0.05 * t.rank('ward_life'),
    energy: 6 * t.rank('ward_calm'), regen: 0.7 * t.rank('ward_calm'),
  }),
  might(p, m) {
    const { tree, game: g } = p, now = g.time, lit = p.buffs?.pal_aura?.aura;
    let k = m.slowUntil > now || m.stunUntil > now ? 0.07 * tree.rank('zeal_weight') : 0;
    if (m.heavy) k += 0.06 * tree.rank('zeal_giant');
    if (now < p.fervorUntil) k += 0.06 * tree.rank('zeal_fervor');
    if (p.shield > 0 && now < p.shieldUntil) k += 0.06 * tree.rank('ward_faith');
    if (!lit) return k;
    k += 0.05 * tree.rank('wrath_anger');
    if (lit === 'pal_might') k += 0.03 * Math.min(6, p.ringed ?? 0) + (p.ringed === 1 && tree.has('pal_might_alone') ? 0.25 : 0);
    if (lit === 'pal_prayer' && p.energy >= 60 && tree.has('pal_prayer_full')) k += 0.12;
    return k;
  },
};
