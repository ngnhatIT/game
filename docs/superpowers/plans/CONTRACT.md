# Hợp đồng interface giữa các module

World: XZ là mặt đất, Y lên. 1 ô = 2 đơn vị (`CELL`). Người cao ~1.9. Yaw 0 nhìn về +Z, `rotation.y = yaw`, hướng = (sin yaw, cos yaw).
Camera yaw 45°, đặt tại target + (13, 18.5, 13), fov 35. Hướng "lên" màn hình trên đất = (-1,-1)/√2, "phải" = (1,-1)/√2.
Camera chỉ thấy mặt tường hướng +X và +Z. Mọi thứ sinh bằng code; chỉ import `three` và `three/addons/*`.
Không cấp phát object mỗi frame trong đường nóng; hiệu ứng lặp lại phải dùng pool.

## Core (lead viết)
- `src/core/config.js`: `CELL=2`
- `src/core/rng.js`: `makeRng(seed) -> {next(), range(a,b), int(a,b) gồm cả b, pick(arr), chance(p)}`
- `src/world/dungeon.js`: `generateDungeon(seed) -> { size:72, cells:Uint8Array(size*size) [z*size+x] 0 tường|1 sàn|2 vật cản (có sàn bên dưới), rooms:[{x,z,w,h,cx,cz,kind:'start'|'normal'|'boss'}] (ô), start, boss (room), obstacles:[{x,z,kind:'pillar'|'sarcophagus'|'brazier'}] (ô), torches:[{x,y,z,nx,nz}] (tọa độ WORLD, gắn tường, n là pháp tuyến ra phòng) }`; `cellAt(d,cx,cz)` (ngoài biên = 0); `toWorld(c) = (c+0.5)*CELL`; `toCell(w) = floor(w/CELL)`

## Agent A: thế giới
- `src/world/textures.js`: `makeStoneTextures({size, pattern:'floor'|'wall', seed}) -> {map, normalMap, roughnessMap}` DataTexture lặp được
- `src/world/level.js`: `buildLevel(scene, dungeon, rng) -> {update(dt, time, focus:Vector3)}`; mesh theo chunk 12x12 ô, có bounding sphere để frustum culling. Tường có ô sàn ở phía -X, -Z hoặc chéo (-X,-Z) (tức tường phía gần camera) chỉ cao ~1.0 để không che; tường còn lại cao ~3.4. Gồm vật cản, xương/gạch vụn/nến trang trí, sương sát đất, cột sáng trăng, đuốc (lửa shader + quầng volumetric in-scattering).
- `src/world/lighting.js`: `class Lighting(scene, dungeon) {update(dt,time,focus:Vector3); flash(x,y,z,color,intensity,duration)}`; tổng số đèn cố định (không thêm/bớt lúc chạy, tránh biên dịch lại shader). DirectionalLight trăng đổ bóng bám theo focus + 1 SpotLight ấm trên đầu người chơi đổ bóng + pool 5 PointLight gán cho đuốc gần nhất (mờ dần, không giật) + 2 PointLight cho flash.
- `src/fx/cameraRig.js`: `class CameraRig(aspect) {camera, update(dt,x,z), shake(amount 0..1), resize(aspect), zoom(delta)}`
- `src/fx/postfx.js`: `class PostFX(renderer, scene, camera) {render(dt), setSize(w,h), setHealth(ratio), pulse(amount)}`; bloom, color grade, vignette (đỏ khi máu thấp), grain, tự hạ pixelRatio khi frame time > 18ms và tăng lại khi dư.

