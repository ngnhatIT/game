import test from 'node:test';
import assert from 'node:assert/strict';
import { SCARS, scarFade, scarOf } from '../src/fx/scars.js';

test('màu của chiêu đoán ra đúng hệ, màu trung tính thì thôi', () => {
  const want = { burn: [0x8a2a08, 0xff6a1a, 0xff9a4a, 0xc87018], frost: [0x9adfff, 0x5a90c0, 0xbfeaff, 0x3aa8ff], shock: [0x4a5ad0, 0x5a70ff, 0xf0ffa0], venom: [0x9ad82a, 0x5a6a10, 0x86a32e], holy: [0xffa632, 0xffe08a], blood: [0x9b1010, 0x5a0606, 0xe00812] };
  for (const kind in want) for (const hex of want[kind]) assert.equal(scarOf(hex), kind, hex.toString(16));
  for (const hex of [0xcfd8c8, 0xd9ceb0, 0xc8ff7a, 0x2ff0a4, undefined]) assert.equal(scarOf(hex), null);
});

test('dấu trên quái sống 2 tới 4 giây, đậm ngay rồi phai dần, không tắt phụt', () => {
  for (const { life } of Object.values(SCARS)) {
    assert.ok(life >= 2 && life <= 4);
    assert.equal(scarFade(life * 0.4, life), 1);
    let last = 1;
    for (let t = life * 0.4; t <= life; t += 1 / 60) { const k = scarFade(t, life); assert.ok(last - k < 0.02); last = k; }
    assert.ok(last < 0.02);
  }
});
