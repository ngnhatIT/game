import * as THREE from 'three';

const HOLD = 1.5, HOME = 1.2, REACH = 14; // ngắm vật mốc, rồi lướt chừng này về nhân vật
const OFFSET = new THREE.Vector3(13, 18.5, 13), CLOSE = new THREE.Vector3();

export class CameraRig {
  constructor(aspect) {
    this.camera = new THREE.PerspectiveCamera(35, aspect, 1, 90);
    this.camera.position.copy(OFFSET);
    this.camera.lookAt(0, 0, 0);
    this.base = this.camera.quaternion.clone();
    this.x = this.z = NaN;
    this.time = this.trauma = this.tired = 0;
    this.wide = 1;
    this.shot = null; // góc cận của cảnh thoại {x, z, turn}, null là theo nhân vật
    this.near = 0;
    this.tour = null; // cú lướt qua vật mốc khi mới tới vùng {x, z, t}
    this.scale = this.goalScale = 0.72; // gần hơn bản đầu để thấy rõ trang phục và động tác
  }

  /** `wide`: lùi ra bấy nhiêu lần, để boss to không bị thanh chiêu che. */
  update(dt, x, z, wide = 1) {
    const { shot } = this, close = (this.near += ((shot ? 1 : 0) - this.near) * (1 - Math.exp(-dt * 2.6)));
    if (shot) ({ x, z } = shot);
    // Lần đầu hoặc dịch chuyển xa thì nhảy thẳng, tránh lia qua nửa bản đồ.
    if (!(Math.hypot(x - this.x, z - this.z) < (shot ? 6 : 16))) { this.x = x; this.z = z; }
    const k = 1 - Math.exp(-dt * 9);
    this.x += (x - this.x) * k;
    this.z += (z - this.z) * k;
    this.scale += (this.goalScale * this.wide - this.scale) * k;
    this.wide += (wide - this.wide) * Math.min(1, dt * 1.5);
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    this.tired += (this.trauma - this.tired) * Math.min(1, dt * 0.7); // rung liên miên thì mắt quen dần, đánh đông không chóng mặt
    const s = this.trauma * this.trauma * (1 - 0.7 * this.tired), t = this.time;
    const c = this.camera;
    c.position.set(
      this.x + OFFSET.x * this.scale + s * 0.55 * (Math.sin(t * 47) + Math.sin(t * 71.3 + 1)),
      OFFSET.y * this.scale + s * 0.4 * Math.sin(t * 59.1 + 2),
      this.z + OFFSET.z * this.scale + s * 0.55 * (Math.sin(t * 53.7 + 4) + Math.sin(t * 83.1)),
    );
    c.quaternion.copy(this.base);
    c.rotateZ(s * 0.03 * Math.sin(t * 41.7 + 3));
    if (close > 0.002) { // hạ máy xuống ngang vai, tiến sát
      if (shot) this.turn = shot.turn;
      const a = Math.PI / 4 + this.turn, k = close * close * (3 - 2 * close);
      c.position.lerp(CLOSE.set(this.x + Math.sin(a) * 7.4, 3.5, this.z + Math.cos(a) * 7.4), k);
      c.lookAt(this.x, 0.95 * k, this.z);
    }
    c.updateMatrixWorld();
  }

  /** Mở vùng mới: ngắm điểm {x, z} rồi về với nhân vật; `then` chạy đúng một lần khi xong hoặc bị bỏ qua. */
  visit(x, z, then) { this.tour = { x, z, then, t: 0 }; }

  leave() {
    const { tour } = this;
    this.tour = null;
    tour?.then?.();
  }

  /** Đang lướt thì dời `focus` (đèn, sương, bóng đi theo) và trả true. */
  scout(dt, focus) {
    const { tour } = this;
    if (!tour) return false;
    this.x = NaN; // theo sát, và lúc bỏ ngang thì cắt thẳng về nhân vật
    if ((tour.t += dt) >= HOLD + HOME) { this.leave(); return false; }
    const dx = focus.x - tour.x, dz = focus.z - tour.z, far = Math.hypot(dx, dz) || 1, left = 1 - (tour.t - HOLD) / HOME;
    const back = tour.t < HOLD ? Math.max(0, far - tour.t * 2) : Math.min(REACH, far - HOLD * 2) * left * left * (3 - 2 * left); // xa quá thì cắt cảnh, chỉ lướt đoạn cuối
    focus.x -= (dx / far) * Math.max(0, back);
    focus.z -= (dz / far) * Math.max(0, back);
    focus.y = 1; // cờ cho level.update: không có ai dưới chân máy
    return true;
  }

  shake(amount) { this.trauma = Math.min(1, Math.max(this.trauma, amount)); }

  zoom(delta) { this.goalScale = Math.min(1.15, Math.max(0.6, this.goalScale + delta * 0.08)); }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}