## Agent B: model và VFX
- `src/entities/models.js`: `createRig(type) -> Rig`; type: `necromancer barbarian sorceress paladin` (người chơi/bot), `ghoul` (cận chiến), `cultist` (đánh xa), `knight` (Elite), `boss` (cao ~5).
  Rig: `{group:Object3D, height, weaponBase:Object3D, weaponTip:Object3D, update(dt, anim), flash(amount 0..1 nháy trắng khi trúng đòn, tự tắt), setGlow(k mặc định 1), setTint(hex|null), reset()}`
  anim = `{state:'idle'|'walk'|'attack'|'cast'|'spin'|'stun'|'dead'|'spawn', t:0..1 tiến độ của state (attack/cast/spin/dead/spawn), speed: hệ số tốc độ bước}`; group.position/rotation.y do bên gọi đặt, rig chỉ động các node con.
  Mỗi chi thể là 1 mesh merge, geometry cache theo type, vật liệu PBR có thuộc tính glow/metal theo đỉnh, castShadow. Khoảng 6-9 mesh mỗi rig.
- `src/fx/particles.js`: `class Particles(scene) {emit(o), update(time), setPixelScale(h)}`; o = `{x,y,z, count, color, color2, speed, spread (0..1; 1 = mọi hướng), dir:[x,y,z], up, gravity, drag, size, life, radius (rải vị trí), blend:'add'|'normal'}`; ring buffer, vị trí tính trong vertex shader, hạt không rơi quá y=0.03.
- `src/fx/trail.js`: `class WeaponTrail(scene, color) {update(dt, baseObj, tipObj, active)}`
- `src/fx/effects.js`: `class Effects(scene, particles)`; chỉ hình ảnh, có pool: `shockwave(x,z,{radius,color,duration})`, `slash(x,z,yaw,{radius,arc,color,duration})`, `boneSpikes(x,z,{radius,duration})` gai xương trồi lan ra, `beam(from,to,{color,duration})` from/to là object sống `{x,z}`, tia cong hút máu, `meteor(x,z,{delay,radius,color})` thiên thạch rơi chạm đất đúng lúc `delay` rồi nổ, `telegraph(shape, duration, color=0xff2a10) -> {cancel()}` shape theo mục Shapes, `createAura(color,radius) -> Object3D` vòng rune dưới chân (có thể gắn vào group), `update(dt,time)`
- `src/fx/visuals.js`: `createProjectileVisual() -> {group, set(color,size), update(time)}`; `createDropVisual() -> {group, set(kind:'gold'|'weapon'|'armor'|'ring', color, rarity 0..3), update(time)}` có cột sáng cao dần theo độ hiếm (vàng thì không có cột).
### Shapes
`{type:'circle',x,z,radius}` · `{type:'cone',x,z,yaw,radius,arc}` (arc = góc tổng, rad) · `{type:'line',x,z,yaw,length,width}` (bắt đầu tại x,z) · `{type:'ring',x,z,inner,outer}`

## Agent C: UI và âm thanh
- `index.html` (`<canvas id="game">`, `<canvas id="overlay">`, `<div id="ui">`, `<script type="module" src="/src/main.js">`), `src/ui/style.css`, `src/ui/{ui,hud,minimap,inventory,chat,overlay}.js`
- `src/ui/ui.js`: `class UI(game) {update(dt), resize(w,h), damageNumber(x,y,z,amount,kind), toast(text,color), banner(title,sub), chat:Chat, inventory:{toggle(),refresh(),isOpen}, showStart(onStart), showDeath(onRevive), showVictory(onRestart), dropAt(mx,my) -> drop|null (nhãn đồ trên overlay), modeChanged(mode), isTyping}`
  kind: `'normal'|'crit'|'hurt'|'heal'|'ally'|'gold'`: trắng, vàng cam to nảy lên, đỏ, xanh lá, xám nhỏ, vàng.
