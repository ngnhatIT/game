import { SorceressFx } from './classes/sorceress/fx.js';
import * as THREE from 'three';
import './ui/style.css';
import './ui/tree.css';
import './ui/map.css';
import './ui/worldMap.css';
import './ui/endgame.css';
import './ui/select.css';
import { makeRng } from './core/rng.js';
import { Input } from './core/input.js';
import { CLASSES, hero } from './classes/index.js';
import { restore, SaveSlot } from './core/save.js';
import { loadGround } from './world/textures.js';
import { Zones } from './world/zones.js';
import { REGIONS } from './world/regions.js';
import { Lighting } from './world/lighting.js';
import { CameraRig } from './fx/cameraRig.js';
import { PostFX } from './fx/postfx.js';
import { Particles } from './fx/particles.js';
import { Effects } from './fx/effects.js';
import { Decals } from './fx/decals.js';
import { Debris } from './fx/debris.js';
import { Weather } from './fx/weather.js';
import { FootShadows } from './fx/footShadows.js';
import { GuideTrail } from './fx/guideTrail.js';
import { Combat } from './combat/combat.js';
import { Projectiles } from './combat/projectiles.js';
import { Corpses } from './combat/corpses.js';
import { BoneFx } from './fx/boneFx.js';
import { BloodFx } from './fx/bloodFx.js';
import { BarFx } from './classes/barbarian/fx.js';
import { HolyFx } from './classes/paladin/fx.js';
import { HuntFx } from './classes/amazon/fx.js';
import { Minions } from './entities/minions.js';
import { Player } from './entities/player.js';
import { Monsters } from './entities/monsters.js';
import { Boss, activeBoss } from './entities/boss.js';
import { Bosses } from './entities/worldBoss.js';
import { createBots } from './entities/bots.js';
import { loadModels } from './entities/skinnedRig.js';
import { loadProps } from './world/propModels.js';
import { Shop } from './town/shop.js';
import { Town } from './town/town.js';
import { Wild } from './town/wild.js';
import { Quests } from './rpg/quests.js';
import { Wayside } from './rpg/wayside.js';
import { Patrol, WildEvents } from './rpg/events.js';
import { Den } from './rpg/den.js';
import { heed } from './world/omens.js';
import { landmarkSite } from './world/wildProps.js';
import { hallMark } from './world/themes/halls.js';
import { Wardens } from './rpg/wardens.js';
import { Waypoints } from './rpg/waypoints.js';
import { NODES } from './rpg/tree.js';
import { MATERIALS } from './rpg/materials.js';
import { craft } from './rpg/sets.js';
import { LOOK_NAMES, Rift } from './rpg/rift.js';
import { renewDungeon } from './rpg/renew.js';
import { Feats } from './rpg/feats.js';
import { BloodMoon } from './rpg/bloodMoon.js';
import { INTRO, Story } from './rpg/story.js';
import { BERTH } from './rpg/story2.js';
import { Debt } from './rpg/debt.js';
import { Nail } from './rpg/nail.js';
import { Guide, herd, nextStop, stopText } from './rpg/guide.js';
import { handOver } from './rpg/gifts.js';
import { Scenes } from './rpg/scenes.js';
import { Deeds } from './rpg/deeds.js';
import { BloodAltar } from './town/bloodAltar.js';
import { gearActions } from './rpg/gearActions.js';
import { Familiar } from './entities/familiar.js';
import { xpOf } from './rpg/level.js';
import { itemPower } from './loot/items.js';
import { AudioEngine } from './audio/audio.js';
import { loadItemArt } from './ui/itemArt.js';
import { UI, lobby } from './ui/ui.js';
import { seenOf } from './ui/worldMap.js';
import { chooseHero, createVeil } from './ui/select.js';
import { Settings, calm } from './ui/settings.js';

const canvas = document.getElementById('game'), veil = createVeil();
veil.raise('Hầm Mộ Malgrath', 'Đang nhóm lửa');
try {
  await Promise.all([loadModels(), loadProps(), loadItemArt(), loadGround()]);
} catch (error) {
  const box = document.createElement('p');
  box.className = 'load-error';
  box.textContent = 'Không tải được model nhân vật. Hãy kiểm tra kết nối rồi tải lại trang.';
  document.body.append(box);
  throw error;
}
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });

