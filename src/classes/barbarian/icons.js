// Biểu tượng của lớp, cùng khuôn 64x64 với ui/skillIcons.js: không id, gradient hay filter.
const svg = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
const BONE = '#ddd0b1', DARK = '#120d0a', IRON = '#6f6a66', EDGE = '#d8d2c4', WOOD = '#6b4526', GOLD = '#dcb75a', FIRE = '#e2663a', HOT = '#ffc46a', BLOOD = '#a32419', EARTH = '#5a4a3a';
const L = `stroke="${DARK}" stroke-width="1.5" stroke-linejoin="round"`;
const at = (x, y, turn, s, body) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${s})">${body}</g>`;

// Rìu hai lưỡi đứng, cao 64, tâm ở giữa cán.
const axe = (x, y, turn = 0, s = 1, iron = IRON, edge = EDGE) => at(x, y, turn, s, `<path d="M-2.5-30H2.5V32L0 36-2.5 32Z" fill="${WOOD}" ${L}/>
  <path d="M3-26 12-32C24-26 25-8 13-1L3-8ZM-3-26-12-32C-24-26-25-8-13-1L-3-8Z" fill="${iron}" ${L}/><path d="M12-32C24-26 25-8 13-1 18-10 18-23 12-32ZM-12-32C-24-26-25-8-13-1-18-10-18-23-12-32Z" fill="${edge}" ${L}/>
  <path d="M-5-23H5V-11H-5Z" fill="${GOLD}" ${L}/>`);
// Rìu một lưỡi nhỏ để ném.
const hatchet = (x, y, turn, s = 1) => at(x, y, turn, s, `<path d="M-2-18H2V22H-2Z" fill="${WOOD}" ${L}/><path d="M2-17 11-22C19-14 19-5 11 1L2-6Z" fill="${IRON}" ${L}/><path d="M11-22C19-14 19-5 11 1 14-7 14-14 11-22Z" fill="${EDGE}" ${L}/>`);
const skull = (x, y, s = 1, fill = BONE, eye = DARK) => at(x, y, 0, s, `<path d="M-12-2C-12-10-6-14 0-14S12-10 12-2C12 3 9 4 8 7L7 14H-7L-8 7C-9 4-12 3-12-2Z" fill="${fill}" ${L}/>
  <ellipse cx="-5" cy="-1" rx="3.6" ry="4" fill="${eye}"/><ellipse cx="5" cy="-1" rx="3.6" ry="4" fill="${eye}"/><path d="M0 3-2 7H2Z" fill="${DARK}"/><path d="M-3.5 14V10M0 14V10M3.5 14V10" ${L}/>`);
// Mặt người man rợ nhìn nghiêng sang phải, miệng há; dùng cho các tiếng thét.
const shouter = (x, y, s, skin = '#b98560') => at(x, y, 0, s, `<path d="M-16 24C-18 12-20 0-15-10-9-22 6-23 12-14L13-6 18 2 13 4 14 7 5 9 4 15 13 16 11 24C6 30-8 32-16 24Z" fill="${skin}" ${L}/>
  <path d="M-19 28C-24 8-22-16-6-22 4-25 12-20 13-14 4-14 0-10-1-4L-6 0-4 8-8 14C-4 20 4 22 11 20 10 28 4 34-4 34-12 36-18 34-19 28Z" fill="#6b2f16" ${L}/><path d="M5-5 11-7 11-3Z" fill="${DARK}"/>`);
