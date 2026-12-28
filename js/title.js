// 标题字：名字只在 words.js 里定义一处。这里按字取笔画，全是手工设计的；以后改名碰到没画过的字，自动换成最粗的黑体
import { TITLE } from './words.js';
// 每个字在 100×100 的格子里，用等宽的笔画写：h 横画，v 竖画和撇捺。端头平切，转角硬折
const G = {
  飓:{w:8.8,hw:8,v:'M12 5V52Q12 82 3 95 M40 7V70Q40 92 49 92L52 80 M19 26L32 68M31 25L18 71 M57 5V74 M89 5V74 M69 80L51 96M80 80L97 95',h:'M8 9H44 M54 9H92 M57 25H89M57 41H89M57 57H89M48 73H99'},
  风:{w:13,v:'M17 4V48Q17 78 5 95 M78 4V56Q78 86 89 91L95 68 M62 24Q51 63 26 83M29 25L67 82',h:'M12 10H84'},
  修:{w:10,hw:9,v:'M26 2Q21 24 3 43M16 26V99 M33 23V83 M61 2Q53 19 42 28 M88 14Q79 40 40 49 M53 19Q68 40 99 42 M75 44Q66 55 46 62 M86 54Q72 70 45 77 M96 66Q75 90 36 96',h:'M54 14H98'},
  急: { v: 'M38 0C32 13 22 23 7 32M14 73L6 95M33 73V94M71 96V79M47 69L57 83M82 71L94 92', h: 'M29 11.5H66L52 30M18 30H81.5V69M22 47H81M14 63.5H88M27.5 91H76.5' },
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
// 渐变按整字的 100 单位字格计算。「风」的顶横单独成路径，按笔画包围盒计算时高度为零。
export function mark() {
  return `<svg viewBox="0 0 458 122" role="img" aria-label="${TITLE}">
    <defs>
      <linearGradient id="ivory" gradientUnits="userSpaceOnUse" x2="0" y2="100"><stop stop-color="#fffdf1"/><stop offset=".46" stop-color="#f9f2dd"/><stop offset="1" stop-color="#e5dab7"/></linearGradient>
      <linearGradient id="hot" gradientUnits="userSpaceOnUse" x2="0" y2="100"><stop stop-color="#ff946b"/><stop offset=".48" stop-color="#ff6941"/><stop offset="1" stop-color="#ec4a28"/></linearGradient>
    </defs>
    <g transform="translate(17 7) skewX(-7)" stroke-miterlimit="6" fill="none">
      <g stroke="#050908" transform="translate(0,5)">${word(TITLE,0,0,100,12)}</g>
      <g stroke="url(#ivory)">${word(TITLE.slice(0,2),0,0,100,12)}</g>
      <g stroke="url(#hot)">${word(TITLE.slice(2),224,0,100,12)}</g>
    </g></svg>`;
}
