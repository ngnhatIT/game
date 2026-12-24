# Cây kỹ năng Tử Linh Sư: kế hoạch

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Lead làm Task 0, các task 1-12 chạy song song ở worktree riêng, Task 13 ráp và review.

**Goal:** Cây kỹ năng 3 nhánh, 18 chiêu, xác quái và lính triệu hồi cho Tử Linh Sư.

**Architecture:** `rpg/tree.js` giữ dữ liệu và luật cây (thuần logic). Mỗi nhánh chiêu một file trong `combat/skills/`, `combat/skills.js` gộp lại. Xác, lính và hiệu ứng là module riêng gắn vào `game`.

**Tech Stack:** Three.js, Vite, `node --test`, Blender script.

**Spec:** docs/superpowers/specs/2026-12-24-cay-ky-nang-design.md

## Global Constraints
- Mỗi file một chủ (bảng dưới). Cần đổi file người khác thì ghi vào báo cáo, mục `requests`. `player.js`, `main.js`, `combat.js`, `monsters.js`, `boss.js`, `zones.js`, `rpg/tree.js`, `combat/skills/shared.js` chỉ lead sửa.
- Không thêm dependency, không asset bên thứ ba, chữ tiếng Việt, chú thích một dòng nói lý do.
- Không cấp phát mỗi khung trong đường nóng; hiệu ứng lặp phải dùng pool; không tạo đèn mới.
- `npm test` xanh trước khi commit. Commit tiếng Việt kiểu `feat: ...`.

## Review Focus
- Đổi vùng hoặc chết giữa lúc chiêu kéo dài (Bão Xương, Sương Máu, Đạo Quân): dừng sạch, không còn bất tử.
- Bấm chiêu dùng xác khi không có xác: báo lý do, không mất năng lượng, không vào hồi chiêu.
- Ô trống: bấm phím không lỗi.
- Tẩy điểm khi đang có lính hoặc chiêu đang hồi: lính tan, hồi chiêu không được xóa.
- Quái chết hai lần trong cùng một chuỗi nổ: mỗi xác chỉ dùng một lần, không đệ quy vô hạn.

