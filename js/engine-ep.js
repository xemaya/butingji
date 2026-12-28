// 一场短篇的底子：每场的规则、流程、画面都装在一个对象里，开局整个换新，重来和切场才不会串
// 下面这些 game.js 都会来问，不写就照平常：
//   tune      数值和航线，盖在 engine-flight.js 的 TUNE 上    look     { rain 雨多大, wind 雨往哪边斜, fall 雨往下压还是往上托, warm 光多黄 }，main.js 用
//   *run()    流程，产出数字等几秒，产出函数等到它为真      step(gd)  每帧，坏处动过以后
//   env(e)    这一帧机器有几成劲、多掉几米、烫多快           works(k) 这个缸响不响，不给就看它坏没坏
//   act(on)   点了爬升（真）或者滑翔（假）                   event(ev) 烫过头了
//   touch(h)  碰着地、碰着岩石。救得回来就给真              margin() 赢的时候有多宽裕，0 到 1，算评级
//   lead(L)   先修哪个：给一处，null 是不替玩家定，undefined 照平常      draw(p)  画在最上面一层
import { G } from './game.js';
import { LOWER } from './engine-parts.js';
import { KIND } from './faults.js';
import { A } from './engine-audio.js';
import { RED } from './engine-flight.js';
import { grip } from './engine-bite.js';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8], pick = L => L[Math.floor(Math.random() * L.length)];
const WAIT = 10; // 教学最多停几秒
const OF = { Flood: LOWER }, GAP = 56, MOST = 3, count = n => G.count[n] || 0;
// 这种毛病能放在哪几个缸：一个缸一次只坏一处；离别的坏处够远，手指点得开；不和上回同一个缸
export const room = (n, L = OF[n] || ALL) => { const o = G.all_(), was = G.at[n], q = L.filter(k => !o.some(f => f.k === k)).map(k => [k, G.apart(k, n)]), a = q.filter(([, d]) => d >= GAP); return a.map(([k]) => k).filter((k, _, M) => M.length < 2 || k !== was); };
export const make = (n, L) => { const R = room(n, L); if (!R.length) return null; const k = pick(R); G.count[n] = count(n) + 1; G.at[n] = k; G.last = n; return G.add(new KIND[n](k)); };
const TOOL = { Union: 0, Wet: 5, Plug: 0, Fire: 3, Seam: 2, Flood: 5, Valve: 3 };
// 烫过头坏一处：接头、窗缝、气门轮着来，一种满三次就换一种，不和上一处用同一件工具起头
export const worse = L => { const Q = ['Union', 'Seam', 'Valve'].filter(n => count(n) < MOST && room(n, L).length), M = Q.filter(n => TOOL[n] !== TOOL[G.last]), q = M.length ? M : Q; return q.length ? make(pick(q), L) : null; };
export const CRY = { Union: '接头松了！', Wet: '雨打进来了！', Fire: '烧起来了！', Seam: '窗缝裂了！', Valve: '气门粘住了！', Plug: '火花塞炸了！', Flood: '油漏到底下了！' };

// 渡鸦只有一张用代码画的脸，不加图
const CROW = 'M3 25 C9 15 18 11 29 11 C35 3 50 2 58 11 C64 19 74 23 85 30 C98 38 109 48 124 63 L110 60 L118 71 L101 64 L105 73 L89 66 C84 68 80 69 76 69 L78 82 L87 86 L69 86 L74 83 L71 70 L64 70 L63 82 L70 86 L53 86 L59 83 L58 69 C45 65 36 54 34 43 L28 42 L32 37 L26 35 L29 31 L10 34 L25 27 C17 25 10 25 3 25 Z';
export const RAVEN = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160"><rect width="160" height="160" fill="#7d1f1a"/><circle cx="80" cy="80" r="66" fill="none" stroke="#e8c9a0" stroke-width="4"/><g transform="translate(17 34)"><path d="${CROW}" fill="#0d1010"/><circle cx="43" cy="16" r="3" fill="#ff5a3a"/></g></svg>`);

