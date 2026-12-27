import { BONE_SKILLS } from './skills/bone.js';
import { BLOOD_SKILLS } from './skills/blood.js';
import { SUMMON_SKILLS } from './skills/summon.js';
import { SKILLS as BARBARIAN } from '../classes/barbarian/skills.js';
import { SKILLS as SORCERESS } from '../classes/sorceress/skills.js';
import { SKILLS as PALADIN } from '../classes/paladin/skills.js';
import { SKILLS as AMAZON } from '../classes/amazon/skills.js';

// {id, name, cost, cooldown, nums(rank), desc(nums), cast(g, p, aim), haste?(tree) hệ số hồi chiêu, onSlay?(g, p, m), onHurt?(g, p, m), onStrike?(g, p, m), tick?(g, p, dt)}. cast trả về chuỗi nghĩa là không tung được, kèm lý do.
export const SKILLS_OF = { necromancer: [...BONE_SKILLS, ...BLOOD_SKILLS, ...SUMMON_SKILLS], barbarian: BARBARIAN, sorceress: SORCERESS, paladin: PALADIN, amazon: AMAZON };
export const SKILLS = Object.values(SKILLS_OF).flat();