## Hợp đồng
### `src/rpg/tree.js`
- `NODES: {id: {id, branch:'bone'|'blood'|'summon', tier, kind:'skill'|'upgrade'|'passive'|'key', max, of?, name, desc}}`; `BRANCHES`, `GATES=[0,2,5,9,13,16]`.
- `class SkillTree {points, ranks, slots:[id|null x4], rank(id), has(id), spent(branch), check(id)->{ok,reason?}, add(id)->{ok,reason?}, assign(slot,id)->bool, respec(), bonus()->{chỉ số cộng thêm}}`
### Chiêu: `src/combat/skills/{bone,blood,summon}.js`
- Mỗi file export mảng; phần tử `{id, name, cost, cooldown, nums(rank)->object, desc(n)->string, cast(g,p,aim)->lý do|undefined}`. `cast` lấy số bằng `nums(p, SKILL)` của shared. `cast` phải trả chuỗi TRƯỚC khi gây tác dụng nào nếu không tung được.
- Mọi hệ số sát thương nhân `n.k`. Mọi chiêu phải mở bằng `windUp` (player.js cần `p.act`), nhịp sau dùng `later`. Chiêu kéo dài đặt `p.mistUntil` hoặc `p.guardUntil`; hồi chiêu đọc ở `p.book?.[id].cd`.
- Lead đã làm sẵn, KHÔNG làm lại: mọi nội tại, `meteor_quick`, `amplify_feed`, `decrepify_leech`, thưởng của ba nút Hiến Tế, hai chủ chốt xương và máu.
- Test chiêu dùng `world(powers, spots, learn)` ở `test/world.js`; gọi nhầm tên hiệu ứng thì test đỏ.
- `shared.js`: `later, windUp, smite, smiteArea, glint, smoke, ash, has(p,power), up(p,upgradeId), numsOf(p,skill), clampAim(g,p,aim,range), ward(g,p,amount,cap,seconds)` và các màu.
- Quái: `g.combat.hold(m, giây)` (choáng quái thường, làm chậm quái nặng), `g.combat.expose(m, khóa, tỉ lệ, giây)` (chịu thêm; cùng khóa thì làm mới, khác khóa thì cộng dồn; `amplify_feed` nhận ra khóa `'amplify'`), `g.combat.weaken(m, tỉ lệ, giây)`.
### `game.corpses` (`src/combat/corpses.js`)
`{list:[{x,z,until}], add(x,z), near(x,z,range)->số, take(x,z,range,n)->[{x,z}] gần nhất trước, clear(), update(dt)}`; `take` tự hồi năng lượng của `blood_scent`.
### `game.minions` (`src/entities/minions.js`)
`{active, count(type), cap(type), summon(type,x,z,{life?, blast?}), dismiss(type?), clear(), regroup(), hide(), update(dt)}`; type `skeleton|skelmage|golem`. `Minion` có `owner = game.player`, `stats`, `alive`, `die()`. Có `life` thì không tính vào giới hạn. `blast` > 0: hết giờ hoặc chết thì nổ hệ số đó trong 3 m, tính cho người chơi. Sau khi đổi `active` gọi `game.zones.rally?.()`. Người chơi đánh dấu `minion_might`, `minion_vigor`, `summon_key`, `warriors_fury`, `mages_frost`, `golem_quake` và bậc chiêu thì lính đọc từ `player.tree`.
### Hiệu ứng: `game.boneFx`, `game.bloodFx` (`src/fx/{boneFx,bloodFx}.js`)
- boneFx: `spear(x,z,yaw,{length,width,duration})`, `cage(x,z,{radius,duration})`, `spirit(from,to,{duration})`, `cyclone(target,{radius,duration,valid})`, `grave(x,z,{duration})`, `curse(x,z,{radius,color,duration})`
- bloodFx: `corpseBlast(x,z,{radius})`, `rot(x,z,{radius,duration})`, `tendrils(x,z,{radius,duration})`, `mist(target,{radius,duration,valid})`, `wave(x,z,yaw,{width,length,duration})`
- cả hai có `update(dt,time)`, `clear()`; `target`, `from`, `to` là object sống `{x,z}`; `valid()` trả false thì tắt.
### Âm thanh mới
`boneSpear boneCage spirit boneStorm corpseBlast tendrils mist bloodWave raise golem curse army`

## Task và chủ file
| # | Việc | File |
|---|---|---|
| 0 | Khung (lead) | mọi file lõi, stub, test khung |
| 1 | Chiêu Hài Cốt | `combat/skills/bone.js`, `test/skills-bone.test.js` |
| 2 | Chiêu Huyết Thi | `combat/skills/blood.js`, `test/skills-blood.test.js` |
| 3 | Triệu Hồi và nguyền | `combat/skills/summon.js`, `test/skills-summon.test.js` |
| 4 | AI lính | `entities/minions.js`, `test/minions.test.js` |
| 5 | Hiệu ứng xương | `fx/boneFx.js`, `test/fx-bone.test.js` |
| 6 | Hiệu ứng máu và hình xác | `fx/bloodFx.js`, `fx/corpseView.js`, `test/fx-blood.test.js` |
| 7 | Âm thanh | `audio/audio.js`, `test/audio.test.js` |
| 8 | Giao diện cây | `ui/tree.js`, `ui/tree.css`, `test/tree-ui.test.js` |
| 9 | Biểu tượng | `ui/skillIcons.js` |
| 10 | Model lính và pháp sư | `tools/blender/skelet*`, `public/models/skel*.glb`, `entities/defs/skel*.js` |
| 11 | Model golem | `tools/blender/golem*`, `public/models/golem.glb`, `entities/defs/golem.js` |
| 12 | Mô phỏng cân bằng | `test/balance.test.js`, báo cáo số cần chỉnh |
| 13 | Ráp, chơi thử thật, review (lead và 2 agent review) | tất cả |

Mỗi task: viết test từ bảng số của spec trước, thấy đỏ, làm cho xanh, commit. Task 13: chạy trình duyệt, tung đủ 18 chiêu qua `window.__game`, không có lỗi console, đo FPS.
