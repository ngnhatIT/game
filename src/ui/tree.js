import { CLASSES, hero } from '../classes/index.js';
import { PAIRS_OF, WINDOW, hintOf, partners, waiting } from '../combat/resonance.js';
import { SKILLS } from '../combat/skills.js';
import { BRANCHES, GATES, NODES } from '../rpg/tree.js';
import { cssVar, el, flag, num, put, shortBy } from './dom.js';
import { ICONS } from './icons.js';

const LETTERS = { click: ['KeyQ', 'KeyW', 'KeyE', 'KeyR', null, 'KeyA'], wasd: [null, null, null, null, null, 'KeyE'] }, DIGITS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
const RIGHT = 4, LABELS = { click: ['Q', 'W', 'E', 'R', 'Chuột phải', 'A'], wasd: ['1', '2', '3', '4', 'Chuột phải', 'E'] };
const KINDS = { skill: 'Chiêu', passive: 'Nội tại', key: 'Chủ chốt' };
const STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const PASS = /^(Key[KIJMGNPBUHC]|F\d+)$/; // mở bảng khác, tắt tiếng, uống bình vẫn dùng được khi bảng mở
const TICK = 0.2, DRAG_FROM = 6;
const SKILL = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

const nameOf = (id) => SKILL[id]?.name ?? NODES[id].name;

const paint = (node, branch) => (node.style.setProperty('--b', CLASSES[hero.id].colors[branch]), node);

// ---- Phần tính toán, không đụng DOM
export function rowsOf(branch) {
  const all = Object.values(NODES).filter((n) => n.branch === branch);
  return GATES.map((_, tier) => {
    const pick = (kind) => all.filter((n) => n.tier === tier && n.kind === kind).map((n) => n.id);
    return { skills: pick('skill').map((id) => ({ id, ups: all.filter((n) => n.of === id).map((n) => n.id) })), passives: pick('passive'), keys: pick('key') };
  });
}

// Hai nâng cấp là ngã rẽ I hoặc II; nút khác chưa có hình thì dùng chữ cái đầu.
export function signOf(id) {
  const { of } = NODES[id];
  return ICONS[id] ?? (of ? (Object.values(NODES).find((n) => n.of === of).id === id ? 'I' : 'II') : nameOf(id)[0]);
}

export function nodeState(tree, id) {
  const n = NODES[id], rank = tree.rank(id), { ok, reason = '' } = tree.check(id);
  const shut = !rank && (GATES[n.tier] > tree.spent(n.branch) || Boolean(n.of && (!tree.has(n.of) || tree.has(n.rival))));
  return { rank, own: rank > 0, can: ok, max: rank >= n.max, shut, why: reason };
}

export function gateLine(tree, branch) {
  const spent = tree.spent(branch), tier = GATES.findIndex((g) => g > spent);
  return tier < 0 ? 'Đã mở mọi tầng' : `Thêm ${GATES[tier] - spent} điểm mở tầng ${tier + 1}`;
}

// Câu báo sau khi cộng điểm; chiêu nằm ngoài thanh thì nói luôn, kẻo tưởng mất chiêu.
export function addLine(tree, id) {
  const { kind, max } = NODES[id], off = kind === 'skill' && !tree.slots.includes(id);
  return `${nameOf(id)}: ${max > 1 ? `lên bậc ${tree.rank(id)}` : 'đã học'}.${off ? ' Chiêu này chưa được gắn lên thanh 6 ô, bấm một ô để gắn vào.' : ''}`;
}

// Đoạn nối dẫn tới một tầng đầy dần theo số điểm đã cộng.
export function gateFill(tree, branch, tier) {
  if (!tier) return 1;
  const from = GATES[tier - 1];
  return Math.min(1, Math.max(0, (tree.spent(branch) - from) / (GATES[tier] - from)));
}

