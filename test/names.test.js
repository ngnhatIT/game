import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { SOUNDS } from '../src/audio/audio.js';
import { NODES } from '../src/rpg/tree.js';
import { ICONS } from '../src/ui/icons.js';

// Tiếng thiếu tên thì game im lặng, icon thiếu thì ô trống: cả hai không tự báo lỗi.
test('chiêu và lính chỉ gọi tiếng có thật; mọi nút có biểu tượng', () => {
  const dir = new URL('../src/combat/skills/', import.meta.url);
  const files = [...readdirSync(dir).map((f) => new URL(f, dir)), new URL('../src/entities/minions.js', import.meta.url)];
  for (const f of files) for (const [, name] of readFileSync(f, 'utf8').matchAll(/audio\.play\('(\w+)'/g)) assert.ok(name in SOUNDS, `${f.pathname}: ${name}`);
  for (const n of Object.values(NODES)) if (n.kind !== 'upgrade') assert.ok(ICONS[n.id], n.id);
});
