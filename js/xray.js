// X光探针：外面一点看不出来的毛病，拿它贴着壳子滑，手指上方那块方屏里看得见壳里正在动的东西。停在坏的地方上就找到了。
// 不认识任何机器，也不画里面有什么：那是机器自己的模型，这里只管屏开在哪、壳子怎么切开、停多久算找到。先照 js/chain.js 接好 wire。
//
// 一、藏着的那处坏带一个 Xray，第一步写 { k: XR, m: 'scan', h: '' }，blind 写 1（界面上不画圈、点不中），牌子只写后果：
//   this.x = new Xray(this, { a: 点, b: 点, pos: 坏处, view: 哪个机位, kind: 屏里画哪样, hint: '外面没漏，拿X光探针照一照。', hint2: '看水从哪儿往外喷。', beat: v => 越近越响的那一声 });
//   能找的地方有三种写法，都是世界坐标：
//     a b      一条线，横的、竖的、斜的都行：一排缸、一根竖着的管子
//     a b c    一块面，a 是一个角，b 和 c 是挨着它的两个角：一片墙、一块盖板
//     pts      一串点，屏沿着它走：拐弯的管子写几个拐角，一段弧用 arc(圆心, 0 度那头的半径, 90 度那头的半径, 从几度, 到几度) 生成。来回折的两段别挨得太近
//              首尾相接再写 loop: 1，绕着中间画圈找：只认手指在中间的哪个方向，离中间多远都行。没按下去时屏停在第一个点
//              hold   绕圈时示范的手指离中间几成（.5），自动测试也按在那儿
//   upd(dt) { if (this.x.upd(dt)) 找到了(); … }    找到了就 this.blind = 0; this.next(qt(this.x.tw, [5, 9, 15]))，后面接着修
//   修的时候还要隔着切开的那一块看，写 keep: 半宽（世界单位）；全修好以后 this.x.shut = 1，屏合上，x.o 到 0 才算完（dead）
//   其余可以不写：half 屏的半宽（世界单位，.53，里面就是实物的大小） near 多近声音才明显起来（.42） thumb 竖着找时手指在屏的哪边（1 跟着惯用的手，-1 反过来）
//
// 二、壳子和里面的零件（都用同一个 uW，屏在哪只算一次）：
//   shell(材质)          屏盖住的那一块不画，外壳、壳上的螺丝都要
//   inner(材质, 亮光)     只在屏里画，迎着人的一面亮一点
//   plate(宽, 高)         屏里垫在最后面的深色底板，摆在要看的东西后面，比屏大一圈
//   自己写着色器的，用 uW 和 CUT、KEEP 两段
//
// 三、手里的探针和每帧：
//   const probe = new Probe(r, tools, parts, { show: (kind, 开着吗) => 里面的零件出来或者收起 });    parts 是 js/hand.js 的 Hand
//   每帧画之前  if (probe.step(dt, G.faults, 正在修)) 手里就是探针，别的工具不用画了;
//   画图  if (x.on) x.draw(p); else x.frame(p);      找的时候画停住的进度，找到以后画切开的那一块的边
//   hud.frame 里给 hunt: x.on ? x.look : null，界面不用，自动测试看着它找
//   机位：拿起探针时自己把镜头靠近要找的那一片，要找的那一片（面的下沿、竖线的下头）要留在工具栏上面，不然手指按下去按到的是工具。手指在屏下面，矮屏上屏会离手指近一点，下沿也够得着
import { THREE, clamp, lerp } from './kit.js';
import { XR } from './gear.js';
import { APERTURE, paintScope } from './instrument.js';
import { host, here } from './chain.js';

const HOLD = .8, STILL = 12, SLIP = .3, DEAF = 1.2, NAG = 12, EASY = 18, PASS = 24, D2 = (a, x, y) => Math.hypot(x - a.x, y - a.y); // 停多久算数，手抖多少像素还算停住，抖出去多久还不算挪开，停错了关多久；找了多久以后提醒、放宽、滑过就算
export const WIN = APERTURE; // 探针那块屏多大，和 gear.js 里一样

