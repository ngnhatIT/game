import * as THREE from 'three';
import './ui/style.css';
import { makeRng } from './core/rng.js';
import { Input } from './core/input.js';
import { Zones } from './world/zones.js';
import { Lighting } from './world/lighting.js';
import { CameraRig } from './fx/cameraRig.js';
import { PostFX } from './fx/postfx.js';
import { Particles } from './fx/particles.js';
import { Effects } from './fx/effects.js';
import { Decals } from './fx/decals.js';
import { Debris } from './fx/debris.js';
import { Combat } from './combat/combat.js';
import { Projectiles } from './combat/projectiles.js';
import { Player } from './entities/player.js';
import { Monsters } from './entities/monsters.js';
import { Boss } from './entities/boss.js';
import { createBots } from './entities/bots.js';
import { Drops } from './loot/drops.js';
import { RARITIES } from './loot/items.js';
import { loadModels } from './entities/skinnedRig.js';
import { Shop } from './town/shop.js';
import { Town } from './town/town.js';
import { AudioEngine } from './audio/audio.js';
import { UI } from './ui/ui.js';

const canvas = document.getElementById('game');
try {
  await loadModels();
} catch (error) {
  const box = document.createElement('p');
  box.className = 'load-error';
  box.textContent = 'Không tải được model nhân vật. Hãy kiểm tra kết nối rồi tải lại trang.';
  document.body.append(box);
  throw error;
}
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });

// ?seed=123 để chơi lại đúng một hầm ngục.
const seed = Number(new URLSearchParams(location.search).get('seed')) || Math.floor(Math.random() * 1e9);
const scene = new THREE.Scene();
const rig = new CameraRig(innerWidth / innerHeight);
const focus = new THREE.Vector3();
const hoverPoint = { x: 0, z: 0 };

const game = {
  scene,
  time: 0,
  running: false,
  controlMode: 'click',
  hovered: null,
  rng: makeRng(seed + 1),
  dungeon: null, // bản đồ của vùng đang đứng, do Zones đặt
  camera: rig.camera,
  audio: new AudioEngine(),
  enemies: () => game.enemyList,
  enemyList: [],
};
// Combat gọi game.camera.shake(); UI cần camera Three.js để chiếu tọa độ.
game.camera.shake = (amount) => rig.shake(amount);

game.zones = new Zones(game, seed);
game.lighting = new Lighting(scene, game.dungeon);
game.particles = new Particles(scene);
game.effects = new Effects(scene, game.particles);
game.decals = new Decals(scene);
game.debris = new Debris(scene);
game.postfx = new PostFX(renderer, scene, rig.camera);
game.combat = new Combat(game);
game.projectiles = new Projectiles(game);
game.drops = new Drops(game);
game.player = new Player(game);
game.monsters = new Monsters(game);
game.boss = new Boss(game);
game.bots = createBots(game);
game.heroes = [game.player, ...game.bots];
game.town = new Town(game);
game.shop = new Shop(game.rng);
game.shop.restock(game.zones.depth);

// Hàng chỉ thay khi sang hầm mới; thay mỗi lần về thành thì bấm T thành cách đổi hàng miễn phí.
const newDungeon = () => {
  game.zones.newDungeon();
  game.shop.restock(game.zones.depth);
};
// ShopPanel tự báo lỗi và phát tiếng nên ở đây chỉ trả nguyên kết quả.
const traded = (result) => {
  if (result.ok) {
    game.player.refreshStats();
    game.ui.inventory.refresh();
  }
  return result;
};

const equipmentChanged = () => {
  game.player.refreshStats();
  game.audio.play('equip');
  game.ui.inventory.refresh();
};
game.actions = {
  equip(i) {
    if (game.player.inventory.equip(i)) equipmentChanged();
  },
  unequip(slot) {
    const { inventory } = game.player;
    if (!inventory.equipment[slot]) return;
    if (inventory.unequip(slot)) equipmentChanged();
    else game.ui.toast('Túi đồ đã đầy', '#ff8a6a');
  },
  sell(i) {
    const { inventory } = game.player, item = inventory.bag[i];
    if (!item) return;
    game.player.gold += inventory.sell(i);
    game.audio.play('gold');
    game.ui.toast(`Đã bán ${item.name}: +${item.value} vàng`, RARITIES[item.rarity].color);
    game.ui.inventory.refresh();
  },
  // Hạ boss xong: về thành, hầm sau là hầm mới; đồ và vàng giữ nguyên.
  restart() {
    game.zones.enter('town');
    newDungeon();
  },
  townPortal() {
    const p = game.player;
    if (game.zones.inTown || !p.alive) return;
    if (game.boss.alive && game.boss.engaged) return p.deny('Không thể mở cổng khi đang đánh boss');
    if (p.act) return;
    game.audio.play('portal');
    p.perform('cast', 0.9, 0.1, () => game.zones.enter('town'), 'nova');
  },
  // Bước vào cổng ở thành.
  enterDungeon() {
    if (!game.boss.alive) newDungeon();
    game.zones.enter('dungeon', { back: true });
    game.audio.play('portal');
  },
  interact(target) {
    if (target.kind === 'portal') game.actions.enterDungeon();
    else game.ui.shop.open(target.id);
  },
  shop: {
    buy: (npc, i) => traded(game.shop.buy(game.player, npc, i)),
    upgrade: (slot) => traded(game.shop.upgrade(game.player, slot)),
    gamble: (slot) => traded(game.shop.gamble(game.player, slot, game.zones.depth)),
    potion: () => traded(game.shop.buyPotion(game.player)),
  },
};
game.setDungeonVisible = (on) => {
  if (on) return; // mỗi hệ thống tự bật lại hình của mình ở lượt cập nhật kế
  for (const o of [...game.monsters.active, game.boss, ...game.bots]) o.rig.group.visible = false;
  for (const d of game.drops.active) d.visual.group.visible = false;
};
game.ui = new UI(game);
game.onZone = () => {
  game.ui.zoneChanged();
  if (!game.running) return;
  if (game.zones.inTown) game.ui.banner('THÀNH VALDRAK', 'Nơi trú ẩn cuối cùng trên miệng hầm mộ');
  else game.ui.banner('HẦM MỘ MALGRATH', `Tầng ${game.zones.depth}: tìm và hạ Chúa Tể Hài Cốt`);
};
game.input = new Input(canvas, () => game.ui.isTyping || game.ui.hasModal);

