import { HITS } from '../../combat/combo.js';

const pct = (v) => `${Math.round(v * 100)}%`;
// Số vừa để đánh vừa để in mô tả; chiêu nằm ở skills.js cũng đọc từ đây.
export const RULE = {
  far: 6, draw: 0.05, calm: 0.05, still: 0.8, twin: 0.12, key: { far: 7, near: 3, gain: 0.25, loss: 0.1 },
  volt: 0.05, toxin: 0.06, spark: { chance: 0.1, range: 6, mult: 0.6 }, thunder: { radius: 3.5, mult: 1.2 },
  dodge: { chance: 0.08, guard: 0.8 }, instinct: { seconds: 2.5, haste: 0.2, might: 0.12 },
};

export default {
  id: 'amazon', name: 'Nữ Chiến Binh', rig: 'amazon', role: 'Cung, lao và bản năng',
  blurb: 'Mũi tên đầu tiên để cảnh cáo. Chưa ai nghe được mũi thứ hai.',
  base: { damage: 23, armor: 20, crit: 0.16, critDamage: 2.0, maxHp: 220 },
  speed: 7.8, reach: 12, hits: HITS.map((h) => ({ ...h, sound: 'shoot' })), gleam: 0xc8ff7a, dash: [0xd0ff9a, 0x1c3a08, 0x5a8a2a],
  free: 'ama_shot', peak: 'Đại Nữ Chiến Binh',
  branches: { bow: 'Cung', javelin: 'Lao Sấm', instinct: 'Bản Năng' },
  colors: { bow: '#c8e06a', javelin: '#ffd86a', instinct: '#7fd0a0' },
  layout: {
    bow: {
      skills: [['ama_shot', 0], ['ama_multi', 1], ['ama_frost', 2], ['ama_guided', 3], ['ama_strafe', 4], ['ama_rain', 5]],
      passives: [
        ['ama_draw', 0, 'Kéo Quá Tai', `+${pct(RULE.draw)} sát thương mỗi bậc lên quái cách bạn từ ${RULE.far} mét trở lên.`],
        ['ama_fletch', 1, 'Lông Đại Bàng', '+3% tỷ lệ chí mạng mỗi bậc.'],
        ['ama_twin', 2, 'Hai Tên Một Dây', `Đòn thường có ${pct(RULE.twin)} cơ hội mỗi bậc bắn kèm một mũi tên nữa.`],
        ['ama_calm', 3, 'Nín Thở', `Đứng yên ${String(RULE.still).replace('.', ',')} giây thì gây thêm ${pct(RULE.calm)} sát thương mỗi bậc cho tới khi bước đi.`],
      ],
      key: ['bow_key', 'Mắt Ưng', `Quái cách bạn từ ${RULE.key.far} mét trở lên chịu thêm ${pct(RULE.key.gain)} sát thương, nhưng quái trong ${RULE.key.near} mét chịu ít hơn ${pct(RULE.key.loss)}.`],
    },
    javelin: {
      skills: [['ama_fend', 0], ['ama_venom', 1], ['ama_charged', 2], ['ama_fury', 3], ['ama_rod', 4], ['ama_dive', 5]],
      passives: [
        ['ama_volt', 0, 'Dẫn Điện', `+${pct(RULE.volt)} sát thương mỗi bậc lên quái đang Nhiễm Điện. Mọi tia sét của bạn làm quái Nhiễm Điện 4 giây.`],
        ['ama_grip', 1, 'Tay Khiên', '+10 giáp mỗi bậc.'],
        ['ama_toxin', 2, 'Nọc Đọng', `+${pct(RULE.toxin)} sát thương mỗi bậc lên quái đang trúng độc.`],
        ['ama_static', 3, 'Tĩnh Điện', `Đánh trúng quái có ${pct(RULE.spark.chance)} cơ hội mỗi bậc phóng tia sét sang con khác gần đó, gây ${pct(RULE.spark.mult)} sát thương. Nhiều nhất 4 lần mỗi giây.`],
      ],
      key: ['javelin_key', 'Sấm Dội', `Quái chết khi đang Nhiễm Điện nổ sét trong ${String(RULE.thunder.radius).replace('.', ',')} mét, gây ${pct(RULE.thunder.mult)} sát thương.`],
    },
    instinct: {
      skills: [['ama_vault', 0], ['ama_slow', 1], ['ama_decoy', 2], ['ama_hunt', 3], ['ama_prey', 4], ['ama_valk', 5]],
      passives: [
        ['ama_dodge', 0, 'Né Tránh', `${pct(RULE.dodge.chance)} cơ hội mỗi bậc lách được đòn: chỉ chịu ${pct(1 - RULE.dodge.guard)} sát thương.`],
        ['ama_swift', 1, 'Chân Nai', '+4% tốc độ chạy mỗi bậc.'],
        ['ama_breath', 2, 'Hơi Thở Rừng', '+1 năng lượng hồi mỗi giây và +3% máu tối đa, mỗi bậc.'],
        ['ama_prowl', 3, 'Rình Mồi', '+10% sát thương chí mạng mỗi bậc.'],
      ],
      key: ['instinct_key', 'Bản Năng Sống Còn', `Lướt xong thì đánh nhanh hơn ${pct(RULE.instinct.haste)} và gây thêm ${pct(RULE.instinct.might)} sát thương trong ${String(RULE.instinct.seconds).replace('.', ',')} giây.`],
    },
  },
  upgrades: {
    ama_shot: [['ama_shot_far', 'Nảy Xa', 'Tên nảy 3 lần thay vì 1.'], ['ama_shot_feed', 'Thu Tên', 'Mỗi quái trúng hồi 3 năng lượng.']],
    ama_multi: [['ama_multi_wide', 'Xòe Cánh', 'Bắn 11 mũi thay vì 7, quạt rộng hơn.'], ['ama_multi_tight', 'Chụm Tên', 'Quạt hẹp lại một nửa, một quái ăn tối đa 4 mũi thay vì 2.']],
    ama_frost: [['ama_frost_shatter', 'Vỡ Băng', 'Quái chết khi đang đóng băng vỡ tung, gây 120% sát thương trong 3 mét.'], ['ama_frost_deep', 'Rét Thấu Xương', 'Đóng băng lâu gấp đôi và quái trúng chịu thêm 15% sát thương trong 4 giây.']],
    ama_guided: [['ama_guided_pair', 'Song Tiễn', 'Bắn hai mũi, mỗi mũi gây 65% sát thương.'], ['ama_guided_taste', 'Đã Biết Mùi Máu', 'Mỗi lần trúng làm tên gây thêm 20% sát thương cho lần sau.']],
    ama_strafe: [['ama_strafe_more', 'Dốc Ống Tên', 'Bắn thêm 5 mũi trong cùng thời gian.'], ['ama_strafe_brace', 'Thế Quỳ', 'Chịu ít hơn 35% sát thương khi đang bắn.']],
    ama_rain: [['ama_rain_fire', 'Mưa Lửa', 'Tên bén lửa: đất cháy thêm 4 giây sau cơn mưa, mỗi nửa giây gây 40% sát thương, tăng theo bậc chiêu.'], ['ama_rain_pin', 'Đóng Đinh', 'Mỗi đợt tên làm chậm quái trong vùng 1,5 giây, đợt đầu ghim choáng 1 giây.']],
    ama_fend: [['ama_fend_more', 'Thêm Hai Nhát', 'Đâm 5 nhát thay vì 3.'], ['ama_fend_lunge', 'Xông Tới', 'Lao tới con trỏ tối đa 4 mét trước khi đâm.']],
    ama_venom: [['ama_venom_long', 'Độc Dai', 'Vệt độc ở lại thêm 2 giây.'], ['ama_venom_weak', 'Nhũn Gân', 'Quái đứng trong độc gây ít hơn 25% sát thương.']],
    ama_charged: [['ama_charged_more', 'Tích Đầy', 'Phóng 8 tia thay vì 5.'], ['ama_charged_numb', 'Tê Liệt', 'Tia điện làm choáng 0,5 giây. Tinh anh và boss chỉ bị chậm.']],
    ama_fury: [['ama_fury_chain', 'Sét Chuyền', 'Mỗi tia nhảy thêm sang một quái nữa, gây 50% của tia gốc.'], ['ama_fury_core', 'Mũi Lao Nặng', 'Quái đầu tiên trúng lao chịu gấp đôi sát thương và bị hất tung.']],
    ama_rod: [['ama_rod_wide', 'Cột Cao', 'Tầm giật rộng thêm 2,5 mét.'], ['ama_rod_fork', 'Rẽ Nhánh', 'Mỗi nhịp giật thêm một quái.']],
    ama_dive: [['ama_dive_field', 'Đất Tích Điện', 'Chỗ đáp còn tóe điện 4 giây, mỗi nửa giây gây 60% sát thương, tăng theo bậc chiêu.'], ['ama_dive_hunger', 'Khát Bão', 'Mỗi quái hạ được bằng cú đáp giảm 3 giây hồi chiêu, tối đa 15.']],
    ama_vault: [['ama_vault_fan', 'Năm Mũi', 'Bắn 5 mũi thay vì 3.'], ['ama_vault_trap', 'Cản Chân', 'Tên làm chậm 2 giây.']],
    ama_slow: [['ama_slow_sight', 'Soi Thấu', 'Quái trong vùng chịu thêm 12% sát thương.'], ['ama_slow_still', 'Tâm Lặng', 'Bạn chịu ít hơn 20% sát thương khi vùng còn.']],
    ama_decoy: [['ama_decoy_blast', 'Nhồi Thuốc Nổ', 'Hình nhân tan thì nổ, gây 300% sát thương trong 3,5 mét, tăng theo bậc chiêu.'], ['ama_decoy_tough', 'Lõi Gỗ Sồi', 'Hình nhân đứng thêm 3 giây.']],
    ama_hunt: [['ama_hunt_long', 'Đuổi Tới Cùng', 'Mỗi quái hạ được kéo dài thêm 1 giây, tối đa 6 giây.'], ['ama_hunt_sip', 'Máu Con Mồi', 'Mỗi mũi tên thường trúng đích hồi 0,8% máu tối đa.']],
    ama_prey: [['ama_prey_deep', 'Vết Thương Sâu', 'Ấn nổ 55% thay vì 40% sát thương đã nhận.'], ['ama_prey_leap', 'Đổi Mồi', 'Con mồi chết thì ấn nhảy sang quái gần nhất trong 8 mét, tối đa 3 lần.']],
    ama_valk: [['ama_valk_long', 'Lời Thề Dài', 'Nữ Thần ở lại thêm 8 giây.'], ['ama_valk_storm', 'Giáo Sấm', 'Mỗi 2 giây, giáo của Nữ Thần giật sét 4 quái quanh nàng, gây 80% sát thương của bạn.']],
  },
  alters: {},
  // Con số trong mô tả là hợp đồng với skills.js.
  powers: [
    { id: 'ama_shot_burst', skill: 'ama_shot', name: 'Đầu Tên Thuốc Nổ', desc: 'Mũi Tên Phép nổ ở mỗi quái nó chạm, gây 90% sát thương trong 2,2 mét.' },
    { id: 'ama_multi_twice', skill: 'ama_multi', name: 'Quạt Hai Lớp', desc: 'Loạt Tên Quạt bắn thêm một quạt nữa sau 0,3 giây, gây 60% sát thương.' },
    { id: 'ama_frost_trio', skill: 'ama_frost', name: 'Ba Bông Tuyết', desc: 'Tên Băng nở thành ba vụ: vụ đầu ở chỗ trúng, hai vụ sau lan ra phía sau, mỗi vụ gây 60% của đòn gốc.' },
    { id: 'ama_guided_hunt', skill: 'ama_guided', name: 'Không Bao Giờ Rơi', desc: 'Tên Dẫn Lối săn 10 lượt thay vì 5. Mạnh khi quái đứng rải rác.' },
    { id: 'ama_strafe_free', skill: 'ama_strafe', name: 'Bước Cung Thủ', desc: 'Liên Xạ không còn bắt bạn đứng yên: cứ chạy, tên vẫn tự tìm quái. Lướt cũng không ngắt chiêu.' },
    { id: 'ama_rain_walk', skill: 'ama_rain', name: 'Mây Tên', desc: 'Mưa Tên trôi theo con trỏ thay vì rơi một chỗ.' },
    { id: 'ama_fend_arc', skill: 'ama_fend', name: 'Nhát Cuối Thành Sấm', desc: 'Nhát đâm cuối phóng một luồng sét xuyên thẳng 9 mét, gây 200% sát thương, tăng theo bậc chiêu.' },
    { id: 'ama_venom_cloud', skill: 'ama_venom', name: 'Mùa Dịch', desc: 'Quái chết khi đang trúng độc để lại một vũng độc 2,5 mét trong 3 giây.' },
    { id: 'ama_charged_fork', skill: 'ama_charged', name: 'Điện Sinh Điện', desc: 'Tia điện trúng quái thì tách thêm một tia mới, mỗi lần tung tách tối đa 6 tia.' },
    { id: 'ama_fury_twin', skill: 'ama_fury', name: 'Hai Tay Hai Sấm', desc: 'Lao Sấm phóng thêm một ngọn nữa sau 0,25 giây, gây 60% sát thương.' },
    { id: 'ama_rod_end', skill: 'ama_rod', name: 'Trời Trả Lại', desc: 'Cọc Sét hết giờ thì trời giáng một tia xuống đúng chỗ cọc, gây 350% sát thương trong 4 mét, tăng theo bậc chiêu.' },
    { id: 'ama_dive_echo', skill: 'ama_dive', name: 'Bão Theo Chân', desc: 'Sau Sấm Giáng, 6 tia sét nữa đánh xuống quái trong 10 mét, mỗi tia gây 200% sát thương, tăng theo bậc chiêu.' },
    { id: 'ama_vault_ghost', skill: 'ama_vault', name: 'Chỗ Vừa Đứng', desc: 'Lui Bắn để lại một hình nhân 2 giây ở chỗ cũ, quái thường xoay sang đánh nó.' },
    { id: 'ama_slow_turn', skill: 'ama_slow', name: 'Trả Tên', desc: 'Đạn của quái bay vào Gió Đứng thì quay đầu, gây 150% sát thương của bạn cho chúng.' },
    { id: 'ama_decoy_pair', skill: 'ama_decoy', name: 'Hai Bóng Một Người', desc: 'Dựng hai hình nhân cùng lúc: một ở con trỏ, một ở chỗ bạn đứng.' },
    { id: 'ama_hunt_ricochet', skill: 'ama_hunt', name: 'Săn Cả Đàn', desc: 'Trong Nhịp Săn, tên thường trúng quái thì nảy sang con khác trong 6 mét, gây 60% sát thương.' },
    { id: 'ama_prey_pack', skill: 'ama_prey', name: 'Thực Đơn Ba Món', desc: 'Ấn Con Mồi dính luôn 2 quái gần mục tiêu nhất trong 6 mét.' },
    { id: 'ama_valk_twin', skill: 'ama_valk', name: 'Hai Chị Em', desc: 'Gọi hai Nữ Thần Chiến Tranh, nhưng mỗi nàng chỉ ở lại nửa thời gian.' },
  ],
  uniques: { boss: ['ama_valk_twin', 'ama_rain_walk'], matron: ['ama_venom_cloud', 'ama_decoy_pair'], colossus: ['ama_shot_burst', 'ama_dive_echo'], abbess: ['ama_frost_trio', 'ama_slow_turn'], captain: ['ama_rod_end', 'ama_guided_hunt'], ferryman: ['ama_vault_ghost', 'ama_prey_pack'] },
  weapons: {
    bases: ['Cung Săn', 'Cung Xương', 'Trường Cung', 'Cung Trận'],
    legends: [['Tiếng Khóc Của Rừng', 'Dây cung bện từ tóc của những người chị đã ngã.'], ['Đường Chân Trời', 'Bắn về phía mặt trời lặn. Sáng hôm sau, có thứ rơi xuống.']],
    myth: ['Khởi Nguyên, Cây Cung Bắn Rơi Vì Sao', 'Trên trời có một khoảng tối. Đó là mũi tên thử.'],
  },
  bonus: (t) => ({
    crit: 0.03 * t.rank('ama_fletch'), armor: 10 * t.rank('ama_grip'), speed: 0.04 * t.rank('ama_swift'),
    regen: t.rank('ama_breath'), lifeShare: 0.03 * t.rank('ama_breath'), critDamage: 0.1 * t.rank('ama_prowl'),
  }),
  might(p, m) {
    const { tree, game: { combat } } = p, d = Math.hypot(m.x - p.x, m.z - p.z), { far, near, gain, loss } = RULE.key;
    let k = 0;
    if (d >= RULE.far) k += RULE.draw * tree.rank('ama_draw');
    if (tree.has('bow_key')) k += d >= far ? gain : d <= near ? -loss : 0;
    if (p.buffs.ama_calm) k += RULE.calm * tree.rank('ama_calm');
    if (combat.marked(m, 'shock')) k += RULE.volt * tree.rank('ama_volt');
    if (combat.marked(m, 'venom')) k += RULE.toxin * tree.rank('ama_toxin');
    return k;
  },
  // Đòn thường: một mũi tên thật, vệt và cú trúng theo màu phát sáng của bộ đang mặc. Trong Nhịp Săn có thêm hai mũi kèm; nhịp ba nặng nên nổ lan.
  strike(g, p, { mult, heavy }) {
    const hunt = p.buffs.ama_hunt, color = p.gleam ?? 0xc8ff7a, hit = { knock: heavy ? 0.6 : 0.15 };
    let fed = false;
    const loose = (turn, k) => {
      const yaw = p.yaw + turn;
      g.projectiles.fire({
        x: p.x + Math.sin(yaw) * 0.6, z: p.z + Math.cos(yaw) * 0.6, y: 1.35, yaw, speed: 38, life: 0.38, color, size: 0.4, source: p, mult: mult * k, hit,
        skin: g.huntFx?.bolt({ color, len: heavy ? 4.6 : 3, size: heavy ? 1.7 : 1.25 }),
        onHit(m) {
          g.huntFx?.impact(m.x, 1.2, m.z, yaw, color, heavy ? 1.1 : 0.6);
          if (m.alive) g.huntFx?.stick(m, yaw, { color, size: heavy ? 1.35 : 1.05, life: 1.8 });
          if (!fed) p.energy = Math.min(p.maxEnergy, p.energy + (heavy ? 11 : 7));
          fed = true;
          hunt?.land(m, mult * k);
          if (!heavy || turn) return;
          g.effects.shockwave(m.x, m.z, { radius: 2, color, duration: 0.3 });
          for (const o of g.enemies()) if (o !== m && o.alive && Math.hypot(o.x - m.x, o.z - m.z) < 1.8 + o.r) g.combat.hitEnemy(o, p, mult * 0.5);
        },
      });
    };
    loose(0, 1);
    g.huntFx?.hoop(p.x + Math.sin(p.yaw) * 1.1, 1.35, p.z + Math.cos(p.yaw) * 1.1, p.yaw, { color, radius: heavy ? 1.2 : 0.7, drift: heavy ? 1.6 : 0.8 });
    if (heavy) g.huntFx?.furrow(p.x + Math.sin(p.yaw) * 0.8, p.z + Math.cos(p.yaw) * 0.8, p.yaw, 3, 0.36, { color, duration: 1.6 });
    if (g.rng.chance(RULE.twin * p.tree.rank('ama_twin'))) loose(0.05, 1);
    if (hunt) for (const turn of [-0.14, 0.14]) loose(turn, 0.35);
  },
};