// 一段圆弧或者椭圆弧上的点。u v 是从圆心到 0 度、90 度那两点的向量，角度写度；转满一圈（loop）就写 0 到 360，最后一点不重复
export const arc = (o, u, v, from = 0, to = 360, n = 24) => Array.from({ length: n + (Math.abs(to - from) < 360 ? 1 : 0) }, (_, i) => { const a = lerp(from, to, i / n) * Math.PI / 180; return o.clone().addScaledVector(u, Math.cos(a)).addScaledVector(v, Math.sin(a)); });

export class Xray {
  constructor(f, o) { Object.assign(this, { f, o: 0, v: 0, still: 0, deaf: 0, nk: 0, miss: 0, ask: 5, tw: 0, q: null, from: null, no: null, found: false, half: .53, thumb: 1, hold: .5 }, o); this.near ??= .42 * (this.half / .53); this.sc = .53 / this.half; } // o：屏开了几成
  get on() { const G = host.G; return !this.found && G.hud.tool === XR && here(this) && (G.ct ?? 1) >= .6 && !G.over && !(this.ready && !this.ready()); } get held() { return this.on && host.grip.touch; }
  get w() { return clamp(host.G.scr(this.pos).k * this.half, 44, 84); } get h() { return this.w * WIN.h / WIN.w; } // 屏的半宽、半高，像素。里面就是实物的大小
  loud(d) { d = Math.abs(d); const u = d * this.sc; return .55 * Math.exp(-((d / this.near) ** 2)) + .45 / (1 + u * u); } // 离坏处 d 有多响：正对着是 1
  // 能找的那一片现在在屏幕上：线是两头，面是三个角。up 是竖着的线
  get span() {
    if (this.pts) { const L = this.pts.map(p => host.G.scr(p)), X = L.map(p => p.x), Y = L.map(p => p.y), l = Math.min(...X), r = Math.max(...X), t = Math.min(...Y), b = Math.max(...Y); return { a: L[0], b: L[L.length - 1], c: null, L, m: { x: (l + r) / 2, y: (t + b) / 2 }, R: (r - l + b - t) / 4, side: !this.loop && b - t > r - l }; } // m 中间，R 大概多大，side 竖着的多：手指放旁边
    const G = host.G, a = G.scr(this.a), b = G.scr(this.b), c = this.c ? G.scr(this.c) : null; return { a, b, c, up: !c && Math.abs(b.y - a.y) > Math.abs(b.x - a.x) };
  }
  // 一串点上离 p 最近的地方。stay：几处差不多近时，留在屏现在这一段，不来回跳
  foot(S, p, stay) {
    const L = S.L, n = L.length; let b = null, h = null; for (let i = 0; i < n - (this.loop ? 0 : 1); i++) { const A = L[i], B = L[(i + 1) % n], X = B.x - A.x, Y = B.y - A.y, t = clamp(((p.x - A.x) * X + (p.y - A.y) * Y) / (X * X + Y * Y || 1)), q = { x: A.x + X * t, y: A.y + Y * t }; q.d = D2(q, p.x, p.y); if (!b || q.d < b.d) b = q; if (stay && this.q && D2(q, this.q.x, this.q.y) < 60 && (!h || q.d < h.d)) h = q; }
    return h && h.d < b.d + 20 ? h : b;
  }
  // 从中间往 u 那个方向看出去，碰到圈上哪一点
  ray(S, ux, uy) { const L = S.L, n = L.length, m = S.m; let k = 1e9; for (let i = 0; i < n; i++) { const A = L[i], B = L[(i + 1) % n], X = B.x - A.x, Y = B.y - A.y, x = A.x - m.x, y = A.y - m.y, e = X * uy - Y * ux, t = e ? -(x * uy - y * ux) / e : -1; if (t < 0 || t > 1) continue; const r = (x + X * t) * ux + (y + Y * t) * uy; if (r > 0 && r < k) k = r; } return k < 1e9 ? { x: m.x + ux * k, y: m.y + uy * k, r: k } : { ...this.foot(S, { x: m.x + ux * S.R, y: m.y + uy * S.R }), r: S.R }; }
  walk(S, p) {
    if (this.loop) { const x = p.x - S.m.x, y = p.y - S.m.y, r = Math.hypot(x, y); if (r < 14) return this.q || this.rest(); const q = this.ray(S, x / r, y / r); return { x: q.x, y: q.y }; } // 手指正好在中间：屏不动
    const T = this.tall(S), P = this.by(S, T) ? { x: p.x - this.side(), y: p.y } : { x: p.x - (host.G.hud.touch ? 4 : 0), y: T.t + (p.y - this.gap() - T.t) * T.z }, q = this.foot(S, P, true), k = Math.max(0, 1 - 80 / (q.d || 1)); return { x: lerp(q.x, P.x, k), y: lerp(q.y, P.y, k) }; // 拉开八十像素以上，屏才跟着手离开
  }
  row(x, S = this.span) { return lerp(S.a.y, S.b.y, (x - S.a.x) / (S.b.x - S.a.x)); } col(y, S) { return lerp(S.a.x, S.b.x, (y - S.a.y) / (S.b.y - S.a.y)); }
  gap() { return host.G.hud.touch ? this.h + 30 : 0; } side() { return host.G.hud.touch ? this.th * (this.w + 38) : 0; }
  // 手指在屏的哪边：先看这一局惯用哪只手；按下去时放在另一边屏才贴得着管子，就用另一边。按住不换边
  get th() {
    const G = host.G, l = (G.hud.left ? -1 : 1) * this.thumb; if (!host.grip.touch) { this.sd = 0; return l; } if (!this.sd) { const S = this.span, p = G.hud.p, d = k => { const x = p.x - k * (this.w + 38); return S.c ? 0 : S.L ? this.foot(S, { x, y: p.y }).d : Math.abs(x - this.col(p.y, S)); }; this.sd = d(-l) < d(l) - 20 ? -l : l; } return this.sd;
  }
  // 矮屏上，面、弯管子的下沿贴着工具栏，手指放在屏下面会压住屏：旁边够宽就把手指放旁边
  by(S, T) {
    const {hud}=host.G, o=this.w+58;
    if(S.side)return true;
    if(!hud.touch||!(S.c||S.L&&!this.loop))return false;
    // 近乎水平的弧没有足够的高度计算压缩比，但按下的指尖仍可能碰到工具栏。
    const rail=hud.box.solid[3], close=rail && S.L && T.b+this.gap()>rail.t-18;
    return (T.z>1.12 || !!close) && (this.th>0 ? T.r+o<hud.W : T.l-o>0);
  }
  // 面、一串点的上下沿，和手指最多能到多低：下沿够不着时，手指走一点屏多走一点
  tall(S) { const g = this.gap(), C = S.L || [S.a, S.b, S.c, { x: S.b.x + S.c.x - S.a.x, y: S.b.y + S.c.y - S.a.y }], Y = C.map(p => p.y), X = C.map(p => p.x), t = Math.min(...Y), b = Math.max(...Y), R = host.G.hud.box.solid[3], low = Math.max(t + g + 40, Math.min(b + g, (R ? R.t : host.G.h) - 12)); return { l: Math.min(...X), r: Math.max(...X), t, b, z: Math.max(1, (b - t) / Math.max(1, low - g - t)) }; }
  // 手指在 p，屏在哪。横着找：屏在手指上面，不被手挡住，自己对准那一排；再往下就跟着手走。竖着找：手指在旁边，屏和手指一样高
  tip() {
    const G=host.G, p=G.hud.p, S=this.span;
    if (S.L) return this.walk(S,p);
    if (S.c) {
      const T=this.tall(S), w=this.w*.5, h=this.h*.5;
      // 泵盘、舱壁可直接从实物上起扫。外沿起手仍沿用让开手掌的侧握/下握。
      // 按下时选定握法，一笔中不跳变；偏移只看手指和机件边界，不读取故障位置。
      if(this.pad==null){
        this.pad=G.hud.touch && p.x>=T.l && p.x<=T.r && p.y>=T.t && p.y<=T.b
          ? {dx:(G.hud.left?-1:1)*Math.min(21,this.w*.34),dy:Math.min(19,this.h*.42)} : false;
      }
      const grip=this.pad;
      const x=grip?p.x-grip.dx:this.by(S,T)?p.x-this.side():p.x-(G.hud.touch?4:0);
      const y=grip?p.y-grip.dy:this.by(S,T)?p.y:T.t+(p.y-this.gap()-T.t)*T.z;
      return {x:clamp(x,T.l-w,T.r+w),y:clamp(y,T.t-h,T.b+h)};
    }
    if (S.up) { const x = p.x - this.side(), y = p.y, r = this.col(y, S), m = 80; return { x: x < r - m ? x + m : x > r + m ? x - m : r, y }; }
    const x = p.x - (G.hud.touch ? 4 : 0), y = p.y - this.gap(), r = this.row(x, S); return { x, y: y < r ? Math.min(r, y + 12) : Math.max(r, y - 80) };
  }
  hand(q) { if(this.pad && this.held)return {x:q.x+this.pad.dx,y:q.y+this.pad.dy}; const S = this.span, t = host.G.hud.touch; if (this.loop && S.L) { const x = q.x - S.m.x, y = q.y - S.m.y, r = Math.hypot(x, y) || 1, k = Math.max(30, this.ray(S, x / r, y / r).r * this.hold) / r; return { x: S.m.x + x * k, y: S.m.y + y * k }; } if (S.c || S.L) { const T = this.tall(S); if (this.by(S, T)) return { x: q.x + this.side(), y: q.y }; return { x: q.x + (t ? 4 : 0), y: T.t + (q.y - T.t) / T.z + this.gap() }; } return S.up ? { x: q.x + this.side(), y: q.y } : { x: q.x + (t ? 4 : 0), y: q.y + this.gap() }; } // 反过来：屏要在 q，手指放哪
  rest() { const { a, b, c, L } = this.span; if (L) { if (this.loop) return { x: a.x, y: a.y }; const D = L.map((p, i) => i ? D2(p, L[i - 1].x, L[i - 1].y) : 0); let h = D.reduce((s, d) => s + d) / 2, i = 1; while (i < L.length - 1 && h > D[i]) h -= D[i++]; const k = h / (D[i] || 1); return { x: lerp(L[i - 1].x, L[i].x, k), y: lerp(L[i - 1].y, L[i].y, k) }; } return c ? { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 } : { x: lerp(a.x, b.x, .5), y: lerp(a.y, b.y, .5) }; } // 还没按下去的时候放在正中
  // 屏心 P 离坏处 z 有多偏（半个屏是 1），离能找的那一片远不远，世界里差多少
  off(P, z) {
    const S = this.span, w = this.w, h = this.h; if (S.L) return { m: Math.max(Math.abs(P.x - z.x) / w, Math.abs(P.y - z.y) / h), out: this.foot(S, P).d > h, d: Math.hypot(P.x - z.x, P.y - z.y) / z.k };
    if (S.c) { const T = this.tall(S); return { m: Math.max(Math.abs(P.x - z.x) / w, Math.abs(P.y - z.y) / h), out: P.x < T.l - w || P.x > T.r + w || P.y < T.t - h || P.y > T.b + h, d: Math.hypot(P.x - z.x, P.y - z.y) / z.k }; }
    if (S.up) { const k = (P.y - S.a.y) / (S.b.y - S.a.y); return { m: Math.abs(P.y - z.y) / h, out: Math.abs(P.x - this.col(P.y, S)) > w || k < -.2 || k > 1.2, d: (P.y - z.y) / z.k }; }
    const k = (P.x - S.a.x) / (S.b.x - S.a.x); return { m: Math.abs(P.x - z.x) / w, out: Math.abs(P.y - this.row(P.x, S)) > h || k < -.2 || k > 1.2, d: (P.x - z.x) / z.k };
  }
  // 壳子上现在切开的那一块：中心和半宽半高，像素。找到以后要接着修的，就一直开在坏处上，修好才合上
  get win() { if (this.found) { if (!this.keep || this.o < .02) return null; const s = host.G.scr(this.pos), w = Math.max(this.keep * s.k, 20); return { x: s.x, y: s.y, w: w * this.o, h: w * WIN.h / WIN.w * this.o }; } return this.q && this.o > .02 ? { x: this.q.x, y: this.q.y, w: this.w * this.o, h: this.h * this.o } : null; }
  // 直线、曲面和星形推杆共用同一套仪表状态。停在正常件上的时间不能算进锁定。
  track(m, limit, dt) {
    this.aligned = m < limit;
    this.edge = !this.aligned && m < 1.15 ? (this.edge || 0) + dt : 0;
    if (!this.edge && this.lastAim !== this.aligned) {
      this.lastAim = this.aligned;
      this.from = null;
      this.still = this.slip = this.hinted = 0;
    }
    return this.aligned;
  }
  upd(dt) { // 返回真：刚刚找到
    this.aligned = false;
    if (!this.held) { this.edge=0; this.pad=null; this.sd=0; }
    const G = host.G;
    // 找到隐蔽故障前就拿起了探针。只在全景中补一次取景，手里正在修的地方优先。
    // 按住扫描、移动和停稳仍全部由玩家完成。
    if (!this.found && !this.presented && G.hud.tool === XR && this.view != null &&
        !G.cur && !G.over && !G.rv && !host.grip.touch && G.scan?.x === this) {
      if (here(this)) this.presented = true;
      else if (G.view === 'all' && G.hud.host.ready()) {
        this.presented = true;
        G.go(this.view);
      }
    }
    if (this.found) { this.o = clamp(this.o + (this.shut ? -dt / .3 : dt / .2)); return false; }
    this.o = clamp(this.o + (this.held && !(this.deaf > 0) ? dt / .14 : -dt / .10));
    if (!this.on) { this.v = this.o = 0; this.q = this.from = null; this.still = 0; if (!G.hard && G.hud.tool !== XR && (this.ask -= dt) < 0 && host.quiet(4)) { this.ask = 9; this.asks = (this.asks || 0) + 1; this.hint && this.asks < 3 && host.say(this.hint, 'alert'); /* 话只说两遍，之后只闪工具 */ G.hud.flash(XR, 'ask'); } return false; }
    this.tw += dt; if (!G.hard && this.tw > NAG && !this.told) { this.told = 1; this.hint2 && host.say(this.hint2, 'alert'); } if (this.held) { const P = this.tip(), k = 1 - Math.exp(-dt * 30); this.q = this.q && this.o > .05 ? { x: lerp(this.q.x, P.x, k), y: lerp(this.q.y, P.y, k) } : P; }
    if (this.deaf > 0) { this.deaf -= dt; this.v = 0; return false; } if (!this.held) { this.edge=0; this.v = 0; this.from = null; this.still = 0; return false; } this.touched = 1;
    const P = this.q, { m, out, d } = this.off(P, G.scr(this.pos)); this.v = out ? 0 : this.loud(d);
    if ((this.nk -= dt) <= 0) { const v = this.v; this.nk = lerp(.5, .125, v); this.beat && this.beat(v); G.hud.buzz(Math.round(5 + 23 * v)); } // 声音和震动是帮手，越近越响
    if (out || this.no && D2(this.no, P.x, P.y) < 30) {
      this.from = null; this.edge = this.still = 0;
      return false;
    }
    this.no = null;
    const sure = this.track(m, .91, dt);
    if (this.tw > PASS && sure) return this.hit();
    if (this.edge) {
      if(this.edge>.42 && !this.edgeHint && !G.hard) {
        this.edgeHint=true; G.hud.buzz(11);host.say('把异常移到镜框中间。','alert');
      }
      if (this.from && (this.slip = (this.slip || 0) + dt) < SLIP) return false; this.from = null; this.still = 0; return false; } // 只在屏边露出一点：不算找到，也不算错
    if (this.from && D2(this.from, P.x, P.y) > STILL && (this.slip = (this.slip || 0) + dt) < SLIP) return false; const far = !this.from || D2(this.from, P.x, P.y) > STILL; this.slip = 0; if (far) { this.from = { ...P }; this.still = 0; this.hinted = 0; } else if ((this.still += dt) >= (sure || host.G.hard ? this.wait : Math.max(1.14,this.wait))) { if (sure) return this.hit(); this.wrong(P); } return false;
  }
  get wait() { return this.tw > EASY ? HOLD / 2 : HOLD; }
  wrong(P) { const p = { ...P }, H = host.G.hud; this.miss++; this.f.bad += .5; this.deaf = DEAF; this.no = p; this.from = null; this.still = 0; host.A.slip(); H.buzz([14, 40, 14]); H.note(() => p, '不是这儿', 1); }
  hit() { host.G.ui.tell('hold'); this.v = 1; this.found = true; this.o = this.keep ? 1 : 0; host.A.bite(); host.G.hud.buzz([20, 30, 60]); return true; }
  // 对齐和停留直接由镜框刻线反馈，金属内部不叠大字。
  readout(p) {
    const q=this.q||this.rest();
    const G=host.G;
    paintScope(p.g,q,this,G.now||0,G.hud.log.reduced,G.hard);
    if(this.aligned && this.still>.12 && !this.hinted && !G.hard){
      this.hinted=1;
      if(!G.ui.told.hold)G.hud.buzz(9);
    }
  }
  draw(p) {
    this.readout(p);
    if (!host.G.hard && !this.touched) { const c = this.rest(), S = this.span, up = S.up || !!(S.c || S.L) && this.by(S, this.tall(S)); if (this.loop && S.L) { p.ghost({ ...S.m, r: Math.max(30, S.R * this.hold) }, 'turn', 1); return; } p.ghost(up ? { x: c.x + this.th * (this.w + 38), y: c.y, r: 60 } : { x: c.x, y: c.y + this.h + 30, r: 80 }, 'drag', up ? Math.PI / 2 : 0); }
  }
  frame(p) { const w = this.found && this.win; if (!w) return; p.g.beginPath(); p.g.roundRect(w.x - w.w, w.y - w.h, w.w * 2, w.h * 2, 7); p.ink(3, '#35c9a5'); }
  // 画面上看得见的，给自动测试用：屏在哪、多大，path 是该顺着滑的几个点（面就一行一行来回，一串点就是它自己），hand 是屏要在那儿时手指放哪，屏里有没有坏的（see 是它在哪）
  get look() {
    const S = this.span, z = host.G.scr(this.pos), q = this.q, w = this.w, h = this.h, t = host.G.hud.touch, P = []; if (S.c) { const n = Math.max(1, Math.round(Math.hypot(S.c.x - S.a.x, S.c.y - S.a.y) / (h * 1.3))), at = (u, v) => ({ x: S.a.x + (S.b.x - S.a.x) * u + (S.c.x - S.a.x) * v, y: S.a.y + (S.b.y - S.a.y) * u + (S.c.y - S.a.y) * v }); for (let i = 0; i <= n; i++) P.push(at(i % 2, i / n), at(1 - i % 2, i / n)); }
    return { q: q && { x: q.x, y: q.y }, what: this.kind, deaf: this.deaf > 0, open: this.o, a: S.a, b: S.b, w, h, ox: S.up ? -this.side() : t ? -4 : 0, oy: S.up ? 0 : -this.gap(), kind: S.L ? 'path' : S.c ? 'face' : S.up ? 'up' : 'row', path: S.L ? this.loop ? [...S.L, S.a] : S.L : S.c ? P : null, hand: p => this.hand(p), see: q && this.o > .8 && Math.abs(q.x - z.x) < w * .8 && Math.abs(q.y - z.y) < h * (S.c || S.L || S.up ? .8 : 1) ? { x: z.x, y: z.y } : null };
  }
}

