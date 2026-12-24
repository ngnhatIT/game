// Hiệu ứng nhánh Hài Cốt và Triệu Hồi. Chỉ hình ảnh, có pool.
export class BoneFx {
  constructor(scene, particles) { Object.assign(this, { scene, particles }); }
  spear(x, z, yaw, { length = 13, width = 1.4, duration = 0.4 } = {}) {}
  cage(x, z, { radius = 3.2, duration = 2.5 } = {}) {}
  spirit(from, to, { duration = 0.6 } = {}) {}
  cyclone(target, { radius = 5, duration = 8, valid = null } = {}) {}
  grave(x, z, { duration = 0.9 } = {}) {}
  curse(x, z, { radius = 5, color = 0x9a3aff, duration = 1.2 } = {}) {}
  update(dt, time) {}
  clear() {}
}
