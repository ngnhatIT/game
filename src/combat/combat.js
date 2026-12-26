import { mitigate, rollDamage } from './stats.js';
import { inShape } from './shapes.js';

// Luật sát thương, lịch hẹn theo thời gian game và các đòn có vùng cảnh báo.
export class Combat {
  constructor(game) {
    this.game = game;
    this.tasks = [];
    this.strikes = []; // vùng nguy hiểm đang chờ nổ; bot đọc để né
    this.freeze = 0;
    this.freezeLock = 0;
  }

  // Trả về hệ số thời gian; đếm bằng thời gian thực để hit-stop không tự kéo dài.
  timeScale(realDt) {
    this.freezeLock -= realDt;
    if (this.freeze <= 0) return 1;
    this.freeze -= realDt;
    return 0.03;
  }

  hitStop(seconds, force = false) {
    if (!force && this.freezeLock > 0) return;
    this.freeze = Math.max(this.freeze, seconds);
    this.freezeLock = 0.22; // chí mạng dồn dập không được biến thành giật hình
  }

  after(delay, fn, owner = null) {
    this.tasks.push({ at: this.game.time + delay, fn, owner });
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
  }

  // Đòn của địch có vùng đỏ báo trước `delay` giây.
  strike(shape, delay, damage, owner, onImpact, silent = false) {
    const s = { shape, owner, view: this.game.effects.telegraph(shape, delay) };
    this.strikes.push(s);
    if (!silent) this.game.audio.play('telegraph', shape);
    this.after(delay, () => {
      this.strikes.splice(this.strikes.indexOf(s), 1);
      for (const h of this.game.heroes) if (h.alive && inShape(shape, h.x, h.z, h.r * 0.6)) this.hurtHero(h, damage, owner);
      onImpact?.();
    }, owner);
  }

  // Người chơi hoặc bot đánh mọi địch trong vùng. Trả về tổng sát thương.
  sweep(source, shape, mult, opts) {
    let total = 0, count = 0;
    for (const m of this.game.enemies()) {
      if (m.alive && inShape(shape, m.x, m.z, m.r)) {
        total += this.hitEnemy(m, source, mult, opts);
        count++;
      }
    }
    if (count && source === this.game.player) this.game.camera.shake(0.12);
    return total;
  }

  hitEnemy(m, source, mult, { knock = 0, color = 0x9b1010, slow = 0 } = {}) {
    const g = this.game;
    if (!m.alive || m.invulnerable) return 0;
    const isPlayer = source === g.player, credit = isPlayer || source.owner === g.player; // công của lính tính cho chủ
    const roll = rollDamage(g.rng, source.stats, mult * (source.might?.(m) ?? 1));
    const amount = Math.max(1, Math.round(mitigate(roll.amount, m.armor) * (m.vulnerable ?? 1) * this.frailty(m)));
    m.hp -= amount;
    m.lastHit = g.time;
    m.rig.flash(roll.crit ? 0.5 : 0.28);
    if (credit) {
      m.byPlayer = true;
      g.player.struck?.(m);
    }
    if (slow) m.slowUntil = Math.max(m.slowUntil ?? 0, g.time + slow);

    const dx = m.x - source.x, dz = m.z - source.z, l = Math.hypot(dx, dz) || 1;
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
      this.hitStop(0.065);
      g.camera.shake(0.3);
    }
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
    if (!h.alive || h.invulnerable) return 0;
    const weak = source?.weakUntil > g.time ? 1 - source.weak : 1;
    const amount = this.absorb(h, Math.round(mitigate(raw * weak * (h.frailty ?? 1) * g.rng.range(0.9, 1.1), h.stats.armor)));
    if (!amount) return 0;
    h.hp = Math.max(0, h.hp - amount);
    h.lastHit = g.time;
    h.rig.flash(0.3);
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
