import * as THREE from 'three';
import { createRig } from '../entities/models.js';
import { CLASSES, hero } from '../classes/index.js';
import { el } from './dom.js';

const W = 360, H = 400, TURN = 15;
const view = new THREE.Vector4(), scissor = new THREE.Vector4();

// Hình nhân vật xoay được: mượn renderer của game vẽ vào góc khung hình trước khi hậu kỳ đè lên, rồi chép sang canvas 2D của bảng.
export class Portrait {
  constructor(parent) {
    const c = (this.canvas = el('canvas', 'portrait', parent));
    c.width = W;
    c.height = H;
    c.tabIndex = 0;
    c.title = 'Kéo ngang để xoay';
    for (const [k, v] of [['role', 'slider'], ['aria-label', 'Hình nhân vật, phím mũi tên trái phải để xoay'], ['aria-valuemin', 0], ['aria-valuemax', 359]]) c.setAttribute(k, v);
    this.ctx = c.getContext('2d');
    this.turn(20);
    c.addEventListener('pointerdown', (e) => { if (e.button === 0) c.setPointerCapture(e.pointerId); });
    c.addEventListener('pointermove', (e) => { if (c.hasPointerCapture(e.pointerId)) this.turn(e.movementX * 0.8); });
    c.addEventListener('keydown', (e) => {
      const way = (e.key === 'ArrowRight') - (e.key === 'ArrowLeft');
      if (!way) return;
      e.preventDefault();
      e.stopPropagation();
      this.turn(way * TURN);
    });
  }

  turn(degrees) {
    this.yaw = ((this.yaw ?? 0) + degrees + 360) % 360;
    this.canvas.setAttribute('aria-valuenow', Math.round(this.yaw) % 360);
    this.canvas.setAttribute('aria-valuetext', `${Math.round(this.yaw) % 360} độ`);
  }

  // Dựng một lần ở lần mở đầu; rig riêng có vật liệu riêng nên đèn ở đây không động tới shader của cảnh game.
  build() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d0b0a);
    this.camera = new THREE.PerspectiveCamera(16, W / H, 1, 20);
    this.camera.position.set(0, 1.9, 12);
    this.camera.lookAt(0, 1.34, 0);
    const key = new THREE.DirectionalLight(0xffe2c0, 3), back = new THREE.DirectionalLight(0x9ab4ff, 2.5);
    key.position.set(-2, 3, 4);
    back.position.set(3, 3, -3);
    this.rig = createRig(CLASSES[hero.id].rig);
    this.scene.add(new THREE.HemisphereLight(0xb8c0d8, 0x5a4a40, 2), key, back, this.rig.group);
  }

  wear(outfit) {
    if (!this.rig) this.build();
    this.rig.setOutfit(outfit);
  }

  // Phải gọi trước PostFX.render: hậu kỳ phủ lại toàn khung hình.
  draw(renderer, dt) {
    const { rig, ctx } = this, gl = renderer.domElement, ratio = renderer.getPixelRatio();
    rig.group.rotation.y = THREE.MathUtils.degToRad(this.yaw);
    this.camera.position.x = 0.55 * Math.sin(rig.group.rotation.y); // lưỡi hái chìa về trước: dời máy theo để cả người lẫn lưỡi nằm trong khung
    rig.update(dt, { state: 'idle' });
    // Vẽ to gấp đôi rồi thu lại để khử răng cưa; khung hình game nhỏ thì vẽ vừa khung.
    const k = Math.min(2, gl.width / W, gl.height / H), w = Math.floor(W * k), h = Math.floor(H * k);
    renderer.getViewport(view);
    renderer.getScissor(scissor);
    const test = renderer.getScissorTest();
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, w / ratio, h / ratio);
    renderer.setScissor(0, 0, w / ratio, h / ratio);
    renderer.setScissorTest(true);
    renderer.render(this.scene, this.camera);
    renderer.setViewport(view);
    renderer.setScissor(scissor);
    renderer.setScissorTest(test);
    ctx.drawImage(gl, 0, gl.height - h, w, h, 0, 0, W, H);
  }
}