function resize() {
  rig.resize(innerWidth / innerHeight);
  game.postfx.setSize(innerWidth, innerHeight);
  game.ui.resize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

function findHovered() {
  let best = null, bestD = Infinity;
  for (const m of game.enemyList) {
    if (!m.alive) continue;
    // Cắt tia chuột ở ngang thân quái để trỏ vào người, không phải dưới chân.
    game.input.pointAt(m.rig.height * 0.45, hoverPoint);
    const d = Math.hypot(hoverPoint.x - m.x, hoverPoint.z - m.z) - m.r;
    if (d < 0.7 && d < bestD) { best = m; bestD = d; }
  }
  return best;
}

function handleGlobalKeys() {
  const { pressed, wheel } = game.input;
  if (pressed.has('KeyI')) game.ui.inventory.toggle();
  if (pressed.has('KeyT')) game.actions.townPortal();
  if (pressed.has('KeyM')) game.ui.toast(game.audio.toggleMute() ? 'Đã tắt tiếng' : 'Đã bật tiếng', '#c9a86a');
  if (pressed.has('Tab')) {
    game.controlMode = game.controlMode === 'click' ? 'wasd' : 'click';
    game.player.dest = game.player.target = null;
    game.ui.modeChanged(game.controlMode);
  }
  if (wheel) rig.zoom(wheel);
}

function update(dt) {
  game.time += dt;
  game.enemyList.length = 0;
  const inTown = game.zones.inTown;
  if (!inTown) for (const m of game.monsters.active) if (m.alive) game.enemyList.push(m);
  if (!inTown && game.boss.alive && game.boss.engaged) game.enemyList.push(game.boss);
  let near = 0;
  for (const m of game.enemyList) if (Math.hypot(m.x - game.player.x, m.z - game.player.z) < 14) near++;
  const { boss } = game;
  game.audio.setIntensity(!game.player.alive || inTown ? 0 : boss.alive && boss.engaged ? (boss.phase === 2 ? 1 : 0.4) : near / 8);
  game.input.aim(rig.camera);
  game.hovered = findHovered();
  handleGlobalKeys();
  game.player.update(dt);
  if (!game.zones.inTown) {
    for (const b of game.bots) b.update(dt);
    game.monsters.update(dt);
    game.boss.update(dt);
  }
  game.combat.update();
  game.projectiles.update(dt);
  if (!game.zones.inTown) game.drops.update(dt);
}

let last = performance.now();
function frame(now) {
  const real = Math.min(0.05, (now - last) / 1000); // tab ẩn trả về dt khổng lồ
  last = now;
  const dt = game.running ? real * game.combat.timeScale(real) : 0;
  if (game.running) update(dt);
  if (game.zones.inTown) game.town.update(game.running ? dt : real);
  const visualTime = game.running ? game.time : now / 1000;
  focus.set(game.player.x, 0, game.player.z);
  game.zones.current.level.update(real, now / 1000, focus);
  game.lighting.update(real, now / 1000, focus);
  game.effects.update(dt, visualTime);
  game.decals.update(visualTime);
  game.debris.update(dt);
  game.particles.setPixelScale(canvas.height); // PostFX đổi độ phân giải lúc chạy
  game.particles.update(visualTime);
  rig.update(real, focus.x, focus.z);
  game.postfx.setHealth(game.player.hp / game.player.maxHp);
  game.postfx.render(real);
  game.ui.update(real);
  if (game.running) game.input.endFrame();
  requestAnimationFrame(frame);
}

if (import.meta.env.DEV) window.__game = game;
// ?zone=dungeon: kịch bản kiểm thử vào thẳng hầm.
const firstZone = new URLSearchParams(location.search).get('zone') === 'dungeon' ? 'dungeon' : 'town';
game.zones.enter(firstZone);
game.ui.showStart(() => {
  game.audio.unlock();
  game.audio.setMusic(game.zones.inTown ? 'town' : 'explore');
  game.input.reset();
  game.running = true;
  game.onZone();
});
requestAnimationFrame(frame);
