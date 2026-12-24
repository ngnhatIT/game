# Mẫu Tử Linh Sư Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (Native).

**Goal:** Tử Linh Sư dựng bằng Blender, animation thật, 2 bộ trang phục, chạy trong game để người chơi duyệt trước khi làm nhân vật khác.
**Architecture:** Script Blender chạy ngầm sinh GLB; `SkinnedRig` nạp GLB và giữ interface `Rig`. Chỉ `necromancer` dùng rig mới, các loại khác giữ model code.
**Spec:** docs/superpowers/specs/2026-12-24-nang-cap-nhan-vat-ky-nang-thanh-tri-design.md (chặng 1, cổng duyệt mẫu)

## Global Constraints
- Không asset bên thứ ba. Chơi game không cần Blender. Anh hùng ≤ 12 nghìn tam giác mỗi bộ, khoảng 3 draw call.
- Đòn chạm ở `anim.t = 0.45`; clip hành động chạy theo `anim.t`, không chạy tự do.
- Tên xương dùng `_L`/`_R`; model nhìn về −Y trong Blender (thành +Z trong game).

## Review Focus
1. GLB tải lỗi: báo lỗi rõ ràng trên màn hình, không treo màn đen.
2. Combo bị ngắt giữa chừng (lướt, tung chiêu): lần đánh sau bắt đầu lại từ nhịp 1.
3. Đổi trang bị khi đang vung: vệt vũ khí theo đúng vũ khí mới.
4. Chết rồi hồi sinh: áo choàng và tư thế về bình thường.
5. Túi đồ mở khi đang chiến đấu: FPS không tụt.

### Task 1: Đường ống với model thô
**Files:** `tools/blender/{lib,necromancer}.py`, `package.json` (`npm run models`), `public/models/necromancer.glb`, `test/models.test.js`
- [ ] Test đọc GLB: có skin; đủ clip `idle run dash hurt dead revive attack1 attack2 attack3 cleave nova drain meteor`; ≤ 12 nghìn tam giác mỗi bộ; dưới 4 MB. FAIL → dựng → PASS.
### Task 2: `SkinnedRig` trong game
**Files:** `src/entities/skinnedRig.js`, `src/entities/models.js`, `src/entities/actor.js`, `src/main.js`
**Interfaces:** `loadModels(): Promise<void>` gọi trước khi dựng `game`; `createRig(type)` như cũ; `rig.setOutfit({armor: 0..3, weapon: 0..3})`; `perform(state, windup, recover, fn, clip = state)` đặt `anim.clip`.
- [ ] Mỗi instance có uniform riêng, chung một chương trình shader; áo choàng có xương lò xo.
### Task 3: Combo và động tác chiêu
**Files:** `src/entities/player.js`, `src/combat/skills.js`, `src/combat/combo.js`, `test/logic.test.js`
- [ ] `nextCombo(combo, now)`: nhịp 1→2→3→1, quá 0,9 giây hoặc bị ngắt thì về 1. Nhịp 3 nặng hơn; DPS lệch không quá 10% so với bản cũ.
- [ ] Mỗi chiêu một clip riêng; lướt có clip riêng.
### Task 4: Mesh, trang phục, camera
- [ ] Hai bộ: Thường và Huyền Thoại (áo + lưỡi hái). Zoom mặc định gần hơn (khoảng 0,78).
- [ ] Tối đa 2 vòng chỉnh mesh; nếu vẫn không hơn bản cũ thì dừng và báo người chơi.
### Task 5: Cổng duyệt
- [ ] Ảnh trước/sau cùng góc, dải khung từng động tác trong game, FPS, `npm test`, build, commit.
