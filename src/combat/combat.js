import { mitigate, rollDamage } from './stats.js';
import { inShape } from './shapes.js';
import { scarOf } from '../fx/scars.js';

// Trần cho cảm giác va chạm: quỹ dừng hình đầy dần theo thời gian thật, đánh đông mấy cũng không quá 14% thời gian đứng hình.
const FREEZE_MAX = 0.16, FREEZE_REFILL = 0.14;
const CHIPS = {
  steel: { color: 0xffe2a8, color2: 0xff6a10, spread: 0.55, speed: 8, drag: 2.5, gravity: 12, size: 0.09, life: 0.4 },
  bone: { color: 0xe8dcbc, color2: 0x8a7a5c, spread: 0.6, speed: 5, drag: 0.8, gravity: 14, size: 0.12, life: 0.7, blend: 'normal' },
  ice: { color: 0xd8f2ff, color2: 0x5a9ac0, spread: 0.6, speed: 5.5, drag: 0.8, gravity: 13, size: 0.12, life: 0.6, blend: 'normal' },
};
const SLOW_RATE = 0.3, SLOW_OUT = 0.15;

// Luật sát thương, lịch hẹn theo thời gian game và các đòn có vùng cảnh báo.
export class Combat {
  constructor(game) {
    this.game = game;
    this.tasks = [];
    this.strikes = []; // vùng nguy hiểm đang chờ nổ; bot đọc để né
    this.freeze = 0;
    this.freezeLock = 0;
    this.budget = FREEZE_MAX;
    this.slow = 0; // giây thật còn lại của cú chậm thời gian
    this.flows = []; // việc chạy mỗi khung trong một khoảng thời gian
  }

  // Trả về hệ số thời gian; đếm bằng thời gian thực để hit-stop không tự kéo dài.
  timeScale(realDt) {
    this.freezeLock -= realDt;
    this.budget = Math.min(FREEZE_MAX, this.budget + realDt * FREEZE_REFILL);
    if (this.freeze > 0) {
      this.freeze -= realDt;
      return 0.03;
    }
    if (this.slow <= 0) return 1;
    this.slow -= realDt;
    return SLOW_RATE + (1 - SLOW_RATE) * Math.min(1, Math.max(0, 1 - this.slow / SLOW_OUT)); // trả nhịp dần, không giật
  }

  slowMo(seconds) { this.slow = Math.max(this.slow, seconds); }

  hitStop(seconds, force = false) {
    if (!force) {
      if (this.freezeLock > 0) return;
      seconds = Math.min(seconds, this.budget);
      this.budget -= seconds;
    }
    this.freeze = Math.max(this.freeze, seconds);
    this.freezeLock = 0.22; // chí mạng dồn dập không được biến thành giật hình
  }

  after(delay, fn, owner = null) {
    this.tasks.push({ at: this.game.time + delay, fn, owner });
  }

  // Gọi `fn(k, dt)` mỗi khung trong `seconds` giây, k chạy 0 tới 1, rồi `done()`. Chết hoặc đổi vùng thì bỏ; `on` cho biết còn chạy không.
  during(seconds, fn, done = null) {
    const { time, dungeon } = this.game, flow = { from: time, last: time, seconds, map: dungeon, fn, done, on: true };
    this.flows.push(flow);
    return flow;
  }

  runFlows() {
    const { game: g, flows } = this, now = g.time;
    for (let i = flows.length - 1; i >= 0; i--) {
      const f = flows[i];
      if (!g.player.alive || g.dungeon !== f.map) f.on = false;
      if (f.on) {
        const k = Math.min(1, (now - f.from) / f.seconds), dt = now - f.last;
        f.last = now;
        f.fn(k, dt);
        if (this.flows !== flows) return; // fn vừa làm đổi vùng
        if (k < 1 && f.on) continue;
      }
      const whole = f.on;
      f.on = false;
      flows.splice(i, 1);
      if (whole) f.done?.();
      if (this.flows !== flows) return;
    }
  }

