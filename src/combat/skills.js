import { BONE_SKILLS } from './skills/bone.js';
import { BLOOD_SKILLS } from './skills/blood.js';
import { SUMMON_SKILLS } from './skills/summon.js';

// {id, name, cost, cooldown, nums(rank), desc(nums), cast(g, p, aim), onSlay?(g, p, m), onHurt?(g, p, m)}. cast trả về chuỗi nghĩa là không tung được, kèm lý do.
export const SKILLS = [...BONE_SKILLS, ...BLOOD_SKILLS, ...SUMMON_SKILLS];