// ?seed=123 để chơi lại đúng một hầm ngục.
const params = new URLSearchParams(location.search), chance = () => Math.floor(Math.random() * 1e9);
// Địa chỉ có seed hoặc zone là để thử: không đọc cũng không ghi đè tiến trình thật.
const storage = () => { try { return params.has('seed') || params.has('zone') ? null : localStorage; } catch { return null; } };
const browserStore = () => { try { return localStorage; } catch { return null; } };
// Lớp phải chốt trước khi dựng bất cứ thứ gì: rig, sách chiêu, cây kỹ năng và đồ rơi đều đọc từ đó. ?hero=<id> để thử.
const LAST = 'ham-mo-hero', wanted = params.get('hero') ?? storage()?.getItem(LAST);
if (Object.hasOwn(CLASSES, wanted)) hero.id = wanted;
const audio = new AudioEngine(), settings = new Settings(browserStore());
// Địa chỉ thử vào thẳng màn mở đầu cũ; còn lại thì chọn nhân vật bên lửa trại.
const direct = ['seed', 'zone', 'hero'].some((k) => params.has(k)), lost = history.state === 'hong';
if (!direct) {
  hero.id = await chooseHero({ renderer, storage: storage(), last: hero.id, lost: lost ? hero.id : null, lobby: lobby({ audio, settings }), veil });
  try { storage()?.setItem(LAST, hero.id); } catch { /* không nhớ được thì lần sau chọn lại */ }
}
const slot = new SaveSlot(storage(), hero.id), saved = slot.data;
const seed = saved?.seed ?? (Number(params.get('seed')) || chance());
const scene = new THREE.Scene();
const rig = new CameraRig(innerWidth / innerHeight);
const focus = new THREE.Vector3();
const hoverPoint = { x: 0, z: 0 };

const game = {
  scene,
  time: saved?.time ?? 0,
  running: false,
  paused: false,
  hovered: null,
  rng: makeRng(saved ? chance() : seed + 1),
  dungeon: null, // bản đồ của vùng đang đứng, do Zones đặt
  camera: rig.camera,
  audio,
  enemies: () => game.enemyList,
  enemyList: [],
  actShown: saved?.actShown,
  marked: saved?.marked, // dáng thành đã mở ra cho người chơi xem, xem town/streets.js
  been: new Set(saved?.been), // vùng đã từng đặt chân tới, cho hải đồ
  settings,
};
game.controlMode = game.settings.mode;
// Combat gọi game.camera.shake(); UI cần camera Three.js để chiếu tọa độ.
game.camera.shake = (amount) => rig.shake(amount * game.settings.shake);