export function tipOf(tree, id, book = SKILL) {
  const n = NODES[id], s = SKILL[id], { rank, max, why } = nodeState(tree, id);
  const tip = { name: nameOf(id), sub: n.of ? `Nâng cấp của ${nameOf(n.of)}` : `${KINDS[n.kind]} ${BRANCHES[n.branch]}`, meta: '', now: n.desc ?? '', next: '', rank, why };
  if (n.max > 1) tip.sub += `, bậc ${rank}/${n.max}`;
  if (!s) return tip;
  const at = (r) => s.desc(s.nums(r)) + (r === rank ? tree.extras(id) : '');
  tip.meta = `${s.cost ? `${s.cost} năng lượng, ` : ''}hồi chiêu ${String(+(book[id] ?? s).cooldown.toFixed(1)).replace('.', ',')} giây`;
  tip.now = rank ? at(rank) : '';
  tip.next = max ? '' : at(rank + 1);
  return tip;
}

// Phím số tung chiêu ở cả hai chế độ; ở WASD chỉ còn chữ E vì W A S D để đi.
export const keySlot = (code, mode) => Math.max(DIGITS.indexOf(code), (LETTERS[mode] ?? LETTERS.click).indexOf(code));

export function respecBlock({ inTown, spent, cost, gold }) {
  if (!inTown) return 'Chỉ tẩy được trong thành';
  return spent ? shortBy(cost, gold) : 'Chưa cộng điểm nào';
}

export function nearest(key, from, spots) {
  const [dx, dy] = STEPS[key];
  let best = -1, least = Infinity;
  spots.forEach((s, i) => {
    const x = s.x - from.x, y = s.y - from.y, ahead = x * dx + y * dy, cost = ahead + 2 * Math.abs(x * dy + y * dx);
    if (ahead > 4 && cost < least) { least = cost; best = i; }
  });
  return best;
}

// Chú thích đứng bên trái nút, hết chỗ thì sang phải, và luôn ở trên hàng ô để còn thấy ô mà gán.
export const tipSpot = (node, box, floor) => ({
  x: box.right > node.left ? node.right + 12 : box.left,
  y: Math.max(8, Math.min(box.top, floor - 8 - box.height)),
});

// Dấu trên thanh chiêu: Cộng Hưởng đang chờ chiêu của nhánh nào, vạch dưới cạn dần theo giờ còn lại.
export class EchoMark {
  constructor(parent) {
    this.node = el('div', 'echo', parent);
    el('span', '', this.node, 'Cộng Hưởng');
    this.names = Object.keys(CLASSES[hero.id].branches).map((b) => [b, paint(el('b', b, this.node, BRANCHES[b]), b)]);
    el('i', '', this.node);
  }

  update({ echo }, now) {
    const from = waiting(echo, now);
    flag(this.node, 'on', Boolean(from));
    if (!from) return;
    const open = partners(from);
    for (const [b, n] of this.names) flag(n, 'next', open.includes(b));
    cssVar(this.node, '--v', ((echo.until - now) / WINDOW).toFixed(2));
  }
}

