import * as THREE from 'three';

const STEP = 1 / 60, GRAVITY = 13 * STEP * STEP;
const AIR = 0.99, REST = 0.93; // phần tốc độ còn lại mỗi bước: so với không khí, so với thân
const FLOOR = 0.04;
const Y = new THREE.Vector3(0, 1, 0);
const ONE = new THREE.Vector3(1, 1, 1);
const head = new THREE.Vector3(), goal = new THREE.Vector3(), dir = new THREE.Vector3(), hang = new THREE.Vector3(), shove = new THREE.Vector3(), back = new THREE.Vector3(), axis = new THREE.Vector3();
const vel = new THREE.Vector3(), near = new THREE.Vector3(), drag = new THREE.Vector3();
const a = new THREE.Vector3(), b = new THREE.Vector3();
const parentQ = new THREE.Quaternion(), worldQ = new THREE.Quaternion(), align = new THREE.Quaternion(), scale = new THREE.Vector3();
const M = new THREE.Matrix4(), local = new THREE.Matrix4();

// Kéo về nếp may ở từng khớp; góc gập tối đa: khớp nào cũng được cong một ít nên vải lượn, không gãy ở một chỗ;
// độ dốc cao nhất từng đoạn được hất lên: càng về gấu càng phải rủ, nên tung mạnh thì thành vòm chứ không dựng như ván.
const KINDS = [
  { name: 'coat', count: 6, stiff: [0.09, 0.03, 0.02], bend: [0.9, 0.5, 0.5], lift: [0.35, 0.15, 0], ring: true },
  // `sag`: áo choàng treo ở vai nên hướng nghỉ luôn dốc xuống ít nhất chừng ấy; ngực gập thì vạt vẫn rủ dọc lưng, không cứng theo ngực.
  // `rise`: phần đà đi lên còn giữ được mỗi bước. `edge`: hai sợi mép rủ hơn sợi giữa, vạt cong thành máng chứ không phẳng như bìa.
  { name: 'cape', count: 3, stiff: [0.03, 0.012, 0.008], bend: [1.2, 0.7, 0.7], lift: [-0.58, -0.48, -0.64], sag: 1.1, rise: 0.8, edge: 0.14 },
];

// Trục Z của xương trong hệ thế giới, chỉ lấy một thành phần ngang.
const parentZ = (q, i) => (i ? 1 - 2 * (q.x * q.x + q.y * q.y) : 2 * (q.x * q.z + q.w * q.y));

// Áo choàng lò xo: mỗi chuỗi xương là một sợi verlet, neo vào thân, bị lưng và chân đẩy ra, giữ khoảng cách với sợi bên cạnh.
export class Cloth {
  constructor(root, k, kinds = ['coat', 'cape']) {
    this.k = k;
    this.chains = [];
    this.pairs = [];
    const bone = (n) => root.getObjectByName(n);
    for (const { name, count, stiff, bend, lift, ring, sag = 0, rise = 1, edge = 0 } of KINDS) {
      if (!kinds.includes(name)) continue;
      const first = this.chains.length;
      for (let i = 0; i < count; i++) {
        const bones = [0, 1, 2].map((j) => bone(`${name}${i}_${j}`)), three = () => bones.map(() => new THREE.Vector3());
        this.chains.push({
          stiff, sag, rise, lift: edge && (i === 0 || i === count - 1) ? lift.map((v) => v - edge) : lift, bones, parent: bones[0].parent, turn: bend.map((v) => [Math.cos(v), Math.sin(v)]), phase: i * 2.3 + first,
          rest: bones.map((o) => ({ p: o.position.clone(), q: o.quaternion.clone() })),
          len: bones.map((o, j) => (bones[j + 1] ?? o).position.length() * k),
          tip: three(), prev: three(), aim: three(),
          // Dáng nghỉ: phía sau lưng nhìn từ ngực, và mỗi đoạn chĩa ra sau bao nhiêu phần chiều dài.
          back: sag && new THREE.Vector3(0, 0, -1).applyQuaternion(root.getWorldQuaternion(align)).applyQuaternion(bones[0].parent.getWorldQuaternion(worldQ).invert()),
          out: sag && bones.map((o) => -dir.copy(Y).applyQuaternion(o.getWorldQuaternion(worldQ)).applyQuaternion(root.getWorldQuaternion(align).invert()).z),
        });
        if (i) this.pairs.push([first + i - 1, first + i, [0, 0, 0]]);
      }
      if (ring) this.pairs.push([first + count - 1, first, [0, 0, 0]]);
    }
    const body = [['hips', 'neck', 0.15], ...['R', 'L'].flatMap((s) => [[`thigh_${s}`, `shin_${s}`, 0.115], [`shin_${s}`, `foot_${s}`, 0.1]])];
    this.body = body.map(([from, to, r]) => [bone(from), bone(to), r * k]).filter(([from, to]) => from && to);
    this.acc = this.time = 0;
    this.fresh = true;
    this.anchor = new THREE.Vector3(Infinity);
  }

