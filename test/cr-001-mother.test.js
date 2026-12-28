// CR-001, chương I: hình mẹ Gorrim không sót lại khi rời Hoang Dã. Đếm hình thật trong cảnh, không hỏi trạng thái của hệ cảnh.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRig } from '../src/entities/models.js';
import { Wild } from '../src/town/wild.js';
import { REGIONS } from '../src/world/regions.js';
import { gap, gateOf, lampOn, lieDown, makeGame, nextWave, perish, run, startWatch, threeWaves } from './cr-001-world.js';

// Bà dựng từ rig Xác Sống; quái trong ván giả dùng rig giả nên lưới này chỉ có ở hình của bà.
let torso;
createRig('ghoul', true).group.traverse((o) => { torso ??= o.geometry; });
/** Các hình của bà ở Hoang Dã và trong cảnh chung, tính bằng chỗ đứng. */
function figures(g) {
  const at = [];
  for (const root of [g.scene, g.zones.record('wild').group]) for (const o of root.children) o.traverse((n) => { if (n.geometry === torso) at.push(o.position); });
  return at;
}

const spoke = (g) => g.says.some((s) => s.text);
const MOMENTS = { // [chờ tới lúc đó, cảnh đã xong chưa]
  'đang đi tới': [(g) => run(g, 5, () => figures(g).length > 0) && !run(g, 1) && gap(figures(g)[0], gateOf(g)) > 4, false],
  'đang gõ cổng': [(g) => { let was = {}; return run(g, 40, () => { const [{ x, z } = {}] = figures(g), still = x !== undefined && x === was.x && z === was.z; was = { x, z }; return still; }) && !spoke(g); }, false],
  'đang đứng nói': [(g) => run(g, 60, () => spoke(g)), false],
  'đã nằm mà hình còn': [(g) => { lieDown(g); return true; }, true],
};
const WAYS = {
  'về thành': (g) => { g.actions.townPortal(); assert.ok(run(g, 2, () => g.zones.inTown)); },
  'trụ sang Đầm Lầy': (g) => ride(g, 'swamp'),
  'trụ sang Hầm Mộ tầng 2': (g) => ride(g, 'crypt2'),
  gục: (g) => perish(g),
};
/** Đi trụ như main.js: vùng chưa có cảnh thì dựng xong, vẽ một khung lúc màn còn tối, rồi game mới chạy tiếp. */
function ride(g, id) {
  g.actions.travel = (to, arrive) => {
    const cold = !g.zones.mounted(to), r = g.zones.record(to);
    if (REGIONS[to].slot === 'dungeon') r.site = new Wild(g, r); // ván giả chỉ tự dựng vật cho ô ngoài trời
    g.zones.enter(to, arrive);
    if (cold) r.site.update(0);
  };
  g.actions.renew = () => {}; // Malgrath còn sống thì xuống hầm không mở vòng mới
  g.waypoints.open.add(id);
  assert.equal(g.waypoints.travel(id).ok, true, id);
  assert.equal(g.zones.id, id);
}

for (const [moment, [reach, over]] of Object.entries(MOMENTS)) {
  test(`AC-48, AC-11: rời Hoang Dã lúc mẹ Gorrim ${moment} thì quay lại không còn hình bà, đi đường nào cũng vậy`, async () => {
    for (const [way, go] of Object.entries(WAYS)) {
      const g = await makeGame(), what = `${way}, ${moment}`;
      startWatch(g);
      threeWaves(g);
      assert.ok(reach(g), `${what}: không tới được lúc cần thử`);
      assert.equal(figures(g).length, 1, `${what}: lúc rời đi bà phải còn trên sân`);
      go(g);
      run(g, 0.5);
      g.zones.enter('wild');
      assert.equal(figures(g).length, 0, `${what}: quay lại mà hình bà còn đó`);
      run(g, 0.5);
      assert.equal(figures(g).length, 0, `${what}: hình bà hiện lại`);
      assert.deepEqual([g.story.have, lampOn(g)], over ? [1, false] : [0, true], `${what}: ${over ? 'đã nằm xuống là xong, không còn đèn' : 'chưa nằm xuống thì canh lại từ đầu'}`);
      if (over) continue;
      startWatch(g);
      nextWave(g);
      assert.match(g.story.line, /\b1\b/, `${what}: phải bắt đầu từ đợt một`);
      threeWaves(g);
      assert.ok(run(g, 5, () => figures(g).length > 0), `${what}: lần sau bà vẫn phải tới`);
      assert.equal(figures(g).length, 1, `${what}: chỉ một hình`);
      lieDown(g);
      run(g, 10);
      assert.deepEqual([figures(g).length, g.story.have], [0, 1], `${what}: nằm yên một lúc rồi tan hẳn`);
    }
  });
}