export class TreePanel {
  constructor(game, root, tip) {
    this.game = game;
    this.root = root;
    this.tip = tip;
    this.isOpen = false;
    this.nodes = {};
    this.branches = [];
    this.at = null; // nút đang được trỏ hoặc focus, đích của phím Q W E R
    this.holder = null; // phần tử đang giữ `at` và chú thích
    this.picked = null; // chiêu vừa chọn, chờ bấm ô
    this.armed = -1; // ô vừa chọn, chờ bấm chiêu
    this.unsure = false;
    this.drag = null;
    this.acc = 0;

    const panel = (this.panel = el('section', 'tree iron', root));
    panel.tabIndex = -1;
    panel.inert = true;
    panel.setAttribute('aria-label', 'Cây kỹ năng');

    const head = el('header', '', panel), who = el('div', 't-who', head);
    el('h2', '', who, 'Cây Kỹ Năng');
    this.who = el('p', '', who);
    this.points = el('div', 't-points', head);
    this.pointsNum = el('b', '', this.points);
    el('span', '', this.points, 'điểm chưa dùng');
    const close = el('button', 'close', head, '×');
    close.setAttribute('aria-label', 'Đóng cây kỹ năng');
    close.addEventListener('click', () => this.close());

    const echo = el('section', 't-echo', panel);
    el('h3', '', echo, 'Cộng Hưởng');
    el('p', '', echo, hintOf(nameOf(this.tree.cls.free)));
    for (const { of, name, desc } of PAIRS_OF()[hero.id]) {
      const box = el('div', '', echo), title = el('b', '', box);
      for (const b of of) paint(el('i', b, title), b).title = BRANCHES[b];
      title.append(name);
      el('span', '', box, desc);
    }

    const body = el('div', 't-body', panel);
    for (const branch in this.tree.cls.branches) this.addBranch(body, branch);

    const foot = (this.foot = el('footer', '', panel));
    this.note = el('p', 't-note', foot);
    this.note.setAttribute('role', 'status');
    const bar = el('div', 't-bar', foot);
    this.slots = LABELS.click.map((_, i) => this.addSlot(bar, i));
    this.wash = el('button', 'deal t-wash', foot);
    this.washText = el('span', '', this.wash);
    this.washCost = el('b', '', this.wash);
    this.washWhy = el('small', '', this.wash);
    this.wash.addEventListener('click', () => this.respec());

    // Chuột không chiếm focus, cùng cách với túi đồ.
    panel.addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (e.button === 2 && this.at) this.assign(RIGHT, this.at);
    });
    addEventListener('pointermove', (e) => this.dragMove(e));
    addEventListener('pointerup', (e) => this.dragEnd(e));
    addEventListener('pointercancel', () => this.dragEnd());
    // Bắt từ pha capture: focus nằm ngoài bảng thì phím vẫn không tới được game.
    addEventListener('keydown', (e) => this.key(e), true);
  }

  addBranch(parent, branch) {
    const box = paint(el('section', `t-branch ${branch}`, parent), branch), head = el('header', '', box);
    box.setAttribute('aria-label', `Nhánh ${BRANCHES[branch]}`);
    el('h3', '', head, BRANCHES[branch]);
    const ui = { branch, spent: el('b', '', head), gate: el('span', '', head), rows: [] };
    rowsOf(branch).forEach(({ skills, passives, keys }, tier) => {
      const row = el('div', 't-row', box), gate = el('span', 't-gate', row);
      gate.setAttribute('aria-hidden', 'true');
      if (tier) el('i', '', gate);
      el('b', '', gate, String(GATES[tier]));
      ui.rows.push({ row, gate });
      for (const { id, ups } of skills) this.addCell(row, skills.length > 1 ? 't-cell' : 't-cell t-mid', id, ups);
      for (const id of [...passives, ...keys]) this.addCell(row, skills.length ? 't-cell t-side' : 't-cell t-mid', id);
      // Dây ngang dừng ở tâm nút cuối cùng của tầng.
      row.style.setProperty('--end', skills.length && passives.length ? '2.4rem' : skills.length > 1 ? '9.4rem' : '50%');
    });
    this.branches.push(ui);
  }

  addCell(row, cls, id, ups = []) {
    const cell = el('div', cls, row), links = ups.map(() => el('i', 't-link', cell));
    this.addNode(cell, id);
    ups.forEach((up, i) => this.addNode(cell, up, links[i]));
    el('span', 't-name', cell, nameOf(id)).setAttribute('aria-hidden', 'true'); // nút đã đọc tên này
  }

  addNode(cell, id, link = null) {
    const { kind, max } = NODES[id], b = el('button', `t-node t-${kind}`, cell);
    b.dataset.id = id;
    this.draw(el('span', 't-face', b), id);
    this.nodes[id] = { b, link, rank: max > 1 ? el('span', 't-rank', b) : null };
    b.addEventListener('click', () => { if (!this.dragged) this.press(id); });
    b.addEventListener('pointerdown', (e) => this.dragStart(e, id));
    this.watch(b, () => id, () => this.showTip(id));
  }

  addSlot(bar, i) {
    const b = el('button', 'skill t-slot', bar), icon = el('div', 'icon', b), key = el('kbd', '', b);
    b.addEventListener('click', () => { if (!this.dragged) this.pressSlot(i); });
    b.addEventListener('pointerdown', (e) => this.dragStart(e, this.tree.slots[i]));
    this.watch(b, () => this.tree.slots[i]);
    return { b, icon, key, id: null };
  }

  draw(box, id) {
    const sign = id ? signOf(id) : '';
    box.innerHTML = sign;
    box.classList.toggle('t-letter', Boolean(sign) && !ICONS[id]);
  }

  watch(b, idOf, show) {
    const enter = (e) => {
      // Phím làm bảng tự cuộn dưới con trỏ đứng yên thì chú thích vẫn theo nút đang focus.
      if (this.holder && e.type === 'mouseenter' && !e.movementX && !e.movementY) return;
      this.holder = b;
      this.at = idOf();
      if (!this.drag?.ghost) show?.();
    };
    const leave = () => { if (this.holder === b) this.letGo(); };
    for (const t of ['mouseenter', 'focus']) b.addEventListener(t, enter);
    for (const t of ['mouseleave', 'blur']) b.addEventListener(t, leave);
  }

  letGo() {
    this.holder = this.at = null;
    this.tip.hide();
  }

  get tree() { return this.game.player.tree; }
  label(i) { return (LABELS[this.game.controlMode] ?? LABELS.click)[i]; }

  toggle() {
    if (this.isOpen) return this.close();
    const { ui, input, audio } = this.game;
    ui.shop.close();
    ui.quests.close();
    if (ui.inventory.isOpen) ui.inventory.toggle();
    input?.reset(); // phím chiêu đang giữ không được tung tiếp sau lưng bảng
    this.isOpen = true;
    this.unpick();
    this.panel.classList.add('on');
    this.panel.inert = false;
    audio?.play('ui');
    this.say('');
    this.refresh();
    this.panel.focus({ preventScroll: true });
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.dragEnd();
    this.letGo();
    this.panel.classList.remove('on');
    if (this.panel.contains(document.activeElement)) document.activeElement.blur();
    this.panel.inert = true;
    this.game.audio?.play('ui');
  }

  unpick() {
    this.picked = null;
    this.armed = -1;
    this.unsure = false;
  }

  // Điểm, vàng, cấp, vùng và chế độ phím có thể đổi khi bảng đang mở.
  update(dt) {
    if (!this.isOpen || (this.acc += dt) < TICK) return;
    this.acc = 0;
    const { ui } = this.game;
    if (ui.shop.isOpen || ui.quests.isOpen || ui.inventory.isOpen) return this.close();
    this.vitals();
    if (this.stamp() !== this.seen) this.refresh();
  }

  // Bảng che thanh chiêu mà trận đánh vẫn chạy.
  vitals() {
    const p = this.game.player, of = (now, max) => `${Math.max(0, Math.round(now))} / ${Math.round(max)}`;
    put(this.who, `${p.cls.name} cấp ${p.level}, máu ${of(p.hp, p.maxHp)}, năng lượng ${of(p.energy, p.maxEnergy)}`);
  }

  stamp() {
    const { player: p, zones, controlMode } = this.game;
    return `${p.tree.points}|${p.gold}|${p.level}|${zones.inTown}|${controlMode}`;
  }

  refresh() {
    if (!this.isOpen) return;
    const { game: g, tree } = this, p = g.player;
    this.seen = this.stamp();
    this.vitals();
    put(this.pointsNum, String(tree.points));
    flag(this.points, 'some', tree.points > 0);

    for (const { branch, spent, gate, rows } of this.branches) {
      put(spent, `${tree.spent(branch)} điểm`);
      put(gate, gateLine(tree, branch));
      rows.forEach((r, tier) => {
        flag(r.row, 'open', tree.spent(branch) >= GATES[tier]);
        cssVar(r.gate, '--v', gateFill(tree, branch, tier).toFixed(3));
      });
    }
    for (const id in this.nodes) {
      const { b, link, rank } = this.nodes[id], s = nodeState(tree, id), n = NODES[id], tip = tipOf(tree, id, p.book);
      for (const k of ['own', 'can', 'max', 'shut']) flag(b, k, s[k]);
      flag(b, 'picked', this.picked === id);
      if (link) flag(link, 'own', s.own);
      if (rank) put(rank, `${s.rank}/${n.max}`);
      b.setAttribute('aria-disabled', String(!s.can));
      b.setAttribute('aria-label', `${tip.name}. ${tip.sub}${n.max === 1 && s.own ? ', đã học' : ''}. ${s.can ? 'Bấm để cộng điểm' : s.why}`);
      b.setAttribute('aria-description', [tip.meta, tip.now, tip.next && `Bậc ${s.rank + 1}: ${tip.next}`].filter(Boolean).join('. '));
    }
    this.slots.forEach((s, i) => {
      const id = tree.slots[i];
      if (s.id !== id) this.draw(s.icon, (s.id = id));
      put(s.key, this.label(i));
      flag(s.b, 'empty', !id);
      flag(s.b, 'wait', Boolean(this.picked || this.drag?.ghost));
      s.b.setAttribute('aria-pressed', String(this.armed === i));
      s.b.setAttribute('aria-label', `Ô ${this.label(i)}: ${id ? nameOf(id) : 'trống'}`);
    });

    const cost = g.actions.tree.respecCost(), why = this.washBlock();
    if (why) this.unsure = false;
    put(this.washText, this.unsure ? 'Bấm lần nữa để tẩy' : 'Tẩy điểm');
    put(this.washCost, `${num(cost)} vàng`);
    put(this.washWhy, why);
    this.wash.setAttribute('aria-disabled', String(Boolean(why)));
    this.wash.setAttribute('aria-label', `${this.unsure ? 'Xác nhận tẩy' : 'Tẩy'} mọi điểm kỹ năng, ${num(cost)} vàng${why && `. ${why}`}`);

    const shown = this.tip.anchor?.dataset.id;
    if (this.nodes[shown]?.b === this.tip.anchor && shown) this.showTip(shown);
  }

  washBlock() {
    const { player: p, zones, actions } = this.game;
    const spent = Object.keys(p.tree.cls.branches).reduce((n, b) => n + p.tree.spent(b), 0);
    return respecBlock({ inTown: zones.inTown, spent, cost: actions.tree.respecCost(), gold: p.gold });
  }

  // Không có gì để báo thì chỗ này là lời hướng dẫn.
  say(text, bad = false) {
    const keys = LABELS.click.map((_, i) => this.label(i)).join(', ');
    put(this.note, text || `Bấm nút để cộng điểm. Gán chiêu: kéo xuống ô, trỏ vào chiêu rồi bấm ${keys}, hoặc bấm ô rồi bấm chiêu.`);
    flag(this.note, 'bad', bad);
    flag(this.note, 'told', Boolean(text) && !bad);
  }

  settle(result, sound, text) {
    this.unsure = false;
    this.say(result.ok ? text : result.reason ?? 'Không làm được', !result.ok);
    this.game.audio?.play(result.ok ? sound : 'deny');
    this.refresh();
  }

  press(id) {
    const { tree } = this, skill = NODES[id].kind === 'skill';
    if (this.armed >= 0 && skill && tree.has(id)) return this.assign(this.armed, id);
    this.armed = -1;
    const r = this.game.actions.tree.add(id);
    this.picked = skill && tree.has(id) ? id : null;
    // Hết điểm mà bấm chiêu đã học thì nhiều khả năng là muốn gán ô.
    const reason = this.picked && !r.ok ? `${r.reason}. Bấm một ô để gán ${nameOf(id)}.` : r.reason;
    this.settle({ ...r, reason }, 'upgrade', addLine(tree, id));
    if (!r.ok) return;
    const { b } = this.nodes[id];
    b.classList.remove('grew');
    void b.offsetWidth; // chạy lại hoạt ảnh khi cộng liền tay
    b.classList.add('grew');
  }

  pressSlot(i) {
    if (this.picked) return this.assign(i, this.picked);
    this.armed = this.armed === i ? -1 : i;
    this.unsure = false;
    this.say(this.armed < 0 ? '' : `Bấm một chiêu đã học để đặt vào ô ${this.label(i)}.`);
    this.game.audio?.play('ui');
    this.refresh();
  }

  assign(i, id) {
    const skill = NODES[id]?.of ?? id; // trỏ vào nâng cấp thì hiểu là chiêu gốc
    this.unpick();
    if (!skill) return this.settle({ reason: `Trỏ vào một chiêu rồi bấm ${this.label(i)} để gán.` });
    if (NODES[skill].kind !== 'skill') return this.settle({ reason: 'Chỉ chiêu mới gán được vào ô.' });
    if (!this.tree.has(skill)) return this.settle({ reason: `Chưa học ${nameOf(skill)}.` });
    this.settle(this.game.actions.tree.assign(i, skill), 'equip', `${nameOf(skill)} ở ô ${this.label(i)}.`);
  }

  respec() {
    const why = this.washBlock(), sure = this.unsure;
    this.unpick();
    if (why) return this.settle({ reason: why });
    if (sure) return this.settle(this.game.actions.tree.respec(), 'reveal', `Đã trả lại mọi điểm. ${nameOf(this.tree.cls.free)} về bậc 1.`);
    this.unsure = true; // mất vàng và mọi lựa chọn nên hỏi lại một lần
    this.say('Tẩy điểm trả lại mọi điểm đã cộng, lính đang có tan biến.');
    this.game.audio?.play('ui');
    this.refresh();
  }

  // ---- Kéo thả
  dragStart(e, id) {
    this.dragged = false;
    if (e.button === 0 && NODES[id]?.kind === 'skill' && this.tree.has(id)) this.drag = { id, x: e.clientX, y: e.clientY, ghost: null };
  }

  slotAt(e) {
    const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.t-slot');
    return this.slots.findIndex((s) => s.b === b);
  }

  dragMove(e) {
    const d = this.drag;
    if (!d) return;
    if (!d.ghost) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < DRAG_FROM) return;
      d.ghost = el('div', 't-ghost', this.root);
      this.draw(d.ghost, d.id);
      this.dragged = true; // click nổ ra sau khi thả không được tính là bấm nút
      this.tip.hide();
      this.refresh();
    }
    d.ghost.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-50%)`;
    const over = this.slotAt(e);
    this.slots.forEach((s, i) => flag(s.b, 'over', i === over));
  }

  dragEnd(e) {
    const d = this.drag;
    this.drag = null;
    if (!d?.ghost) return;
    d.ghost.remove();
    for (const s of this.slots) flag(s.b, 'over', false);
    setTimeout(() => { this.dragged = false; });
    const i = e ? this.slotAt(e) : -1;
    if (i >= 0) this.assign(i, d.id);
    else this.refresh();
  }

  // ---- Bàn phím
  key(e) {
    const { ui, input, controlMode } = this.game;
    if (!this.isOpen || ui.isTyping || ui.hasModal || e.ctrlKey || e.metaKey || e.altKey || PASS.test(e.code)) return;
    const on = this.panel.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON' ? document.activeElement : null;
    if (e.key === 'Enter' && !on) return this.close(); // Enter mở khung chat, mà bảng thì che mất khung
    e.stopPropagation();
    input?.muted.add(e.code); // còn giữ phím sau khi đóng bảng cũng không thành chiêu, tới khi nhả
    if (e.key === 'Escape') return this.close();
    if ((e.key === 'Enter' || e.key === ' ') && e.repeat) e.preventDefault(); // giữ phím không được cộng liên tục
    const slot = keySlot(e.code, controlMode);
    if (slot >= 0) {
      if (!e.repeat) this.assign(slot, this.at ?? on?.dataset.id ?? this.picked);
    } else if (STEPS[e.key]) {
      e.preventDefault();
      this.step(e.key, on);
    }
  }

  step(key, on) {
    if (!on) return this.nodes[this.tree.cls.free].b.focus();
    const all = [...this.panel.querySelectorAll('button')];
    const mid = (b) => { const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
    all[nearest(key, mid(on), all.map(mid))]?.focus();
  }

  showTip(id) {
    const { b } = this.nodes[id], t = tipOf(this.tree, id, this.game.player.book);
    this.tip.show(b, (n) => {
      el('h3', '', n, t.name);
      el('div', 'meta', n, t.sub);
      if (t.meta) el('div', 'meta', n, t.meta);
      if (t.now && SKILL[id]) el('div', 't-step', n, `Bậc ${t.rank}`);
      if (t.now) el('p', '', n, t.now);
      if (t.next) {
        el('div', 't-step next', n, t.rank ? `Bậc kế: ${t.rank + 1}` : 'Bậc 1');
        el('p', '', n, t.next);
      }
      el('div', t.why ? 't-why' : 't-go', n, t.why || 'Bấm để cộng 1 điểm');
    });
    const { x, y } = tipSpot(b.getBoundingClientRect(), this.tip.node.getBoundingClientRect(), this.foot.getBoundingClientRect().top);
    this.tip.node.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  }
}