  cancelOwner(owner) {
    this.tasks = this.tasks.filter((t) => t.owner !== owner);
    this.strikes = this.strikes.filter((s) => {
      if (s.owner === owner) s.view.cancel();
      return s.owner !== owner;
    });
  }

  clear() {
    for (const s of this.strikes) s.view.cancel();
    this.tasks = [];
    this.strikes = [];
    for (const f of this.flows) f.on = false;
    this.flows = [];
    this.slow = 0;
    this.game.boneFx?.clear(); // lốc, rồng, cổng, cánh quỷ không được sống lâu hơn phép sinh ra chúng
    this.game.bloodFx?.clear();
    this.game.player?.calm?.(); // lịch hết hạn vừa bị xóa nên trạng thái tạm cũng phải hết theo
  }

  update() {
    const now = this.game.time;
    for (let i = 0; i < this.tasks.length;) {
      const t = this.tasks[i];
      if (t.at > now) { i++; continue; }
      this.tasks.splice(i, 1);
      t.fn();
      i = 0; // fn có thể hủy hoặc thêm lịch
    }
    this.runFlows();
  }

  // Đòn của địch có vùng đỏ báo trước `delay` giây.
  strike(shape, delay, damage, owner, onImpact, silent = false, color = undefined) {
    const s = { shape, owner, due: this.game.time + delay, view: this.game.effects.telegraph(shape, delay, color, !owner?.boss) };
    this.strikes.push(s);
    if (!silent) this.game.audio.play('telegraph', shape);
    this.after(delay, () => {
      this.strikes.splice(this.strikes.indexOf(s), 1);
      if (damage) for (const h of this.game.heroes) if (h.alive && inShape(shape, h.x, h.z, h.r * 0.6)) this.hurtHero(h, damage * (owner?.brunt ?? 1), owner);
      onImpact?.();
    }, owner);
  }

  // Có đòn nào sẽ trúng `h` trong `within` giây tới nếu cứ đứng yên không: vùng đỏ, đạn đang bay, cú chém sắp chạm.
  threat(h, within) {
    const g = this.game;
    for (const s of this.strikes) if (s.due - g.time <= within && inShape(s.shape, h.x, h.z, h.r * 0.6)) return true;
    for (const p of g.projectiles?.pool.active ?? []) {
      if (p.source) continue;
      const dx = h.x - p.x, dz = h.z - p.z, t = Math.min(within, Math.max(0, (dx * p.vx + dz * p.vz) / (p.vx * p.vx + p.vz * p.vz)));
      if (Math.hypot(dx - p.vx * t, dz - p.vz * t) < h.r + p.size * 0.6) return true;
    }
    for (const { act, target, alive, x, z, r, def } of g.enemies()) {
      if (alive && target === h && act?.state === 'attack' && !act.fired && act.windup - act.time <= within
        && Math.hypot(x - h.x, z - h.z) - r - h.r < (def?.range ?? 2) + 0.6) return true;
    }
    return false;
  }

  // Người chơi hoặc bot đánh mọi địch trong vùng. Trả về tổng sát thương.
  sweep(source, shape, mult, opts) {
    let total = 0;
    for (const m of this.game.enemies()) {
      if (m.alive && inShape(shape, m.x, m.z, m.r)) {
        total += this.hitEnemy(m, source, mult, opts);
      }
    }
    return total;
  }

