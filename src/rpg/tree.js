// Cây kỹ năng: dữ liệu và luật cộng điểm, không dính hình hay DOM. Con số trong mô tả là hợp đồng với nơi thi hành.
export const BRANCHES = { bone: 'Hài Cốt', blood: 'Huyết Thi', summon: 'Triệu Hồi' };
export const GATES = [0, 2, 5, 9, 13, 16]; // điểm đã cộng trong nhánh để mở mỗi tầng
export const START_POINTS = 2;
const FREE = 'cleave';
// Số vừa để đánh vừa để in mô tả. `SAC.rank`: mỗi bậc Lính Xương sau bậc 1, để điểm đã dồn vào lính không mất trắng khi hiến tế.
const SAC = { might: 0.12, rank: 0.04, crit: 0.08, life: 0.2 };
export const QUAKE = { radius: 5, stun: 2 };
const pct = (v) => `${Math.round(v * 100)}%`;

const LAYOUT = {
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
};

const UPGRADES = {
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
};

const ALTERS = { warriors: ['summon_key'], mages: ['summon_key'], amplify: ['curse_deep'], decrepify: ['curse_deep'] };

export const NODES = {};
for (const [branch, { skills, passives, key }] of Object.entries(LAYOUT)) {
  for (const [id, tier] of skills) {
    NODES[id] = { id, branch, tier, kind: 'skill', max: 5 }; // tên và mô tả nằm ở SKILLS
    UPGRADES[id].forEach(([up, name, desc], i) => { NODES[up] = { id: up, branch, tier, kind: 'upgrade', max: 1, of: id, rival: UPGRADES[id][1 - i][0], name, desc }; });
  }
  for (const [id, tier, name, desc] of passives) NODES[id] = { id, branch, tier, kind: 'passive', max: 3, name, desc };
  NODES[key[0]] = { id: key[0], branch, tier: 5, kind: 'key', max: 1, name: key[1], desc: key[2] };
}

const no = (reason) => ({ ok: false, reason });

export class SkillTree {
  constructor() {
    this.points = START_POINTS;
    this.#clear();
  }

  #clear() {
    this.ranks = { [FREE]: 1 };
    this.slots = [FREE, null, null, null, null, null]; // Q W E R, chuột phải, A (hoặc E ở WASD)
  }

  rank(id) { return this.ranks[id] ?? 0; }
  has(id) { return this.rank(id) > 0; }

  // Mô tả chiêu ghi số gốc, nên kể thêm những gì đã học làm nó khác đi.
  extras(id) {
    return [...Object.keys(NODES).filter((up) => NODES[up].of === id), ...(ALTERS[id] ?? [])].filter((up) => this.has(up))
      .map((up) => ` ${NODES[up].name}${NODES[up].max > 1 ? ` bậc ${this.rank(up)}` : ''}: ${NODES[up].desc}`).join('');
  }

  // Bậc Quét Hái cho sẵn không tính là điểm đã cộng.
  spent(branch) {
    let n = branch === NODES[FREE].branch ? -1 : 0;
    for (const id in this.ranks) if (NODES[id].branch === branch) n += this.ranks[id];
    return n;
  }

  check(id) {
    const n = Object.hasOwn(NODES, id) ? NODES[id] : null;
    if (!n) return no('Không có nút này');
    if (this.rank(id) >= n.max) return no('Đã đạt bậc tối đa');
    if (n.of && !this.has(n.of)) return no('Cần học chiêu này trước');
    if (n.rival && this.has(n.rival)) return no('Chỉ chọn được một trong hai nâng cấp');
    const lack = GATES[n.tier] - this.spent(n.branch);
    if (lack > 0) return no(`Cần cộng thêm ${lack} điểm vào nhánh ${BRANCHES[n.branch]}`);
    if (this.points < 1) return no('Hết điểm kỹ năng');
    return { ok: true };
  }

  add(id) {
    const r = this.check(id);
    if (!r.ok) return r;
    this.points--;
    this.ranks[id] = this.rank(id) + 1;
    const free = this.slots.indexOf(null);
    if (NODES[id].kind === 'skill' && this.ranks[id] === 1 && free >= 0) this.slots[free] = id;
    return r;
  }

  assign(slot, id) {
    if (!(slot in this.slots) || NODES[id]?.kind !== 'skill' || !this.has(id)) return false;
    const from = this.slots.indexOf(id);
    if (from >= 0) this.slots[from] = this.slots[slot];
    this.slots[slot] = id;
    return true;
  }

  respec() {
    for (const branch in BRANCHES) this.points += this.spent(branch);
    this.#clear();
  }

  // Hiến Tế Lính: phần sát thương cộng thêm cho người chơi và cho lính còn lại.
  get sacrifice() {
    return this.has('warriors_sac') ? SAC.might + SAC.rank * (this.rank('warriors') - 1) : 0;
  }

  // Phần cộng thẳng vào chỉ số nhân vật; các nội tại còn lại do nơi dùng tự đọc bậc.
  bonus() {
    return {
      critDamage: 0.08 * this.rank('bone_edge'), armor: 10 * this.rank('bone_skin'),
      crit: this.has('mages_sac') ? SAC.crit : 0,
      lifeShare: 0.05 * this.rank('blood_vital') + (this.has('golem_sac') ? SAC.life : 0),
      energy: 6 * this.rank('bone_focus'), regen: 0.7 * this.rank('bone_focus'),
    };
  }
}
