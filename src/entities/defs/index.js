import necromancer from './necromancer.js';
import barbarian from './barbarian.js';
import sorceress from './sorceress.js';
import paladin from './paladin.js';
import amazon from './amazon.js';
import ghoul from './ghoul.js';
import cultist from './cultist.js';
import knight from './knight.js';
import boss from './boss.js';
import matron from './matron.js';
import colossus from './colossus.js';
import abbess from './abbess.js';
import captain from './captain.js';
import ferryman from './ferryman.js';
import golem from './golem.js';
import skeleton from './skeleton.js';
import skelmage from './skelmage.js';
import archer from './archer.js';
import hound from './hound.js';
import brute from './brute.js';
import wraith from './wraith.js';
import revenant from './revenant.js';
import shard from './shard.js';

// {height, scale, glow, blades:{0,3?}, clips?:{state: tên clip}, stride?: nhịp chân, cloth?: các chuỗi vải có dùng, ghost?: mờ đi được, lazy?: chỉ nạp khi cần}
const ALL = { necromancer, barbarian, sorceress, paladin, amazon, ghoul, cultist, knight, boss, matron, colossus, abbess, captain, ferryman, skeleton, skelmage, golem, archer, hound, brute, wraith, revenant, shard };
export const DEFS = Object.fromEntries(Object.entries(ALL).filter(([, def]) => def));
export const CLIP = { idle: 'idle', walk: 'run', attack: 'attack1', cast: 'nova', spin: 'cleave', stun: 'hurt', dead: 'dead', spawn: 'revive' };
