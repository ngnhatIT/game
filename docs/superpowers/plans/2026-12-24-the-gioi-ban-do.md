# Mở rộng thế giới và bản đồ: kế hoạch

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Khung đã xong; các task A-G chạy song song ở worktree riêng, lead ráp và review.

**Goal:** Bốn vùng ngoài trời, Hầm Mộ ba tầng, Hang Quỷ Đói, trụ dịch chuyển, bàn thờ, rương lớn và bản đồ phủ màn hình.

**Architecture:** `world/regions.js` là bảng vùng. `world/zones.js` giữ dữ liệu map của mọi vùng, còn cảnh 3D chỉ có ba ô (`town`, `wild`, `dungeon`) và thay nội dung khi đổi vùng. `town/wild.js` dựng lại phần tương tác mỗi lần vùng lên cảnh.

**Tech Stack:** Three.js, Vite, `node --test`.

**Spec:** docs/superpowers/specs/2026-12-24-the-gioi-ban-do-design.md

## Global Constraints
- Mỗi file một chủ (bảng dưới). Cần đổi file người khác thì ghi vào báo cáo, mục `requests`. `regions.js`, `zones.js`, `wild.js`, `wildProps.js`, `level.js`, `main.js`, `player.js`, `town/wild.js`, `town/town.js`, `overlay.js`, `hud.js`, `test/regions.test.js`, `test/travel.test.js` chỉ lead sửa.
- Không tăng `GRID`, không thêm đèn Three.js, không dependency hay asset bên thứ ba, chữ tiếng Việt, chú thích một dòng nói lý do.
- Mỗi vùng dưới 850 nghìn tam giác. Hoang dã cũ đang ở 731-834 nghìn, nên chủ đề mới phải thay vật chứ không cộng thêm.
- `npm test` xanh trước khi commit. `test/regions.test.js` là hợp đồng chung: chạy lại sau mỗi thay đổi chủ đề hoặc hầm.

## Review Focus
- Vùng được dựng lại nhiều lần: thứ gắn vào cảnh phải tạo trong constructor nhận `record`, không giữ tham chiếu tới cảnh cũ.
- `record.memo` bị thay bằng object mới khi sang vòng: luôn đọc `record.memo` tại chỗ, không cất riêng.
- Đổi vùng giữa lúc đang có phúc lành, đang mở bảng, đang đánh boss, hoặc vừa chết.
- Vật tương tác nằm sát cổng: `F` chọn cái gần nhất trong 2,6 đơn vị.
- Hình học và vật liệu dùng chung ở cấp module bị `dispose` cùng cảnh; three.js tự nạp lại khi vẽ lần sau, nhưng không được dựa vào dữ liệu GPU còn sống.

## Hợp đồng
### Map (mọi bản sinh)
`d.region, d.tier, d.exits:[{x,z,to,kind}], d.waypoint:{x,z}|null, d.shrines:[{x,z}], d.chest:{x,z}|null` (tọa độ ô, đổi bằng `toWorld`). `exits` cùng thứ tự với `REGIONS[id].links`, phần tử đầu là lối về. Mọi điểm phải trống, đứng được, tới được, cách nhau từ 3 ô. `d.boss` là null ở nơi không có boss. `d.respawn` (giây) đè thời gian hồi quái. `d.cleared` = true thì không xếp quái.

### `game.zones`
- `id` vùng đang đứng, `name` ô cảnh, `current` bản ghi, `depth` số vòng; `inTown`, `inWild` (ngoài trời, không tính hang), `bossHere`.
- Bản ghi: `{id, map, group, level, monsters, drops, back, memo, site}`. `group`, `level`, `monsters`, `site` chỉ có khi vùng đang trên cảnh. `record(id)` sinh map nếu chưa có.
- `memo` là chỗ để A-G nhớ thứ đã dùng trong vòng này; sang vòng mới mọi `memo` thành `{}`.
- Đổi vùng luôn gọi `game.actions.travel(id, 'start'|'back'|'gate'|'waypoint')`, không gọi thẳng `zones.enter`. Hàm này lo màn tối và chặn bấm dồn; vùng chưa dựng thì tới sau vài trăm mili giây.
- `game.gates` là lối đi của vùng đang đứng: `[{kind, name, to, x, z}]`.