game.zones = new Zones(game, seed, saved ?? {});
const { depth } = game.zones;
game.lighting = new Lighting(scene, game.dungeon);
game.particles = new Particles(scene);
game.effects = new Effects(scene, game.particles);
game.boneFx = new BoneFx(scene, game.particles);
game.bloodFx = new BloodFx(scene, game.particles);
if (hero.id === 'barbarian') game.barFx = new BarFx(game);
if (hero.id === 'sorceress') game.sorFx = new SorceressFx(game, scene);
if (hero.id === 'paladin') game.holyFx = new HolyFx(game, scene);
game.huntFx = new HuntFx(scene, game.particles);
game.decals = new Decals(scene);
game.debris = new Debris(scene);
game.postfx = new PostFX(renderer, scene, rig.camera);
game.weather = new Weather(scene, game.postfx);
game.footShadows = new FootShadows(scene);
game.guideTrail = new GuideTrail(scene);
game.combat = new Combat(game);
// Nhớ ai đánh đòn cuối để màn chết nói được; ghi trước vì die() chạy ngay bên trong.
game.combat.hurtHero = (h, raw, source) => {
  if (h === game.player) game.lastFoe = source;
  return Combat.prototype.hurtHero.call(game.combat, h, raw, source);
};
game.projectiles = new Projectiles(game);
game.corpses = new Corpses(game);
game.player = new Player(game);
game.minions = new Minions(game);
game.familiar = new Familiar(game);
const { dungeon, wild } = game.zones;
game.zones.arm({ dungeon: new Monsters(game, undefined, { depth }), wild: new Monsters(game, undefined, { map: wild.map, depth, respawn: 15, apart: 26 }) });
Object.assign(game, { monsters: dungeon.monsters, drops: dungeon.drops });
game.boss = new Boss(game, undefined, game.zones.record('crypt3').map, depth); // tầng 1, 2 không có boss
game.bosses = new Bosses(game);
Object.defineProperty(game, 'activeBoss', { get: () => activeBoss(game) });
game.bots = createBots(game);
game.heroes = [game.player, ...game.bots];
game.town = new Town(game);
game.shop = new Shop(game.rng);
game.shop.restock(depth);
game.rift = new Rift(game);
game.feats = new Feats(game);
game.waypoints = new Waypoints(game);
game.den = new Den(game);
game.wardens = new Wardens(game);
for (const r of [dungeon, wild]) r.site = new Wild(game, r);
// Lối đi của vùng đang đứng: [{kind, name, to, x, z}], phần tử đầu là lối về.
Object.defineProperty(game, 'gates', { get: () => game.zones.current.site?.gates ?? [] });
game.quests = new Quests(game.rng, wild.monsters.rooms, depth);
game.events = new WildEvents(game);
game.moon = new BloodMoon(game, new BloodAltar(game));
game.story = new Story(game);
game.guide = new Guide(game);
game.patrol = new Patrol(game, wild.map);
game.scenes = new Scenes(game);
game.deeds = new Deeds(game);
game.nail = new Nail(game);
game.debt = new Debt(game);
game.wayside = new Wayside(game);
game.look = (x, z, then) => (calm() || threatened() ? then() : rig.visit(x, z, then)); // ngắm một chỗ rồi về với nhân vật
game.free = params.has('zone'); // vào thẳng một vùng để thử thì cổng khóa cũng mở
// Săn trong vùng vừa lên cảnh: con mồi của việc đang dở phải được đặt lại vì bầy quái đã xếp mới.
const placePrey = () => {
  const { wild: r } = game.zones;
  for (const q of game.quests.active) if (q.kind === 'hunt' && !q.done && q.camp.region === r.id) r.monsters.hunt(q);
};
// Một vùng khác vừa thế chỗ trong ô cảnh.
game.onMount = (r) => {
  r.site = new Wild(game, r);
  if (!r.map.wild || r.id === 'rift') return;
  game.patrol.reset(r.map);
  game.quests.chart(r.monsters.rooms);
  placePrey();
};
// Vật tương tác được ở vùng đang đứng.
game.interactAt = (x, z, range) => (game.zones.inTown ? game.town : game.zones.current.site).interactAt(x, z, range);
Object.defineProperty(game, 'nearest', { get: () => game.interactAt(game.player.x, game.player.z) });

