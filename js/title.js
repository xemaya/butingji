// 标题字：名字只在 words.js 里定义一处。这里按字取笔画，全是手工设计的；以后改名碰到没画过的字，自动换成最粗的黑体
import { TITLE } from './words.js';
// 每个字在 100×100 的格子里，用等宽的笔画写：h 横画，v 竖画和撇捺。端头平切，转角硬折
const G = {
  机: { v: 'M21 1V99M19 33L4 68M26 43L40 65M57 8V55C57 76 52 86 42 95', h: 'M0 26.5H42M50.5 13.5H83V88.5H94.5V68' },
  械: { w: 11.4, v: 'M18 1V99M16 35L3 66M22 42L34 61M46 35V61C46 78 43 87 35 95M61.5 35V95M72 1C73 40 79 71 91 90L98 76M94 41C88 63 76 82 63 96M83 1L95 13', h: 'M0 26.5H35M37 21.5H100M36 51H71' },
  急: { v: 'M38 0C32 13 22 23 7 32M14 73L6 95M33 73V94M71 96V79M47 69L57 83M82 71L94 92', h: 'M29 11.5H66L52 30M18 30H81.5V69M22 47H81M14 63.5H88M27.5 91H76.5' },
  诊: { v: 'M8 1L22 16M67 0C61 20 49 32 34 43M64 5C72 21 84 33 99 42M70 30C64 40 56 45 45 50M80 44C71 58 59 67 43 73M91 60C80 80 63 91 41 98', h: 'M1 36.5H19V86L35 73', hw: 12 },
  室: { v: 'M50 0V17M46 38L31 57M61 45L79 64M50 57V94', h: 'M8.5 37V20.5H91.5V37M19 38.5H81M25 56H71M18 74.5H82M2 93.5H98' },
};
export const lines = s => s.length > 3 ? [s.slice(0, Math.floor(s.length / 2)), s.slice(Math.floor(s.length / 2))] : [s];
const word = (s, x0, y0, z, gap) => [...s].map((c, i) => { const g = G[c], t = `transform="translate(${x0 + i * (z + gap)} ${y0}) scale(${z / 100})"`; return g ? `<g class="ch" ${t}><path d="${g.v}" stroke-width="${g.w || 13.4}"/><path d="${g.h}" stroke-width="${g.hw || (g.w ? 9.8 : 11.4)}"/></g>` : `<text class="ch" ${t} x="50" y="88" text-anchor="middle" font-size="104" font-weight="900" stroke="none" fill="currentColor">${c}</text>`; }).join('');
// 两行：上行钢字，下行灯箱。助手站在灯箱上沿，占上行最后一格
export function logo() {
  const [a, b] = lines(TITLE), n = Math.max((b || '').length, a.length + 1), z = 100, gap = 12, W = n * z + (n - 1) * gap, P = 14;
  return `<svg viewBox="0 0 ${W + P * 2} ${b ? 242 : 104}" role="img" aria-label="${TITLE}"><g class="up" fill="none" stroke="currentColor" stroke-miterlimit="8">${word(a, P, 2, z, gap)}</g>${b ? `<g class="lit"><rect class="bx" x="0" y="113" width="${W + P * 2}" height="128" rx="7"/><rect class="gl" x="5" y="118" width="${W + P * 2 - 10}" height="118" rx="4"/><g fill="none" stroke="currentColor" stroke-miterlimit="8">${word(b, P, 127, z, gap)}</g></g>` : ''}</svg>`;
}
document.title = TITLE; const e = document.getElementById('logo'); if (e) e.innerHTML = logo();

// 一行的金属字标。笔画来自原来的灯箱，底色和弧面反光独立。
export function mark() {
  return `<svg viewBox="0 0 568 122" role="img" aria-label="${TITLE}">
    <defs>
      <linearGradient id="ivory" x2="0" y2="1"><stop stop-color="#fffdf1"/><stop offset=".46" stop-color="#f9f2dd"/><stop offset="1" stop-color="#e5dab7"/></linearGradient>
      <linearGradient id="hot" x2="0" y2="1"><stop stop-color="#ff946b"/><stop offset=".48" stop-color="#ff6941"/><stop offset="1" stop-color="#ec4a28"/></linearGradient>
    </defs>
    <g transform="translate(17 7) skewX(-7)" stroke-miterlimit="6" fill="none">
      <g stroke="#050908" transform="translate(0,5)">${word(TITLE,0,0,100,12)}</g>
      <g stroke="url(#ivory)">${word(TITLE.slice(0,2),0,0,100,12)}</g>
      <g stroke="url(#hot)">${word(TITLE.slice(2),224,0,100,12)}</g>
    </g></svg>`;
}
