import * as THREE from 'three';
import { CALM, HERO, MARK, gather } from './calm.js';

const MAX = 96, REACH = 20;
const M = new THREE.Matrix4();
const RIM = new THREE.Color(0xffe9c4);

// Vòng chân người chơi: ngà viền đen, đọc được cả trên tuyết lẫn trên vùng đỏ. `behind` là phần bị vật khác che, chỉ vẽ mờ.
function heroRing(uOn, behind) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthFunc: behind ? THREE.GreaterDepth : THREE.LessEqualDepth,
    uniforms: { uOn, uK: { value: behind ? 0.1 : 0.85 } },
    vertexShader: `varying vec2 vP; void main() {
      vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * viewMatrix * w;
      w.xyz += normalize(cameraPosition - w.xyz) * 0.16; vec4 near = projectionMatrix * viewMatrix * w; gl_Position.z = near.z / near.w * gl_Position.w; }`,
    fragmentShader: `uniform float uOn, uK; varying vec2 vP; void main() {
      float r = length(vP), e = fwidth(r), a = atan(vP.x, vP.y);
      float line = smoothstep(.028 + e, .028 - e, abs(r - .8)), rim = smoothstep(.09 + e, .09 - e, abs(r - .8));
      float tip = smoothstep(.98, .92, r + abs(a) * 1.1) * step(.8, r); // mũi nhọn chỉ hướng nhìn
      float on = max(line, tip);
      gl_FragColor = vec4(mix(vec3(.01), vec3(1., .9, .7) * 1.25, on), max(on, rim * .6) * uOn * uK); }`,
  }));
  m.renderOrder = 7; // trên cả vùng báo đòn
  m.frustumCulled = false;
  return m;
}

// Dáng người chơi in xuyên vật che: đứng sau xương, quái hay vách vẫn thấy ngay mình ở đâu. Trộn kiểu lấy lớn hơn nên các mảnh áo chồng nhau không đậm dần.
const veil = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, depthFunc: THREE.GreaterDepth, fog: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  blendEquationAlpha: THREE.MinEquation, opacity: -MARK }); // alpha âm: postfx kẻ viền cả phần bị che
veil.onBeforeCompile = (s) => {
  // Kéo về phía máy quay một thân người: chỉ vật nằm hẳn phía trước mới tính là che, tay áo của chính mình thì không.
  s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 front = projectionMatrix * vec4(mvPosition.xyz * (1.0 - 1.8 / length(mvPosition.xyz)), 1.0); gl_Position.z = front.z / front.w * gl_Position.w;');
};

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
    this.on = { value: 0 };
    this.rings = [heroRing(this.on, false), heroRing(this.on, true)];
    this.veils = new Map(); // mảnh lưới của người chơi -> bản in xuyên
    scene.add(this.mesh, ...this.rings);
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

  // Đông tới đâu vòng và viền thân sáng tới đó; vắng thì gần như không thấy.
  #mark(p, idle) {
    const crowd = Math.max(1 - CALM.value, Math.min(0.6, this.mesh.count / 30)), on = this.on.value = idle || p.alive === false || !p.rig.group.visible ? 0 : Math.min(1, 0.3 + crowd * 1.4);
    HERO.value.x = p.x; HERO.value.z = p.z;
    for (const r of this.rings) {
      r.visible = on > 0 && (r === this.rings[0] || crowd > 0.2); // vắng thì khỏi in xuyên, kẻo vòng kẻ ngang ống chân
      r.position.set(p.x, 0.05, p.z);
      r.rotation.y = p.yaw ?? 0;
    }
    if (!p.rig.cloths) return;
    const k = on && 0.1 + crowd * 0.3; // nét ngà ở postfx đã tách người khỏi đám đông, đây chỉ hắt nhẹ để giữ màu lớp
    p.rig.material.userData.edge.value.copy(RIM).multiplyScalar(k);
    for (const m of p.rig.cloths) m.userData.edge.value.copy(RIM).multiplyScalar(k);
    for (const m of [p.rig.material, ...p.rig.cloths]) m.userData.mark.value = on ? -MARK : 1;
    veil.color.copy(RIM).multiplyScalar(0.2 + crowd * 0.4);
    for (const name in p.rig.parts) {
      const part = p.rig.parts[name];
      let v = this.veils.get(part);
      if (!v) {
        v = new THREE.SkinnedMesh(part.geometry, veil);
        v.bind(part.skeleton, part.bindMatrix);
        v.frustumCulled = false;
        v.renderOrder = -0.5; // ngay sau mọi vật đặc, trước chiêu: chỉ quái và vách mới bị in xuyên, khối chiêu của mình vẽ sau nên không bị loang
        part.parent.add(v);
        this.veils.set(part, v);
      }
      v.visible = on > 0 && part.visible;
    }
  }

  update(game) {
    this.focus = game.player;
    this.mesh.count = 0;
    for (const e of game.heroes) this.#add(e);
    const { count } = this.mesh;
    for (const e of game.enemyList) this.#add(e);
    gather(this.mesh.count - count);
    if (game.zones.inTown) for (const e of game.town.people) this.#add(e);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.#mark(game.player, game.zones.inTown);
  }
}