- `Chat {say(name,text,color), system(text,color), event(type,data)}` event: `legendary{who,item}, bossAggro, bossPhase, bossDead, playerDeath, eliteDead{who}, botDeath{who}`. Có người chơi giả tán gẫu định kỳ; người chơi gõ Enter để chat, bot đáp lại. Chỉ dùng textContent.
- `src/audio/audio.js`: `class AudioEngine {unlock(), toggleMute() -> muted, play(name,{x,z,volume}), setListener(x,z), setMusic('explore'|'boss'|'victory')}`; trước unlock() mọi lời gọi là no-op. name: `slash hit crit hurt explosion bone drain dash shoot cast gold drop legendary equip meteor roar slam telegraph death step ui levelgate`. Có reverb impulse tự sinh, compressor, giới hạn số tiếng/tên.
### Trạng thái UI đọc từ `game`
`game.time`, `game.camera`, `game.dungeon`, `game.controlMode:'click'|'wasd'`, `game.audio`
`game.player {x,z,yaw,hp,alive,energy,maxEnergy,gold,stats:{damage,armor,crit(0..1),critDamage,maxHp},skills:[{id:'cleave'|'nova'|'drain'|'meteor',name,desc,cost,cooldown,cd}] (4),dash:{cooldown,cd},inventory}`
`game.monsters.active[] {x,z,hp,maxHp,alive,name,elite,rig:{height},lastHit (game.time)}`; `game.boss {x,z,hp,maxHp,alive,engaged,name,phase:1|2}`; `game.bots[] {x,z,hp,maxHp,alive,name,className,color(css)}`; `game.drops.active[] {x,z,gold:number|0,item|null}`; `game.hovered` quái đang trỏ hoặc null
`game.actions {equip(index), unequip(slot), sell(index)}` do lead cài; sau đó lead gọi `ui.inventory.refresh()`
### Vật phẩm (`src/loot/items.js`, lead viết)
`RARITIES=[{name:'Thường',color:'#d8d8d8'},{name:'Ma Thuật',color:'#5b8cff'},{name:'Hiếm',color:'#ffd84a'},{name:'Huyền Thoại',color:'#ff8000'}]`; `SLOTS={weapon:'Vũ Khí',armor:'Giáp',ring:'Nhẫn'}`; `STAT_LABELS={damage,armor,crit,critDamage,maxHp}` nhãn tiếng Việt; `formatStat(key,value) -> string`
item = `{id, slot:'weapon'|'armor'|'ring', rarity:0..3, name, stats:{damage?,armor?,crit?,critDamage?,maxHp?}, value, flavor?}`; `inventory {bag:Array(24) item|null, equipment:{weapon,armor,ring}}`

---
# Phần bổ sung: Chặng 2 (kỹ năng, bầy quái) và Chặng 3 (thành trì)

Mỗi file chỉ có MỘT chủ. Cần đổi file của người khác thì ghi vào báo cáo mục `requests`, người tích hợp sẽ làm. Test riêng đặt ở file riêng `test/<mảng>.test.js`. Không dùng asset bên thứ ba. UI và chú thích tiếng Việt.

## Vùng (lead đã viết: `src/world/zones.js`, `src/main.js`)
- `game.zones {name:'town'|'dungeon', inTown, depth (1 tăng dần), town:{map,group,level}, dungeon:{map,group,level,back}, enter(name,{back}), newDungeon()}`; `game.dungeon` luôn là map của vùng đang đứng. Hai vùng nằm sẵn trong bộ nhớ; ở thành thì quái, boss, bot, drops không update và bị ẩn.
- `game.actions.{townPortal(), enterDungeon(), restart()}`; `game.onZone?.(name)` gọi sau mỗi lần đổi vùng. URL `?zone=dungeon` vào thẳng hầm.
- `generateTown()` trả cùng cấu trúc `generateDungeon` thêm `{town:true, portal:{x,z}, npcs:[{id:'smith'|'merchant'|'seer',x,z}]}` (ô). Kích thước lưới giữ `GRID`.