  // `mark`: hệ của dấu để lại trên thân (tên trong fx/scars.js, false là không để). Bỏ trống thì đoán theo `color`, không đoán được thì máu; Thánh Kỵ mặc định nứt vàng.
  hitEnemy(m, source, mult, { knock = 0, color, slow = 0, mark = scarOf(color) ?? (source.cls?.id === 'paladin' ? 'holy' : 'blood') } = {}) {
    color ??= 0x9b1010;
    const g = this.game;
    if (!m.alive || m.invulnerable) return 0;
    const isPlayer = source === g.player, credit = isPlayer || source.owner === g.player; // công của lính tính cho chủ
    const roll = rollDamage(g.rng, source.stats, mult * (isPlayer && mult >= 1 ? source.sharpen?.() ?? 1 : 1) * (source.might?.(m) ?? 1));
    const force = Math.max(1, Math.round(mitigate(roll.amount, m.armor) * (m.vulnerable ?? 1) * this.frailty(m))), amount = m.parry?.(source, force) ?? force;
    m.hp -= amount;
    m.lastHit = g.time;
    if (credit) {
      m.byPlayer = true;
      g.player.struck?.(m);
    }
    if (slow) m.slowUntil = Math.max(m.slowUntil ?? 0, g.time + slow);

    const dx = m.x - source.x, dz = m.z - source.z, l = Math.hypot(dx, dz) || 1;
    m.rig.flash(roll.crit ? 0.5 : 0.28, dx / l, dz / l);
    if (mark) m.rig.scar?.(mark);
    if (isPlayer && mult >= 0.5) g.postfx?.hush?.(); // nhịp cháy, nhịp độc nhỏ thì thôi
    this.chip(m, dx / l, dz / l, roll.crit ? 12 : 5);
    if (knock && !m.heavy) m.shove?.((dx / l) * knock, (dz / l) * knock);
    g.particles.emit({
      x: m.x, y: m.rig.height * 0.55, z: m.z, count: roll.crit ? 16 : 7, color, color2: 0x2a0303, blend: 'normal',
      dir: [dx / l, 0.5, dz / l], spread: 0.5, speed: roll.crit ? 6 : 4, gravity: 14, size: 0.16, life: 0.8,
    });
    if (roll.crit && isPlayer) {
      g.particles.emit({
        x: m.x, y: m.rig.height * 0.55, z: m.z, count: 10, color: 0xffd08a, color2: 0xff5a10,
        spread: 1, speed: 9, drag: 5, size: 0.14, life: 0.35,
      });
      if (source.sets?.blood >= 3 && g.time >= source.leechAt) {
        source.leechAt = g.time + 0.25;
        this.heal(source, source.maxHp * 0.03);
      }
    }
    if (isPlayer) this.weigh(m, mult, roll.crit);
    if (isPlayer || (m.x - g.player.x) ** 2 + (m.z - g.player.z) ** 2 < 400) {
      g.ui.damageNumber(m.x, m.rig.height, m.z, amount, !isPlayer ? 'ally' : roll.crit ? 'crit' : 'normal', m);
      g.audio.play(roll.crit && isPlayer ? 'crit' : 'hit', { x: m.x, z: m.z, volume: isPlayer ? 1 : 0.35 });
    }
    if (m.hp <= 0) m.die(source);
    else {
      m.shatter = false; // cờ chỉ dành cho chính đòn này
      m.onHit?.(source, roll.crit);
    }
    return amount;
  }

  // Mảnh văng theo chất của thân: tia thép, vụn xương, vụn băng; thịt đã có máu nên thôi. `dx`, `dz`: hướng đòn đẩy đi, dài 1.
  chip(e, dx, dz, count) {
    const look = CHIPS[e.rig.matter];
    if (look) this.game.particles.emit({ ...look, x: e.x - dx * 0.25, y: (e.y ?? 0) + e.rig.height * 0.6, z: e.z - dz * 0.25, count, dir: [dx * 0.6, 0.6, dz * 0.6] });
  }

  // Dừng hình, rung và tiếng nện cùng nặng theo đòn; nhịp nhỏ của chiêu kéo dài thì chỉ rung nhẹ.
  weigh(m, mult, crit) {
    const g = this.game, w = Math.min(1, mult / 8);
    if (crit || mult >= 1.5) this.hitStop(0.02 + 0.05 * w + (crit ? 0.03 : 0));
    g.camera.shake(0.1 + 0.3 * w + (crit ? 0.12 : 0));
    if (mult >= 3) g.audio.play('slam', { x: m.x, z: m.z, volume: 0.25 + 0.45 * w });
  }

  // Dấu ấn trên quái: cùng `key` thì làm mới, khác `key` thì cộng dồn.
  expose(m, key, amp, seconds) {
    (m.marks ??= {})[key] = { amp, until: this.game.time + seconds };
  }

