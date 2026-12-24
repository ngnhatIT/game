// Hiệu ứng nhánh Huyết Thi. Chỉ hình ảnh, có pool.
export class BloodFx {
  constructor(scene, particles) { Object.assign(this, { scene, particles }); }
  corpseBlast(x, z, { radius = 3.5 } = {}) {}
  rot(x, z, { radius = 3, duration = 3 } = {}) {}
  tendrils(x, z, { radius = 7, duration = 1 } = {}) {}
  mist(target, { radius = 3, duration = 2.5, valid = null } = {}) {}
  wave(x, z, yaw, { width = 8, length = 14, duration = 0.8 } = {}) {}
  update(dt, time) {}
  clear() {}
}
