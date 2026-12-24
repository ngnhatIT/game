import necromancer from './necromancer.js';
import barbarian from './barbarian.js';
import sorceress from './sorceress.js';
import paladin from './paladin.js';
import ghoul from './ghoul.js';
import cultist from './cultist.js';
import knight from './knight.js';
import boss from './boss.js';
import golem from './golem.js';
import skeleton from './skeleton.js';
import skelmage from './skelmage.js';

// {height, scale, glow, blades:{0,3?}, clips?:{state: tên clip}, stride?: nhịp chân, cloth?: các chuỗi vải có dùng}
const ALL = { necromancer, barbarian, sorceress, paladin, ghoul, cultist, knight, boss, skeleton, skelmage, golem };
export const DEFS = Object.fromEntries(Object.entries(ALL).filter(([, def]) => def));
export const CLIP = { idle: 'idle', walk: 'run', attack: 'attack1', cast: 'nova', spin: 'cleave', stun: 'hurt', dead: 'dead', spawn: 'revive' };
