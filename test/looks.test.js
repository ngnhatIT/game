import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS, lookOf } from '../src/fx/looks.js';
import { LAYERS } from '../src/fx/weather.js';
import { REGIONS } from '../src/world/regions.js';

const unit = (v) => v.length === 3 && v.every((c) => c >= 0 && c <= 1);

test('vùng nào cũng có màu, thời tiết và lớp phủ mặt đất dùng được', () => {
  for (const id in REGIONS) {
    const { grade, weather, ground } = LOOKS[id];
    assert.ok(grade.shadow.length === 3 && grade.light.length === 3, id);
    for (const k of ['exposure', 'contrast', 'sat', 'vig', 'bloom']) assert.ok(grade[k] > 0 && grade[k] < 2, `${id}: ${k}`);
    for (const l of weather) assert.ok(LAYERS[l], `${id}: ${l}`);
    for (const k of ['pool', 'wet', 'rain']) assert.ok(ground[k] >= 0 && ground[k] <= 1, `${id}: ${k}`);
    for (const [color, cover] of [ground.dirt, ground.dust]) assert.ok(unit(color) && cover >= 0 && cover <= 1, id);
    assert.ok(unit(ground.sky), id);
    assert.equal(Boolean(ground.rain), weather.includes('rain'), `${id}: mưa phải có gợn nước và ngược lại`);
  }
});

test('vùng lạ mượn sắc thái có sẵn, không ném lỗi', () => {
  for (const id of ['khe-nut', undefined, null]) assert.equal(lookOf(id), LOOKS.crypt1);
});

test('Khe Nứt: mỗi chủ đề một sắc thái, giữ thời tiết và mặt đất của chủ đề đó', () => {
  for (const id of ['crypt2', 'wild', 'swamp', 'ash', 'abbey', 'frost']) {
    const look = lookOf(`rift:${id}`);
    assert.deepEqual([look.weather, look.ground.dirt], [LOOKS[id].weather, LOOKS[id].ground.dirt], id);
    assert.ok(look.grade.shadow[2] > LOOKS[id].grade.shadow[2] && look.grade.shadow.every(Number.isFinite) && unit(look.ground.sky), id);
  }
});

test('thời tiết không dùng đỏ, màu dành cho vùng cảnh báo', () => {
  for (const [name, { color: [r, g] }] of Object.entries(LAYERS)) assert.ok(g > r * 0.3, name);
});