// Hàng chỉ thay khi sang hầm mới; thay mỗi lần về thành thì bấm T thành cách đổi hàng miễn phí.
const newDungeon = () => {
  const { zones, quests } = game;
  zones.newDungeon();
  game.shop.restock(zones.depth);
  quests.restock(zones.depth);
  // Hoang dã mạnh lên theo hầm; con mồi của việc săn đang dở phải được đặt lại.
  game.events.clear();
  game.patrol.reset();
  if (zones.records.den) zones.records.den.map.cleared = false;
  zones.wild.monsters.load(zones.wild.map, zones.depth);
  placePrey();
};
if (saved) {
  try {
    restore(game, saved);
    if (!saved.been) game.been = seenOf(game).add('wild'); // bản lưu có trước hải đồ
    placePrey();
    if (saved.won) newDungeon(); // boss đã hạ mà chưa kịp sang vòng
  } catch (error) {
    // Bản lưu đọc được nhưng không dùng được: cất đi rồi mở ván mới, không để game kẹt mãi.
    console.error(error);
    slot.setAside();
    history.replaceState('hong', ''); // còn lại sau khi tải lại, để màn mở đầu nói rõ chuyện gì đã xảy ra
    if (!slot.off) location.reload(); // không cất được thì tải lại chỉ lặp mãi
    throw error;
  }
}
const gainMats = (mats) => {
  for (const id in mats) game.ui.gained(`+${mats[id]} ${MATERIALS[id].name}`, MATERIALS[id].color);
};
const advanced = (q) => {
  if (q?.news) { // khúc ngoặt giữa chừng: kể ngay, kẻ mới phải săn mà ở vùng này thì thả ra luôn
    game.scenes.say(q.title, q.news);
    delete q.news;
    if (!q.done) game.audio.play('reveal');
    if (!q.done && q.camp.region === game.zones.wild.id) game.zones.wild.monsters.hunt(q);
  }
  if (!q?.done) return;
  game.audio.play('reveal');
  game.ui.toast(`${q.title}: xong, về gặp ${game.ui.quests.giver(q)}`, '#ffd98a');
};
game.onKill = (m) => {
  const { player, quests } = game;
  if (m.room && !m.barren) player.earn(xpOf(m) * game.rift.xp); // quái boss gọi ra không cho kinh nghiệm
  player.slew(m);
  const look = m.boss && player.wardrobe.slew(m);
  if (look) player.unveil([look]);
  if (player.sets.grave >= 3) game.combat.corpseBurst(m);
  if (player.sets.legion >= 4) game.minions.conscript(m);
  game.events.kill(m);
  game.moon.kill(m);
  game.den.kill(m);
  game.wardens.kill(m);
  game.scenes.kill(m);
  game.deeds.kill(m);
  game.rift.kill(m);
  game.feats.kill(m);
  for (const relic of quests.relics(m)) game.drops.spawn(m.x, m.z, 0, null, relic);
  quests.kill(m).forEach(advanced);
};
game.onRelic = (id) => (id === 'moon' ? game.moon.gather() : String(id).startsWith('deed:') ? game.deeds.collect(id) : advanced(game.quests.collect(id)));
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
  ...gearActions(game, (result) => traded(result)),
  // Hạ boss xong: về thành, hầm sau là hầm mới; đồ và vàng giữ nguyên.
  restart() {
    if (trip) return;
    game.zones.enter('town');
    game.actions.renew();
  },
  townPortal() {
    const p = game.player;
    if (game.zones.inTown || !p.alive) return;
    if (game.activeBoss && !game.rift.inside) return p.deny('Không thể mở cổng khi đang đánh boss');
    if (p.act || game.rift.holds()) return;
    game.audio.play('portal');
    p.perform('cast', 0.9, 0.1, () => game.zones.enter('town'), 'nova');
  },
  // Trước khi xuống hầm: có mở hầm mới hay không do rpg/renew.js quyết.
  renew() {
    renewDungeon(game, newDungeon);
  },
  // Bước vào cổng ở thành.
  enterDungeon() {
    const { zones } = game;
    game.actions.renew();
    game.actions.travel(zones.dungeon.id, 'back');
  },
  // Vùng chưa có cảnh thì phải dựng, mất vài trăm mili giây: tắt màn hình trước rồi mới dựng.
  travel(id, arrive) {
    if (trip || game.rift.holds()) return;
    game.audio.play('portal');
    if (game.zones.mounted(id)) return game.zones.enter(id, arrive);
    trip = { id, arrive, at: performance.now() + FADE, done: false };
    game.ui.fade(true);
  },
  interact(target) {
    const { actions } = game;
    if (game.zones.settling && (target.to || target.kind === 'portal' || target.kind === 'exit')) return;
    if (game.scenes.bars(target) || game.deeds.bars(target)) return;
    if (target.kind === 'portal') actions.enterDungeon();
    else if (target.kind === 'exit') actions.travel(game.zones.outside, 'back');
    else if (target.to) actions.travel(target.to, target.arrive ?? 'gate');
    else if (target.use) target.use();
    else if (target.kind === 'chest') game.events.open();
    else if (!game.ui.tale.talk(target.id)) game.ui.shop.open(target.id);
  },
  tree: {
    respecCost: () => 40 * game.player.level,
    add(id) {
      const p = game.player, r = p.tree.add(id);
      if (!r.ok) return r;
      if (id.endsWith('_sac')) game.minions.dismiss({ warriors: 'skeleton', mages: 'skelmage', golem: 'golem' }[NODES[id].of]);
      p.refreshStats();
      return r;
    },
    assign: (slot, id) => ({ ok: game.player.tree.assign(slot, id) }),
    respec() {
      const p = game.player, cost = game.actions.tree.respecCost();
      if (!game.zones.inTown) return { ok: false, reason: 'Chỉ tẩy điểm được trong thành' };
      if (p.gold < cost) return { ok: false, reason: `Còn thiếu ${cost - p.gold} vàng` };
      if (!Object.keys(p.cls.branches).some((b) => p.tree.spent(b))) return { ok: false, reason: 'Chưa cộng điểm nào để tẩy' };
      p.gold -= cost;
      p.tree.respec();
      game.combat.clear(); // tuyệt kỹ đang dở không được sống lâu hơn điểm đã học
      p.refreshStats();
      p.energy = Math.min(p.energy, p.maxEnergy);
      game.minions.clear();
      return { ok: true };
    },
  },
  craft: (id) => traded(craft(game.rng, game.player, id, itemPower(game.zones.depth))),
  quest: {
    accept(npc, i) {
      const r = game.quests.accept(npc, i);
      if (r.ok && !game.guide.on && !game.story.chapter) game.guide.id = r.quest.id; // truyện còn dở thì V vẫn đi theo truyện
      if (r.ok && r.quest.kind === 'hunt' && r.quest.camp?.region === game.zones.wild.id) game.zones.wild.monsters.hunt(r.quest);
      return r;
    },
    abandon(id) {
      const r = game.quests.abandon(id);
      if (r.ok) game.zones.wild.monsters.dismiss((m) => m.alive && m.quest === id);
      return r;
    },
    claim(id) {
      const r = traded(game.quests.claim(game.player, id));
      if (!r.ok) return r;
      gainMats(r.quest.reward.mats);
      game.player.earn(r.xp);
      game.feats.bump('deeds');
      game.ui.questDone(r.quest);
      return r;
    },
  },
  shop: {
    buy: (npc, i) => traded(game.shop.buy(game.player, npc, i)),
    upgrade: (slot) => traded(game.shop.upgrade(game.player, slot)),
    gamble: (slot) => traded(game.shop.gamble(game.player, slot, game.zones.depth)),
    potion: () => traded(game.shop.buyPotion(game.player)),
    energyPotion: () => traded(game.shop.buyEnergyPotion(game.player)),
  },
};
game.applySettings = () => {
  const { master, music, sfx, quality } = game.settings;
  game.audio.setVolume({ master, music, sfx });
  if (game.postfx.quality !== quality) game.postfx.setQuality?.(quality);
};
game.applySettings();
game.ui = new UI(game);
// Hộp thoại nào cũng gỡ khung thoại đang mở; phải tháo đúng cách trước, nếu không game dừng mãi. Nhóm Tạm Dừng thì chừa: nó tự giữ game dừng, và không mở được khi đang đọc.
game.ui.modal = (cls, ...rest) => { if (!cls.startsWith('pause')) game.ui.tale.drop(); return UI.prototype.modal.call(game.ui, cls, ...rest); };
const threatened = () => game.enemyList.some((m) => m.alive && Math.hypot(m.x - game.player.x, m.z - game.player.z) < 16);
game.onZone = () => {
  rig.tour = null;
  game.rift.moved();
  game.bosses.settle(game.zones.current);
  game.wardens.settle(game.zones.current);
  game.weather.set(game.zones.look);
  game.postfx.setRegion(game.zones.look, !game.running);
  game.ui.zoneChanged();
  game.audio.setRegion(game.zones.look.replace('rift:', ''));
  if (!game.running) return;
  if (game.zones.inTown) game.town.chime();
  const { id } = game.zones, { name } = REGIONS[id], sub = (id === 'ferry' && BERTH[game.story.fate]) || REGIONS[id].sub, { run } = game.rift, first = !game.been.has(id);
  game.been.add(id);
  if (run) game.ui.banner(`KHE NỨT BẬC ${run.tier}`, `${LOOK_NAMES[run.look]}. ${game.rift.mod.bad}.`);
  else if (id === 'rift') return; // nghĩa địa của chương Món Nợ tự có biển riêng
  else if (first) {
    // Vật mốc cao thì nhìn quá ra sau lưng cho ngọn khỏi bị cắt; vật mốc hầm tựa vách thì đứng từ trong phòng nhìn vào.
    const { map } = game.zones.current, far = landmarkSite(map), wall = hallMark(map), sign = () => game.ui.arrival(id, sub);
    game.ui.bannerNode?.remove(); // biển của vùng vừa rời
    if (calm() || threatened() || !(far || wall)) sign();
    else if (far) rig.visit(far.x - 2.4, far.z - 2.4, sign);
    else rig.visit(wall.x + wall.nx * 3 + 0.8, wall.z + wall.nz * 3 + 0.8, sign);
  }
  else game.ui.banner(name, game.zones.name === 'dungeon' ? `Vòng ${game.zones.depth}` : '', true);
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
  if (pressed.has('KeyK')) game.ui.tree.toggle();
  if (pressed.has('KeyJ')) game.ui.quests.toggle();
  if (pressed.has('KeyP')) game.ui.paragon.toggle();
  if (pressed.has('KeyB')) game.ui.featBook.toggle();
  if (pressed.has('KeyU')) game.ui.wardrobe.toggle();
  if (pressed.has('KeyH')) game.ui.storyBook.toggle();
  if (pressed.has('KeyT')) game.actions.townPortal();
  if (pressed.has('KeyV')) game.guide.toggle();
  if (pressed.has('KeyM')) game.ui.minimap.toggle();
  if (pressed.has('KeyO')) game.ui.waypoints.toggle();
  if (pressed.has('KeyN')) game.ui.toast(game.audio.toggleMute() ? 'Đã tắt tiếng' : 'Đã bật tiếng', '#c9a86a');
  if (pressed.has('Tab')) {
    game.controlMode = game.controlMode === 'click' ? 'wasd' : 'click';
    game.player.dest = game.player.target = null;
    game.settings.set('mode', game.controlMode);
    game.ui.modeChanged(game.controlMode);
    game.ui.toast(game.controlMode === 'wasd' ? 'Đi bằng W A S D, tung chiêu bằng 1 2 3 4' : 'Đi bằng chuột, tung chiêu bằng Q W E R', '#c9a86a');
  }
  if (wheel) rig.zoom(wheel);
}

