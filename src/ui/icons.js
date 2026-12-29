import { SKILL_ICONS } from './skillIcons.js';
import { ICONS as BARBARIAN } from '../classes/barbarian/icons.js';
import { ICONS as SORCERESS } from '../classes/sorceress/icons.js';
import { ICONS as PALADIN } from '../classes/paladin/icons.js';
import { ICONS as AMAZON } from '../classes/amazon/icons.js';

const svg = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true">${body}</svg>`;
const BONE = '#ddd0b1', DARK = '#120d0a';

const SCYTHE = `<path d="M20 12 47 59" stroke="#0b0806" stroke-width="7" stroke-linecap="round"/>
  <path d="M20 12 47 59" stroke="#6b5139" stroke-width="4" stroke-linecap="round"/>
  <path d="M27 31l7-4M37 48l7-4" stroke="#b9a27a" stroke-width="2"/>
  <path d="M13 13C29 0 55 7 61 37 50 21 37 19 23 23Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/>
  <path d="M17 14C32 6 50 13 59 31 48 17 36 15 21 19Z" fill="#8d8674"/>`;

const spikes = Array.from({ length: 10 }, (_, i) => {
  const long = i % 2 ? 19 : 28;
  return `<g transform="rotate(${i * 36} 32 32)"><path d="M28 24 32 ${32 - long} 36 24Z" fill="${i % 2 ? '#9c9078' : BONE}" stroke="${DARK}"/><path d="M32 ${34 - long}V24" stroke="#6d6350"/></g>`;
}).join('');

// Lọ thủy tinh dùng chung cho hai loại bình, chỉ khác màu nước và ánh.
const flask = (liquid, shine) => svg(`<path d="M25 5h14v6l-2 3v8c10 4 16 12 16 21 0 11-9 17-21 17S11 54 11 43c0-9 6-17 16-21v-8l-2-3Z" fill="#2a2622" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M15 40c8-4 12 3 18 0s10-3 16 0c2 11-6 16-17 16S14 51 15 40Z" fill="${liquid}"/><path d="M15 40c8-4 12 3 18 0s10-3 16 0" fill="none" stroke="${shine}" stroke-width="2"/>
    <path d="M20 34c2-4 5-6 8-7" fill="none" stroke="#e9dcbb" stroke-width="2.5" stroke-linecap="round" opacity=".7"/><circle cx="26" cy="47" r="2" fill="${shine}"/><circle cx="37" cy="50" r="1.5" fill="${shine}"/>
    <path d="M26 3h12v6H26Z" fill="#6b5139" stroke="${DARK}"/><path d="M25 17h14M25 20h14" stroke="#8d8069" stroke-width="2"/>`);