export class Ep {
  tune = {}; look = {}; id = 0; goal = ''; fail = ''; t = 0; stop = false; idle = 0; tilt = 0; t0 = 0; // stop 教学时把时间停住，手照样能动；tilt 机身歪多少，正数往右栽
  press = null; easy = 0; warned = -99; low = '前面是山！'; // press 眼下催左手点哪一档：up down 或者没有。easy 手上没事、航线也够高，已经几秒
  get told() { return G.ui.told; } first(k) { return !G.hard && !G.ui.told[k]; } tell(k) { G.ui.tell(k); }
  // 气泡：ok 说的事还成不成立，不成立立刻收掉；手上一开始干活也收掉，hold 为真的才留着（再不管就要输的那种）
  yell(t, m = 'panic', ok, hold) { if (G.cur && !hold) return; G.yell(t, m); this.bub = { t, ok, hold }; } mate(t, m = 'alert', ok, hold) { if (G.hard || G.cur && !hold) return; G.say(t, m); this.bub = { t, ok, hold }; }
  hushed() { const b = this.bub, H = G.hud; if (!b) return; if (H.sayT <= 0 || (H.pals ? H.e.say : H.e.line).textContent !== b.t) { this.bub = null; return; } if (b.ok && !b.ok() || !b.hold && G.cur && grip.t) { H.sayT = 0; this.bub = null; } }
  // 教学停着的时候也不能一直等：十秒还没动手，时间照走，该掉的照掉
  thaw(dt) { if (!dt) { this.cool = 0; return; } if ((this.cool = (this.cool || 0) + dt) < WAIT) return; this.cool = 0; this.stop = false; G.hud.les = null; }
  // 头一回玩：时间停住，工具栏一直闪那件工具，直到咬住坏处
  *hand(f, k, text) { this.stop = true; let n = 0; const ok = () => !f.touched && !f.done; this.mate(text, 'alert', ok); yield d => { if ((n -= d) <= 0 && !f.touched && G.tool !== k) { n = 1.5; G.hud.flash(k, 'ask'); } if (G.sayT > 5 && !f.touched) this.mate(text, 'alert', ok); return f.touched || f.done || !this.stop; }; this.stop = false; }
  // 只教点一下键：手上空着才停下来教，点了马上放行，不叫人再点回去。已经在那一档就不教了
  *key(k, text, up) { if (!this.first(k)) return; this.tell(k); if (G.sim.up === up || G.cur) return; G.hud.sayT = 0; G.hud.lesson({ text, target: up, done: () => false }); yield () => G.sim.up === up || !G.hud.les; G.hud.les = null; }
  // 放一段过场。放的时候飞机停在原地
  *show(film) { this.film = film; yield () => film.over; this.film = null; film.dispose(); }
  dispose() { this.film?.dispose?.(); this.film = null; }
  // 放一处坏的，眼下没地方就等一等，等到飞过 far 米还没有就算了，给 null。用之前先看是不是空的
  *place(n, L, far) { for (; ;) { const f = L && make(n, L) || make(n); if (f || G.sim.x >= far) return f || null; yield .5; } }

  // ---- 每帧先算这几样：左手该不该催、没事做要不要快进、左上角的数 ----
  tick(gd, dt) {
    const s = G.sim, live = !this.stop && !s.still && !this.film; G.progress = clamp(s.x / s.len);
    this.press = live ? this.urge(s) : null; if (this.press === 'up' && this.t0 - this.warned > 14) { this.warned = this.t0; this.yell(this.low, 'panic', () => this.press === 'up', true); A.alarm(); } this.t0 += dt;
    G.act = { v: s.heat, line: s.up ? RED : null, even: false, want: !!this.press, advice: this.press === 'up' ? '太低了' : this.press === 'down' ? '过热了' : '' };
    const free = live && !G.cur && !G.open_().length && !this.press && this.open(s); this.easy = free ? this.easy + dt : 0; const h = this.easy > 1.6 ? s.U.haste : 1; s.haste += (h - s.haste) * (1 - Math.exp(-dt * (h > s.haste ? 1.6 : 8)));
  }
  open(s) { return s.spare() > 8 && s.heat < RED; } // 前面没有要拿主意的事
  // 一次只催一样，刚换过档的四秒里不催反着来的那一档。真要撞上了才例外
  urge(s) { const m = s.spare(); if (!s.up && !s.dead) return s.climbing > .3 && m < (s.since < 4 ? 1.2 : 3.4) ? 'up' : null; if (s.up && s.heat > RED && s.since > 4 && m > 6) return 'down'; return null; }
  get name() { return G.sim.route.name; }
  meter() { const s = G.sim; return { v: s.left, name: this.name, unit: '米', bar: clamp(s.x / s.len), low: this.press === 'up', drop: false, record: Math.max(0, s.clear) }; }

  start() { G.goal = this.goal; G.failText = this.fail; G.progress = 0; }
  *run() { yield 1; G.win(); }
  step() { } act() { } draw() { } touch() { return false; }
  env(e) { let n = 0; for (const k of ALL) n += G.works(k); e.power = n / 9; }
  event() { if (G.open_().length < 2) { const f = worse(); if (f) this.yell(CRY[f.constructor.name], 'panic', () => !f.done); } }
  made() { } margin() { return clamp(G.sim.low / 60); }
}