let choreAt = 0; // vài việc lặt vặt chỉ cần nhịp một giây
function update(dt) {
  game.time += dt;
  game.enemyList.length = 0;
  const inTown = game.zones.inTown;
  if (!inTown) for (const m of game.monsters.active) if (m.alive) game.enemyList.push(m);
  game.bosses.foes(game.enemyList);
  let near = 0;
  for (const m of game.enemyList) if (Math.hypot(m.x - game.player.x, m.z - game.player.z) < 14) near++;
  const boss = game.activeBoss, foe = game.events.current?.foe;
  game.audio.setIntensity(!game.player.alive || inTown ? 0 : boss ? (boss.phase > 1 ? 1 : 0.4) : foe?.alive ? 1 : near / 8);
  game.input.aim(rig.camera);
  game.hovered = findHovered();
  handleGlobalKeys();
  game.player.update(dt);
  game.guide.update(dt);
  game.familiar.update(dt);
  if (game.zones.name === 'dungeon') {
    for (const b of game.bots) b.update(dt);
    game.monsters.update(dt);
  } else if (!inTown) {
    if (game.zones.inWild) {
      if (boss) game.events.clear(); // đấu boss vùng thì không chuyện gì khác chen vào
      else {
        game.events.update(dt);
        game.patrol.update(dt);
      }
    }
    game.monsters.update(dt);
  }
  game.bosses.update(dt);
  if (!inTown) {
    game.rift.update(dt);
    game.minions.update(dt);
    game.wardens.update(dt);
  }
  game.moon.update(dt);
  game.scenes.update(dt);
  game.deeds.update(dt);
  game.debt.update(dt);
  game.story.update(dt);
  game.wayside.update(dt);
  game.feats.update(dt);
  game.combat.update();
  game.corpses.update();
  game.projectiles.update(dt);
  if (!game.zones.inTown) game.drops.update(dt);
  if (game.time < choreAt) return;
  choreAt = game.time + 1;
  herd(game);
  handOver(game);
}

