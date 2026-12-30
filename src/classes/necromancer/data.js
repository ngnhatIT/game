import { HITS } from '../../combat/combo.js';

// Số vừa để đánh vừa để in mô tả. `SAC.rank`: mỗi bậc Lính Xương sau bậc 1, để điểm đã dồn vào lính không mất trắng khi hiến tế.
export const SAC = { might: 0.12, rank: 0.04, crit: 0.08, life: 0.2 };
export const QUAKE = { radius: 5, stun: 2 };
const pct = (v) => `${Math.round(v * 100)}%`;

export default {
  id: 'necromancer', name: 'Tử Linh Sư', rig: 'necromancer', role: 'Triệu hồi và lời nguyền',
  blurb: 'Đi một mình mà không bao giờ một mình. Gọi xương dậy, nổ xác, để người chết đánh thay.',
  base: { damage: 22, armor: 20, crit: 0.12, critDamage: 1.8, maxHp: 240 },
  /* Đòn thường: số đo như đòn chung, chỉ khác dấu vết. Hồn của địch bị móc về phía mình, nhịp bổ cắm lưỡi thì đất nứt và lật lên. */
  strike(g, p, { clip, mult, radius, arc, knock, heavy }) {
    const { x, z, yaw } = p, sin = Math.sin(yaw), cos = Math.cos(yaw);
    if (g.combat.sweep(p, { type: 'cone', x, z, yaw, radius, arc }, mult, { knock })) p.energy = Math.min(p.maxEnergy, p.energy + (heavy ? 11 : 7));
    if (!heavy) {
      g.effects.slash(x, z, yaw, { radius, arc: arc + 0.2, color: p.gleam, duration: 0.24 });
      if (clip === 'attack1') for (const a of [-0.7, 0, 0.7]) g.particles.emit({ x: x + Math.sin(yaw + a) * radius, y: 0.9, z: z + Math.cos(yaw + a) * radius, count: 7, color: p.gleam, color2: 0x06382c, dir: [-Math.sin(yaw + a), 0.1, -Math.cos(yaw + a)], spread: 0.12, speed: 9, drag: 2.5, size: 0.13, life: 0.4 });
      return;
    }
    // Mũi hái cắm xuống đúng 1,9 mét trước mặt.
    const at = { x: x + sin * 1.9, z: z + cos * 1.9 };
    g.effects.shockwave(at.x, at.z, { radius: 1.7, color: 0x12a070, duration: 0.3 });
    g.decals?.add(at.x, at.z, { kind: 'crack', radius: 1.5, color: 0x12a070, life: 6, yaw });
    g.debris?.burst(at.x, 0.2, at.z, { kind: 'stone', count: 7, speed: 3.6, up: 4.2, color: 0x6b645a });
    g.particles.emit({ ...at, y: 0.2, count: 34, color: 0x9a8f80, color2: 0x201c18, blend: 'normal', radius: 0.5, spread: 0.6, dir: [0, 1, 0], speed: 5, gravity: 13, size: 0.24, life: 0.8 });
    g.audio.play('slam', { ...at, volume: 0.5 });
    g.camera.shake(0.28);
  },
  reach: 2.5, hits: HITS, gleam: 0x4dffc0, dash: [0x3dffc0, 0x05302a, 0x2a8a78],
  free: 'cleave', minions: true, peak: 'Đại Tử Linh Sư',
  branches: { bone: 'Hài Cốt', blood: 'Huyết Thi', summon: 'Triệu Hồi' },
  colors: { bone: '#a9cbdc', blood: '#e0503c', summon: '#56c99c' },
  layout: {
    bone: {
      skills: [['cleave', 0], ['spear', 0], ['nova', 1], ['prison', 2], ['throne', 2], ['spirit', 3], ['bonestorm', 4], ['dragon', 5]],
      passives: [
        ['bone_edge', 0, 'Lưỡi Xương Sắc', '+8% sát thương chí mạng mỗi bậc.'],
        ['bone_skin', 1, 'Da Xương', '+10 giáp mỗi bậc.'],
        ['bone_break', 2, 'Nứt Vỡ', '+6% sát thương mỗi bậc lên quái đang chậm hoặc choáng.'],
        ['bone_focus', 3, 'Tĩnh Tâm Mộ Địa', '+6 năng lượng tối đa và +0,7 năng lượng hồi mỗi giây, mỗi bậc.'],
      ],
      key: ['bone_key', 'Hài Cốt Cộng Hưởng', 'Tung chiêu Hài Cốt khi năng lượng từ 50 trở lên thì gây thêm 30% sát thương.'],
    },
    blood: {
      skills: [['drain', 0], ['burst', 0], ['tendrils', 1], ['mist', 2], ['sickle', 3], ['wave', 4], ['meteor', 4], ['demon', 5]],
      passives: [
        ['blood_vital', 0, 'Huyết Mạch Dày', '+5% máu tối đa mỗi bậc.'],
        ['blood_thirst', 1, 'Khát Máu', 'Hạ quái hồi 0,7% máu tối đa mỗi bậc.'],
        ['blood_scent', 2, 'Mùi Tử Khí', 'Mỗi xác được dùng hồi 2 năng lượng mỗi bậc.'],
        ['blood_rage', 3, 'Cuồng Huyết', 'Dưới 50% máu thì gây thêm 7% sát thương mỗi bậc.'],
      ],
      key: ['blood_key', 'Huyết Ước', 'Thiếu năng lượng thì trả bằng máu: 1 năng lượng đổi 0,4% máu tối đa. Không bao giờ tự giết mình.'],
    },
    summon: {
      skills: [['warriors', 0], ['amplify', 0], ['mages', 1], ['decrepify', 1], ['swap', 2], ['golem', 3], ['army', 4], ['gate', 5]],
      passives: [
        ['minion_might', 0, 'Xương Cốt Hung Tợn', 'Lính gây thêm 12% sát thương mỗi bậc.'],
        ['minion_vigor', 1, 'Tủy Bền', 'Lính có thêm 15% máu mỗi bậc.'],
        ['curse_deep', 2, 'Lời Nguyền Ăn Sâu', 'Nguyền dài thêm 1 giây và rộng thêm 0,4 mét mỗi bậc.'],
        ['grave_call', 3, 'Mộ Gọi', 'Mỗi lính còn sống cho bạn +1% sát thương mỗi bậc, tính tối đa 8 lính.'],
      ],
      key: ['summon_key', 'Chúa Tể Vong Linh', 'Thêm 2 Lính Xương và 1 Pháp Sư Xương; mọi lính chịu ít hơn 30% sát thương.'],
    },
  },
  upgrades: {
    cleave: [['cleave_reap', 'Gặt Hồn', 'Mỗi quái trúng hồi 2 năng lượng, tối đa 12.'], ['cleave_wide', 'Vòng Gặt Rộng', 'Quét rộng hơn 20%.']],
    spear: [['spear_split', 'Vỡ Mảnh', 'Quái đầu tiên trúng làm thương vỡ 3 mảnh, mỗi mảnh 40% của đòn gốc.'], ['spear_echo', 'Dội Lại', 'Thương bay ngược về, gây 60% của đòn gốc.']],
    nova: [['nova_brand', 'Gai Găm', 'Quái trúng chịu thêm 15% sát thương trong 3 giây.'], ['nova_tempo', 'Nhịp Tang', 'Mỗi quái trúng giảm 0,5 giây hồi chiêu, tối đa 3 giây.']],
    prison: [['prison_crush', 'Nghiền Nát', 'Ngục sụp xuống gây thêm 180% sát thương, tăng theo bậc chiêu.'], ['prison_frail', 'Ngục Mục Rữa', 'Quái bên trong chịu thêm 20% sát thương.']],
    throne: [['throne_twin', 'Hai Vương Miện', 'Mỗi nhịp bắn thêm một gai vào con thứ hai, gây 60% của gai gốc.'], ['throne_pin', 'Gai Ghim', 'Gai làm chậm 1,5 giây.']],
    spirit: [['spirit_twin', 'Song Hồn', 'Phóng hai hồn, mỗi hồn gây 60% sát thương.'], ['spirit_feed', 'Hồn Về', 'Mỗi quái trúng hồi 5 năng lượng, tối đa 30.']],
    bonestorm: [['bonestorm_guard', 'Tường Xương', 'Chịu ít hơn 25% sát thương khi còn lốc.'], ['bonestorm_feed', 'Lốc Nuốt Xác', 'Nuốt xác trong lốc, mỗi xác kéo dài thêm 1 giây, tối đa 5.']],
    dragon: [['dragon_return', 'Lượn Về', 'Rồng vòng lại quét đường cũ, gây 60% của đòn gốc.'], ['dragon_grave', 'Rải Xác', 'Để lại 6 xác dọc đường bay.']],
    drain: [['drain_wide', 'Khát Bầy', 'Hút tối đa 8 mục tiêu.'], ['drain_ward', 'Máu Đông', 'Máu hồi dư thành khiên, tối đa 25% máu tối đa.']],
    burst: [['burst_chain', 'Nổ Dây Chuyền', 'Nổ tối đa 5 xác trong 6 mét.'], ['burst_rot', 'Vũng Thối', 'Để lại vũng thối 3 giây, 25% sát thương mỗi nửa giây, tăng theo bậc chiêu.']],
    tendrils: [['tendrils_feast', 'Tua Hút Máu', 'Hồi 2% máu tối đa mỗi quái trúng, tối đa 16%.'], ['tendrils_frail', 'Tua Xé Thịt', 'Quái trúng chịu thêm 20% sát thương trong 4 giây.']],
    mist: [['mist_long', 'Sương Dày', 'Kéo dài thêm 1 giây.'], ['mist_corpse', 'Sương Tử Thi', 'Mỗi nhịp làm nổ 1 xác trong sương, 150% trong 3 mét, tăng theo bậc chiêu.']],
    sickle: [['sickle_rend', 'Rút Gân', 'Quái trúng lượt về chịu thêm 15% sát thương trong 4 giây.'], ['sickle_sip', 'Lưỡi Khát', 'Mỗi quái trúng lượt về hồi 1,5% máu tối đa, tối đa 12%.']],
    wave: [['wave_twice', 'Sóng Dồn', 'Thêm sóng thứ hai sau 0,5 giây, gây 50% của đòn gốc.'], ['wave_corpse', 'Sóng Tử Thi', 'Để lại 5 xác trên đường sóng.']],
    meteor: [['meteor_corpse', 'Thiên Thạch Đói', 'Nuốt tối đa 5 xác ở chỗ rơi, mỗi xác cộng thêm 60% vào sức nổ, tăng theo bậc chiêu.'], ['meteor_quick', 'Sao Dồn', 'Hồi chiêu ngắn hơn 25%.']],
    demon: [['demon_feast', 'Yến Tiệc Máu', 'Mỗi mạng hạ được kéo dài thêm 0,5 giây, tối đa 5 giây.'], ['demon_rend', 'Vuốt Xé Hồn', 'Quái trúng vuốt chịu thêm 20% sát thương trong 4 giây.']],
    warriors: [['warriors_fury', 'Hung Hãn', 'Lính Xương đánh nhanh hơn 30%.'], ['warriors_sac', 'Hiến Tế Lính', `Không gọi Lính Xương nữa, đổi lấy +${pct(SAC.might)} sát thương vĩnh viễn cho bạn và mọi lính khác, mỗi bậc Lính Xương sau bậc 1 thêm ${pct(SAC.rank)}.`]],
    mages: [['mages_frost', 'Băng Cốt', 'Đạn làm chậm 1,5 giây.'], ['mages_sac', 'Hiến Tế Pháp Sư', `Không gọi Pháp Sư nữa, đổi lấy +${pct(SAC.crit)} tỷ lệ chí mạng.`]],
    swap: [['swap_guard', 'Thế Mạng', 'Đổi xong nhận khiên bằng 12% máu tối đa trong 4 giây.'], ['swap_stun', 'Hồn Níu Chân', 'Vụ nổ ở chỗ cũ làm choáng 1 giây. Tinh anh và boss chỉ bị chậm.']],
    golem: [['golem_quake', 'Địa Chấn', `Cú đập đất rộng ${QUAKE.radius} mét, làm choáng ${QUAKE.stun} giây và khiến quái trúng quay sang đánh Golem. Tinh anh và boss chỉ bị chậm.`], ['golem_sac', 'Hiến Tế Golem', `Không gọi Golem nữa, đổi lấy +${pct(SAC.life)} máu tối đa.`]],
    amplify: [['amplify_feed', 'Nguyền Nuôi Hồn', 'Quái chết khi dính nguyền hồi 4 năng lượng.'], ['amplify_wide', 'Nguyền Lan', 'Vòng nguyền rộng 7 mét.']],
    decrepify: [['decrepify_leech', 'Hút Sinh Lực', 'Đánh quái dính nguyền hồi 0,5% máu tối đa, nhiều nhất 4 lần mỗi giây.'], ['decrepify_stop', 'Khựng Lại', 'Yểm xong làm choáng 0,8 giây.']],
    army: [['army_blast', 'Đạo Quân Nổ', 'Hết giờ mỗi lính nổ, gây 150% trong 3 mét, tăng theo bậc chiêu.'], ['army_long', 'Trường Chinh', 'Đạo quân ở lại thêm 6 giây.']],
    gate: [['gate_deep', 'Mộ Không Đáy', 'Tối đa 10 xác đứng dậy đánh thuê.'], ['gate_slam', 'Cổng Sập', 'Khi khép, cổng sập gây 400% sát thương trong 5 mét, tăng theo bậc chiêu.']],
  },
  alters: { warriors: ['summon_key'], mages: ['summon_key'], amplify: ['curse_deep'], decrepify: ['curse_deep'] },
  // Biến thể chiêu do đồ Huyền Thoại mở. Con số trong mô tả là hợp đồng với nơi thi hành chiêu.
  powers: [
    { id: 'cleave_double', skill: 'cleave', name: 'Vòng Gặt Thứ Hai', desc: 'Quét Hái chém thêm một vòng sau 0,25 giây, rộng hơn 50%, gây 130% sát thương và hất quái ra xa.' },
    { id: 'cleave_pull', skill: 'cleave', name: 'Lưỡi Hái Gọi Hồn', desc: 'Quét Hái hút mọi quái thường trong 8 mét vào sát người ngay trước khi chém. Tinh anh và boss không bị hút.' },
    { id: 'nova_twice', skill: 'nova', name: 'Mộ Địa Dội Âm', desc: 'Tân Tinh Xương nổ lần hai tại chỗ cũ sau 0,8 giây, gây 160% sát thương. Dụ quái vào lại để trúng cả hai.' },
    { id: 'nova_shield', skill: 'nova', name: 'Áo Giáp Hài Cốt', desc: 'Mỗi quái trúng Tân Tinh Xương cho lá chắn xương bằng 5% máu tối đa, cộng dồn tới 40%, tồn tại 6 giây. Lao vào giữa bầy để lấy lá chắn dày.' },
    { id: 'drain_chain', skill: 'drain', name: 'Huyết Mạch Nối Liền', desc: 'Từ mỗi mục tiêu, tia Hút Máu nảy sang một quái chưa bị hút trong 6 mét, rút 60% lượng thường và vẫn hồi máu.' },
    { id: 'drain_burst', skill: 'drain', name: 'Tim Vỡ', desc: 'Khi Hút Máu kết thúc, mỗi mục tiêu nổ máu trong 3 mét, gây 150% sát thương. Mục tiêu chết giữa chừng thì nổ ngay tại chỗ.' },
    { id: 'meteor_split', skill: 'meteor', name: 'Tam Tinh Tận Thế', desc: 'Thiên Thạch tách thành ba khối rơi nối nhau quanh điểm ngắm, mỗi khối gây 380% sát thương trong 3,6 mét, thay cho một khối lớn.' },
    { id: 'meteor_burn', skill: 'meteor', name: 'Đất Cháy Không Tàn', desc: 'Thiên Thạch để lại vùng lửa 5 mét cháy 5 giây, mỗi nửa giây gây 40% sát thương cho kẻ đứng trong. Giữ chân quái trong lửa.' },
    { id: 'spear_hook', skill: 'spear', name: 'Lao Móc', desc: 'Thương Xương móc mọi quái thường trên đường bay, lôi về cách chỗ bạn ném 2 mét. Ném xa để gom bầy.' },
    { id: 'prison_tomb', skill: 'prison', name: 'Mộ Nối Mộ', desc: 'Quái chết trong Ngục Xương dựng thêm một ngục ngay chỗ nó ngã, tối đa 2 ngục mỗi lần tung. Nhốt con yếu cạnh con khỏe.' },
    { id: 'throne_march', skill: 'throne', name: 'Ngai Di Hành', desc: 'Ngai Xương nhổ lên khỏi đất, trôi theo sau lưng bạn suốt thời gian còn đứng thay vì cắm một chỗ.' },
    { id: 'spirit_roam', skill: 'spirit', name: 'Hồn Vất Vưởng', desc: 'Nổ xong, Hồn Xương bay tiếp sang quái khác trong 8 mét, tối đa 3 lần, mỗi lần gây 70% của đòn gốc. Mạnh khi quái đứng rải rác.' },
    { id: 'bonestorm_eye', skill: 'bonestorm', name: 'Mắt Bão', desc: 'Bão Xương đứng yên ở con trỏ trong 11 mét thay vì đi theo bạn, mỗi nửa giây kéo quái thường vào tâm 1 mét.' },
    { id: 'dragon_ride', skill: 'dragon', name: 'Kỵ Sĩ Rồng', desc: 'Bạn cưỡi Rồng Xương suốt đường bay và bất khả xâm phạm 1,5 giây. Lướt để nhảy xuống sớm.' },
    { id: 'burst_self', skill: 'burst', name: 'Thi Bạo Tự Thân', desc: 'Không có xác gần con trỏ thì Nổ Xác lấy 6% máu tối đa của bạn để nặn một xác ở đó rồi cho nổ. Không bao giờ tự giết mình.' },
    { id: 'tendrils_self', skill: 'tendrils', name: 'Thân Làm Mồi', desc: 'Tua Tử Thi không cần xác nữa: tua mọc từ chính bạn và kéo quái về phía bạn.' },
    { id: 'mist_burst', skill: 'mist', name: 'Huyết Bạo', desc: 'Mỗi nhịp Sương Máu có trúng quái tích một tầng, tối đa 7. Sương tan thì nổ trong 5 mét, mỗi tầng 60% sát thương, tăng theo bậc chiêu. Hãy tan sương giữa bầy.' },
    { id: 'sickle_hang', skill: 'sickle', name: 'Lưỡi Treo', desc: 'Tới cuối đường, Lưỡi Hái Máu dừng lại xoáy tại chỗ 2 giây, mỗi nửa giây gây 50% sát thương trong 3 mét, tăng theo bậc chiêu, rồi mới quay về.' },
    { id: 'wave_ebb', skill: 'wave', name: 'Triều Rút', desc: 'Sóng Máu dâng từ cuối đường rồi ập về phía bạn, lôi quái thường về gần thay vì đẩy đi, xa nhất 7 mét.' },
    { id: 'demon_dash', skill: 'demon', name: 'Cánh Quỷ Xé Gió', desc: 'Khi là Huyết Quỷ, lướt không tốn lượt mà tốn 3% máu tối đa (dưới 30% máu thì lại tốn lượt), xé mọi quái trên đường gây 180% sát thương, tăng theo bậc chiêu.' },
    { id: 'warriors_bomb', skill: 'warriors', name: 'Lính Cảm Tử', desc: 'Đã đủ Lính Xương mà gọi tiếp thì không cần xác: lính gần con trỏ nhất nổ tung, gây 250% sát thương trong 3 mét, tăng theo bậc chiêu.' },
    { id: 'mages_volley', skill: 'mages', name: 'Đồng Thanh', desc: 'Đã đủ Pháp Sư Xương mà gọi tiếp thì không cần xác: mọi pháp sư lập tức bắn 3 viên về phía con trỏ.' },
    { id: 'swap_all', skill: 'swap', name: 'Hoán Quân', desc: 'Đổi Hồn mang theo cả đạo quân: mọi lính còn lại cũng dịch chuyển tới quanh bạn.' },
    { id: 'amplify_spread', skill: 'amplify', name: 'Nguyền Lây', desc: 'Quái chết khi dính Nguyền Khuếch Đại lây nguyền sang mọi quái chưa dính trong 4 mét, kéo dài 6 giây.' },
    { id: 'decrepify_thorns', skill: 'decrepify', name: 'Nguyền Phản Phệ', desc: 'Quái dính Nguyền Suy Kiệt đánh trúng bạn thì tự chịu 200% sát thương của bạn, kể cả khi khiên đỡ hết. Hãy để chúng đánh.' },
    { id: 'golem_leap', skill: 'golem', name: 'Thiên Giáng', desc: 'Golem còn sống mà gọi lại thì không thay con mới: nó nhảy tới con trỏ, giáng 300% sát thương của nó trong 4 mét, máu giữ nguyên.' },
    { id: 'army_crypt', skill: 'army', name: 'Mộ Địa Thức Giấc', desc: 'Đạo Quân trồi lên từ xác trong 10 mét quanh con trỏ, mỗi xác một lính, tối đa 14. Ít xác thì vẫn có 4 lính.' },
    { id: 'gate_walk', skill: 'gate', name: 'Cổng Dạ Hành', desc: 'Cổng Mộ mở ngay dưới chân bạn và đi theo bạn thay vì đứng yên ở con trỏ.' },
  ],
  weapons: {
    bases: ['Lưỡi Hái', 'Liềm Xương', 'Quyền Trượng Sọ', 'Đại Hái'],
    legends: [['Lời Nguyền Của Malgrath', 'Lưỡi thép vẫn thì thầm tên kẻ đầu tiên nó gặt.'], ['Vầng Trăng Tàn', 'Ánh trăng cuối cùng đã đông cứng thành thép.']],
    myth: ['Nguyệt Thực, Lưỡi Hái Đầu Tiên', 'Trước khi có cái chết, đã có nó.'],
  },
  // Phần cộng thẳng vào chỉ số nhân vật; các nội tại còn lại do nơi dùng tự đọc bậc.
  bonus: (t) => ({
    critDamage: 0.08 * t.rank('bone_edge'), armor: 10 * t.rank('bone_skin'),
    crit: t.has('mages_sac') ? SAC.crit : 0,
    lifeShare: 0.05 * t.rank('blood_vital') + (t.has('golem_sac') ? SAC.life : 0),
    energy: 6 * t.rank('bone_focus'), regen: 0.7 * t.rank('bone_focus'),
  }),
};