### Vật tương tác
Mục tiêu là `{x, z, r, kind, name, use()}` nằm trong `targets` của phần tương ứng. Bấm `F` hoặc nhấp chuột thì `actions.interact` gọi `use()`. `overlay.js` đã có lời nhắc cho `kind`: `waypoint`, `shrine`, `coffer`. Rương lớn dùng `coffer`, vì `chest` là rương nguyền rủa của sự kiện.

### A, B, C: `src/world/themes/<id>.js`
Khung để `export default { ...wild }`, bản thật thay bằng object đủ trường như `themes/wild.js`:
- `ground:'soil'|'stone'`, `path` màu đường mòn, `mist:[r,g,b,a]`, `sea:[thấp,cao]` màu vực, `mood` null hoặc object cùng khóa với `MOODS.wild` của `world/lighting.js`.
- `props:{loại:{w,h,top,slim?,lights?}}` khai báo mọi vật cản; `make:{loại:(b,rng,extra,o)}` cho vật mới. Vật có sẵn lấy từ `wildProps.js`, `props.js`, `townProps.js`.
- `scatter:{loại:(b,rng,extra)}` cho vật rải mới.
- `biomes` đúng ba miền, thứ tự gần đến xa: `{names (từ 4 tên, không trùng), label màu chữ, big, fire, edge, stray, density, soil, cliff, straw, sigil?, litter, small, rimChance, rim(b,rng)}`.
- `wildProps.js` export sẵn: `limb, branch, deadTree, roots, fungus, headstone, grass(b,rng,màu), skullOn, boulder`.
- Đèn chỉ khai trong `lights`, `level.js` tự xếp vào kho đèn chung.

### D: `src/world/dungeon.js`
`generateDungeon(seed)` không tùy chọn phải giữ kết quả cũ (test cũ dùng). `generateDungeon(seed, {region, size, rooms, tier, links, boss, waypoint, respawn})` là bản nhiều tầng: `size` tới biên lưới, `rooms` số phòng quái, `boss` false thì `d.boss = null`. Khung mới chỉ sửa kết quả sinh cũ trong `dress()`: **chưa dùng `size` và `rooms`**, tầng nào cũng còn cỡ cũ. Lối xuống phải ở phòng xa nhất, tầng hầm có một bàn thờ, hang không có trụ lẫn bàn thờ.

### E: `src/ui/minimap.js`
`toggle()` đã gắn phím `M`, hiện để trống. Phần khám phá nhớ theo object map trong `WeakMap`, nên quay lại vùng cũ còn nguyên. Đọc `game.gates`, `zones.current.site.targets`, `zones.bossHere`, `REGIONS[zones.id].name`, `rooms[].level`. Mốc nhiệm vụ ở vùng khác đã trỏ vào lối đi đúng hướng bằng `nextRegion(from, to)`; giữ lại điều này.

### F: trụ dịch chuyển
- `rpg/waypoints.js`: `class Waypoints(game) {open:Set, list()->[{id,name,open,here}], unlock(id)->bool (true nếu vừa mở), travel(id)->{ok,reason?}}`. Danh sách lấy từ `REGIONS` có `waypoint`. `travel` từ chối nơi chưa mở, nơi đang đứng, lúc `boss.alive && boss.engaged`, và khi người chơi đã chết; qua được thì gọi `game.actions.travel(id, 'waypoint')`. Có sẵn ở `game.waypoints`.
- `town/waypoint.js`: `class WaypointStone(game, record) {targets, update(dt, near)}`; tạo bởi `town/town.js` và `town/wild.js`. `record.map.waypoint` null thì `targets` rỗng. Hình gắn vào `record.group`. `use()` gọi `waypoints.unlock` rồi `ui.waypoints.open()`.
- `ui/waypoints.js`: `class WaypointPanel(game, root) {isOpen, open(), close(), update(dt)}`; `ui.js` đã gọi `update` mỗi khung và `close` khi đổi vùng hay mở hộp thoại. Chưa nối Esc và chưa đóng các bảng khác: ghi `requests` nếu cần.