const FADE = 180;
let trip = null; // chuyến sang vùng phải dựng cảnh
// Tối hẳn thì dựng, cảnh mới lên hình một khung rồi mới sáng lại.
function stepTrip(now) {
  if (trip.done) {
    trip = null;
    game.input.reset(); // bấm dồn lúc màn tối dồn lại tới giờ mới tới, không được thành lệnh ở vùng mới
    game.ui.fade(false);
  } else if (now >= trip.at) {
    game.zones.enter(trip.id, trip.arrive);
    trip.done = true;
  }
}

const SAVE_EVERY = 5000;
let savedAt = 0;
function save() {
  savedAt = performance.now();
  if (!game.running) return;
  const trouble = slot.write(game);
  if (trouble) game.ui.toast(trouble, '#ff8a6a');
}
addEventListener('pagehide', save);
/** Lưu rồi về màn chọn nhân vật; false nếu không lưu được mà chưa `force`. */
game.leave = (force) => {
  save();
  if (!force && slot.off && storage()) return false;
  location.assign(location.pathname);
  return true;
};

// Màn mở đầu: camera trôi chậm quanh nhân vật, lệch để người đứng bên phải hàng nút.
function drift(t) {
  const s = calm() ? 0 : 1, right = -3.2 + s * 1.4 * Math.sin(t * 0.11), up = s * 1.1 * Math.sin(t * 0.073);
  focus.x += right - up;
  focus.z -= right + up;
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); // xin khung kế trước: một khung lỗi không được làm game đứng hẳn
  const real = Math.max(0, Math.min(0.05, (now - last) / 1000)); // tab ẩn trả về dt khổng lồ; khung đầu có thể mang giờ trước lúc nạp xong, số âm làm camera rung dữ dội
  last = now;
  if (trip) stepTrip(now);
  const live = game.running && !game.paused && !trip, dt = live ? real * game.combat.timeScale(real) : 0;
  if (live) update(dt);
  if (live && now - savedAt > SAVE_EVERY) save();
  (game.zones.inTown ? game.town : game.zones.current.site).update(game.running ? dt : real);
  const visualTime = game.running ? game.time : now / 1000;
  focus.set(game.player.x, 0, game.player.z);
  if (!game.running) drift(now / 1000);
  else if (rig.tour && !trip && (game.paused || game.input.pressed.size || game.input.mouse.clicked || threatened())) rig.leave(); // bấm gì cũng bỏ qua; phím còn giữ từ lúc bước vào cổng thì không tính
  rig.scout(trip ? 0 : real, focus); // màn còn tối thì đứng chờ ở vật mốc
  game.zones.current.level.update(real, now / 1000, focus);
  game.lighting.update(real, now / 1000, focus);
  heed(game, real);
  game.weather.update(real, focus);
  game.footShadows.update(game);
  game.guideTrail.update(dt, game);
  game.effects.update(dt, visualTime);
  game.boneFx.update(dt, visualTime);
  game.bloodFx.update(dt, visualTime);
  game.holyFx?.update(dt, visualTime);
  game.huntFx.update(dt, visualTime);
  game.decals.update(visualTime);
  game.debris.update(dt);
  game.particles.setPixelScale(canvas.height); // PostFX đổi độ phân giải lúc chạy
  game.particles.update(visualTime);
  rig.shot = game.ui.tale.shot;
  rig.update(real, focus.x, focus.z, game.activeBoss ? 1.28 : 1);
  game.zones.current.level.cull(rig.camera);
  game.postfx.setHealth(game.player.hp / game.player.maxHp);
  // Mỗi khung vẽ nhiều nhất một chân dung: hai bảng mượn cùng một góc khung hình.
  if (game.ui.inventory.isOpen) game.ui.inventory.portrait.draw(renderer, real);
  else if (game.ui.wardrobe.isOpen) game.ui.wardrobe.portrait.draw(renderer, real);
  game.postfx.render(real);
  game.zones.flush();
  game.ui.update(game.paused ? 0 : real);
  if (game.running) game.input.endFrame();
}

