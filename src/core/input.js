import * as THREE from 'three';

const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();

export class Input {
  constructor(canvas, isBlocked) {
    this.held = new Set();
    this.muted = new Set(); // phím đang giữ lúc đổi chế độ, bỏ qua tới khi nhả
    this.pressed = new Set(); // chỉ có giá trị trong một khung hình
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2, down: false, clicked: false };
    this.wheel = 0;
    this.ground = { x: 0, z: 0 };

    addEventListener('keydown', (e) => {
      if (isBlocked() || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      if (this.muted.has(e.code)) return;
      if (e.code === 'Tab' && !e.repeat) this.muteHeld(); // đổi chế độ: W đang giữ để đi không được thành chiêu W
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    });
    addEventListener('keyup', (e) => {
      this.held.delete(e.code);
      this.muted.delete(e.code);
      if (e.key === 'Meta') this.held.clear(); // macOS nuốt keyup của phím nhả trong lúc giữ Cmd
    });
    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.moveTo(e);
      this.mouse.down = this.mouse.clicked = true;
    });
    addEventListener('pointermove', (e) => this.moveTo(e));
    addEventListener('pointerup', () => { this.mouse.down = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { this.wheel += Math.sign(e.deltaY); }, { passive: true });
    // Mất focus thì không nhận được keyup/pointerup: phải tự nhả để khỏi kẹt phím.
    addEventListener('blur', () => this.reset());
    document.addEventListener('visibilitychange', () => this.reset());
  }

  moveTo(e) {
    this.mouse.x = e.clientX;
    this.mouse.y = e.clientY;
  }

  reset() {
    this.muted.clear();
    this.held.clear();
    this.pressed.clear();
    this.mouse.down = this.mouse.clicked = false;
  }

  muteHeld() {
    for (const code of this.held) this.muted.add(code);
    this.held.clear();
  }

  aim(camera) {
    ndc.set((this.mouse.x / innerWidth) * 2 - 1, 1 - (this.mouse.y / innerHeight) * 2);
    ray.setFromCamera(ndc, camera);
    this.pointAt(0, this.ground);
  }

  // Giao điểm tia chuột với mặt phẳng y = height.
  pointAt(height, out) {
    const { origin: o, direction: v } = ray.ray;
    const t = (height - o.y) / v.y;
    out.x = o.x + v.x * t;
    out.z = o.z + v.z * t;
    return out;
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
    this.wheel = 0;
  }
}
