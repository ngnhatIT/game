import { growth } from './shared.js';

const WARRIORS = { id: 'warriors', name: 'Lính Xương', cost: 12, cooldown: 1, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };
const AMPLIFY = { id: 'amplify', name: 'Nguyền Khuếch Đại', cost: 16, cooldown: 4, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };
const MAGES = { id: 'mages', name: 'Pháp Sư Xương', cost: 16, cooldown: 1, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };
const DECREPIFY = { id: 'decrepify', name: 'Nguyền Suy Kiệt', cost: 16, cooldown: 6, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };
const GOLEM = { id: 'golem', name: 'Golem Xương', cost: 40, cooldown: 20, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };
const ARMY = { id: 'army', name: 'Đạo Quân Tử Thần', cost: 55, cooldown: 40, nums: (r) => ({ k: growth(r) }), desc: () => '', cast: () => 'Chưa học được chiêu này' };

export const SUMMON_SKILLS = [WARRIORS, AMPLIFY, MAGES, DECREPIFY, GOLEM, ARMY];
