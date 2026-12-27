// Cây kỹ năng: luật cộng điểm, không dính hình hay DOM. Dữ liệu từng lớp ở classes/<lớp>/data.js.
import { CLASSES } from '../classes/index.js';
import { SAC } from '../classes/necromancer/data.js';

export { QUAKE } from '../classes/necromancer/data.js';
export const BRANCHES = Object.assign({}, ...Object.values(CLASSES).map((c) => c.branches)); // mọi nhánh của mọi lớp
export const GATES = [0, 2, 5, 9, 13, 16]; // điểm đã cộng trong nhánh để mở mỗi tầng
export const START_POINTS = 2;

export const NODES = {};
const ALTERS = {};
for (const { id: cls, layout, upgrades, alters } of Object.values(CLASSES)) {
  Object.assign(ALTERS, alters);
  for (const [branch, { skills, passives, key }] of Object.entries(layout)) {
    for (const [id, tier] of skills) {
      NODES[id] = { id, cls, branch, tier, kind: 'skill', max: 5 }; // tên và mô tả nằm ở SKILLS
      upgrades[id].forEach(([up, name, desc], i) => { NODES[up] = { id: up, cls, branch, tier, kind: 'upgrade', max: 1, of: id, rival: upgrades[id][1 - i][0], name, desc }; });
    }
    for (const [id, tier, name, desc] of passives) NODES[id] = { id, cls, branch, tier, kind: 'passive', max: 3, name, desc };
    NODES[key[0]] = { id: key[0], cls, branch, tier: 5, kind: 'key', max: 1, name: key[1], desc: key[2] };
  }
}

const no = (reason) => ({ ok: false, reason });

export class SkillTree {
  constructor(cls = 'necromancer') {
    this.cls = CLASSES[cls];
    this.points = START_POINTS;
    this.#clear();
  }

  #clear() {
    const { free } = this.cls;
    this.ranks = { [free]: 1 };
    this.slots = [free, null, null, null, null, null]; // Q W E R, chuột phải, A (hoặc E ở WASD)
  }

  rank(id) { return this.ranks[id] ?? 0; }
  has(id) { return this.rank(id) > 0; }

  // Mô tả chiêu ghi số gốc, nên kể thêm những gì đã học làm nó khác đi.
  extras(id) {
    return [...Object.keys(NODES).filter((up) => NODES[up].of === id), ...(ALTERS[id] ?? [])].filter((up) => this.has(up))
      .map((up) => ` ${NODES[up].name}${NODES[up].max > 1 ? ` bậc ${this.rank(up)}` : ''}: ${NODES[up].desc}`).join('');
  }

  // Bậc của chiêu cho sẵn không tính là điểm đã cộng.
  spent(branch) {
    let n = branch === NODES[this.cls.free].branch ? -1 : 0;
    for (const id in this.ranks) if (NODES[id].branch === branch) n += this.ranks[id];
    return n;
  }

  check(id) {
    const n = Object.hasOwn(NODES, id) ? NODES[id] : null;
    if (n?.cls !== this.cls.id) return no('Không có nút này');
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
    for (const branch in this.cls.branches) this.points += this.spent(branch);
    this.#clear();
  }

  // Hiến Tế Lính: phần sát thương cộng thêm cho người chơi và cho lính còn lại.
  get sacrifice() {
    return this.has('warriors_sac') ? SAC.might + SAC.rank * (this.rank('warriors') - 1) : 0;
  }

  /** Phần cây cộng thẳng vào chỉ số nhân vật. */
  bonus() { return this.cls.bonus(this); }
}
