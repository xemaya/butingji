// 咬住的接线：每种故障镜头推多近、工具多大、用哪种手势。手势怎么换算在 ../grip.js，点按规则在 ../hud.js
import { V } from '../kit.js';
import { Grip, BY, MODE } from '../grip.js';
import { G } from './game.js';

// r 推近后画面半宽多少，p 零件半径，s 工具大小，都是世界单位
const T = {
  Nut: { r: .62, p: .20, s: .55 }, Cart: { r: .66, p: .20, s: .50 }, Seam: { r: .92, p: .14, s: .47 },
  Block: { r: .72, p: .28, s: .50 }, Cup: { r: .62, p: .20, s: .46 }, Pin: { r: .86, p: .18, s: .52 },
  Grate: { r: .88, p: .29, s: .59 }, Relief: { r: .70, p: .18, s: .54 },
  Nozzle: { r: .74, p: .20, s: .56 }, Sand: { r: .73, p: .16, s: .51 },
};
const row = f => T[f.constructor.name];
export const size = f => row(f).p;
export const close = f => G.fit(G.hud.box.bite, f.mid ? f.mid() : f.a(), row(f).r, row(f).r); // 零件放进界面让出来的空处

export function spec(f) { // 用哪种手势，各项的意思见 ../grip.js 开头
  const mode = MODE[BY.indexOf(f.by)];
  if (mode === 'trace') return { mode, gain: () => Math.max(1, G.scr(f.at(0)).k / 85), base: () => G.scr(f.at(0)) };
  if (mode === 'drag') return { mode, gain: 1.25, max: 140, from: f.st ? () => f.off : null };
  return { mode };
}
export const grip = new Grip({
  at: f => G.scr(f.a()), press: (f, x, y) => G.press(f, x, y), drag: (f, x, y) => G.drag(f, x, y),
  place: (f, x, y) => { G.vp = { x, y }; }, lift: f => G.lift(f), notch: () => G.hud.buzz(6),
});

export function pose(f) { // 咬着的工具画在哪：v 工具头，s 大小，a 手柄朝向（逆时针，朝右上才不挡零件和提示），tilt 往外翘多少
  const q = { v: f.a(), s: row(f).s, a: .42, tilt: .25 };
  if (f.by === 'turn') { q.a = -grip.ang; q.tilt = .06; }
  if (f.by === 'drag') q.v = f.part.position.clone();
  if (f.by === 'trace') q.a = 1.15; // 竖一点，不压着前面的虚线
  if (f.by === 'trace' && G.weld === f) { const s = G.scr(q.v), x = G.vp.x - s.x, y = G.vp.y - s.y, k = Math.min(1, 40 / (Math.hypot(x, y) || 1)); q.v = G.wld(s.x + x * k, s.y + y * k, s.d); }
  q.v.add(V(0, 0, .16)); return q;
}
