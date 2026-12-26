# Nâng cấp lớn: kế hoạch và hợp đồng

**Spec:** docs/superpowers/specs/2026-12-26-nang-cap-lon-design.md. Luật nền: CONTRACT.md và README.md.

## Luật chung
- Chỉ làm trong worktree và nhánh của mình. Commit nhỏ, tiếng Việt kiểu `feat: ...`. Không merge, không push, không đụng worktree khác.
- Mỗi file một chủ. Cần sửa file người khác thì sửa ít dòng nhất có thể và kê trong báo cáo.
- `main.js`, `save.js`, `README.md`: ai cũng được thêm vài dòng nối dây; không sắp xếp lại.
- Bản lưu cũ phải mở được: **không** tăng `VERSION`; trường mới đọc bằng giá trị mặc định khi thiếu. Chỉ thêm id, không đổi tên, không xóa id (chiêu, ô đồ, nguyên liệu, vùng, quyền năng).
- Không asset bên thứ ba, không dependency mới, không dịch vụ sinh model trả tiền. Hình bằng code hoặc script Blender trong `tools/blender` (chạy nền, không dùng Blender đang mở của người dùng).
- Số đèn Three.js cố định. Đường nóng không cấp phát mỗi frame, hiệu ứng lặp phải dùng pool. Thứ gắn vào scene phải được dọn khi đổi vùng.
- Chữ trong game là tiếng Việt, số trong mô tả là hợp đồng với code. Chú thích một dòng, nói lý do.
- Không nới biên test để qua. Logic mới có test nhỏ trong `test/`. `npm test` xanh trước khi báo xong.
- Phải tự chạy game, chụp ảnh và **xem ảnh** rồi mới báo xong.

## Chủ file
| Phần | Chủ |
|---|---|
| A Trang bị | `src/loot/items.js`, `drops.js`, `rpg/sets.js`, `rpg/materials.js`, `combat/stats.js`, `town/shop.js`, `ui/inventory.js`, `ui/shop.js`, `ui/shop.css`, `ui/icons.js`, `ui/dom.js`; ở `player.js` chỉ `refreshStats`, `might`, tốc chạy |
| B Quái | `entities/monsters.js`, `entities/defs/*`, `entities/models/*`, `tools/blender/*`, `rpg/level.js` (bảng XP), bảng theo loại quái ở `drops.js`, `materials.js`, `quests.js` |
| C Boss vùng | file mới `entities/worldBoss.js`, model boss mới, chỗ xuất hiện, `entities/boss.js` nếu cần tách phần chung |
| D Kỹ năng | `combat/*` trừ `stats.js`, `loot/powers.js`, `rpg/tree.js`, `ui/tree.js`, `ui/tree.css`, `ui/skillIcons.js`, phần còn lại của `player.js`, `core/input.js`, `fx/boneFx.js`, `fx/bloodFx.js` |
| E Đồ họa | `fx/postfx.js`, `world/lighting.js`, `world/textures.js`, `world/themes/*`, `world/level.js`, `world/torches.js`, `world/*Props.js`, file mới `fx/weather.js` |
| F Giao diện, âm thanh | `ui/hud.js`, `ui/overlay.js`, `ui/ui.js`, `ui/style.css`, `ui/globe.js`, `ui/minimap.js`, `ui/chat.js`, `audio/*`, file mới `ui/settings.js` |

## Hợp đồng
### Đồ
- Ô: `weapon, offhand, helm, armor, gloves, boots, amulet, ring`. `SLOTS` là nguồn duy nhất, nơi khác duyệt `Object.keys(SLOTS)`.
- `item = {id, slot, rarity 0..4, stats, plus, name, flavor?, value, power?, set?, sockets?: [idNgọc|null], potential?, locked?}`. Bậc 4 là Thần Thoại. "Từ Huyền Thoại trở lên" viết `rarity >= 3`.
- Chỉ số mới trong `player.stats`, luôn là số, mặc định 0: `cdr` (tỉ lệ, trần 0.4), `speed` (tỉ lệ, trần 0.25), `minion`, `elite`, `luck`, `energy`, `regen`. A tính và áp `speed`, `elite`, `energy`, `regen`, `luck`, `minion`; `cdr` áp trong `refreshStats` chỗ tính `s.cooldown`.
- `player.aspects`: mảng id quyền năng đã cất vào Kho. `POWERS` giữ `{id, skill, name, desc}`; D thêm quyền năng, A chỉ đọc bảng này.
### Quái
- Loại mới khai một chỗ trong `TYPES`, kèm `xp`, `drop`, `mat` để không còn bảng rời nào cho ra `undefined` hay NaN. `m.boss` là true với boss.
- Boss: `{name, hp, maxHp, phase, engaged, alive, boss: true}`. `game.activeBoss` trả về boss đang giao chiến hoặc null; F vẽ thanh máu theo nó, C định nghĩa nó.
### Chiêu
- `tree.slots` dài 6: bốn ô cũ, ô 5 chuột phải, ô 6 phím `A` (chế độ chuột) hoặc `E` (WASD). F vẽ theo `player.skills`, không giả định độ dài.
- `player.dash = {charges, max, cd, cooldown, ...}`. `player.streak = {count, until, tier}`; F vẽ.
### Đồ họa
- `game.postfx.setQuality('low'|'medium'|'high')`, `game.postfx.quality`. E làm, F gọi từ màn cài đặt và nhớ bằng `localStorage['ham-mo-malgrath-caidat']`.
- `game.weather.set(regionId)` do E gọi khi đổi vùng.