// ================= 壳子上开窗 =================
export const uW = { value: new THREE.Vector4(0, 0, -1, -1) }; // 屏在画布上的中心和半宽半高，画布像素，y 从下往上。没开的时候半宽是负的
export const CUT = 'if(all(lessThan(abs(gl_FragCoord.xy-uW.xy),uW.zw)))discard;', KEEP = 'if(any(greaterThan(abs(gl_FragCoord.xy-uW.xy),uW.zw)))discard;';
// 每帧一次：win 是 { x, y, w, h } 或者 null（合上），pr 一个像素点画几格，H 画面多高
export const aim = (win, pr, H) => win && win.w > .5 ? uW.value.set(win.x * pr, (H - win.y) * pr, win.w * pr, win.h * pr) : uW.value.set(0, 0, -1, -1);
const weave = (m, code, key) => {
  if (m.isShaderMaterial) { m.uniforms.uW = uW; m.fragmentShader = 'uniform vec4 uW;\n' + m.fragmentShader.replace(/void\s+main\s*\(\s*\)\s*\{/, s => s + code); return m; } // 自己写的着色器
  const f = m.onBeforeCompile, k = m.customProgramCacheKey(), at = '#include <emissivemap_fragment>', at2 = '#include <alphatest_fragment>'; m.onBeforeCompile = (s, r) => { f.call(m, s, r); s.uniforms.uW = uW; const t = s.fragmentShader.includes(at) ? at : at2; s.fragmentShader = 'uniform vec4 uW;\n' + s.fragmentShader.replace(t, t + '\n' + code); }; m.customProgramCacheKey = () => k + key; return m;
};
export const shell = m => weave(m, CUT, '|cut');
const reading={value:0};
export function inner(m,[r,g,b]=[.20,.23,.24]) {
  const lit=m.isMeshStandardMaterial||m.isMeshPhysicalMaterial;
  weave(m,KEEP+(lit?`totalEmissiveRadiance+=vec3(${r.toFixed(3)},${g.toFixed(3)},${b.toFixed(3)})*pow(saturate(normal.z),2.);`:''),`|in${r},${g},${b}`);
  if(!lit)return m;
  const old=m.onBeforeCompile,key=m.customProgramCacheKey();
  m.onBeforeCompile=(s,renderer)=>{
    old.call(m,s,renderer); s.uniforms.uReading=reading;
    s.fragmentShader='uniform float uReading;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
      if(uReading>.001){
        float rim=pow(max(0.,1.-abs(dot(normalize(normal),normalize(vViewPosition)))),1.72);
        float density=dot(outgoingLight,vec3(.26,.59,.15));
        float relief=.55+.18*normal.y-.14*normal.x;
        vec3 film=vec3(.005,.018,.024)+vec3(.55,.81,.91)*(density*relief+rim*.55);
        // 保留本来就有的过热、锈蚀和裂纹颜色，不能把坏件磨成一样。
        float hot=smoothstep(.02,.27,outgoingLight.r-outgoingLight.b);
        outgoingLight=mix(outgoingLight,film,uReading*(.76-.43*hot));
      }
      #include <opaque_fragment>
    `);
  };
  m.customProgramCacheKey=()=>key+'|probe-film';
  return m;
}
export function plate(w, h) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uW }, vertexShader: 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec4 uW;void main(){vec2 e=abs(gl_FragCoord.xy-uW.xy)/max(vec2(1.),uW.zw);float d=max(e.x,e.y);if(d>1.)discard;vec2 t=fract((gl_FragCoord.xy-uW.xy)/max(uW.z*.25,1.)+.5);float grid=1.-smoothstep(.0,.044,min(abs(t.x-.5),abs(t.y-.5)));gl_FragColor=vec4(vec3(.003,.009,.016)+vec3(.005,.016,.02)*(grid+.8*(1.-d)),1.);}' })); m.frustumCulled = false; return m; }

// ================= 手里的探针 =================
// 方屏正对玩家。仪器本身是空心镜架，透过它直接看到实际工作中的零件。
export class Probe {
  constructor(r, tools, parts, { show, front = 1 } = {}) { // front：探针画在坏处前面多远，世界单位
    Object.assign(this,{ r, tools, parts, show, front });
  }
  // live：正在修，没有暂停也没有结束。返回真：手里拿着的就是探针
  step(dt, faults, live) {
    const G = host.G, f = faults.find(f => f.x && (!f.done || f.x.o > 0)), x = f && live ? f.x : null, W = x ? x.win : null, pr = this.r.getPixelRatio(); aim(W, pr, Math.floor(G.h * pr) / pr); const on = W && W.w > .5; reading.value=on && x.on && !x.found ? x.o : 0; this.show && this.show(x && x.kind, !!on, f);
    if (!x || !x.on || G.paused) return false; const q = x.q || x.rest(), t = this.tools[XR]; this.tools.forEach((o, i) => o.visible = i === XR); this.parts.idle(dt, { on: true, tool: XR, held: x.held, bad: x.deaf > 0 }); const view=t.userData.mv.view;
    view.visible=!(W && x.o>.3);
    view.material.uniforms.time.value=G.now||0;
    view.material.uniforms.fault.value=x.deaf>0?1:0;
    const k = 2 * x.w / WIN.w, D = G.scr(x.pos).d - this.front; t.position.copy(G.wld(q.x, q.y, D)); t.quaternion.copy(G.cam.quaternion); t.scale.setScalar(k / (G.h / 2 / Math.tan(G.cam.fov * Math.PI / 360) / D)); G.tip = t.position; return true;
  }
}