export const ICONS = {
  ...SKILL_ICONS, ...BARBARIAN, ...SORCERESS, ...PALADIN, ...AMAZON,
  cleave: svg(`<path d="M5 34C8 50 21 60 36 59 22 55 13 46 11 32Z" fill="#8f1d16"/><path d="M13 30c2 12 9 20 19 24-7-6-12-13-13-24Z" fill="#c4402c"/>${SCYTHE}`),
  nova: svg(`<circle cx="32" cy="32" r="29" fill="none" stroke="#54707a" stroke-dasharray="7 4"/>${spikes}<circle cx="32" cy="32" r="8" fill="${DARK}" stroke="#7fa3ab" stroke-width="2"/><circle cx="32" cy="32" r="3" fill="#c9e2e2"/>`),
  drain: svg(`<path d="M6 10C22 8 30 16 31 26M58 10C44 10 36 17 34 28M8 30c8-3 14 0 17 6M56 30c-8-3-13 0-16 6" fill="none" stroke="#a32419" stroke-width="3" stroke-linecap="round"/>
    <path d="M32 18C42 33 47 39 47 46A15 15 0 0 1 17 46C17 39 22 33 32 18Z" fill="#8f1610" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M32 27c5 9 9 13 9 19a9 9 0 0 1-9 9c5-5 6-14 0-28Z" fill="#d1432f"/><path d="M23 45c0 5 3 8 6 9" stroke="#f0b8a0" stroke-width="2" fill="none" stroke-linecap="round"/>`),
  meteor: svg(`<path d="M61 3C46 7 35 14 27 24L8 38 26 58 44 42C53 34 58 20 61 3Z" fill="#8a2a10"/><path d="M54 11C43 15 35 21 29 29L16 42 25 52 38 40C47 32 51 22 54 11Z" fill="#d9682a"/><path d="M46 19C39 23 34 28 31 33L22 45 36 37C41 32 44 26 46 19Z" fill="#f3c26b"/>
    <circle cx="21" cy="43" r="16" fill="#241712" stroke="#e07a2c" stroke-width="1.5"/>
    <path d="M10 40c0-9 6-13 12-13s11 5 11 12c0 5-3 6-4 8l-1 7H15l-1-6c-1-2-4-4-4-8Z" fill="#bfae8a"/><ellipse cx="17" cy="41" rx="3.4" ry="4" fill="${DARK}"/><ellipse cx="27" cy="41" rx="3.4" ry="4" fill="${DARK}"/><path d="M22 45l-2 4h4zM18 54v-4M22 54v-4M26 54v-4" stroke="${DARK}"/>`),
  dash: svg(`<path d="M3 22c14-5 22-3 30 2M2 36c12-4 19-3 27 1M6 50c10-3 16-2 22 1" fill="none" stroke="#5d7680" stroke-width="3" stroke-linecap="round"/>
    <path d="M45 6C35 8 32 17 33 26L24 58c8-5 13-5 18-1 4-4 9-4 15 0L56 27C58 15 54 7 45 6Z" fill="#3a4448" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M46 12c-6 1-8 6-8 11 3 6 10 7 14 1 1-6-1-11-6-12Z" fill="${DARK}"/><path d="M42 20l3 1M50 20l-3 1" stroke="#b7d5d8" stroke-width="2" stroke-linecap="round"/>`),
  weapon: svg(`${SCYTHE}<path d="M27 31l7-4M37 48l7-4" stroke="currentColor" stroke-width="2.5"/>`),
  offhand: svg(`<path d="M12 9c7-3 14-2 20 3 6-5 13-6 20-3v43c-7-3-14-2-20 3-6-5-13-6-20-3Z" fill="#4a2f26" stroke="${DARK}" stroke-width="1.5"/><path d="M16 13c5-1 11 0 15 3v34c-4-3-10-4-15-3ZM48 13c-5-1-11 0-15 3v34c4-3 10-4 15-3Z" fill="${BONE}"/>
    <path d="M19 20l8 1.5M19 26l8 1.5M19 32l8 1.5M19 38l8 1.5" stroke="#7a6a50" stroke-width="1.8"/><circle cx="41" cy="29" r="6" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M41 20V38M34 34l14-10M34 24l14 10" stroke="currentColor" stroke-width="1.6"/>`),
  helm: svg(`<path d="M12 34C10 16 20 6 32 6S54 16 52 34l-3 20-9 4-4-12h-8l-4 12-9-4Z" fill="#4b453b" stroke="${DARK}" stroke-width="1.5"/><path d="M12 24C4 22 2 13 4 5c3 7 8 9 12 10ZM52 24c8-2 10-11 8-19-3 7-8 9-12 10Z" fill="${BONE}" stroke="${DARK}"/>
    <path d="M17 31l12 4-2 6-9-2ZM47 31l-12 4 2 6 9-2Z" fill="${DARK}"/><path d="M20 34l6 2M44 34l-6 2" stroke="currentColor" stroke-width="2.5"/><path d="M32 7V44" stroke="${BONE}" stroke-width="3"/><path d="M14 27c11-5 25-5 36 0" fill="none" stroke="currentColor" stroke-width="3"/>`),
  gloves: svg(`<path d="M18 60 16 40 8 30c-3-4 2-8 5-5l6 6-3-19c-1-5 5-6 6-1l4 16 0-20c0-5 7-5 7 0l1 20 4-17c1-5 7-4 6 1l-3 19 5-9c2-4 8-2 6 3l-7 18-2 18Z" fill="#4b453b" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M17 13l1 6M28 8v7M39 11l-1 6M10 27l4 4M50 23l-2 5" stroke="${BONE}" stroke-width="3.5" stroke-linecap="round"/><path d="M24 34c5 3 11 3 17 0M23 40c6 3 13 3 18 0" fill="none" stroke="${BONE}" stroke-width="2"/><path d="M17 51h26" stroke="currentColor" stroke-width="4"/>`),
  boots: svg(`<path d="M20 5h20l-1 30c1 6 18 7 20 15v8H17l1-14Z" fill="#4b3a2c" stroke="${DARK}" stroke-width="1.5"/><path d="M17 54h42v5H17Z" fill="${DARK}"/><path d="M41 38c6 5 15 6 17 13H45Z" fill="#8d8674" stroke="${DARK}"/>
    <path d="M22 18l16 3M21 26l17 3M21 34l17 3" stroke="${BONE}" stroke-width="2.5" stroke-linecap="round"/><path d="M19 9h22" stroke="currentColor" stroke-width="4"/>`),
  amulet: svg(`<path d="M10 4C8 22 18 32 32 34 46 32 56 22 54 4" fill="none" stroke="${DARK}" stroke-width="5"/><path d="M10 4C8 22 18 32 32 34 46 32 56 22 54 4" fill="none" stroke="#8d8069" stroke-width="3" stroke-dasharray="4 2"/>
    <path d="M32 30 46 42 32 62 18 42Z" fill="#4b453b" stroke="${DARK}" stroke-width="1.5"/><path d="M32 35 41 43 32 56 23 43Z" fill="currentColor"/><path d="M32 35 34 44 32 56 27 44Z" fill="#fff" opacity=".35"/><path d="M17 37l-6 5 7 3M47 37l6 5-7 3" fill="${BONE}" stroke="${DARK}"/>`),
  gem: svg(`<path d="M18 10H46L59 27 32 58 5 27Z" fill="currentColor" stroke="${DARK}" stroke-width="2"/><path d="M18 10 24 27H40L46 10M5 27H59M24 27 32 58 40 27" fill="none" stroke="${DARK}" stroke-width="1.5" opacity=".6"/><path d="M18 10H32L24 27H5Z" fill="#fff" opacity=".3"/>`),
  armor: svg(`<path d="M20 7 8 16 12 30 17 27 15 58H49L47 27 52 30 56 16 44 7C40 14 24 14 20 7Z" fill="#4b453b" stroke="${DARK}" stroke-width="1.5"/>
    <path d="M32 16V52M31 22C25 20 21 22 20 27M33 22C39 20 43 22 44 27M31 30C25 28 21 30 20 35M33 30C39 28 43 30 44 35M31 38C26 36 22 38 21 43M33 38C38 36 42 38 43 43" fill="none" stroke="${BONE}" stroke-width="3" stroke-linecap="round"/><path d="M15 53H49" stroke="currentColor" stroke-width="3"/>`),
  ring: svg(`<ellipse cx="32" cy="41" rx="18" ry="17" fill="none" stroke="${DARK}" stroke-width="9"/><ellipse cx="32" cy="41" rx="18" ry="17" fill="none" stroke="#8d8069" stroke-width="6"/><path d="M17 34a18 17 0 0 1 9-9" stroke="#e9dcbb" stroke-width="2" fill="none"/>
    <path d="M32 6 42 15 38 28H26L22 15Z" fill="currentColor" stroke="${DARK}" stroke-width="2"/><path d="M32 6 34 16 32 28 28 16Z" fill="#fff" opacity=".35"/>`),
  potion: flask('#a5160f', '#e2664a'),
  ether: flask('#1f5c96', '#6ab4e8'),
  smith: svg(`<path d="M6 26h40c2 7 7 10 13 11v5H40l-3 8h7v8H18v-8h7l-3-8C13 41 7 35 6 26Z" fill="#4b453b" stroke="${DARK}" stroke-width="1.5"/><path d="M8 28h37" stroke="${BONE}" stroke-width="2"/>
    <path d="M50 4 27 21" stroke="#6b5139" stroke-width="4" stroke-linecap="round"/><path d="M17 15 27 9 35 21 25 28Z" fill="#8d8674" stroke="${DARK}" stroke-width="1.5"/><path d="M12 20 5 17M14 12 9 6M23 7 22 1" stroke="#f3c26b" stroke-width="2" stroke-linecap="round"/>`),
  merchant: svg(`<path d="M32 6V54M20 57H44M9 15H55" stroke="#8d8069" stroke-width="4" stroke-linecap="round"/><circle cx="32" cy="9" r="4" fill="${BONE}" stroke="${DARK}"/>
    <path d="M13 16 5 37M13 16 21 37M51 16 43 31M51 16 59 31" stroke="${BONE}" stroke-width="1.5"/><path d="M3 37H23C22 45 4 45 3 37Z" fill="#6b5139" stroke="${DARK}"/><path d="M41 31H61C60 39 42 39 41 31Z" fill="#6b5139" stroke="${DARK}"/><path d="M7 36c1-5 4-3 6-6 3 3 5 2 6 6Z" fill="#dcb75a"/>`),
  seer: svg(`<circle cx="32" cy="32" r="28" fill="none" stroke="#6a5a7a" stroke-width="1.5" stroke-dasharray="2 5"/><path d="M32 2 37 14H27ZM32 62 37 50H27ZM2 32 14 27V37ZM62 32 50 27V37Z" fill="#8d8069"/>
    <path d="M9 32C18 18 46 18 55 32 46 46 18 46 9 32Z" fill="${DARK}" stroke="${BONE}" stroke-width="2"/><circle cx="32" cy="32" r="9" fill="#6d4a8c"/><path d="M32 23c3 5 3 13 0 18-3-5-3-13 0-18Z" fill="${DARK}"/><circle cx="29" cy="28" r="1.8" fill="#e9dcbb"/>`),
  journal: svg(`<path d="M14 6h36c5 0 6 8 1 9v36c0 6-4 8-8 8H12c5-1 6-4 6-8V15c-7 0-8-9-4-9Z" fill="${BONE}" stroke="${DARK}" stroke-width="1.5"/><path d="M18 15h33" stroke="#8d8069" stroke-width="2"/>
    <path d="M25 23h19M25 30h19M25 37h12" stroke="#5b4a36" stroke-width="2.5" stroke-linecap="round"/><circle cx="42" cy="48" r="8" fill="#8f1d16" stroke="${DARK}" stroke-width="1.5"/><path d="M39 48l2 3 5-6" fill="none" stroke="#f0b8a0" stroke-width="2"/>`),
  crest: `<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="92" r="70" fill="#4d0f0b"/><circle cx="100" cy="92" r="70" fill="none" stroke="#7d6f58" stroke-width="1.5"/><circle cx="100" cy="92" r="77" fill="none" stroke="#4a4236" stroke-dasharray="2 7" stroke-width="5"/>
    <path d="M66 26 120 158" stroke="#060404" stroke-width="7"/><path d="M52 38C92 2 158 24 172 104 148 60 112 48 74 60Z" fill="#060404"/><path d="M52 38C92 2 158 24 172 104 154 40 102 14 52 38Z" fill="#c9bb99"/></svg>`,
};
