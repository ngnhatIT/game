import * as THREE from 'three';

const MAX = 96, REACH = 20;
const M = new THREE.Matrix4();

/** Bóng mềm dưới chân mọi nhân vật gần người chơi, lõi đậm ngay chỗ chạm đất, một lần vẽ. */
export class FootShadows {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      // Đá lát thành cao thấp khác nhau: kéo độ sâu về phía camera một chút để bóng không bị cắt theo viên.
      vertexShader: `varying vec2 vP; void main() {
        vP = position.xz; vec4 w = instanceMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * w;
        w.xyz += normalize(cameraPosition - w.xyz) * 0.16; vec4 near = projectionMatrix * viewMatrix * w; gl_Position.z = near.z / near.w * gl_Position.w; }`,
      fragmentShader: 'varying vec2 vP; void main() { float a = max(1.0 - dot(vP, vP), 0.0); gl_FragColor = vec4(0.0, 0.0, 0.0, a * a * 0.5 + pow(a, 9.0) * 0.34); }',
    }), MAX);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1; // dưới vết máu, vòng rune và vùng cảnh báo
    scene.add(this.mesh);
  }

  #add(e) {
    const p = this.focus;
    if (this.mesh.count >= MAX || e.alive === false || !e.rig.group.visible || // ở thành, bot và lính vẫn trong danh sách nhưng bị ẩn
       Math.abs(e.x - p.x) > REACH || Math.abs(e.z - p.z) > REACH) return;
    // Bị hất lên cao thì bóng nhỏ lại.
    const r = ((e.r ?? 0.45) * 1.7 + 0.12) / (1 + (e.y ?? 0) * 0.5);
    M.makeScale(r, 1, r).setPosition(e.x, 0.015, e.z);
    this.mesh.setMatrixAt(this.mesh.count++, M);
  }

  update(game) {
    this.focus = game.player;
    this.mesh.count = 0;
    for (const e of game.heroes) this.#add(e);
    for (const e of game.enemyList) this.#add(e);
    if (game.zones.inTown) for (const e of game.town.people) this.#add(e);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