  marked(m, key) {
    return m.marks?.[key]?.until > this.game.time;
  }

  frailty(m) {
    let k = 1;
    for (const key in m.marks) if (m.marks[key].until > this.game.time) k += m.marks[key].amp;
    return k;
  }

  weaken(m, share, seconds) {
    m.weak = share;
    m.weakUntil = this.game.time + seconds;
  }

  // Giữ chân: quái thường bị choáng và đứt đòn, tinh anh và boss chỉ bị chậm.
  hold(m, seconds) {
    const until = this.game.time + seconds;
    if (m.heavy) { m.slowUntil = Math.max(m.slowUntil ?? 0, until); return; }
    m.interrupt?.();
    m.stunUntil = Math.max(m.stunUntil ?? 0, until);
  }

  // Bộ Canh Mộ: xác nổ thành gai. Trễ một nhịp nên nổ dây chuyền lan dần, không đệ quy.
  corpseBurst({ x, z }) {
    const g = this.game, p = g.player;
    this.after(0.14, () => {
      g.effects.boneSpikes(x, z, { radius: 3, duration: 0.7 });
      g.audio.play('bone', { x, z, volume: 0.5 });
      this.sweep(p, { type: 'circle', x, z, radius: 3 }, 1.2, { knock: 0.4, color: 0xcfd8c8 });
    });
  }

  // Khiên đỡ phần sát thương còn lại sau giáp.
  absorb(h, amount) {
    const g = this.game, taken = g.time < (h.shieldUntil ?? Infinity) ? Math.min(h.shield || 0, amount) : 0;
    if (!taken) return amount;
    h.shield -= taken;
    g.particles.emit({ x: h.x, y: 1.1, z: h.z, count: 10, color: 0x9affe0, color2: 0x0a5a48, radius: 0.6, spread: 1, speed: 3, drag: 3, size: 0.13, life: 0.4 });
    if (h === g.player) {
      g.ui.damageNumber(h.x, 2.2, h.z, taken, 'ally');
      if (h.shield <= 0) {
        g.effects.shockwave(h.x, h.z, { radius: 2.4, color: 0x9affe0, duration: 0.35 });
        g.audio.play('shatter', h);
      }
    }
    return amount - taken;
  }

  // Trả về lượng máu mất thật để đòn hút máu biết mà hồi.
  hurtHero(h, raw, source = null) {
    const g = this.game;
    if (!h.alive || !h.stats) return 0; // hai bầy cắn nhau cũng vung tới đây: quái không có giáp, vết thương tính ở encounters.js
    if (h.invulnerable) { h.graze?.(); return 0; }
    if (source) h.wounded?.(source);
    const weak = source?.weakUntil > g.time ? 1 - source.weak : 1;
    const amount = this.absorb(h, Math.round(mitigate(raw * weak * (h.frailty ?? 1) * g.rng.range(0.9, 1.1), h.stats.armor)));
    if (!amount) return 0;
    h.hp = Math.max(0, h.hp - amount);
    h.lastHit = g.time;
    const dx = source ? h.x - source.x : 0, dz = source ? h.z - source.z : 0, l = Math.hypot(dx, dz) || 1;
    h.rig.flash(Math.min(0.55, 0.28 + amount / (h.maxHp || 1)), dx / l, dz / l);
    this.chip(h, dx / l, dz / l, 7);
    if (h === g.player) {
      g.ui.damageNumber(h.x, 2.2, h.z, amount, 'hurt');
      g.audio.play('hurt', h);
      g.postfx.pulse(Math.min(1, amount / 40));
      g.camera.shake(Math.min(0.7, 0.1 + amount / 80));
    }
    source?.onDealt?.(h, amount);
    if (h.hp <= 0) h.die();
    return amount;
  }

  heal(h, amount) {
    const real = Math.min(h.maxHp - h.hp, amount);
    if (real <= 0 || !h.alive) return;
    h.hp += real;
    if (h === this.game.player && real >= 1) this.game.ui.damageNumber(h.x, 2.4, h.z, Math.round(real), 'heal');
  }
}
