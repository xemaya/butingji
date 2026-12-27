// 航图用世界航程取样。船在图上的横坐标完全由玩家控制，回摆、横浪不会偷偷改变舵向。
import { WARN } from './sim.js';

export const WIDTH = 132, HEIGHT = 104;
const mid = WIDTH / 2, at = 69, k = 30, speed = 10.8;
const zig = (z, s) => Math.sin(z * 2.32 + 1.9 * s) * 2.5 + Math.sin(z * 5.91) * 1.6;
const dot = (g, x, y, r, c) => {
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.fillStyle = c;
  g.fill();
};
function vessel(g, s, x) {
  g.save();
  g.translate(x, at);
  g.rotate(s.dir * 0.34);
  // 双股白浪、轮机尾流。水花飞出后逐渐变暗。
  for (let i = 0; i < 16; i++) {
    const t = (i / 16 + s.travel * 0.95) % 1;
    const a = (i % 2 ? 1 : -1) * (4 + t * 10 + 1.8 * Math.sin(i));
    dot(g, a, 7 + 31 * t, 1 + t * 1.45, 'rgba(171,255,250,' + (1 - t) * 0.9 + ')');
  }
  g.beginPath();
  g.moveTo(0, -15);
  g.quadraticCurveTo(9, -7, 6.5, 10);
  g.quadraticCurveTo(0, 13, -6.5, 10);
  g.quadraticCurveTo(-9, -7, 0, -15);
  g.closePath();
  g.fillStyle = '#fff4ce';
  g.strokeStyle = '#061e28';
  g.lineWidth = 2;
  g.stroke();
  g.fill();
  g.fillStyle = '#ba5730';
  g.fillRect(-5, 4, 10, 5);
  g.fillStyle = '#123942';
  g.fillRect(-5, -5, 10, 4);
  g.fillRect(-3.5, -1, 7, 4);
  g.fillStyle = '#7dfafa';
  g.fillRect(-3, -4, 6, 1.6);
  dot(g, 0, -9, 1.7, '#ffb43f');
  g.restore();
}
export function chart(g, s) {
  const w = WIDTH, h = HEIGHT, x = mid + k * s.x, reach = s.radius * k;
  const z = y => s.travel + (at - y) / speed;
  const route = y => mid + k * s.channel(z(y));
  const hot = s.err >= WARN;
  const pulse = Math.sin(7 * s.travel);
  g.save();
  g.beginPath();
  g.roundRect(0, 0, w, h, 8);
  g.clip();
  const sea = g.createLinearGradient(0, 0, 0, h);
  sea.addColorStop(0, '#195d6a');
  sea.addColorStop(0.6, '#064756');
  sea.addColorStop(1, '#052e3c');
  g.fillStyle = sea;
  g.fillRect(0, 0, w, h);
  // 海面格线、白沫向下移，横向短线标明船首前进方向。
  g.fillStyle = '#a0ece61e';
  for (let i = mid % 20; i < w; i += 20) g.fillRect(i, 0, 0.8, h);
  for (let y = (s.travel * speed + at) % 20; y < h; y += 20) g.fillRect(0, y, w, 0.8);
  g.fillStyle = '#95fff651';
  for (let i = 0; i < 31; i++) {
    const y = (s.travel * 23 + i * 37.1) % h;
    g.fillRect((i * 23.7) % w, y, 1, 2 + i % 4);
  }
  if (!s.clear) {
    for (const sign of [-1, 1]) {
      const edge = sign < 0 ? 0 : w;
      const danger = hot && Math.sign(s.delta) === sign;
      // 两重礁床、浪白和发光的界标，近侧危险时只把这一侧染红。
      for (const bank of [0, 1]) {
        g.beginPath();
        g.moveTo(edge, -6);
        for (let y = -6; y < h + 7; y += 3) {
          const v = z(y), r = reach + (bank ? 7 : 0);
          g.lineTo(route(y) + sign * (r + zig(v + bank, sign)), y);
        }
        g.lineTo(edge, h + 6);
        g.closePath();
        g.fillStyle = bank ? danger ? '#732620' : '#223335' : danger ? '#c44a34' : '#397379';
        g.fill();
        g.strokeStyle = bank ? danger ? '#ed7956' : '#647571' : danger ? '#ffc080' : '#a3e4d0';
        g.lineWidth = bank ? 1 : 1.45;
        g.stroke();
      }
      for (let i = Math.floor(z(h)) - 1; i <= z(-8); i++) {
        const y = at - (i - s.travel) * speed;
        const off = reach + 15 + Math.sin(i * 72) * 8;
        const rx = route(y) + sign * off;
        dot(g, rx, y, 4.5 + Math.cos(i * 2), danger ? '#b75138' : '#455859');
        dot(g, rx + 0.5, y + 1, 3.7, danger ? '#73312b' : '#192c30');
        if (i % 3 === 0) {
          const bx = route(y) + sign * (reach - 2);
          dot(g, bx, y, 3.3, '#112b30');
          dot(g, bx, y, 2.1, sign < 0 ? '#ff8664' : '#5dffb3');
          dot(g, bx, y - 1, 1, '#fff2bb');
        }
      }
    }
  }
  g.fillStyle = '#dafff0';
  for (let y = (at + s.travel * speed) % 9 - 9; y < h; y += 9) {
    g.beginPath();
    g.moveTo(route(y), y);
    g.lineTo(route(y + 5), y + 5);
    g.strokeStyle = '#d3fff1d9';
    g.lineWidth = 2;
    g.stroke();
  }
  // 正中向上的双箭头和航道同步，不用掉头表示偏航。
  const head = route(14);
  g.beginPath();
  for (const y of [9, 15]) {
    g.moveTo(head - 4, y + 4);
    g.lineTo(head, y);
    g.lineTo(head + 4, y + 4);
  }
  g.strokeStyle = '#ddfff1';
  g.stroke();
  vessel(g, s, x);
  if (s.guide) {
    g.save();
    g.translate(x + s.guide * (14 + pulse * 1.6), at);
    g.scale(s.guide, 1);
    g.beginPath();
    g.moveTo(-2, -7);
    g.lineTo(5, 0);
    g.lineTo(-2, 7);
    g.lineTo(-2, 3);
    g.lineTo(-6, 3);
    g.lineTo(-6, -3);
    g.lineTo(-2, -3);
    g.closePath();
    g.strokeStyle = '#1c2224';
    g.lineWidth = 2.5;
    g.stroke();
    g.fillStyle = hot ? '#ff9063' : '#ffe67a';
    g.fill();
    g.restore();
  }
  g.restore();
}
