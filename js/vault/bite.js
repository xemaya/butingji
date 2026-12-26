// 咬住的接线：每种故障镜头推多近、工具多大、用哪种手势。手势怎么换算在 ../grip.js，点按规则在 ../hud.js
import { V } from '../kit.js';
import { Grip, BY, MODE } from '../grip.js';
import { G } from './game.js';

export const DIR = V(.37, .10, .93).normalize(); // 从右前方看过去：看得见墙的切面，也看得进金库
const FRONT = V(.10, .10, 1).normalize(), ROOM = V(.22, .06, .97).normalize(), LEFT = V(-.12, .12, 1).normalize();
// r 推近后画面半宽多少，p 零件半径，s 工具大小，都是世界单位；n 从哪边看
const T = {
  Copper: { r: .70, p: .17, s: .41, n: FRONT },
  Echo: { r: .85, p: .17, s: .58, n: FRONT },
  Ring: { r: .98, p: .17, s: .62, n: FRONT }, Clock: { r: .92, p: .30, s: .42, n: FRONT }, Fan: { r: .98, p: .16, s: .60, n: ROOM },
  Pawl: { r: .84, p: .16, s: .50, n: LEFT }, Vent: { r: 1.05, p: .24, s: .62, n: ROOM }, Pane: { r: 1.05, p: .34, s: .58, n: FRONT }, Back: { r: 1.05, p: .34, s: .58, n: FRONT },
  Crack: { r: .74, p: .05, s: .50, n: FRONT }, Leak: { r: .84, p: .06, s: .55, n: ROOM }, Jam: { r: .92, p: .20, s: .62, n: FRONT },
  Damper: { r: .84, p: .16, s: .60, n: LEFT }, Dry: { r: .80, p: .14, s: .54, n: FRONT }, Rod: { r: .88, p: .16, s: .58, n: LEFT }, Tooth: { r: .80, p: .16, s: .52, n: FRONT },
};
const row = f => T[f.constructor.name];
export const size = f => row(f).p;
export const close = f => G.fit(G.hud.box.bite, f.mid ? f.mid() : f.a(), row(f).r, row(f).r, row(f).n); // 零件放进界面让出来的空处

export function spec(f) { // 用哪种手势，各项的意思见 ../grip.js 开头
  const mode = MODE[BY.indexOf(f.by)];
  if (mode === 'trace') return { mode, gain: 1, base: () => G.scr(f.at(0)) };
  if (mode === 'drag') return { mode, gain: f.gain || .8, max: 150 };
  return { mode };
}
export const grip = new Grip({
  at: f => G.scr(f.a()), press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y),
  place: (f, x, y) => { G.vp = { x, y }; }, lift: f => G.lift(f), notch: () => G.hud.buzz(Math.round(5 + 22 * Math.min(1, G.tense()) ** 2)), // 越震，手上越麻
});

export function pose(f) { // 咬着的工具画在哪：v 工具头，s 大小，a 手柄朝向（逆时针，朝右上才不挡零件和提示），tilt 往外翘多少
  const q = { v: f.a(), s: row(f).s, a: .42, tilt: .25 };
  if (f.by === 'turn') { q.a = -grip.ang; q.tilt = .06; }
  if (f.by === 'drag') { q.v = f.tip ? f.tip() : f.a(); q.a = f.ha ?? .42; }
  if (f.by === 'trace') q.a = 1.15; // 竖一点，不压着前面的虚线
  if (f.by === 'trace' && G.weld === f) { const s = G.scr(q.v), x = G.vp.x - s.x, y = G.vp.y - s.y, k = Math.min(1, 40 / (Math.hypot(x, y) || 1)); q.v = G.wld(s.x + x * k, s.y + y * k, s.d); }
  q.v.add(V(0, 0, f.lift || .16)); return q;
}
