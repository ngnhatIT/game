# Dark ARPG Vertical Slice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (Native). Steps use checkbox syntax.

**Goal:** ARPG isometric chơi được trọn vòng: farm → loot → mặc đồ → hạ boss 2 giai đoạn.
**Architecture:** Logic thuần (dungeon, A*, chỉ số, vật phẩm, vùng đòn) tách khỏi Three.js để test bằng `node --test`. Các hệ thống nhận chung một object `game`. Particle tính trong vertex shader, CPU chỉ ghi lúc phát.
**Tech Stack:** Three.js, Vite, Web Audio, HTML/CSS + Canvas 2D cho HUD.
**Spec:** docs/superpowers/specs/2026-12-24-dark-arpg-vertical-slice-design.md

## Global Constraints
- Không file ảnh/model/âm thanh/font ngoài; phụ thuộc runtime duy nhất là `three`.
- UI tiếng Việt; cổng 5175; ô lưới `CELL = 2` đơn vị; lưới 72×72 (0 tường, 1 sàn, 2 vật cản).
- Pool cho quái, đạn, telegraph, particle, đồ rơi; level chia chunk 12×12 ô để frustum culling.

## Review Focus
1. Túi đầy khi nhặt đồ: đồ ở lại trên đất, có thông báo.
2. Gõ chat có chữ q/w/e/r/space: không được tung chiêu.
3. Click vào tường/vật cản: đi tới ô trống gần nhất.
4. Cửa sổ mất focus khi đang giữ phím/chuột: không kẹt phím.
5. Chết giữa trận boss: boss hồi đầy, về giai đoạn 1, đòn đang chờ bị hủy.

### Task 1: Logic thuần
**Files:** `src/core/{config,rng,pool}.js`, `src/world/{dungeon,pathfinding}.js`, `src/combat/{stats,shapes}.js`, `src/loot/items.js`, `test/logic.test.js`, `package.json`, `vite.config.js`
**Interfaces (Produces):**
- `makeRng(seed) -> {next, range(a,b), int(a,b), pick(arr), chance(p)}`
- `class Pool(create) {acquire(), release(o), active[]}`
- `generateDungeon(seed) -> {size, cells:Uint8Array, rooms[], start, boss, torches[]}`; `cellAt(d,x,z)`, `toWorld(c)`, `toCell(w)`
- `findPath(d, ax,az,bx,bz) -> [{x,z}]`, `lineClear(d, ax,az,bx,bz,r)`, `moveCircle(d, e, dx,dz)`, `nearestFree(d, x,z)`
- `computeStats(base, equipment)`, `rollDamage(rng, stats, mult) -> {amount, crit}`, `mitigate(dmg, armor)`
- `inShape(shape, x, z, r)` với `circle | cone | line | ring`
- `generateItem(rng, power, minRarity=0)`, `RARITIES`, `Inventory{add, equip, sell}`
- [ ] Test: 30 seed đều nối start→mọi phòng; path không cắt tường; click tường → ô trống; crit/giáp đúng; `equip` đổi chỉ số và trả đồ cũ; túi đầy `add` trả false; phân bố độ hiếm giảm dần; `inShape` 4 hình.
- [ ] Chạy `npm test`: FAIL → cài đặt → PASS → commit.

### Task 2: Đồ họa thế giới và hiệu ứng
**Files:** `src/world/{textures,level,torches}.js`, `src/fx/{particles,trail,effects,cameraRig,postfx}.js`, `src/entities/models.js`
- [ ] Texture đá PBR sinh bằng noise, mesh theo chunk, đuốc + quầng volumetric, bóng đổ, FogExp2, bloom, trail, particle.

### Task 3: Chiến đấu và AI
**Files:** `src/combat/{combat,skills,projectiles,telegraphs}.js`, `src/entities/{player,monsters,boss,bots}.js`, `src/loot/drops.js`, `src/core/input.js`, `src/main.js`
- [ ] Người chơi, 4 chiêu + lướt, 3 loại quái, boss 2 giai đoạn ở 50% máu, 3 bot, đồ rơi. Hit-stop chỉ khi người chơi chí mạng.

### Task 4: Giao diện và âm thanh
**Files:** `index.html`, `src/ui/{hud,minimap,inventory,chat,overlay}.js`, `src/ui/style.css`, `src/audio/audio.js`
- [ ] HUD, minimap, túi đồ, chat, số sát thương, âm thanh tổng hợp.

### Task 5: Kiểm chứng trên trình duyệt
- [ ] `npm test`, `npm run build`, chạy thật: chụp hình, không lỗi console, đo FPS, thử 5 mục Review Focus, hạ boss, sửa lỗi, commit.
