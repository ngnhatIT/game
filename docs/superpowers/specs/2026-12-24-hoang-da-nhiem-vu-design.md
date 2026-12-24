# Hoang dã, nhiệm vụ, cấp độ, chế đồ, sự kiện (hướng do người chơi chọn 2026-12-24)

## Ý định
Đi từng phòng rồi hạ boss thì nhàm. Cần một chỗ rộng để farm, có lý do để farm (nhiệm vụ, cấp, nguyên liệu, bộ đồ) và có chuyện bất ngờ khi đang farm. Vòng chơi: nhận việc ở thành → farm ngoài hoang dã → về trả việc, chế đồ → xuống hầm đánh boss → hầm và hoang dã khó hơn.

## Nội dung
- **Hoang Dã Valdrak**: vùng ngoài trời thông thoáng, ra bằng cổng thành. 9–11 bãi quái ở ba miền: Rừng Chết, Nghĩa Địa Cổ, Trại Tà Giáo; càng xa cổng càng mạnh. Bãi đã dọn thì khoảng 15 giây sau có bầy mới khi người chơi đi khỏi. Một toán tinh anh đi tuần giữa các bãi. Hầm ngục là nơi đánh boss.
- **Cấp**: tối đa 30, mỗi cấp +4% sát thương gốc và máu gốc, hồi đầy máu khi lên cấp.
- **Nhiệm vụ**: mỗi NPC luôn có 2 việc để chọn, nhận tối đa 3 việc. Diệt N quái, săn tinh anh có tên ở một bãi, thu vật phẩm quái rơi. Về NPC trả việc lấy vàng, kinh nghiệm, nguyên liệu; việc săn cho thêm một món Hiếm.
- **Nguyên liệu và bộ**: Xương Vụn, Vải Nguyền, Thép Sa Ngã, Hồn Thạch. Thợ Rèn chế hai bộ 3 món; mặc 2 và 3 món mở hiệu ứng.
- **Sự kiện** ngoài hoang dã, 75–120 giây một lần, báo trước: Bầy Tràn, Rương Nguyền Rủa, Boss Thế Giới.

## Không làm
Cây kỹ năng, lưu game, cốt truyện nhiều chương, thú cưỡi, cưỡi ngựa, mua bán nguyên liệu.

## Hợp đồng
### Bản đồ (agent bản đồ): `src/world/wild.js`, `src/world/wildProps.js`, và `level.js`, `lighting.js`, `torches.js`, `town.js`, `townProps.js`, `props.js`, `test/wild.test.js`, `test/zones.test.js`
`generateWild(seed)` cùng cấu trúc `generateTown`: `{size:GRID, cells, wild:true, rooms:[start, ...bãi], start, boss:null, obstacles, torches, lights, smokes, paving?, gate:{x,z}}` (ô). `start.kind='start'`; mỗi bãi `{x,z,w,h,cx,cz,kind:'normal',name,biome:'forest'|'graves'|'cult'}`, 7–10 ô mỗi cạnh, phần lớn trống để `Monsters.populate` xếp 10–16 con. `gate` là cổng về thành, sát `start`. `generateTown()` thêm `exit:{x,z}` (ô trống, tới được, cách `portal` ít nhất 6 ô): cổng ra hoang dã. `buildLevel` dựng được `d.wild`; `MOODS.wild`; `Lighting.setMap` chọn theo `map.wild`.
### Giao diện (agent giao diện): toàn bộ `src/ui/*`, `test/quest-ui.test.js`
Đọc trạng thái, chỉ gọi hành động, không tự sửa trạng thái:
- `game.zones.{inTown, inWild, depth}`; `game.player.{level, xp, xpNext, mats:{bone,cloth,steel,soul}}`
- `game.quests.{active:[quest], offers(npcId)->[quest], state(npcId)->'offer'|'ready'|null, MAX_ACTIVE}`; quest = `{id, npc, kind:'kill'|'hunt'|'collect', title, desc, goal, have, done, camp?:bãi, target?:{x,z}, reward:{gold, xp, mats:{}, item:boolean}}`
- `game.actions.quest.{accept(npcId,index), claim(id), abandon(id)}`, `game.actions.craft(recipeId)` → `{ok, reason?, item?}`
- `src/rpg/materials.js`: `MATERIALS={bone:{name,color},...}`. `src/rpg/sets.js`: `SETS={id:{name,color,bonus:{2:text,3:text}}}`, `RECIPES=[{id,set,slot,name,gold,mats:{}}]`, `setCounts(equipment)->{id:n}`; món thuộc bộ có `item.set`.
- `game.events.current`: `null | {kind:'horde'|'chest'|'boss', title, text, left (giây), have, goal, x, z, foe?:{hp,maxHp,name}}`
- `game.wildGate {kind:'gate',name,x,z}` khi ở hoang dã; `game.town.exit {kind:'exit',name,x,z}` khi ở thành; `game.nearest` vật tương tác gần nhất ở mọi vùng (NPC, portal, exit, gate, chest) với `.name`.
UI cung cấp: `ui.quests {toggle(), isOpen, refresh()}` (sổ nhiệm vụ, phím J do main nối), `ui.levelUp(level)`, `ui.questDone(quest)`, `ui.gained(text,color)` (dòng nhỏ cạnh người chơi hoặc góc màn hình), `damageNumber` thêm kind `'xp'`.
### Luật chơi và ráp nối (lead): `src/rpg/*`, `src/main.js`, `src/world/zones.js`, `src/entities/*`, `src/combat/*`, `src/loot/*`, `src/town/*`, còn lại
