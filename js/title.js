import { TITLE } from './words.js';

// 片头和首页共用同一张透明字标，其中已含英文副题。
export const mark = () => `<img class="game-mark" src="assets/crew/tornado-mark.webp" alt="${TITLE}" draggable="false" fetchpriority="high">`;
document.title = TITLE;
