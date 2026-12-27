// Biểu tượng của cây kỹ năng, khóa là id trong rpg/tree.js. Bốn chiêu cũ nằm ở icons.js.
// Không dùng id, gradient hay filter trong SVG: một trang có nhiều bản của cùng biểu tượng.
const svg = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
const BONE = '#ddd0b1', DARK = '#120d0a';

// Sọ rộng 24, cao 28, tâm ở (x, y).
const skull = (x, y, s = 1, fill = BONE, eye = DARK) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M-12-2C-12-10-6-14 0-14S12-10 12-2C12 3 9 4 8 7L7 14H-7L-8 7C-9 4-12 3-12-2Z" fill="${fill}" stroke="${DARK}" stroke-width="1.5"/>
  <ellipse cx="-5" cy="-1" rx="3.6" ry="4" fill="${eye}"/><ellipse cx="5" cy="-1" rx="3.6" ry="4" fill="${eye}"/>
  <path d="M0 3-2 7H2Z" fill="${DARK}"/><path d="M-3.5 14V10M0 14V10M3.5 14V10" stroke="${DARK}" stroke-width="1.5"/></g>`;

// Xương ống dọc, rộng 18, cao 48, tâm ở (x, y).
const bone = (x, y, turn = 0, s = 1, fill = BONE) => `<path transform="translate(${x} ${y}) rotate(${turn}) scale(${s})" d="M-3.5-13C-9-11-12-19-6-20-7-26 0-26 0-21 0-26 7-26 6-20 12-19 9-11 3.5-13V13C9 11 12 19 6 20 7 26 0 26 0 21 0 26-7 26-6 20-12 19-9 11-3.5 13Z" fill="${fill}" stroke="${DARK}" stroke-width="1.5"/>`;

const sword = (turn) => `<g transform="rotate(${turn} 32 32)"><path d="M28 44V4L32-4 36 4V44Z" fill="#8d8674" stroke="${DARK}" stroke-width="1.5"/><path d="M32 0V44" stroke="${BONE}" stroke-width="2"/><path d="M23 46H41" stroke="#b9a27a" stroke-width="4" stroke-linecap="round"/><path d="M32 48V60" stroke="#6b5139" stroke-width="5" stroke-linecap="round"/></g>`;

// Chủ chốt: vành vàng bốn mũi bao quanh một hình.
const key = (body, glow) => svg(`<path d="M32 0 38 9H26ZM32 64 38 55H26ZM0 32 9 26V38ZM64 32 55 26V38Z" fill="#f3c26b"/><circle cx="32" cy="32" r="25" fill="${glow}" stroke="${DARK}" stroke-width="6"/><circle cx="32" cy="32" r="25" fill="none" stroke="#dcb75a" stroke-width="3"/>${body}`);

export const SKILL_ICONS = {
  // Hài Cốt
  spear: svg(`<path d="M4 38 18 24M12 58 6 60M26 60 40 46" stroke="#54707a" stroke-width="3" stroke-linecap="round"/>
    <g transform="rotate(45 32 32)"><path d="M29 24H35L34 65 32 71 30 65Z" fill="#9c9078" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M32-8 43 16 37 15 41 27 32 23 23 27 27 15 21 16Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/><path d="M32-2V22" stroke="#6d6350" stroke-width="2"/><path d="M27 34H37M27 40H37" stroke="#a32419" stroke-width="3"/></g>`),
  prison: svg(`<ellipse cx="32" cy="48" rx="27" ry="11" fill="#4d0f0b" stroke="#a32419" stroke-width="2"/>
    <path d="M17 42C15 26 20 13 28 7 25 19 24 30 25 41ZM47 42C49 26 44 13 36 7 39 19 40 30 39 41Z" fill="#8d8069" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M4 50C1 30 8 13 22 3 14 19 12 34 14 53ZM60 50C63 30 56 13 42 3 50 19 52 34 50 53ZM27 60C26 42 28 26 32 13 36 26 38 42 37 60Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/>`),
  spirit: svg(`<path d="M3 60C5 44 11 40 15 30 20 13 33 4 45 6 58 8 63 20 59 31 55 43 43 47 34 46 27 46 25 52 28 58 20 57 18 52 19 47 13 49 9 54 3 60Z" fill="#54707a" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M12 48C17 42 18 36 22 28 27 16 37 10 46 12 54 14 57 22 54 30 50 39 40 41 32 40 24 40 19 43 12 48Z" fill="#7fa3ab"/>${skull(42, 26, 1.05, '#e9dcbb', '#3a4448')}`),
  bonestorm: svg(`<path d="M5 13C5 3 59 3 59 13 58 26 45 34 41 44L34 62 27 50C24 36 7 28 5 13Z" fill="#3a4448" stroke="${DARK}" stroke-width="1.5"/>
    <ellipse cx="32" cy="12" rx="25" ry="6" fill="${DARK}" stroke="#7fa3ab" stroke-width="3"/>
    <path d="M11 24C21 33 43 33 52 24M18 35C26 42 38 42 45 35M25 46C30 50 35 50 40 46" fill="none" stroke="#7fa3ab" stroke-width="3" stroke-linecap="round"/>
    ${bone(21, 25, 65, 0.62)}${bone(44, 36, -50, 0.62)}${bone(14, 49, -35, 0.5)}`),
  dragon: svg(`<path d="M2 22C12 6 26 4 34 10L26 16 31 22 21 22 23 31 13 28 12 38Z" fill="#54707a" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M6 60C18 60 22 50 24 40 27 27 38 20 48 25L62 38 60 45 46 44 38 45C34 50 30 62 14 63Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M36 25C36 14 44 8 56 3 51 13 49 19 48 26ZM30 31C24 24 24 16 30 9 32 17 35 21 39 25Z" fill="#b9a27a" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M43 45 58 53 44 53 36 47Z" fill="#9c9078" stroke="${DARK}" stroke-width="1.5"/><path d="M48 44 49 48 51 44M54 44 55 48 57 45" fill="${BONE}" stroke="${DARK}"/>
    <path d="M41 33 50 35 44 38Z" fill="#2ff0a4" stroke="${DARK}" stroke-width="1.5"/><path d="M29 38 35 41M25 46 32 49M20 53 26 57" stroke="#6d6350" stroke-width="2.5" stroke-linecap="round"/>`),

  // Huyết Thi
  burst: svg(`<path d="M32 2 38 17 53 7 48 22 63 26 50 35 60 50 44 46 41 62 31 50 18 61 18 46 2 46 13 34 2 22 17 21 14 6 27 16Z" fill="#8f1d16" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M32 14 37 24 47 21 43 31 51 38 41 40 38 50 31 43 22 48 23 38 14 33 23 29 21 19 29 24Z" fill="#d9682a"/>
    ${bone(12, 13, -45, 0.45)}${bone(52, 13, 45, 0.45)}${bone(11, 53, 45, 0.45)}${bone(53, 54, -45, 0.45)}${skull(32, 32, 0.8)}`),
  tendrils: svg(`<ellipse cx="32" cy="55" rx="28" ry="7" fill="#4d0f0b"/>
    <g fill="none" stroke-linecap="round"><path d="M32 54C24 42 42 34 33 22 28 14 36 5 43 10 47 14 42 19 39 16M18 54C20 42 6 38 9 26 11 17 22 18 21 25 20 29 15 28 16 25M46 54C43 44 58 41 55 30 53 22 43 25 45 31 47 34 51 32 49 30" stroke="${DARK}" stroke-width="10"/>
    <path d="M32 54C24 42 42 34 33 22 28 14 36 5 43 10 47 14 42 19 39 16M18 54C20 42 6 38 9 26 11 17 22 18 21 25 20 29 15 28 16 25M46 54C43 44 58 41 55 30 53 22 43 25 45 31 47 34 51 32 49 30" stroke="#a32419" stroke-width="6"/></g>
    <path d="M30 47 24 45M36 37 42 37M33 27 27 27M15 44 9 46M12 33 6 34M50 44 56 46" stroke="${BONE}" stroke-width="2.5" stroke-linecap="round"/>`),
  mist: svg(`<path d="M14 46C2 46 1 31 12 30 9 17 23 11 29 18 34 7 52 10 50 24 62 23 65 40 53 44 50 50 40 50 36 46 30 52 19 52 14 46Z" fill="#8f1d16" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M18 41C10 40 11 33 18 33 17 23 27 20 31 26 36 17 46 20 44 29 53 30 53 38 46 39Z" fill="#c4402c"/>
    <ellipse cx="25" cy="33" rx="4" ry="5" fill="${DARK}"/><ellipse cx="38" cy="33" rx="4" ry="5" fill="${DARK}"/>
    <path d="M5 54H36M44 54H58M16 60H48" stroke="#a32419" stroke-width="3" stroke-linecap="round"/>`),
  wave: svg(`<path d="M2 60C4 30 16 7 38 5 53 4 62 15 60 27 58 35 48 36 46 29 45 25 48 23 50 24 48 16 38 16 34 24 29 36 40 48 62 50V60Z" fill="#8f1610" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M8 57C10 34 19 14 36 11 25 19 21 40 38 57Z" fill="#d1432f"/><path d="M14 52C15 38 19 26 26 19" fill="none" stroke="#f0b8a0" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M40 57C46 53 52 58 60 55" fill="none" stroke="#d1432f" stroke-width="3" stroke-linecap="round"/><circle cx="53" cy="42" r="2.5" fill="#d1432f"/><circle cx="44" cy="40" r="2" fill="#d1432f"/>`),
  demon: svg(`<path d="M30 40C22 26 12 20 1 8 0 24 2 36 6 48L11 41 15 52 21 44 26 54ZM34 40C42 26 52 20 63 8 64 24 62 36 58 48L53 41 49 52 43 44 38 54Z" fill="#8f1610" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M22 26C15 20 14 10 19 2 21 11 26 14 30 18ZM42 26C49 20 50 10 45 2 43 11 38 14 34 18Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M19 28C19 17 45 17 45 28L43 43 36 58H28L21 43Z" fill="#c4281c" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M22 29 30 34 23 37ZM42 29 34 34 41 37Z" fill="#ffd27a" stroke="${DARK}"/><path d="M25 45H39L36 53H28Z" fill="${DARK}"/><path d="M26 45 28 50 30 45ZM34 45 36 50 38 45Z" fill="${BONE}"/>`),

  // Triệu Hồi
  warriors: svg(`${sword(45)}${sword(-45)}<g transform="translate(5 6) scale(.84)">${skull(32, 33, 1.2)}<path d="M16 30C15 15 23 9 32 9S49 15 48 30L42 25H36L32 31 28 25H22Z" fill="#6b5139" stroke="${DARK}" stroke-width="1.5"/><path d="M32 9V28" stroke="#b9a27a" stroke-width="3"/></g>`),
  amplify: svg(`<circle cx="32" cy="32" r="24" fill="#4d0f0b" stroke="#a32419" stroke-width="3"/>
    ${[45, 135, 225, 315].map((a) => `<path transform="rotate(${a} 32 32)" d="M25 0H39L32 17Z" fill="#d1432f" stroke="${DARK}" stroke-width="1.5"/>`).join('')}
    ${skull(32, 33, 1.1, BONE, '#d1432f')}<path d="M34 18 30 23 35 26 32 30" fill="none" stroke="${DARK}" stroke-width="2"/>`),
  mages: svg(`<path d="M53 20V61" stroke="#6b5139" stroke-width="4" stroke-linecap="round"/><path d="M46 17C46 25 60 25 60 17" fill="none" stroke="${BONE}" stroke-width="3" stroke-linecap="round"/><circle cx="53" cy="11" r="7" fill="#7fa3ab" stroke="${DARK}" stroke-width="1.5"/><circle cx="51" cy="9" r="2.5" fill="#c9e2e2"/>
    <path d="M25 3C39 9 43 22 42 35L48 60H3L9 35C8 22 13 9 25 3Z" fill="#6d4a8c" stroke="${DARK}" stroke-width="1.5"/><path d="M25 13C35 18 37 27 36 38L26 48 15 38C14 27 16 18 25 13Z" fill="${DARK}"/>${skull(25.5, 32, 0.8, BONE, '#7fa3ab')}`),
  decrepify: svg(`<path d="M15 8H49C49 22 38 26 36 32 38 38 49 42 49 56H15C15 42 26 38 28 32 26 26 15 22 15 8Z" fill="#2a2622" stroke="#6a5a7a" stroke-width="2.5"/>
    <path d="M21 17H43C41 23 35 26 32 31 29 26 23 23 21 17ZM19 54C21 46 28 45 32 40 36 45 43 46 45 54Z" fill="#6d4a8c"/><path d="M32 30V44" stroke="#c9e2e2" stroke-width="2.5"/>
    <path d="M11 7H53M11 57H53" stroke="${DARK}" stroke-width="9" stroke-linecap="round"/><path d="M11 7H53M11 57H53" stroke="${BONE}" stroke-width="6" stroke-linecap="round"/><path d="M44 21 39 27 43 30" fill="none" stroke="${BONE}" stroke-width="2"/>`),
  golem: svg(`<path d="M22 40H42L46 61H35L32 52 29 61H18Z" fill="#8d8069" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M12 14C20 8 44 8 52 14L45 43H19Z" fill="#9c9078" stroke="${DARK}" stroke-width="1.5"/><path d="M32 22V41M23 26C27 24 30 25 32 28 34 25 37 24 41 26M24 34C27 32 30 33 32 36 34 33 37 32 40 34" fill="none" stroke="${DARK}" stroke-width="2.5"/>
    <path d="M16 10C5 9 1 18 3 27L2 38C1 50 17 50 16 39L15 28C21 23 22 14 16 10ZM48 10C59 9 63 18 61 27L62 38C63 50 47 50 48 39L49 28C43 23 42 14 48 10Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M6 45V39M11 46V39M53 46V39M58 45V39" stroke="${DARK}" stroke-width="2"/>${skull(32, 12, 0.68, BONE, '#d1432f')}`),
  throne: svg(`<path d="M20 34 9 9 19 21 22 1 28 19 32-4 36 19 42 1 45 21 55 9 44 34Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/><path d="M32 0V22M22 6 26 24M42 6 38 24" stroke="#8d8069" stroke-width="2"/>
    <path d="M17 32H47L50 47H14Z" fill="#8d8069" stroke="${DARK}" stroke-width="1.5"/><path d="M10 35C10 29 19 29 19 35V60H11ZM54 35C54 29 45 29 45 35V60H53Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M18 46H46V53H18Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/>${skull(32, 33, 0.78, BONE, '#2ff0a4')}`),
  sickle: svg(`<path d="M52 60C62 44 60 24 46 13" fill="none" stroke="#7a0c12" stroke-width="4" stroke-linecap="round" stroke-dasharray="9 6"/><path d="M12 62 34 22" stroke="${DARK}" stroke-width="8" stroke-linecap="round"/><path d="M12 62 34 22" stroke="${BONE}" stroke-width="5" stroke-linecap="round"/>
    <path d="M40 24C30 14 15 13 1 25 9 4 34-3 44 14Z" fill="#c4281e" stroke="${DARK}" stroke-width="1.5"/><path d="M39 21C29 11 15 12 4 21" fill="none" stroke="#f0b8a0" stroke-width="2"/>
    <path d="M13 27C16 32 17 34 17 36A4 4 0 0 1 9 36C9 34 10 32 13 27Z" fill="#d1432f" stroke="${DARK}"/>`),
  swap: svg(`<path d="M7 27C12 6 38 0 52 14L58 8 59 28 40 25 46 19C35 10 19 14 15 28Z" fill="#2fb98a" stroke="${DARK}" stroke-width="1.5"/><path d="M57 37C52 58 26 64 12 50L6 56 5 36 24 39 18 45C29 54 45 50 49 36Z" fill="#7fa3ab" stroke="${DARK}" stroke-width="1.5"/>${skull(32, 32, 0.95, BONE, '#2ff0a4')}`),
  army: svg(`<path d="M8 6V40M56 6V40M32 2V30" stroke="#6b5139" stroke-width="3"/><path d="M8 1 12 11H4ZM56 1 60 11H52Z" fill="#8d8674" stroke="${DARK}"/><path d="M33 3H50L45 9 50 15H33Z" fill="#a32419" stroke="${DARK}" stroke-width="1.5"/>
    ${skull(20, 29, 0.68, '#8d8069')}${skull(44, 29, 0.68, '#8d8069')}${skull(12, 45, 0.82, '#b9a27a')}${skull(52, 45, 0.82, '#b9a27a')}${skull(32, 46, 1.1)}`),
  gate: svg(`<ellipse cx="32" cy="56" rx="29" ry="7" fill="#12382c" stroke="#2ff0a4" stroke-width="1.5"/><path d="M15 56V30C15 14 49 14 49 30V56Z" fill="#0b1f1a"/>
    <path d="M32 22C43 24 45 38 36 43 29 46 24 39 29 35 33 33 36 37 33 39" fill="none" stroke="#2ff0a4" stroke-width="3" stroke-linecap="round"/>
    <path d="M24 56C23 50 25 47 28 47L27 41 30 46 32 40 33 46 37 42 36 48C39 50 38 54 38 56Z" fill="#7fa3ab" stroke="${DARK}"/>
    <path d="M7 60C1 38 4 14 26 7L28 14C15 20 13 38 17 60ZM57 60C63 38 60 14 38 7L36 14C49 20 51 38 47 60Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M5 32-1 27M7 20 2 13M59 32 65 27M57 20 62 13" stroke="#b9a27a" stroke-width="3.5" stroke-linecap="round"/>${skull(32, 11, 0.72)}`),

  // Nội tại: một ký hiệu trần
  bone_edge: svg(`<g transform="rotate(45 32 32)"><path d="M25 42V6L32-7 39 6V42Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/><path d="M32-6 38.5 6V42H32Z" fill="#8d8674"/><path d="M32 46V64" stroke="#6b5139" stroke-width="6" stroke-linecap="round"/><path d="M20 45H44" stroke="#b9a27a" stroke-width="6" stroke-linecap="round"/></g>`),
  bone_skin: svg(`<path d="M32 5 54 12V31C54 45 44 54 32 60 20 54 10 45 10 31V12Z" fill="#4b453b" stroke="${BONE}" stroke-width="3"/><path d="M32 14V50M32 18C22 15 17 20 19 27M32 18C42 15 47 20 45 27M32 28C24 25 19 29 21 36M32 28C40 25 45 29 43 36M32 38C27 36 23 38 25 44M32 38C37 36 41 38 39 44" fill="none" stroke="${BONE}" stroke-width="3.5" stroke-linecap="round"/>`),
  bone_break: svg(`${[-45, 135].map((a) => `<path transform="rotate(${a} 32 32)" d="M28 29V5C22 7 18-1 25-3 25-9 32-9 32-4 32-9 39-9 39-3 46-1 42 7 36 5V23L33 29 31 23Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/>`).join('')}<path d="M40 24 50 14M46 32 57 29M24 40 14 50M18 32 7 35" stroke="#d1432f" stroke-width="3.5" stroke-linecap="round"/>`),
  bone_focus: svg(`<path d="M32 2C40 13 42 17 42 22A10 10 0 0 1 22 22C22 17 25 13 32 2Z" fill="#7fa3ab"/><path d="M32 14C36 19 37 21 37 24A5 5 0 0 1 27 24C27 21 28 19 32 14Z" fill="#c9e2e2"/><path d="M32 28V36" stroke="${DARK}" stroke-width="2.5"/><path d="M22 35H42V55H22Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/><path d="M27 35V45M37 35V41" stroke="#8d8069" stroke-width="3" stroke-linecap="round"/><path d="M14 57H50" stroke="#8d8069" stroke-width="6" stroke-linecap="round"/>`),
  blood_vital: svg(`<path d="M32 58C12 44 5 33 5 22 5 7 25 4 32 18 39 4 59 7 59 22 59 33 52 44 32 58Z" fill="#a32419" stroke="${DARK}" stroke-width="1.5"/><path d="M13 25C12 18 16 14 21 14" fill="none" stroke="#f0b8a0" stroke-width="3.5" stroke-linecap="round"/>`),
  blood_thirst: svg(`<path d="M5 12C20 5 44 5 59 12L54 20H10Z" fill="#8f1d16" stroke="${DARK}" stroke-width="1.5"/><path d="M11 18H27C27 30 23 38 18 44 13 38 11 28 11 18ZM37 18H53C53 28 51 38 46 44 41 38 37 30 37 18Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/><path d="M18 45C22 51 23 53 23 55A5 5 0 0 1 13 55C13 53 14 51 18 45Z" fill="#d1432f"/>`),
  blood_scent: svg(`<path d="M16 44C6 34 24 28 15 14M32 42C22 30 42 22 32 6M48 44C38 34 56 28 47 14" fill="none" stroke="#c4402c" stroke-width="5" stroke-linecap="round"/>${bone(32, 53, 90, 0.9)}`),
  blood_rage: svg(`<path d="M20 4C22 26 17 44 5 58 27 46 32 24 20 4ZM38 4C40 26 35 44 23 60 45 48 50 24 38 4ZM56 6C58 26 53 44 42 58 62 46 66 24 56 6Z" fill="#d1432f" stroke="${DARK}" stroke-width="1.5"/>`),
  minion_might: svg(`<path d="M32 6V60" stroke="${DARK}" stroke-width="8" stroke-linecap="round"/><path d="M32 6V60" stroke="#6b5139" stroke-width="5" stroke-linecap="round"/><path d="M29 12C20 12 13 8 9 3 3 16 3 30 9 42 13 36 20 32 29 32ZM35 12C44 12 51 8 55 3 61 16 61 30 55 42 51 36 44 32 35 32Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/>`),
  minion_vigor: svg(`${bone(32, 32, 0, 1.15)}<path d="M32 20V44" stroke="#d1432f" stroke-width="4" stroke-linecap="round"/><path d="M52 8V22M45 15H59" stroke="#d1432f" stroke-width="5" stroke-linecap="round"/>`),
  curse_deep: svg(`<path d="M32 33C30 28 38 26 40 33 41 42 27 45 23 35 19 22 35 14 45 23 57 35 46 54 30 53 11 52 5 31 15 18" fill="none" stroke="#6d4a8c" stroke-width="6" stroke-linecap="round"/><path d="M8 22 17 6 25 21Z" fill="#6d4a8c"/>`),
  grave_call: svg(`<path d="M14 54V25C14 -1 50 -1 50 25V54Z" fill="#8d8069" stroke="${DARK}" stroke-width="1.5"/><path d="M32 15V42M23 24H41" stroke="${DARK}" stroke-width="5"/><path d="M6 57H58" stroke="#6b5139" stroke-width="6" stroke-linecap="round"/>`),

  // Chủ chốt
  bone_key: key(`${bone(32, 32, 45, 0.88)}${bone(32, 32, -45, 0.88)}<path d="M32 18 42 32 32 46 22 32Z" fill="#7fa3ab" stroke="${DARK}" stroke-width="2"/><path d="M32 22V42L25 32Z" fill="#c9e2e2"/>`, '#3a4448'),
  blood_key: key(`<path d="M16 21H48C48 33 42 38 35 39V46H42V51H22V46H29V39C22 38 16 33 16 21Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/><ellipse cx="32" cy="21" rx="16" ry="5" fill="#d1432f" stroke="${DARK}" stroke-width="1.5"/><path d="M41 22V31" stroke="#d1432f" stroke-width="4" stroke-linecap="round"/>`, '#4d0f0b'),
  summon_key: key(`${skull(32, 38, 1.1, BONE, '#6d4a8c')}<path d="M17 28 14 11 24 18 32 7 40 18 50 11 47 28C38 24 26 24 17 28Z" fill="#dcb75a" stroke="${DARK}" stroke-width="1.5"/><circle cx="32" cy="20" r="3" fill="#a32419"/>`, '#6d4a8c'),
};
