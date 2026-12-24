// Pool đối tượng: `active` giữ thứ tự không quan trọng, xóa O(1) bằng hoán đổi với phần tử cuối.
export class Pool {
  constructor(create) {
    this.create = create;
    this.free = [];
    this.active = [];
  }

  acquire() {
    const o = this.free.pop() ?? this.create();
    o._slot = this.active.length;
    this.active.push(o);
    return o;
  }

  release(o) {
    if (this.active[o._slot] !== o) return;
    const last = this.active.pop();
    if (last !== o) {
      this.active[o._slot] = last;
      last._slot = o._slot;
    }
    o._slot = -1;
    this.free.push(o);
  }
}