const waves = (x, y, color, n = 3) => Array.from({ length: n }, (_, i) => `<path d="M${x + i * 8} ${y - 7 - i * 6}C${x + 6 + i * 9} ${y - 3} ${x + 6 + i * 9} ${y + 5} ${x + i * 8} ${y + 9 + i * 6}" fill="none" stroke="${color}" stroke-width="${4.5 - i * 0.6}" stroke-linecap="round"/>`).join('');
const spikes = (fill = EARTH) => `<path d="M2 60 8 40 13 48 19 28 26 46 32 20 39 46 46 30 51 48 57 41 62 60Z" fill="${fill}" ${L}/>`;
const key = (body, glow) => svg(`<path d="M32 0 38 9H26ZM32 64 38 55H26ZM0 32 9 26V38ZM64 32 55 26V38Z" fill="#f3c26b"/><circle cx="32" cy="32" r="25" fill="${glow}" stroke="${DARK}" stroke-width="6"/><circle cx="32" cy="32" r="25" fill="none" stroke="${GOLD}" stroke-width="3"/>${body}`);

export const ICONS = {
  // Cuồng Chiến
  bar_bash: svg(`<path d="M4 56C10 24 30 6 58 6 40 14 26 28 20 58Z" fill="${FIRE}" ${L}/><path d="M12 56C18 32 32 16 50 10 36 20 26 34 21 57Z" fill="${HOT}"/>${axe(36, 34, 38, 0.85)}
    <path d="M6 60H34M40 58 46 52M48 62 58 58" stroke="${EARTH}" stroke-width="4" stroke-linecap="round"/>`),
  bar_frenzy: svg(`<path d="M4 20C20 6 44 6 60 20 44 14 20 14 4 20ZM4 48C20 62 44 62 60 48 44 54 20 54 4 48Z" fill="${FIRE}" ${L}/>${hatchet(22, 36, -42, 1.15)}${at(42, 36, 0, 1, `<g transform="scale(-1 1)">${hatchet(0, 0, -42, 1.15)}</g>`)}
    <path d="M32 24 35 31 42 32 36 37 38 45 32 40 26 45 28 37 22 32 29 31Z" fill="${HOT}" ${L}/>`),
  bar_leap: svg(`<path d="M4 46C6 18 24 4 44 10" fill="none" stroke="${FIRE}" stroke-width="5" stroke-linecap="round" stroke-dasharray="9 6"/>${axe(42, 28, 150, 0.78)}
    <path d="M12 58 20 50 26 54 32 46 40 53 47 47 52 53 60 50 56 60Z" fill="${EARTH}" ${L}/><path d="M22 60 30 54 36 58 44 53 50 60Z" fill="${HOT}"/>`),
  bar_whirl: svg(`<path d="M32 5C52 5 61 20 58 34 55 20 44 13 32 15 20 17 13 27 15 38 6 24 14 5 32 5Z" fill="${FIRE}" ${L}/><path d="M32 59C12 59 3 44 6 30 9 44 20 51 32 49 44 47 51 37 49 26 58 40 50 59 32 59Z" fill="${FIRE}" ${L}/>
    <path d="M32 9C46 9 54 18 56 27 50 16 40 12 32 13ZM32 55C18 55 10 46 8 37 14 48 24 52 32 51Z" fill="${HOT}"/>${axe(32, 32, 45, 0.72)}`),
  bar_berserk: svg(`<path d="M32 2 39 14 52 8 50 22 63 26 53 36 60 49 45 48 42 62 32 52 22 62 19 48 4 49 11 36 1 26 14 22 12 8 25 14Z" fill="${BLOOD}" ${L}/>${skull(32, 33, 1.35, BONE, '#ff3a1a')}
    <path d="M38 8 30 24 35 30 28 44" fill="none" stroke="${DARK}" stroke-width="3" stroke-linejoin="round"/><path d="M50 6 42 18 38 14 48 4Z" fill="${EDGE}" ${L}/>`),
  bar_rage: svg(`<path d="M32 0C38 10 50 12 54 26 60 44 48 62 32 62S4 44 10 26C12 18 18 20 20 10 26 14 28 8 32 0Z" fill="${FIRE}" ${L}/><path d="M32 14C36 22 46 26 46 40 46 52 40 58 32 58S18 52 18 40C18 30 28 26 32 14Z" fill="${HOT}"/>
    <path d="M12 24C4 18 4 8 10 3 10 12 16 16 22 20ZM52 24C60 18 60 8 54 3 54 12 48 16 42 20Z" fill="${BONE}" ${L}/><path d="M18 34C18 22 46 22 46 34L43 47 36 57H28L21 47Z" fill="#3a1208" ${L}/><path d="M21 33 30 38 23 42ZM43 33 34 38 41 42Z" fill="#ffe08a"/><path d="M25 48H39L36 54H28Z" fill="#ffb04a"/>`),

  // Binh Khí
  bar_throw: svg(`<path d="M3 40 20 32M3 54 22 48M8 24 20 20" stroke="${GOLD}" stroke-width="3.5" stroke-linecap="round"/>${hatchet(36, 22, 55, 1.1)}${hatchet(38, 46, 95, 1.1)}`),
  bar_stomp: svg(`<ellipse cx="32" cy="52" rx="30" ry="9" fill="${EARTH}" ${L}/><path d="M32 52 6 48M32 52 58 48M32 52 20 60M32 52 46 60M32 52 14 43" stroke="${FIRE}" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M22 3H42V28C42 34 52 36 56 42V50H20V34Z" fill="#7a5234" ${L}/><path d="M20 44H56V50H20Z" fill="${IRON}" ${L}/><path d="M21 12H42M21 20H42" stroke="${GOLD}" stroke-width="3"/><path d="M2 38 8 42M4 28 11 34M60 30 56 35" stroke="${BONE}" stroke-width="3" stroke-linecap="round"/>`),
  bar_hook: svg(`<g fill="none"><path d="M4 60 36 28" stroke="${DARK}" stroke-width="10" stroke-dasharray="9 2.5"/><path d="M4 60 36 28" stroke="${IRON}" stroke-width="6.5" stroke-dasharray="9 2.5"/><path d="M4 60 36 28" stroke="${EDGE}" stroke-width="1.8" stroke-dasharray="9 2.5"/></g>
    <path d="M34 34 28 28C32 22 34 12 30 3 44 8 48 16 44 24 52 20 60 24 61 38 54 32 44 32 34 34Z" fill="${IRON}" ${L}/><path d="M34 8C40 13 42 19 40 26 46 23 53 26 57 32" fill="none" stroke="${EDGE}" stroke-width="2.5" stroke-linecap="round"/><path d="M30 3 26 12M61 38 52 42" stroke="${BLOOD}" stroke-width="3" stroke-linecap="round"/>`),
  bar_fissure: svg(`<path d="M2 60 12 34 24 30 20 14 34 24 46 4 48 24 62 20 52 42 60 60Z" fill="${EARTH}" ${L}/><path d="M26 62 30 48 24 42 33 30 29 22 40 10 37 24 42 32 36 42 41 50 37 62Z" fill="${FIRE}" ${L}/><path d="M30 60 33 49 29 43 36 31 34 24 37 18 35 26 39 33 33 42 37 50 35 60Z" fill="${HOT}"/>`),
  bar_quake: svg(`${spikes()}<path d="M12 60 16 48 20 52 26 40 32 52 37 38 43 52 48 46 52 60Z" fill="${FIRE}"/><path d="M4 22 12 12 20 22 28 12 36 22 44 12 52 22 60 12" fill="none" stroke="${DARK}" stroke-width="8" stroke-linejoin="round"/><path d="M4 22 12 12 20 22 28 12 36 22 44 12 52 22 60 12" fill="none" stroke="${GOLD}" stroke-width="4" stroke-linejoin="round"/>`),
  bar_titan: svg(`<path d="M20 0H44L38 40H26Z" fill="${FIRE}"/><path d="M26 0H38L35 36H29Z" fill="${HOT}"/>${axe(32, 26, 180, 0.98, '#55504e', '#f0e6cf')}<path d="M2 58 14 46 20 52 28 46 36 52 44 46 50 52 62 46 58 62H6Z" fill="${EARTH}" ${L}/><path d="M14 60 24 54 32 59 40 53 50 60Z" fill="${FIRE}"/>`),

  // Tiếng Thét
  bar_howl: svg(`${shouter(20, 32, 0.95)}${waves(38, 34, GOLD)}`),
  bar_orders: svg(`<path d="M14 4H19V62H14Z" fill="${WOOD}" ${L}/><path d="M19 8C32 2 42 14 60 8L52 24 60 40C44 46 34 34 19 40Z" fill="${BLOOD}" ${L}/><path d="M19 12C32 7 42 18 55 13M19 36C32 31 44 41 55 37" fill="none" stroke="${GOLD}" stroke-width="2.5"/>${skull(36, 24, 0.75)}<path d="M16 0 22 7H11Z" fill="${GOLD}" ${L}/>`),
  bar_find: svg(`<path d="M8 60C2 48 8 34 20 30L16 22H42L38 30C52 34 58 48 52 60Z" fill="#7a5234" ${L}/><path d="M17 30H41" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/><path d="M14 54C12 46 16 40 22 37" fill="none" stroke="#a87a50" stroke-width="3" stroke-linecap="round"/>
    ${skull(32, 14, 0.85)}<circle cx="50" cy="18" r="6" fill="${GOLD}" ${L}/><circle cx="56" cy="30" r="5" fill="${GOLD}" ${L}/><circle cx="10" cy="20" r="5" fill="${GOLD}" ${L}/><path d="M50 15V21M56 28V32" stroke="#8a6420" stroke-width="2"/>`),
  bar_brace: svg(`<path d="M8 10 32 2 56 10C58 36 48 52 32 62 16 52 6 36 8 10Z" fill="#8a5a24" ${L}/><path d="M13 14 32 7 51 14C52 34 44 47 32 56 20 47 12 34 13 14Z" fill="#d8923a" ${L}/><path d="M22 20C27 17 37 17 42 20V32C42 40 37 44 32 47 27 44 22 40 22 32Z" fill="#f0bd6a" ${L}/>
    <path d="M24 27 30 30 24 33ZM40 27 34 30 40 33Z" fill="${DARK}"/><path d="M27 38H37M29 41H35" stroke="${DARK}" stroke-width="2"/><path d="M4 26 14 30M60 24 50 29M8 48 17 42" stroke="${EDGE}" stroke-width="3" stroke-linecap="round"/>`),
  bar_warcry: svg(`<path d="M30 32 62 4V60Z" fill="${FIRE}" ${L}/><path d="M32 32 62 14V50Z" fill="${HOT}"/><path d="M38 32 62 25V39Z" fill="#fff0c8"/>${shouter(18, 32, 0.95)}`),
  bar_ancients: svg(`<path d="M32 0 42 12 60 14 56 34 62 60H2L8 34 4 14 22 12Z" fill="#1c4468" ${L}/>${at(14, 36, 0, 0.62, `<path d="M-14 38C-16 16-14-14 0-16S16 16 14 38Z" fill="#3f7eb0" ${L}/><path d="M-8 0-2 3-8 6ZM8 0 2 3 8 6Z" fill="#e6f6ff"/>`)}${at(50, 36, 0, 0.62, `<path d="M-14 38C-16 16-14-14 0-16S16 16 14 38Z" fill="#3f7eb0" ${L}/><path d="M-8 0-2 3-8 6ZM8 0 2 3 8 6Z" fill="#e6f6ff"/>`)}
    <path d="M16 62C14 40 18 18 32 16S50 40 48 62Z" fill="#6fb6e8" ${L}/><path d="M22 24C14 20 14 10 19 6 20 14 25 16 28 19ZM42 24C50 20 50 10 45 6 44 14 39 16 36 19Z" fill="#d6eeff" ${L}/><path d="M23 32 30 36 23 40ZM41 32 34 36 41 40Z" fill="#ffffff"/><path d="M25 46H39L36 58H28Z" fill="#d6eeff" ${L}/>`),

  // Nội tại
  bar_edge: svg(`${at(30, 34, 40, 1.25, `<path d="M-6-22 6-26C20-16 20 8 4 18L-6 10Z" fill="${IRON}" ${L}/><path d="M6-26C20-16 20 8 4 18 12 6 12-14 6-26Z" fill="${EDGE}" ${L}/>`)}<path d="M46 40C52 48 54 51 54 55A7 7 0 0 1 40 55C40 51 42 48 46 40Z" fill="${BLOOD}" ${L}/>`),
  bar_hunt: svg(`<path d="M32 60C18 60 14 50 20 42 24 36 40 36 44 42 50 50 46 60 32 60Z" fill="${FIRE}" ${L}/><ellipse cx="13" cy="34" rx="6" ry="9" transform="rotate(-24 13 34)" fill="${FIRE}" ${L}/><ellipse cx="51" cy="34" rx="6" ry="9" transform="rotate(24 51 34)" fill="${FIRE}" ${L}/><ellipse cx="25" cy="20" rx="6" ry="10" transform="rotate(-8 25 20)" fill="${FIRE}" ${L}/><ellipse cx="39" cy="20" rx="6" ry="10" transform="rotate(8 39 20)" fill="${FIRE}" ${L}/>
    <path d="M10 22 7 12 15 20ZM22 9 22 1 28 9ZM36 9 42 1 42 9ZM49 20 57 12 54 22Z" fill="${BONE}" ${L}/>`),
  bar_thirst: svg(`<path d="M10 14C2 20 4 34 14 36 18 50 26 52 26 56H20V62H44V56H38C38 52 46 50 50 36 60 34 62 20 54 14Z" fill="${BONE}" ${L}/><path d="M13 14H51C52 32 44 46 32 46S12 32 13 14Z" fill="#b9a27a" ${L}/><ellipse cx="32" cy="14" rx="20" ry="6" fill="${BLOOD}" ${L}/><path d="M44 16C44 26 40 28 42 34" fill="none" stroke="${BLOOD}" stroke-width="5" stroke-linecap="round"/>`),
  bar_wrath: svg(`<path d="M32 58C10 42 4 30 6 20 9 8 24 6 32 18 40 6 55 8 58 20 60 30 54 42 32 58Z" fill="${BLOOD}" ${L}/><path d="M30 18 24 30 34 34 26 50" fill="none" stroke="${DARK}" stroke-width="4" stroke-linejoin="round"/><path d="M44 2 46 12M56 6 52 14M20 2 18 10" stroke="${HOT}" stroke-width="4" stroke-linecap="round"/>`),
  bar_hide: svg(`<path d="M12 6 24 12H40L52 6 50 20 60 30 50 36 54 56 40 50 32 60 24 50 10 56 14 36 4 30 14 20Z" fill="#7a5234" ${L}/><path d="M20 20H44L42 44 32 50 22 44Z" fill="#a87a50" ${L}/><path d="M26 24 30 30M38 26 34 34M28 38 34 42" stroke="${EARTH}" stroke-width="3" stroke-linecap="round"/>`),
  bar_weight: svg(`${skull(32, 40, 1.35)}<path d="M12 26 14 6 24 16 32 2 40 16 50 6 52 26Z" fill="${GOLD}" ${L}/><path d="M52 2 32 42" stroke="${DARK}" stroke-width="6"/><path d="M54 0 34 40" stroke="${EDGE}" stroke-width="3"/>`),
  bar_shock: svg(`<ellipse cx="32" cy="46" rx="29" ry="12" fill="none" stroke="${EARTH}" stroke-width="4"/><ellipse cx="32" cy="46" rx="19" ry="8" fill="none" stroke="${GOLD}" stroke-width="4"/><ellipse cx="32" cy="46" rx="9" ry="4" fill="${HOT}"/><path d="M26 2H38V24H46L32 42 18 24H26Z" fill="${IRON}" ${L}/>`),
  bar_grip: svg(`${at(32, 32, 0, 1, `<path d="M27 0H37V64H27Z" fill="${WOOD}" ${L}/>`)}<path d="M12 22C12 16 20 14 24 16H46C54 16 56 22 52 26 58 28 56 36 51 36 55 40 52 47 47 46 46 52 38 54 34 52H22C12 50 10 38 12 22Z" fill="#b98560" ${L}/><path d="M52 26H34M51 36H34M47 46H34" stroke="${DARK}" stroke-width="2"/><path d="M10 40 24 56" stroke="${IRON}" stroke-width="7"/>`),
  bar_voice: svg(`<path d="M6 12C14 6 24 12 32 14 40 12 50 6 58 12 62 30 52 54 32 60 12 54 2 30 6 12Z" fill="#b98560" ${L}/><path d="M32 16V54M14 26C22 24 26 30 32 30 38 30 42 24 50 26M16 38C24 36 28 42 32 42 36 42 40 36 48 38" fill="none" stroke="#6b3f24" stroke-width="3" stroke-linecap="round"/><path d="M38 6 28 26H36L26 48 48 22H39L46 6Z" fill="${GOLD}" ${L}/>`),
  bar_vital: svg(`<path d="M14 22C2 20 0 8 6 2 8 12 18 12 24 14H40C46 12 56 12 58 2 64 8 62 20 50 22 52 40 44 60 32 60S12 40 14 22Z" fill="${BLOOD}" ${L}/><path d="M22 28 29 32 22 35ZM42 28 35 32 42 35Z" fill="${HOT}"/><path d="M24 46C28 42 36 42 40 46 40 54 24 54 24 46Z" fill="#6d120c" ${L}/><path d="M27 50A5 5 0 0 0 37 50" fill="none" stroke="${GOLD}" stroke-width="3"/>`),
  bar_spoils: svg(`<path d="M6 10C20 24 44 24 58 10" fill="none" stroke="${WOOD}" stroke-width="4"/>${skull(14, 28, 0.7)}${skull(50, 28, 0.7)}${skull(32, 38, 1.05)}<path d="M14 40V52M50 40V52M32 54V62" stroke="${GOLD}" stroke-width="4" stroke-linecap="round"/>`),
  bar_banner: svg(`<path d="M29 2H35V62H29Z" fill="${WOOD}" ${L}/><path d="M10 10H54V44L43 38 32 48 21 38 10 44Z" fill="${GOLD}" ${L}/><path d="M15 15H49V35L42 32 32 41 22 32 15 35Z" fill="${BLOOD}" ${L}/><path d="M32 16 35 24H43L37 28 39 35 32 31 25 35 27 28 21 24H29Z" fill="${HOT}"/>`),

  // Chủ chốt
  bar_fury_key: key(`${axe(32, 32, 40, 0.55)}${axe(32, 32, -40, 0.55)}<path d="M32 18C36 24 41 28 41 35A9 9 0 0 1 23 35C23 28 28 24 32 18Z" fill="${FIRE}" ${L}/><path d="M32 28C34 32 36 33 36 37A4 4 0 0 1 28 37C28 33 30 32 32 28Z" fill="${HOT}"/>`, '#4d120a'),
  bar_arms_key: key(`<path d="M12 46 20 38 26 43 32 35 40 43 46 38 52 46C46 54 18 54 12 46Z" fill="${EARTH}" ${L}/>${axe(33, 29, 172, 0.6)}<path d="M20 48 28 44 32 48 40 44 45 48" fill="none" stroke="${FIRE}" stroke-width="2.5"/>`, '#3a3226'),
  bar_cry_key: key(`${shouter(26, 31, 0.6)}${waves(38, 32, HOT, 2)}`, '#4a3208'),
};