### G: bàn thờ và rương
- `rpg/shrines.js`: `BOONS` có sẵn ba phúc lành kéo dài. `player.bless(id)`, `player.blessing`, `player.boon = {id, until}` đã chạy đủ (sát thương, giáp, kinh nghiệm, hết hạn, mất khi chết, dòng chữ ở HUD). Còn thiếu: Máu, Quỷ, luật dùng một lần, chọn loại cho từng bàn thờ.
- Quỷ: gọi lại `m.spawn(m.x, m.z, m.room, m.level, {elite:true})` trên quái thường gần nhất, bỏ qua `m.quest`. Khung chưa thử cách này: phải có test rằng số quái còn lại của bãi (`room.left`) không đổi.
- `town/shrines.js`: `class Shrines(game, record) {targets, update(dt, near)}`, tạo bởi `town/wild.js`; lo cả rương lớn ở `record.map.chest`. Trạng thái đã dùng để trong `record.memo`. Sang vòng khi vùng còn trên cảnh thì không dựng lại, nên `update` phải tự đọc `memo` để bật lại hình.
- Đồ trong rương: thả món đồ và vàng bằng hai lần `game.drops.spawn` riêng (thả chung thì nhặt vàng xóa luôn món đồ); món là `generateItem(rng, itemPower(depth) + tier - 1, 2)`; độ hiếm 2 trở lên là Hiếm.

## Task và chủ file
| # | Việc | File |
|---|---|---|
| 0 | Khung (đã xong) | mọi file lõi, stub, `test/regions.test.js`, `test/travel.test.js` |
| A | Đầm Lầy | `world/themes/swamp.js`, `test/theme-swamp.test.js` |
| B | Cao Nguyên Tro | `world/themes/ash.js`, `test/theme-ash.test.js` |
| C | Tu Viện | `world/themes/abbey.js`, `test/theme-abbey.test.js` |
| D | Hầm nhiều tầng và hang | `world/dungeon.js`, `test/floors.test.js` |
| E | Bản đồ phủ | `ui/minimap.js`, `ui/map.css`, `test/minimap.test.js` |
| F | Trụ dịch chuyển | `rpg/waypoints.js`, `town/waypoint.js`, `ui/waypoints.js`, `ui/waypoints.css`, `test/waypoints.test.js` |
| G | Bàn thờ, rương | `rpg/shrines.js`, `town/shrines.js`, `test/shrines.test.js` |
| H | Ráp, chơi thử thật, review (lead) | tất cả |

Vào thẳng một vùng để thử: `?zone=swamp` (mọi id trong `REGIONS`), cố định bản đồ bằng `?seed=7`.

## Bốn bẫy và chỗ canh
| Bẫy | Canh bằng |
|---|---|
| Cổng, rương gắn trong constructor mất theo cảnh cũ | `Wild` tạo lại ở `game.onMount`; chơi thử qua đủ các cổng |
| Cảnh cũ không được hủy hết | `test/travel.test.js`, đo `renderer.info.memory` |
| Hủy cảnh cũ trước khi vẽ cảnh mới làm biên dịch lại shader | `zones.flush()` sau lần vẽ đầu, test thứ tự hủy, đếm `renderer.info.programs` |
| Sinh lại hầm khi còn đồ hiếm ở tầng khác | `zones.treasureLeft`, test đủ ba tầng |
