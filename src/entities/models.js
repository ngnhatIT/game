import * as THREE from 'three';
import { Kit, makeMaterial } from './models/kit.js';
import { Animator } from './models/anim.js';
import { HEROES } from './models/heroes.js';
import { MONSTERS } from './models/monsters.js';
import { SkinnedRig, hasModel } from './skinnedRig.js';

const DEFS = { ...HEROES, ...MONSTERS };
const geoCache = {};

function geometries(type) {
  if (geoCache[type]) return geoCache[type];
  const d = DEFS[type];
  const make = (fn, ...a) => { const k = new Kit(); d[fn](k, ...a); return k.build(); };
  const g = {
    torso: make('torso'), head: make('head'), weapon: make('weapon'),
    armR: make('upper', -1), armL: make('upper', 1), foreR: make('fore', -1), foreL: make('fore', 1),
  };
  if (d.skirt) g.skirt = make('skirt');
  else { g.legR = make('leg', -1); g.legL = make('leg', 1); }
  return (geoCache[type] = g);
}

class Rig {
  constructor(type) {
    const d = (this.def = DEFS[type]), g = geometries(type), D = d.dims;
    this.height = d.height;
    this.group = new THREE.Group();
    this.material = makeMaterial(d.glow);
    this.u = this.material.userData.u;
    this.time = Math.random() * 100; // lệch pha để đám quái không thở đồng loạt

    const root = new THREE.Group();
    root.scale.setScalar(d.scale ?? 1);
    // Tách root khỏi scale để Animator đặt y theo đơn vị của rig.
    const body = new THREE.Group();
    root.add(body);
    this.group.add(root);
    const part = (name, parent, x, y, z) => {
      const m = new THREE.Mesh(g[name], this.material);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    const j = { root: body };
    j.torso = part('torso', body, 0, D.hip, 0);
    j.head = part('head', j.torso, 0, D.neck, D.neckZ ?? 0);
    j.armR = part('armR', j.torso, -D.sh, D.shY, 0);
    j.foreR = part('foreR', j.armR, 0, -D.ua, 0);
    j.armL = part('armL', j.torso, D.sh, D.shY, 0);
    j.foreL = part('foreL', j.armL, 0, -D.ua, 0);
    j.weapon = part('weapon', j.foreR, 0, -D.fa, 0.03);
    if (g.skirt) part('skirt', body, 0, 0, 0);
    else {
      j.legR = part('legR', body, -D.legX, D.hip, 0);
      j.legL = part('legL', body, D.legX, D.hip, 0);
    }
    this.weaponBase = new THREE.Object3D();
    this.weaponBase.position.set(...d.base);
    this.weaponTip = new THREE.Object3D();
    this.weaponTip.position.set(...d.tip);
    j.weapon.add(this.weaponBase, this.weaponTip);

    this.animator = new Animator(d.style, j, d.heavy);
    this.glowColor = new THREE.Color(d.glow);
  }

  update(dt, anim) {
    this.time += dt;
    const { u, animator } = this;
    animator.update(dt, anim, this.time);
    u.uTime.value = this.time;
    u.uPhase.value = animator.phase;
    u.uMove.value = animator.move;
    u.uFlash.value = u.uFlash.value > 0.01 ? u.uFlash.value * Math.exp(-dt * 11) : 0;
    // Chỉ quái tan biến; anh hùng nằm lại chờ hồi sinh.
    u.uDissolve.value = this.def.dissolve && anim.state === 'dead' ? Math.max(0, ((anim.t ?? 0) - 0.68) / 0.32) : 0;
  }

  flash(amount = 1) { this.u.uFlash.value = Math.max(this.u.uFlash.value, amount); }
  setGlow(k = 1) { this.u.uGlow.value = k; }

  setTint(hex) {
    this.u.uTint.value = hex == null ? 0 : 1;
    if (hex == null) this.u.uGlowColor.value.copy(this.glowColor);
    else this.u.uGlowColor.value.set(hex);
  }

  reset() {
    this.animator.reset();
    this.u.uFlash.value = this.u.uDissolve.value = this.u.uMove.value = this.u.uPhase.value = 0;
    this.setGlow();
    this.setTint(null);
  }
}

// `coded`: buộc dùng rig dựng bằng code; dân thành cần khớp rời để khoác đồ và diễn cử chỉ.
export const createRig = (type, coded = false) => (!coded && hasModel(type) ? new SkinnedRig(type) : new Rig(type));