if (import.meta.env.DEV) window.__game = game;
// ?zone=<id vùng>: kịch bản kiểm thử vào thẳng vùng đó; 'dungeon' là tên cũ của tầng 1.
const firstZone = params.get('zone')?.replace('dungeon', 'crypt1');
game.zones.enter(firstZone in REGIONS ? firstZone : 'town');
game.postfx.warm();
const enter = () => {
  game.audio.unlock();
  game.audio.setMusic(game.zones.inTown ? 'town' : 'explore');
  const begin = () => {
    game.input.reset();
    game.running = true;
    game.onZone();
    if (saved) game.combat.after(3.2, () => { // sau tấm tên thành: đang dở việc gì, đi lối nào
      const { brief, job } = game.guide, stop = brief && nextStop(game, job);
      if (stop) game.ui.feat('tale', `Đang dở: ${brief[0]}`, [brief[1], stopText(game, stop)].filter(Boolean).join('. '));
    });
  };
  if (saved || !storage()) begin(); // địa chỉ thử (?seed, ?zone) vào thẳng
  else game.ui.tale.play(INTRO, begin, 'intro');
};
if (direct) {
  game.ui.showStart(enter, saved && { level: game.player.level, depth: game.zones.depth }, () => {
    slot.clear();
    location.reload();
  }, slot.broken || lost);
} else {
  game.ui.hints.welcome(saved && { level: game.player.level });
  enter();
}
history.replaceState(null, '');
requestAnimationFrame(frame);
requestAnimationFrame(() => requestAnimationFrame(veil.lift)); // khung đầu của game đã lên hình
