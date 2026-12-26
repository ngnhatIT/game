import * as THREE from 'three';

const OFFSET = new THREE.Vector3(13, 18.5, 13);

export class CameraRig {
  constructor(aspect) {
    this.camera = new THREE.PerspectiveCamera(35, aspect, 1, 90);
    this.camera.position.copy(OFFSET);
    this.camera.lookAt(0, 0, 0);
    this.base = this.camera.quaternion.clone();
    this.x = this.z = NaN;
    this.time = this.trauma = this.tired = 0;
    this.wide = 1;
    this.scale = this.goalScale = 0.72; // gần hơn bản đầu để thấy rõ trang phục và động tác
  }

  /** `wide`: lùi ra bấy nhiêu lần, để boss to không bị thanh chiêu che. */
  update(dt, x, z, wide = 1) {
    // Lần đầu hoặc dịch chuyển xa thì nhảy thẳng, tránh lia qua nửa bản đồ.
    if (!(Math.hypot(x - this.x, z - this.z) < 16)) { this.x = x; this.z = z; }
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
    c.updateMatrixWorld();
  }

  shake(amount) { this.trauma = Math.min(1, Math.max(this.trauma, amount)); }

  zoom(delta) { this.goalScale = Math.min(1.15, Math.max(0.6, this.goalScale + delta * 0.08)); }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}
