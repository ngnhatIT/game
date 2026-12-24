import * as THREE from 'three';

const STEP = 1 / 60, GRAVITY = 9 * STEP * STEP;
const Y = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const head = new THREE.Vector3(), goal = new THREE.Vector3(), dir = new THREE.Vector3(), axis = new THREE.Vector3();
const vel = new THREE.Vector3(), near = new THREE.Vector3();
const a = new THREE.Vector3(), b = new THREE.Vector3();
const parentQ = new THREE.Quaternion(), worldQ = new THREE.Quaternion(), align = new THREE.Quaternion(), scale = new THREE.Vector3();
const M = new THREE.Matrix4(), local = new THREE.Matrix4();

// Áo choàng lò xo: mỗi chuỗi xương là một sợi verlet, neo vào thân, bị chân đẩy ra.
export class Cloth {
  constructor(root, k, kinds = ['coat', 'cape']) {
    this.k = k;
    this.chains = [];
    const bone = (n) => root.getObjectByName(n);
    for (const [name, count, stiff] of [['coat', 6, 0.1], ['cape', 3, 0.045]]) {
      if (!kinds.includes(name)) continue;
      for (let i = 0; i < count; i++) {
        const bones = [0, 1, 2].map((j) => bone(`${name}${i}_${j}`));
        this.chains.push({
          stiff, legs: name === 'coat', bones, parent: bones[0].parent,
          rest: bones.map((o) => ({ p: o.position.clone(), q: o.quaternion.clone() })),
          len: bones.map((o, j) => (bones[j + 1] ?? o).position.length() * k),
          tip: bones.map(() => new THREE.Vector3()), prev: bones.map(() => new THREE.Vector3()),
        });
      }
    }
    this.legs = ['R', 'L'].flatMap((s) => [[bone(`thigh_${s}`), bone(`shin_${s}`), 0.115 * k], [bone(`shin_${s}`), bone(`foot_${s}`), 0.1 * k]]);
    this.acc = 0;
    this.fresh = true;
    this.anchor = new THREE.Vector3(Infinity);
  }

  // Gọi sau khi matrixWorld của xương thân đã cập nhật.
  update(dt, group) {
    if (group.position.distanceToSquared(this.anchor) > 4 * this.k * this.k) this.fresh = true; // vừa dịch chuyển
    this.anchor.copy(group.position);
    this.acc = Math.min(this.acc + dt, STEP * 2);
    const steps = this.fresh ? 0 : Math.floor(this.acc / STEP + 1e-3);
    this.acc -= steps * STEP;
    for (const c of this.chains) this.solve(c, steps);
    this.fresh = false;
  }

  solve(c, steps) {
    M.copy(c.parent.matrixWorld);
    for (let j = 0; j < 3; j++) {
      M.decompose(head, parentQ, scale);
      local.compose(c.rest[j].p, c.rest[j].q, ONE);
      M.multiply(local).decompose(head, worldQ, scale);
      axis.copy(Y).applyQuaternion(worldQ);
      goal.copy(head).addScaledVector(axis, c.len[j]);
      const tip = c.tip[j], prev = c.prev[j];
      if (this.fresh) {
        tip.copy(goal);
        prev.copy(goal);
      }
      for (let k = 0; k < steps; k++) {
        vel.subVectors(tip, prev).multiplyScalar(0.92);
        prev.copy(tip);
        tip.add(vel);
        tip.y -= GRAVITY;
        tip.lerp(goal, j === 0 ? c.stiff * 2 : c.stiff);
      }
      this.reach(tip, c.len[j]);
      if (c.legs) for (const [from, to, r] of this.legs) this.pushOut(tip, from, to, r);
      if (tip.y < 0.04) tip.y = 0.04;
      this.reach(tip, c.len[j]);
      align.setFromUnitVectors(axis, dir.subVectors(tip, head).normalize());
      worldQ.premultiply(align);
      c.bones[j].quaternion.copy(parentQ.invert()).multiply(worldQ);
      M.compose(head, worldQ, scale);
    }
  }

  reach(tip, len) {
    dir.subVectors(tip, head).normalize();
    tip.copy(head).addScaledVector(dir, len);
  }

  pushOut(p, from, to, r) {
    a.setFromMatrixPosition(from.matrixWorld);
    b.setFromMatrixPosition(to.matrixWorld).sub(a);
    const t = Math.min(1, Math.max(0, near.subVectors(p, a).dot(b) / b.lengthSq()));
    near.copy(a).addScaledVector(b, t);
    dir.subVectors(p, near);
    const l = dir.length();
    if (l < r && l > 1e-5) p.addScaledVector(dir, (r - l) / l);
  }
}
