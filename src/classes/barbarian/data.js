// Số vừa để đánh vừa để in mô tả; skills.js đọc lại từ đây.
export const NUM = {
  wrath: 0.12, weight: 0.07, banner: 0.05, savage: { might: 0.08, most: 3, time: 6 }, broken: 0.3, throat: 0.05, thirst: 0.0025, spoils: 1.5, hunt: 0.05, shock: 0.25,
};
export const SHOUTS = ['bar_orders', 'bar_brace', 'bar_ancients'];
const pct = (v) => `${Math.round(v * 1000) / 10}%`.replace('.', ',');

// Combo rìu lớn: chậm và nặng hơn lưỡi hái, tầm xa hơn; sát thương mỗi giây ngang HITS.
const HITS = [
  { clip: 'attack1', windup: 0.21, recover: 0.21, mult: 1.05, radius: 3.4, arc: 2.3, knock: 0.35 },
  { clip: 'attack2', windup: 0.2, recover: 0.22, mult: 1.1, radius: 3.4, arc: 2.3, knock: 0.35 },
  { clip: 'attack3', windup: 0.36, recover: 0.3, mult: 1.9, radius: 3.9, arc: 1.6, knock: 1.3, heavy: true },
];

export default {
  id: 'barbarian', name: 'Man Tộc', rig: 'barbarian', role: 'Cận chiến và tiếng thét',
  blurb: 'Không khiên, không phép. Chỉ có một lưỡi rìu và một tiếng thét làm rơi cả bầy quạ.',
  base: { damage: 26, armor: 60, crit: 0.1, critDamage: 1.9, maxHp: 330 },
  speed: 7.4, reach: 2.7, hits: HITS, gleam: 0xff7a2a, dash: [0xff9a4a, 0x3a1204, 0x8a3a12],
  free: 'bar_bash', peak: 'Đại Man Tộc',
  branches: { fury: 'Cuồng Chiến', arms: 'Binh Khí', cry: 'Tiếng Thét' },
  colors: { fury: '#e2663a', arms: '#c9b48a', cry: '#d9b23c' },
  layout: {
    fury: {
      skills: [['bar_bash', 0], ['bar_frenzy', 1], ['bar_leap', 2], ['bar_whirl', 3], ['bar_berserk', 4], ['bar_rage', 5]],
      passives: [
        ['bar_edge', 0, 'Lưỡi Khát Máu', '+8% sát thương chí mạng mỗi bậc.'],
        ['bar_hunt', 1, 'Chân Sói', `Hạ quái thì chạy và đánh thường nhanh hơn ${pct(NUM.hunt)} mỗi bậc trong 3 giây.`],
        ['bar_thirst', 2, 'Khát Trận', `Mỗi đòn trúng hồi ${pct(NUM.thirst)} máu tối đa mỗi bậc, nhiều nhất 4 lần mỗi giây.`],
        ['bar_wrath', 3, 'Càng Đau Càng Dữ', `Càng mất máu đánh càng đau: tới +${pct(NUM.wrath)} sát thương mỗi bậc khi sắp gục.`],
      ],
      key: ['bar_fury_key', 'Say Chiến', `Mỗi chiêu Cuồng Chiến cho +${pct(NUM.savage.might)} sát thương trong ${NUM.savage.time} giây, cộng dồn ${NUM.savage.most} lần.`],
    },
    arms: {
      skills: [['bar_throw', 0], ['bar_stomp', 1], ['bar_hook', 2], ['bar_fissure', 3], ['bar_quake', 4], ['bar_titan', 5]],
      passives: [
        ['bar_hide', 0, 'Da Trâu', '+12 giáp mỗi bậc.'],
        ['bar_weight', 1, 'Thợ Săn Đầu Lĩnh', `+${pct(NUM.weight)} sát thương mỗi bậc lên tinh anh và boss.`],
        ['bar_shock', 2, 'Dư Chấn', `Nhịp bổ thứ ba của đòn thường làm rung đất 3 mét, gây thêm ${pct(NUM.shock)} sát thương mỗi bậc.`],
        ['bar_grip', 3, 'Tay Sắt', '+6 năng lượng tối đa và +0,7 năng lượng hồi mỗi giây, mỗi bậc.'],
      ],
      key: ['bar_arms_key', 'Đã Ngã Thì Đừng Dậy', `Chiêu Binh Khí gây thêm ${pct(NUM.broken)} sát thương lên quái đang chậm, choáng hoặc bị hất tung.`],
    },
    cry: {
      skills: [['bar_howl', 0], ['bar_orders', 1], ['bar_find', 2], ['bar_brace', 3], ['bar_warcry', 4], ['bar_ancients', 5]],
      passives: [
        ['bar_voice', 0, 'Lồng Ngực Sấm', 'Tiếng thét vang xa thêm 0,5 mét và ngấm lâu thêm 10% mỗi bậc.'],
        ['bar_vital', 1, 'Máu Trâu', '+5% máu tối đa mỗi bậc.'],
        ['bar_spoils', 2, 'Chiến Lợi Phẩm', 'Hạ quái hồi 1,5 năng lượng mỗi bậc.'],
        ['bar_banner', 3, 'Khí Thế', `Đang có Hiệu Lệnh, Da Đồng hoặc Tổ Tiên bên mình thì +${pct(NUM.banner)} sát thương mỗi bậc.`],
      ],
      key: ['bar_cry_key', 'Cổ Họng Chiến Thần', `Mỗi chiêu Tiếng Thét hồi ${pct(NUM.throat)} máu tối đa và nạp lại ngay một lượt lướt.`],
    },
  },
  upgrades: {
    bar_bash: [['bar_bash_crush', 'Choáng Váng', 'Con bị đánh văng choáng thêm 1,2 giây. Tinh anh và boss chỉ bị chậm.'], ['bar_bash_wide', 'Quật Cả Đám', 'Đánh văng 3 con thay vì 1.']],
    bar_frenzy: [['bar_frenzy_feast', 'Say Máu Tươi', 'Lần chém nào trúng cũng hồi 1,2% máu tối đa.'], ['bar_frenzy_storm', 'Không Dừng Tay', 'Cộng dồn tới 8 tầng thay vì 5.']],
    bar_leap: [['bar_leap_again', 'Nảy Tiếp', 'Mỗi quái trúng giảm 1 giây hồi chiêu, tối đa 5 giây.'], ['bar_leap_stun', 'Đất Lún', 'Cú đáp làm choáng 1,2 giây. Tinh anh và boss chỉ bị chậm.']],
    bar_whirl: [['bar_whirl_pull', 'Mắt Lốc', 'Lốc hút quái thường vào sát lưỡi rìu.'], ['bar_whirl_long', 'Càng Chém Càng Quay', 'Mỗi mạng hạ được kéo dài thêm 0,25 giây, tối đa 2 giây.']],
    bar_berserk: [['bar_berserk_sweep', 'Vạ Lây', 'Quái đứng trong 2,8 mét quanh nạn nhân ăn 40% sát thương.'], ['bar_berserk_blood', 'Tắm Máu', 'Hạ được nạn nhân thì hồi 12% máu tối đa.']],
    bar_rage: [['bar_rage_long', 'Chưa Đã Tay', 'Mỗi mạng hạ được kéo dài thêm 0,5 giây, tối đa 5 giây.'], ['bar_rage_roar', 'Tiếng Gầm Mở Trận', 'Lúc hóa thần làm choáng 2 giây trong 7 mét. Tinh anh và boss chỉ bị chậm.']],
    bar_throw: [['bar_throw_back', 'Rìu Về Tay', 'Rìu bay ngược về chỗ bạn, gây 60% sát thương.'], ['bar_throw_fan', 'Mưa Rìu', 'Ném 4 chiếc xòe quạt, mỗi chiếc 70% sát thương.']],
    bar_stomp: [['bar_stomp_mud', 'Đất Nhão', 'Hết choáng quái còn chậm thêm 3 giây.'], ['bar_stomp_drum', 'Trống Trận', 'Mỗi quái trúng hồi 4 năng lượng, tối đa 24.']],
    bar_hook: [['bar_hook_bleed', 'Móc Xé Thịt', 'Quái bị móc chịu thêm 20% sát thương trong 4 giây.'], ['bar_hook_three', 'Ba Sợi Xích', 'Quăng thêm hai sợi xích sang hai bên.']],
    bar_fissure: [['bar_fissure_fork', 'Chẻ Ba', 'Khe nứt tỏa thêm hai nhánh, mỗi nhánh 50% sát thương.'], ['bar_fissure_lava', 'Mạch Lửa', 'Khe nứt cháy 3 giây, 30% sát thương mỗi nửa giây, tăng theo bậc chiêu.']],
    bar_quake: [['bar_quake_follow', 'Tâm Chấn Là Ta', 'Vùng động đất đi theo bạn.'], ['bar_quake_long', 'Rung Mãi Không Thôi', 'Kéo dài thêm 2 giây.']],
    bar_titan: [['bar_titan_split', 'Chẻ Núi', 'Lưỡi phủ xẻ thêm một khe đất dài 10 mét, gây 350% sát thương, tăng theo bậc chiêu.'], ['bar_titan_bind', 'Đè Bẹp', 'Quái trúng choáng 2,5 giây. Tinh anh và boss chỉ bị chậm.']],
    bar_howl: [['bar_howl_break', 'Vỡ Mật', 'Quái hoảng sợ chịu thêm 20% sát thương trong 5 giây.'], ['bar_howl_feed', 'Ngửi Thấy Sợ', 'Mỗi quái hoảng sợ hồi 4 năng lượng, tối đa 24.']],
    bar_orders: [['bar_orders_haste', 'Xông Lên', 'Đánh thường nhanh hơn 15% khi còn hiệu lệnh.'], ['bar_orders_wall', 'Đứng Vững', 'Nhận khiên bằng 15% máu tối đa trong 8 giây.']],
    bar_find: [['bar_find_potion', 'Rượu Mạnh', 'Mỗi xác có 12% cơ hội ra một bình máu.'], ['bar_find_more', 'Lục Sạch', 'Lục tối đa 5 xác thay vì 3.']],
    bar_brace: [['bar_brace_thorn', 'Gai Đồng', 'Kẻ đánh trúng bạn tự chịu 120% sát thương, tăng theo bậc chiêu.'], ['bar_brace_heal', 'Nuốt Đòn', 'Hết giờ, mỗi đòn đã chịu hồi 3% máu tối đa, nhiều nhất 24%.']],
    bar_warcry: [['bar_warcry_echo', 'Vách Núi Vọng Lại', 'Tiếng thét vọng lại sau 0,7 giây, gây 50% sát thương.'], ['bar_warcry_drive', 'Hăng Tiết', 'Mỗi quái trúng giảm 0,4 giây hồi mọi chiêu khác, tối đa 3 giây.']],
    bar_ancients: [['bar_ancients_long', 'Chưa Chịu Về', 'Tổ Tiên ở lại thêm 4 giây.'], ['bar_ancients_bless', 'Phù Hộ', 'Còn Tổ Tiên thì bạn chịu ít hơn 20% sát thương.']],
  },
  // Con số trong mô tả là hợp đồng với nơi thi hành chiêu.
  powers: [
    { id: 'bar_bash_rift', skill: 'bar_bash', name: 'Nhịp Thứ Ba', desc: 'Cứ cú Bổ Rìu thứ ba thì đất trước mặt nứt toác dài 7 mét, gây 200% sát thương.' },
    { id: 'bar_frenzy_wind', skill: 'bar_frenzy', name: 'Gió Rìu', desc: 'Khi Điên Cuồng đủ 5 tầng, mỗi lần chém phóng một lưỡi gió xuyên bầy bay 9 mét, gây 80% sát thương.' },
    { id: 'bar_leap_crater', skill: 'bar_leap', name: 'Sao Băng Bằng Thịt', desc: 'Chỗ đáp của Nhảy Bổ thành hố lửa cháy 4 giây, mỗi nửa giây gây 40% sát thương trong 4 mét.' },
    { id: 'bar_whirl_axes', skill: 'bar_whirl', name: 'Lốc Nhả Rìu', desc: 'Trong Lốc Rìu, mỗi 0,4 giây văng một chiếc rìu xuyên thấu về phía quái gần nhất, gây 90% sát thương.' },
    { id: 'bar_berserk_twice', skill: 'bar_berserk', name: 'Chưa Chết Hẳn', desc: 'Cuồng Sát bổ thêm nhát thứ hai sau 0,3 giây, gây 60% sát thương.' },
    { id: 'bar_rage_quake', skill: 'bar_rage', name: 'Mỗi Bước Một Hố', desc: 'Khi là Nộ Thần, nhịp bổ thứ ba dựng một vành đá nhọn 4 mét, gây 260% sát thương và hất tung quái.' },
    { id: 'bar_throw_stick', skill: 'bar_throw', name: 'Rìu Cắm Đất', desc: 'Rìu ném cắm lại cuối đường 5 giây. Chạy ngang nhặt lên: hồi 9 năng lượng và rìu kế tiếp gây thêm 60% sát thương.' },
    { id: 'bar_stomp_pull', skill: 'bar_stomp', name: 'Đất Lõm Về Chân', desc: 'Trước khi dậm, Dậm Đất lôi mọi quái thường trong 9 mét về sát bạn.' },
    { id: 'bar_hook_slam', skill: 'bar_hook', name: 'Quật Xuống', desc: 'Kéo về tới nơi thì Xích Móc quật mạnh xuống đất, gây 200% sát thương trong 3 mét.' },
    { id: 'bar_fissure_shut', skill: 'bar_fissure', name: 'Khe Khép Miệng', desc: 'Sau 0,9 giây khe nứt khép lại: kéo quái thường vào giữa rồi nghiền, gây 160% sát thương.' },
    { id: 'bar_quake_rocks', skill: 'bar_quake', name: 'Đá Mọc', desc: 'Mỗi giây động đất đội một mỏm đá dưới chân một quái ngẫu nhiên, gây 220% sát thương trong 2,5 mét và hất tung.' },
    { id: 'bar_titan_again', skill: 'bar_titan', name: 'Nhổ Lên Bổ Tiếp', desc: 'Hết giờ, Đại Phủ nhổ lên và giáng lần nữa xuống chỗ đông quái nhất trong 12 mét, gây 60% sát thương.' },
    { id: 'bar_howl_spread', skill: 'bar_howl', name: 'Sợ Lây', desc: 'Quái hoảng sợ chạy đụng con nào trong 2 mét thì con đó sợ theo.' },
    { id: 'bar_orders_feed', skill: 'bar_orders', name: 'Đánh Thì Còn', desc: 'Mỗi mạng hạ được kéo dài Hiệu Lệnh thêm 1 giây, tối đa 15 giây.' },
    { id: 'bar_find_trophy', skill: 'bar_find', name: 'Dây Sọ', desc: 'Mỗi cái sọ ném đi cho +4% sát thương trong 10 giây, tối đa 5 sọ.' },
    { id: 'bar_brace_twice', skill: 'bar_brace', name: 'Đồng Vang Hai Tiếng', desc: 'Da Đồng nổ thêm lần nữa sau 0,5 giây, rộng 8 mét, gây 70% sát thương.' },
    { id: 'bar_warcry_beam', skill: 'bar_warcry', name: 'Dồn Một Hơi', desc: 'Thét Chiến dồn thành luồng hẹp dài 14 mét về phía con trỏ, gây 160% sát thương thay vì tỏa tròn.' },
    { id: 'bar_ancients_fall', skill: 'bar_ancients', name: 'Lời Chào Của Ông Cha', desc: 'Lúc ra đi, ba vị Tổ Tiên cùng nhảy bổ xuống chỗ đông quái nhất, gây 600% sát thương trong 5 mét.' },
  ],
  uniques: {
    boss: ['bar_ancients_fall', 'bar_whirl_axes'], matron: ['bar_howl_spread', 'bar_hook_slam'],
    colossus: ['bar_rage_quake', 'bar_leap_crater'], abbess: ['bar_warcry_beam', 'bar_brace_twice'],
    captain: ['bar_throw_stick', 'bar_orders_feed'], ferryman: ['bar_stomp_pull', 'bar_find_trophy'],
  },
  weapons: {
    bases: ['Rìu Chiến', 'Rìu Hai Lưỡi', 'Búa Phá Cổng', 'Đại Phủ'],
    legends: [['Răng Hàm Của Núi', 'Người ta kể ngọn núi ấy từng cắn được mây.'], ['Góa Phụ Phương Bắc', 'Mỗi vết mẻ là một cái tên không ai nhắc trong bữa ăn.']],
    myth: ['Vết Nứt Đầu Tiên, Rìu Chẻ Trời', 'Trời với đất vốn liền nhau, cho tới nhát ấy.'],
  },
  // Phần cộng thẳng vào chỉ số; các nội tại còn lại do skills.js tự đọc bậc.
  bonus: (t) => ({
    critDamage: 0.08 * t.rank('bar_edge'), armor: 12 * t.rank('bar_hide'), lifeShare: 0.05 * t.rank('bar_vital'),
    energy: 6 * t.rank('bar_grip'), regen: 0.7 * t.rank('bar_grip'),
  }),
  might: (p, m) => NUM.wrath * p.tree.rank('bar_wrath') * (1 - p.hp / p.maxHp)
    + (m.heavy ? NUM.weight * p.tree.rank('bar_weight') : 0)
    + (SHOUTS.some((id) => p.buffs[id]) ? NUM.banner * p.tree.rank('bar_banner') : 0),
};
