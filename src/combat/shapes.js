// Kiểm tra hình tròn (x, z, r) có chạm vùng đòn hay không.
export function inShape(s, x, z, r = 0) {
  const dx = x - s.x, dz = z - s.z, dist = Math.hypot(dx, dz);
  switch (s.type) {
    case 'circle':
      return dist <= s.radius + r;
    case 'ring':
      return dist + r >= s.inner && dist - r <= s.outer;
    case 'cone': {
      if (dist > s.radius + r) return false;
      if (dist <= r) return true;
      const diff = Math.atan2(dx, dz) - s.yaw;
      return Math.abs(Math.atan2(Math.sin(diff), Math.cos(diff))) <= s.arc / 2 + Math.asin(Math.min(1, r / dist));
    }
    case 'line': {
      const sin = Math.sin(s.yaw), cos = Math.cos(s.yaw);
      const along = dx * sin + dz * cos, side = dx * cos - dz * sin;
      return along >= -r && along <= s.length + r && Math.abs(side) <= s.width / 2 + r;
    }
    default:
      throw new Error(`Vùng đòn không hợp lệ: ${s.type}`);
  }
}
