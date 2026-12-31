// Ba nhịp của đòn thường: lửa, băng, sét. `bolt`: viên đạn phép của nhịp đó.
const HITS = [
  { clip: 'attack1', windup: 0.18, recover: 0.2, mult: 1.15, sound: 'shoot', bolt: { color: 0xff6a1a, size: 0.26, speed: 24 } },
  { clip: 'attack2', windup: 0.18, recover: 0.2, mult: 1.15, sound: 'shoot', bolt: { color: 0x3aa8ff, size: 0.26, speed: 24, slow: 1 } },
  { clip: 'attack3', windup: 0.3, recover: 0.28, mult: 2.1, sound: 'boneSpear', heavy: true, bolt: { color: 0x5a70ff, size: 0.42, speed: 30 } },
];

// Dấu trúng của từng nhịp.
const MARK = {
  attack1: (fx, x, z) => fx?.boom(x, z, { radius: 1.15 }),
  attack2: (fx, x, z, yaw) => fx?.burst(x, z, { radius: 1.25, yaw }),
  attack3: (fx, x, z) => fx?.jolt(x, z),
};

export default {
  id: 'sorceress', name: 'Phù Thủy', rig: 'sorceress', role: 'Lửa, băng và sét',
  blurb: 'Mỏng manh như giấy, và cũng như giấy, chỉ cần một đốm lửa.',
  base: { damage: 24, armor: 10, crit: 0.12, critDamage: 1.9, maxHp: 200 },
  speed: 7.4, reach: 11, hits: HITS, gleam: 0x7ab8ff, dash: [0x9ad0ff, 0x10305a, 0x2a5a9a],
  free: 'sor_bolt', peak: 'Đại Phù Thủy',
  branches: { fire: 'Hỏa', ice: 'Băng', storm: 'Lôi' },
  colors: { fire: '#ff7a3a', ice: '#8fd8ff', storm: '#b9a2ff' },
  layout: {
    fire: {
      skills: [['sor_bolt', 0], ['sor_inferno', 1], ['sor_wall', 2], ['sor_hydra', 3], ['sor_ignite', 4], ['sor_phoenix', 5]],
      passives: [
        ['sor_ember', 0, 'Bén Lửa', 'Quái đang cháy mất thêm 5% sát thương mỗi nửa giây, mỗi bậc.'],
        ['sor_fuel', 1, 'Củi Người', 'Hạ quái đang cháy hồi 2 năng lượng mỗi bậc.'],
        ['sor_melt', 2, 'Nung Chảy', '+4% sát thương mỗi bậc lên quái đang cháy.'],
        ['sor_temper', 3, 'Nóng Tính', '+8% sát thương chí mạng mỗi bậc.'],
      ],
      key: ['sor_fire_key', 'Hỏa Ngục', 'Quái đang cháy mà chết thì nổ tung, gây 60% sát thương trong 3 mét và đốt cháy những con quanh nó.'],
    },
    ice: {
      skills: [['sor_spike', 0], ['sor_nova', 1], ['sor_armor', 2], ['sor_ridge', 3], ['sor_orb', 4], ['sor_blizzard', 5]],
      passives: [
        ['sor_snowskin', 0, 'Da Tuyết', '+10 giáp mỗi bậc.'],
        ['sor_deepcold', 1, 'Rét Thấu', 'Quái bị đóng băng lâu thêm 0,25 giây mỗi bậc.'],
        ['sor_brittle', 2, 'Giòn Tan', '+6% sát thương mỗi bậc lên quái đang chậm hoặc choáng.'],
        ['sor_stillness', 3, 'Mặt Hồ Lặng', '+6 năng lượng tối đa và +0,7 năng lượng hồi mỗi giây, mỗi bậc.'],
      ],
      key: ['sor_ice_key', 'Không Độ', 'Gây thêm 30% sát thương lên quái đang bị đóng băng. Tinh anh và boss không đóng băng được thì chỉ cần đang chậm.'],
    },
    storm: {
      skills: [['sor_chain', 0], ['sor_teleport', 1], ['sor_static', 2], ['sor_balls', 3], ['sor_leap', 4], ['sor_storm', 5]],
      passives: [
        ['sor_spark', 0, 'Tia Lửa Điện', '+3% tỷ lệ chí mạng mỗi bậc.'],
        ['sor_haste', 1, 'Chân Chớp', '+3% tốc chạy mỗi bậc.'],
        ['sor_charge', 2, 'Đầy Điện', 'Năng lượng còn trên một nửa thì gây thêm 4% sát thương mỗi bậc.'],
        ['sor_flux', 3, 'Dòng Xiết', 'Giảm 3% thời gian hồi chiêu mỗi bậc.'],
      ],
      key: ['sor_storm_key', 'Quá Tải', 'Mỗi chiêu Lôi tung ra tăng 4% sát thương trong 5 giây, cộng dồn 4 lần.'],
    },
  },
  upgrades: {
    sor_bolt: [['sor_bolt_split', 'Tàn Lửa Văng', 'Nổ xong văng 3 tàn lửa vào những con gần đó, mỗi tàn gây 40% của đòn gốc.'], ['sor_bolt_wide', 'Lõi Nén', 'Vụ nổ rộng hơn 25%.']],
    sor_inferno: [['sor_inferno_long', 'Hơi Dài', 'Phun lâu thêm 0,6 giây.'], ['sor_inferno_rend', 'Nung Giáp', 'Quái dính lửa chịu thêm 15% sát thương trong 4 giây.']],
    sor_wall: [['sor_wall_wide', 'Vạn Lý Hỏa', 'Tường dài thêm 4 mét.'], ['sor_wall_mire', 'Nhựa Sôi', 'Quái đứng trong lửa bị chậm.']],
    sor_hydra: [['sor_hydra_head', 'Đầu Thứ Tư', 'Mọc thêm một đầu.'], ['sor_hydra_blast', 'Nọc Nổ', 'Đạn của Hydra nổ lan 2 mét, gây 50% cho những con đứng cạnh.']],
    sor_ignite: [['sor_ignite_feed', 'Hút Nhiệt', 'Mỗi quái nổ hồi 4 năng lượng, tối đa 28.'], ['sor_ignite_again', 'Cháy Lại', 'Quái vừa nổ vẫn cháy tiếp, và vụ nổ rộng hơn 25%.']],
    sor_phoenix: [['sor_phoenix_ash', 'Tổ Than', 'Chỗ phượng hoàng lao xuống cháy 5 giây, mỗi nửa giây gây 40% sát thương, tăng theo bậc chiêu.'], ['sor_phoenix_heal', 'Lửa Hồi Sinh', 'Mỗi nhịp lông vũ có trúng quái hồi 1,5% máu tối đa.']],
    sor_spike: [['sor_spike_twin', 'Song Trụ', 'Phóng hai trụ băng, mỗi trụ gây 60% sát thương.'], ['sor_spike_deep', 'Đâm Buốt', 'Gây thêm 50% sát thương lên quái đang bị đóng băng.']],
    sor_nova: [['sor_nova_wide', 'Vành Rộng', 'Vòng băng lan rộng hơn 25%.'], ['sor_nova_tempo', 'Nhịp Tuyết', 'Mỗi quái trúng giảm 0,5 giây hồi chiêu, tối đa 3 giây.']],
    sor_armor: [['sor_armor_thorn', 'Gai Lạnh', 'Gai băng phản gấp đôi sát thương.'], ['sor_armor_flow', 'Mạch Lạnh', 'Khi còn giáp băng, hồi thêm 4 năng lượng mỗi giây.']],
    sor_ridge: [['sor_ridge_wide', 'Sống Băng Dày', 'Sống băng rộng gấp rưỡi.'], ['sor_ridge_break', 'Vỡ Tung', 'Lúc vỡ, sống băng gây gấp đôi sát thương.']],
    sor_orb: [['sor_orb_slow', 'Lững Lờ', 'Quả cầu bay chậm hơn và lâu thêm 1 giây.'], ['sor_orb_core', 'Lõi Vỡ', 'Cú nổ cuối mạnh gấp đôi và đóng băng quái trúng phải.']],
    sor_blizzard: [['sor_blizzard_long', 'Mùa Đông Dài', 'Bão kéo dài thêm 3 giây.'], ['sor_blizzard_hail', 'Mưa Đá', 'Cứ 1 giây một tảng băng lớn rơi trúng một con trong bão, gây 200% sát thương, tăng theo bậc chiêu.']],
    sor_chain: [['sor_chain_more', 'Thêm Mắt Xích', 'Sét nảy thêm 3 lần.'], ['sor_chain_loop', 'Khép Vòng', 'Hết đường nảy, sét quay về đánh con đầu tiên thêm một lần, gây 40% sát thương gốc.']],
    sor_teleport: [['sor_teleport_guard', 'Tàn Ảnh', 'Dịch chuyển xong chịu ít hơn 30% sát thương trong 3 giây.'], ['sor_teleport_quick', 'Gấp Khúc', 'Hồi chiêu ngắn hơn 30%.']],
    sor_static: [['sor_static_mark', 'Nhiễm Điện', 'Quái trong trường chịu thêm 15% sát thương trong 4 giây.'], ['sor_static_wide', 'Trường Rộng', 'Trường điện rộng thêm 2,5 mét.']],
    sor_balls: [['sor_balls_more', 'Quả Thứ Tư', 'Thêm một quả cầu sét.'], ['sor_balls_leech', 'Dòng Ngược', 'Mỗi lần cầu sét chạm quái hồi 0,7 năng lượng.']],
    sor_leap: [['sor_leap_more', 'Chín Lần Chớp', 'Chớp thêm 3 lần.'], ['sor_leap_stun', 'Tê Liệt', 'Quái bị chớp trúng choáng 1 giây. Tinh anh và boss chỉ bị chậm.']],
    sor_storm: [['sor_storm_twin', 'Song Lôi', 'Mỗi nhịp giáng hai tia, mỗi tia gây 62% sát thương.'], ['sor_storm_eye', 'Mắt Bão', 'Khi còn bão, chạy nhanh hơn 15% và chịu ít hơn 15% sát thương.']],
  },
  alters: { sor_bolt: ['sor_ember'], sor_nova: ['sor_deepcold'], sor_spike: ['sor_deepcold'] },
  // Con số trong mô tả là hợp đồng với skills.js.
  powers: [
    { id: 'sor_bolt_triple', skill: 'sor_bolt', name: 'Tam Hỏa', desc: 'Cầu Lửa tách làm ba, bay xòe hình quạt, mỗi quả gây 60% sát thương. Đứng sát thì cả ba cùng nổ vào một con.' },
    { id: 'sor_inferno_walk', skill: 'sor_inferno', name: 'Hơi Thở Di Động', desc: 'Vừa đi vừa phun Hỏa Diệm, luồng lửa bám theo con trỏ, không phải đứng yên nữa.' },
    { id: 'sor_wall_ring', skill: 'sor_wall', name: 'Vành Lò', desc: 'Tường Lửa khép thành vòng bán kính 4 mét quanh con trỏ và đốt mọi thứ bên trong, mỗi nhịp gây 85% của tường thường.' },
    { id: 'sor_hydra_twin', skill: 'sor_hydra', name: 'Song Xà', desc: 'Gọi hai Hydra: một ở con trỏ, một ngay cạnh bạn, mỗi con gây 65% sát thương.' },
    { id: 'sor_ignite_chain', skill: 'sor_ignite', name: 'Lửa Truyền Kiếp', desc: 'Quái nổ vì Dẫn Hỏa bén lửa sang mọi con trong 4 mét; nửa giây sau những con vừa bén lửa cũng nổ, gây 60% sát thương.' },
    { id: 'sor_phoenix_soul', skill: 'sor_phoenix', name: 'Niết Bàn', desc: 'Phượng Hoàng lượn quanh bạn thay vì quanh con trỏ; nó còn bay thì bạn chịu ít hơn 25% sát thương.' },
    { id: 'sor_spike_mirror', skill: 'sor_spike', name: 'Gương Vỡ', desc: 'Trụ Băng nổ văng 6 mảnh ra xung quanh, mỗi mảnh xuyên 5 mét và gây 45% sát thương. Mỗi con chỉ ăn một mảnh.' },
    { id: 'sor_nova_far', skill: 'sor_nova', name: 'Hai Tâm Lạnh', desc: 'Vành Tuyết Tang nổ thêm một vòng nữa tại con trỏ trong 11 mét, gây 70% sát thương.' },
    { id: 'sor_armor_burst', skill: 'sor_armor', name: 'Áo Cưới Băng', desc: 'Khiên băng vỡ hoặc hết giờ thì nổ 300% sát thương trong 5 mét và đóng băng quái, tăng theo bậc chiêu. Hãy để chúng đập vỡ nó.' },
    { id: 'sor_ridge_fan', skill: 'sor_ridge', name: 'Ba Sống Dao', desc: 'Sống Băng mọc thành ba dãy xòe hình quạt, mỗi dãy gây 60% sát thương.' },
    { id: 'sor_orb_stay', skill: 'sor_orb', name: 'Tâm Bão Tuyết', desc: 'Tới cuối đường, Cầu Băng đứng lại xoáy thêm 2 giây rồi mới nổ.' },
    { id: 'sor_blizzard_follow', skill: 'sor_blizzard', name: 'Mùa Đông Theo Chân', desc: 'Bão Tuyết đi theo bạn thay vì đứng yên ở con trỏ.' },
    { id: 'sor_chain_fork', skill: 'sor_chain', name: 'Sét Rẽ Nhánh', desc: 'Sét Chuỗi phóng hai tia cùng lúc từ hai con khác nhau, mỗi tia gây 65% sát thương.' },
    { id: 'sor_teleport_echo', skill: 'sor_teleport', name: 'Vết Nứt Sấm', desc: 'Dịch chuyển để lại một vết nứt ở chỗ cũ, nửa giây sau sét đánh xuống đó 300% sát thương trong 4 mét, tăng theo bậc chiêu. Dụ quái bám sát rồi hãy đi.' },
    { id: 'sor_static_pull', skill: 'sor_static', name: 'Nam Châm Sống', desc: 'Trường Tĩnh Điện hút mọi quái thường bên trong về sát bạn trước khi phóng điện.' },
    { id: 'sor_balls_last', skill: 'sor_balls', name: 'Nhịp Tim Cuối', desc: 'Hết giờ, mỗi quả cầu sét tự lao vào một con trong 12 mét và nổ 280% sát thương trong 2,5 mét, tăng theo bậc chiêu.' },
    { id: 'sor_leap_home', skill: 'sor_leap', name: 'Đi Rồi Về', desc: 'Hóa Sét xong bạn quay về chỗ cũ; mỗi mạng hạ được bằng Hóa Sét giảm 2 giây hồi chiêu, tối đa 10 giây.' },
    { id: 'sor_storm_call', skill: 'sor_storm', name: 'Bão Nghe Lời', desc: 'Khi còn Lôi Bão, mỗi chiêu bạn tung gọi thêm một tia sét 150% sát thương xuống con gần con trỏ nhất, tăng theo bậc chiêu.' },
  ],
  uniques: {
    boss: ['sor_phoenix_soul', 'sor_hydra_twin'], matron: ['sor_teleport_echo', 'sor_static_pull'],
    colossus: ['sor_bolt_triple', 'sor_wall_ring'], abbess: ['sor_armor_burst', 'sor_nova_far'],
    captain: ['sor_storm_call', 'sor_orb_stay'], ferryman: ['sor_blizzard_follow', 'sor_leap_home'],
  },
  weapons: {
    bases: ['Trượng Pha Lê', 'Trượng Tro', 'Quyền Trượng Bão', 'Gậy Tiên Tri'],
    legends: [['Kẻ Đếm Mùa Đông', 'Mỗi khấc trên cán là một ngôi làng đã ngủ trong tuyết.'], ['Que Diêm Cuối Cùng', 'Người cầm nó trước bạn chỉ xin một chút hơi ấm.']],
    myth: ['Ba Lời Đầu Tiên', 'Lửa, băng, sét. Thế gian học nói từ đó.'],
  },
  bonus: (t) => ({
    critDamage: 0.08 * t.rank('sor_temper'), armor: 10 * t.rank('sor_snowskin'), crit: 0.03 * t.rank('sor_spark'),
    speed: 0.03 * t.rank('sor_haste'), cdr: 0.03 * t.rank('sor_flux'), energy: 6 * t.rank('sor_stillness'), regen: 0.7 * t.rank('sor_stillness'),
  }),
  might(p, m) {
    const { tree, game } = p, now = game.time, burning = m.marks?.burn?.until > now, slowed = m.slowUntil > now, held = m.stunUntil > now;
    let k = 0;
    if (burning) k += 0.04 * tree.rank('sor_melt');
    if (slowed || held) k += 0.06 * tree.rank('sor_brittle');
    if (tree.has('sor_ice_key') && (m.heavy ? slowed : m.marks?.frozen?.until > now)) k += 0.3;
    if (p.energy > p.maxEnergy / 2) k += 0.04 * tree.rank('sor_charge');
    return k;
  },
  strike(g, p, { clip, mult, heavy, bolt }) {
    const x = p.x + Math.sin(p.yaw) * 0.7, z = p.z + Math.cos(p.yaw) * 0.7;
    g.projectiles.fire({
      ...bolt, x, z, y: 1.25, yaw: p.yaw, source: p, mult, life: 0.7, hit: { slow: bolt.slow ?? 0, knock: heavy ? 0.5 : 0.15, color: bolt.color },
      onHit(m) {
        MARK[clip](g.sorFx, m.x, m.z, p.yaw);
        p.energy = Math.min(p.maxEnergy, p.energy + (heavy ? 11 : 7));
      },
    });
    g.particles.emit({ x, y: 1.25, z, count: heavy ? 14 : 8, color: bolt.color, color2: 0x100820, dir: [Math.sin(p.yaw), 0.1, Math.cos(p.yaw)], spread: 0.4, speed: 6, drag: 4, size: 0.13, life: 0.3 });
  },
};