## Thành: `src/town/town.js`
`class Town(game)` tự thêm hình vào `game.zones.town.group`: `{npcs:[{id,name,title,x,z,r}], update(dt), interactAt(x,z) -> {kind:'npc'|'portal', id?}|null (vật tương tác gần nhất trong 2.6), nearest}`. Chỉ update khi `game.zones.inTown`. Dân và lính đi lại dùng `Actor` + `createRig(type)` có sẵn.
Người tích hợp nối: đứng gần bấm `F` hoặc click vào NPC thì đi tới rồi `game.ui.shop.open(id)`; tới cổng thì `game.actions.enterDungeon()`.

## Cửa hàng: `src/town/shop.js` (logic thuần, không DOM, không Three)
- `class Shop(rng)`: `{stock:{smith:[item], merchant:[item]}, restock(depth), price(item), buy(player,npcId,index) , upgrade(player,slot), upgradeCost(item), gamble(player,slot,depth), gambleCost(slot,depth), buyPotion(player), potionCost, POTION_MAX}`; mọi giao dịch trả `{ok:true,item?}` hoặc `{ok:false,reason:'chuỗi tiếng Việt'}` và không đổi gì khi thất bại.
- Thợ Rèn: vũ khí, giáp, nâng cấp món đang mặc (`item.plus` 0..10, tăng stats chính). Thương Nhân: nhẫn, bình máu. Bà Đồng: đổi vàng lấy món ngẫu nhiên theo ô, Huyền Thoại khoảng 5%, bảo hiểm sau 15 lần trượt. Giá bán luôn thấp hơn giá mua.
- `player.potions` (số bình). Phím uống: `Digit5` hoặc `KeyG`, hồi 45% máu, hồi chiêu 6 giây.

## Giao diện cửa hàng: `src/ui/shop.js`, `src/ui/shop.css`
`class ShopPanel(game, root, tip)`: `{open(npcId), close(), toggle?, isOpen, refresh()}`; chỉ gọi `game.actions.shop.{buy(npc,i), upgrade(slot), gamble(slot), potion()}` rồi `refresh()`. Hiện chênh lệch chỉ số so với món đang mặc. Esc hoặc đi xa thì đóng.

## Biến thể chiêu
- Món Huyền Thoại có `item.power = id`; `POWERS` ở `src/loot/powers.js`: `[{id, skill:'cleave'|'nova'|'drain'|'meteor', name, desc}]`, đúng 2 biến thể mỗi chiêu, 8 tất cả. `rollPower(rng) -> id`.
- `player.powers:Set<id>` do `refreshStats` tính từ đồ đang mặc; `skills.js` đọc `p.powers.has(id)`.

## Hiệu ứng mới: `src/fx/decals.js`, `src/fx/debris.js`
- `class Decals(scene)`: `{add(x,z,{kind:'crack'|'scorch'|'blood'|'rune', radius, color, life, yaw}), update(time), clear()}` một InstancedMesh, tối đa 96, mờ dần, polygonOffset.
- `class Debris(scene)`: `{burst(x,y,z,{kind:'bone'|'stone', count, speed, up, color}), update(dt), clear()}` InstancedMesh tối đa 400 mảnh, nảy trên đất, tan dần.
- `game.decals`, `game.debris` do người tích hợp tạo; `skills.js` gọi dạng `g.decals?.add(...)`.

## Quái theo bầy
- `Monsters.populate` đông hơn (mục tiêu 10–16 con mỗi phòng), xếp cụm; 3 kiểu bầy khác nhau. Boss nhận `launch`: `m.launch(up)` hất tung quái không `heavy` (bay lên rồi rơi, choáng khi đang bay), `m.shatter = true` để khi chết thì rã xương qua `g.debris`.

---
# Hoang dã, nhiệm vụ, cấp, chế đồ
Hợp đồng nằm ở `docs/superpowers/specs/2026-12-24-hoang-da-nhiem-vu-design.md`. Khác với phần Vùng ở trên: nay có ba vùng (`zones.inWild`), hầm và hoang dã mỗi nơi có `monsters`, `drops` riêng; `game.monsters`, `game.drops`, `game.heroes` đổi theo vùng đang đứng.