  // Gọi sau khi matrixWorld của xương thân đã cập nhật.
  update(dt, group) {
    if (group.position.distanceToSquared(this.anchor) > 4 * this.k * this.k) this.fresh = true; // vừa dịch chuyển
    this.anchor.copy(group.position);
    this.time += dt;
    this.acc = Math.min(this.acc + dt, STEP * 2);
    const steps = this.fresh ? 0 : Math.floor(this.acc / STEP + 1e-3);
    this.acc -= steps * STEP;
    for (const c of this.chains) this.solve(c, steps);
    for (const [i, j, gap] of this.pairs) this.hold(this.chains[i], this.chains[j], gap);
    this.fresh = false;
  }

  solve(c, steps) {
    M.copy(c.parent.matrixWorld);
    if (c.sag) { back.copy(c.back).transformDirection(M); back.y = 0; }
    for (let j = 0; j < 3; j++) {
      M.decompose(head, parentQ, scale);
      local.compose(c.rest[j].p, c.rest[j].q, ONE);
      M.multiply(local).decompose(head, worldQ, scale);
      axis.copy(Y).applyQuaternion(worldQ);
      hang.copy(axis);
      if (c.sag) { hang.y = Math.min(hang.y, -c.sag * Math.hypot(hang.x, hang.z) - 1e-3); hang.normalize(); }
      goal.copy(head).addScaledVector(hang, c.len[j]);
      const tip = c.tip[j], prev = c.prev[j], aim = c.aim[j];
      if (this.fresh) {
        tip.copy(goal);
        prev.copy(goal);
        aim.copy(goal);
      }
      if (steps) drag.subVectors(goal, aim).divideScalar(steps);
      for (let k = 0; k < steps; k++) {
        vel.subVectors(tip, prev).sub(drag).multiplyScalar(REST).addScaledVector(drag, AIR);
        if (vel.y > 0) vel.y *= c.rise;
        prev.copy(tip);
        tip.add(vel);
        tip.y -= GRAVITY;
        // Gió do chính mình chạy và vung: các sợi phập phồng lệch nhịp nên vạt áo có nếp.
        const wave = Math.sin(this.time * 9 + c.phase - j * 1.3) * Math.min(0.09, vel.length()) * 0.16;
        tip.x += parentZ(worldQ, 0) * wave;
        tip.z += parentZ(worldQ, 2) * wave;
        tip.lerp(goal, c.stiff[j]);
      }
      if (steps) aim.copy(goal);
      shove.copy(tip);
      this.reach(tip, c.len[j]);
      for (const [from, to, r] of this.body) this.pushOut(tip, from, to, r);
      if (c.sag) tip.addScaledVector(back, Math.max(0, c.out[j] * c.len[j] * back.length() - dir.subVectors(tip, head).dot(back))); // vạt không lọt vào trong tà áo
      const lies = c.sag && tip.y < FLOOR;
      if (tip.y < FLOOR) tip.y = FLOOR;
      const low = Math.max(-1, Math.min(0.99, (FLOOR - head.y) / c.len[j])); // dốc hơn mức này là chui xuống đất
      this.bend(tip, c.turn[j], low, Math.max(low, c.lift[j]), c.len[j]);
      if (c.sag) prev.add(tip).sub(shove); // lưng hất hay khớp giữ thì vạt dừng theo, không nảy ngược thành đà tung lên
      if (lies) prev.lerp(tip, 0.7); // ma sát: vạt áo của xác nằm yên, không trườn qua lại
      align.setFromUnitVectors(axis, dir);
      worldQ.premultiply(align);
      c.bones[j].quaternion.copy(parentQ.invert()).multiply(worldQ);
      M.compose(head, worldQ, scale);
    }
  }

  reach(tip, len) {
    dir.subVectors(tip, head).normalize();
    tip.copy(head).addScaledVector(dir, len);
  }

  // Giữ chiều dài, và không gập quá góc cho phép so với đoạn trên.
  bend(tip, [cos, sin], low, lift, len) {
    dir.subVectors(tip, head).normalize();
    const along = dir.dot(hang);
    if (along < cos) {
      dir.addScaledVector(hang, -along);
      if (dir.lengthSq() < 1e-8) dir.set(hang.y, -hang.x, 0); // ngược hẳn hướng: ngả về một bên bất kỳ
      dir.normalize().multiplyScalar(sin).addScaledVector(hang, cos).normalize();
    }
    const y = Math.min(lift, Math.max(low, dir.y));
    if (y !== dir.y) {
      const flat = Math.hypot(dir.x, dir.z), k = Math.sqrt(1 - y * y) / (flat || 1);
      dir.set(flat ? dir.x * k : k, y, dir.z * k);
    }
    tip.copy(head).addScaledVector(dir, len);
  }

  // Hai sợi cạnh nhau là cùng một tấm vải: không bị kéo rời, không chập vào nhau.
  hold(c, d, gap) {
    for (let j = 0; j < 3; j++) {
      const p = c.tip[j], q = d.tip[j], l = near.subVectors(q, p).length();
      if (this.fresh) { gap[j] = l; continue; }
      const want = Math.min(gap[j] * 1.2, Math.max(gap[j] * 0.65, l));
      if (want === l || l < 1e-5) continue;
      near.multiplyScalar((l - want) / l / 2);
      p.add(near); c.prev[j].add(near);
      q.sub(near); d.prev[j].sub(near);
    }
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
