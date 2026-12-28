// 连招：一处坏，几件工具接着修。手势怎么算、一步接一步怎么走、新零件怎么递、焊完趁红吹凉、烧红趁热拧、续命针，都在这里。
// 这个文件不认识任何机器。机器只写：零件长什么样、每步用哪件工具、坏着的时候影响什么。试过的例子是 js/v8/faults.js。
//
// 一、先接一次（写在自己 game.js 的最后，G 和 A 都有了以后；js/xray.js、js/fog.js 也靠这一次）：
//   wire(G, A, { grip, size, … });
//   G 要有   scr(点) → { x, y, d, k }   wld(x, y, d) → 点   note(字, 点, 颜色)   rate(质量 1–4, 点, { w })   drop(秒) 这一下断了，几秒后才接着算   fx（js/fx.js）   hud   now   cam   h 画面多高
//            faults  cur（镜头推近的那处）  held  weld  spray  got（抓钳上夹着的新零件，没有是 null）   这几个字段这里会改：weld spray got held
//            可以没有：view 机位（每处的 view 要和它一样才算看得见） fl 工具飞过去几成 tip 钳口在哪 fz 手指放大几倍 over hard paused sayT
//            雾和探针还看：dist 镜头离看的地方多远   near 镜头推近了几成，0 到 1   ct 镜头到位几成
//   A 是声音，公用的 js/audio.js 就够
//   别的都写在第三个参数里，除了 grip、size，都可以不给：
//     grip         js/grip.js 的那个
//     size(f)      零件半径，世界单位。圈画多大、点多近算点中都看它
//     quick()      手上的活快几成，平常是 1
//     seams()      返回 Seams（在下面）或者自己写的一样的东西。有焊的才要给
//     stepped(f)   换了一步，或者凉了、又裂了。比如把“先修哪个”重新算一遍
//     stay(f)      换了一步，要不要不松手接着来。不写就是：手里这件正是下一步该用的第一件（吸完接着打）
//     knock(f)     敲了一下：工具往后顿、震一下
//     shot()       续命针打进去了：闪一下，数值模型那边也停住
//     gain(f)      修它每秒能赚多少，几处都要新零件时先递给最急的。不给就用 G.gain
//     flat(f, v)   方向 v 在推近以后的画面里是几个像素 { x, y }，往下为正。不给就按现在的镜头算
//     pump         气压枪的手柄在屏幕上朝哪边，弧度，往下为正，不写是 .42
//     say(字, 情绪)  小机器人说话     quiet(秒)  已经这么久没人说话了
//
// 二、写一处坏：
//   export class Clamp extends Fault {
//     constructor() { super({ label: '水管喷水', pos: V(1, .5, .3), steps: [{ k: IW, m: 'turn', n: 2, h: '顺时针画圈' }] }); }
//     fx(e) { e.cool *= .8; }           坏着的时候影响什么；修到一半看 this.st（第几步）、this.p（这步几成）
//     part() { return 卡箍的模型; }      画圈时跟着转的零件，绕自己的 z 轴
//   }
//   一步是 { k 第几件工具, m 手势, h 提示, t: [几秒内精准, 到位, 合格], want 先从小机器人手里接哪件新零件 }，t 不写有现成的。按手势另加：
//     turn   画圈      n 几圈  dir 1 顺时针 -1 逆时针
//     hold   按住      v 每秒几成  fire 真：手里是橙火  hot 真：喷的地方是烫的，喷凉了会叮叮响
//     pump   拉推活塞  dir 1 往回拉是吸 -1 往前推是打  oil 管子里是什么：old 脏油 new 新油 mud 泥 air 汽
//     tap    敲        n 几下
//     trace  描线      v 每秒追几小段。先调一次 this.cutline([点, 点, …], 每小段多长)
//     pull   夹住拖走  d 拖几像素  way 往哪边，弧度  k2 零件跟手几成。this.free 是假的时候拖不动
//     fit    拖回去装  要写 want，还要有 this.off：新零件递过来时离原位多远
//     scan   滑着找    交给 js/xray.js
//     light  拿火去点  碰上 0.3 秒就调 this.ignite()，“有油别点火”那种
//   机器可以写的（都可以不写）：
//     born() 刚坏   gone() 修好了，或者重开一局，恢复原样   on(v) 这一步每动一下：hold 给秒数，pump 给走了几成，tap 给第几下，trace 给第几小段
//     left(i) 第 i 步做完   put(点) 夹着的零件画在哪，null 是还在原处或者还没拿来   use(k) 拿着第几件来的   jet() 往外喷什么，给自己画
//     a() 工具对着哪   hole() 坏处在哪   need() 能用哪几件，该用的放第一个   upd(dt) 每帧，记得 super.upd(dt)
//
// 三、在 G 里接：
//   grip     new Grip({ …, stroke: (f, k, dk) => G.held === f && f.stroke(k, dk) })    有用气压枪的，这个回调要给，别的照旧：按下调 f.down(x, y)，返回 false 或者 f.done 就返回 false，不然 G.held = f；拖调 f.move(x, y)；抬手先把 G.held G.weld 清空，再调 f.up()
//   咬住     begin(f)                 点中了、工具也对：开始这一步的手势。手势怎么接也在里面，不用自己写 spec
//   对不对   fits(f, 第几件)
//   每帧     f.upd(shots.lag(f, dt))    按着的时候再调 G.held.hold(dt, 虚拟指针 x, y, 真实的 dt)。修好的 f.dead 会变成真，自己从 G.faults 里拿掉
//   换步     修完一步自己接下一步，镜头留在原处。每帧补一句：if (grip.t && !fits(grip.t)) { grip.free(); G.held = G.weld = null; }，凉了、又裂了要换回上一件时靠它松手。自己改了 st（比如灭完火回到吸油）就调 stepped(f)。f.done 以后停一下再把镜头退回去
//   递零件   offer() → { k 哪件, t 哪处要 } 或 null，给 hud 的 part；host.take: takePart, host.give: givePart
//   画       hud.frame 的 draw: p => draw(p, 咬着的那处)    tip: tip(咬着的那处)
//   手感     feel(G, A, { table, way: spin, hot: heat })    G.fire = lit()    hand.idle(dt, { …, stroke: stroke(f), oil: oil(f) })
//   点哪处   far(f, x, y) 离它几个像素，有缝的沿着缝量
import { THREE, V, TAU, clamp, lerp, rnd, grp } from './kit.js';
import { GR, TO, LN, PU } from './gear.js';
import {piston,drawHandle} from './workpiece.js';
import { FrostPatch, frostRadius, paintFrost,thermalProfile } from './frost.js';

export const host = {}; let G, A, grip, O; // host 给 xray.js、fog.js 用
export function wire(g, a, o) {
  G = g; A = a; grip = o.grip; O = { size: () => .12, quick: () => 1, pump: .42, stay: f => [].concat(f.need())[0] === G.hud.tool, gain: f => G.gain ? G.gain(f) : 1, say: (s, m) => G.say && G.say(s, m), quiet: s => G.sayT == null ? !(G.hud.sayT > 0) : G.sayT > s, flat: (f, v) => { const h = f.hole(), p = G.scr(h), q = G.scr(h.add(v)); return { x: q.x - p.x, y: q.y - p.y }; }, ...o }; Object.assign(host, O, { G, A });
}
const D2 = (a, x, y) => Math.hypot(x - a.x, y - a.y), fz = () => G.fz || (G.hud.touch ? 1.3 : 1), buzz = v => G.hud.buzz(v), tell = f => O.stepped && O.stepped(f);
export const qt = (t, [a, b, c]) => t < a ? 4 : t < b ? 3 : t < c ? 2 : 1; // 用了 t 秒算几分
export const here = f => f.view == null || G.view == null || f.view === G.view; // 这处在现在的机位里看得见

// ================= 手势 =================
export const ACT = {
  turn: {
    down(f, x, y) { const s = G.scr(f.a()); f.ta = Math.atan2(y - s.y, x - s.x); f.ac = f.wr = 0; A.click(); },
    move(f, x, y) {
      const s = G.scr(f.a()), { n, dir = 1, t = [3.5, 6, 11] } = f.s; if (D2(s, x, y) < 12) return; const a = Math.atan2(y - s.y, x - s.x); let d = a - f.ta; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; f.ta = a; d = clamp(d, -1, 1) * dir; f.idle = 0;
      if (d < 0) { f.wr -= d; if (f.wr > 2.2) { f.wr = 0; G.note('反了', f.a(), 1); A.slip(); } } else f.wr = 0; const p0 = f.p; f.p = clamp(f.p + d * O.quick() / TAU / n); f.ac += Math.abs(f.p - p0) * n * 12; if (f.ac > 1) { f.ac = 0; A.click(.6 + f.p * .4); }
      const q = f.part && f.part(); if (q) q.rotation.z -= (f.p - p0) * n * TAU * dir; f.on && f.on(); if (f.p >= 1) f.next(qt(f.tw, t));
    }, draw(f, o) { o.turn(o.at(f), f, f.s.dir || 1); },
  },
  paint: {
    move(f){
      const patch=f.coat;
      if(!patch || f.done)return;
      f.idle=0;
      if(patch.burst>0)G.spray=LN;
      if(patch.progress<=f.p)return;
      f.p=patch.progress;
      f.on?.(0);
      const mark=Math.floor(f.p*4);
      if(mark>patch.pips&&mark<4){patch.pips=mark;A.click(.36);buzz(6);}
      if(f.p>=1){
        G.spray=0;
        f.next(qt(f.tw,f.s.t||[1.25/f.s.v,2.4/f.s.v,5/f.s.v]));
      }
    },
    hold(f){G.spray=f.coat?.burst>0?LN:0;},
    draw(f,o){
      if(grip.t!==f||!f.coat)return;
      const a=o.at(f);
      paintFrost(o.p.g,f.coat,a.x,a.y,frostRadius(G.hud.H),G.now,G.hud.log.reduced,!G.hard);
    },
  },
  hold: { hold(f, gd, x, y, rd) { f.idle = 0; f.p = Math.min(1, f.p + rd * f.s.v * O.quick()); G.spray = f.s.k; f.on && f.on(rd); if (f.p >= 1) f.next(qt(f.tw, f.s.t || [1.25 / f.s.v, 2.4 / f.s.v, 5 / f.s.v])); }, draw(f, o) { if (f.touched) o.gauge(o.at(f), f.p, f); else o.mark(o.at(f), f); } },
  pump: { down(f) { f.idle = 0; }, stroke(f, k, dk) { f.idle = 0; f.p = lerp(f.p0 || 0, 1, k); f.on && f.on(dk); if (k >= 1) f.next(qt(f.tw, f.s.t || [1.4, 2.6, 5])); }, draw(f, o) { o.pump(f); } }, // 松手停在原处，再按接着来
  tap: { down(f) { const n = f.hit = (f.hit || 0) + 1; f.idle = 0; f.p = n / f.s.n; O.knock ? O.knock(f) : buzz([12, 18, 26]); f.on && f.on(n); if (n >= f.s.n) f.next(qt(f.tw, f.s.t || [1.8, 3.2, 6])); return false; }, draw(f, o) { o.tap(f); } }, // 点哪都算
  light: { down(f) { f.li = 0; G.weld = f; A.grab(); }, up() { G.weld = null; }, hold(f, gd, x, y, rd) { f.idle = 0; if ((f.li += rd) > .30) f.ignite(); }, draw(f, o) { o.mark(o.at(f), f); } },
  scan: { draw() { } },
  trace: { // 工具按自己的速度追着手，走太快就断。焊沿缝、切断都是它
    down(f) { G.weld = f; A.grab(); }, up() { G.weld = null; }, draw(f, o) { o.path(f); },
    hold(f, gd, x, y, rd) {
      f.idle = 0; const s = G.scr(f.at(f.i)), d = D2(s, x, y), n = f.L.length - 1, z = fz(); if (d > 88 * z) { f.cut += .7; A.slip(); G.note('太快', f.a(), 1); G.drop(.5); return; }
      let best = f.i, bd = d; for (let j = Math.floor(f.i); j < Math.min(n + 1, f.i + 26); j++) { const e = D2(G.scr(f.at(j)), x, y); if (e < bd) { bd = e; best = j; } } f.dev += Math.min(40, bd) * rd; f.dn += rd; const i0 = Math.floor(f.i); f.i = Math.min(n, f.i + clamp(best - f.i, 0, (f.s.v || 30) * rd * O.quick())); f.p = f.i / n;
      if (f.on) for (let j = i0; j < Math.floor(f.i); j++) f.on(j); if (f.i >= n - .01) { const m = f.dev / (f.dn || 1) / z; f.next((m < 11 ? 4 : m < 19 ? 3 : 2) - Math.min(2, f.cut)); }
    },
  },
  pull: {
    down(f) { f.hd = true; f.q = 0; A.grab(); }, up(f) { f.hd = false; f.jaw = null; f.q = 0; f.put(null); },
    move(f, x, y) {
      f.idle = 0; const h = G.scr(f.hole()), d = D2(h, x, y) / ((f.s.d || 100) * Math.min(1.2, fz())); if (f.free === false) { if (d > .5 && !(f.pin > 0)) { f.pin = .5; f.bad += .2; A.slip(); G.note('顶住了', f.a(), 1); G.drop(.25); ACT.pull.up(f); } return; }
      f.q = d; f.jaw = G.wld(lerp(h.x, x, f.s.k2 || 1), lerp(h.y, y, f.s.k2 || 1), h.d - .2); f.put(f.jaw); if (d >= 1) { A.pull(); f.hd = false; f.jaw = null; f.next(qt(f.tw, f.s.t || [3, 6, 11])); }
    }, draw(f, o) { const s = o.at(f); if (f.hd) o.gauge(s, f.q || 0, f); else o.mark(s, f); if (f.free === false) o.shut(s, f); else o.arrow(s, f); },
  },
  fit: {
    down(f) { f.hd = true; A.grab(); }, up(f) { f.hd = false; },
    move(f, x, y) { f.idle = 0; const h = G.scr(f.hole()); f.jaw = G.wld(x, y, h.d - .2); f.put(f.jaw); if (D2(h, x, y) < 24 * fz()) { f.hd = false; f.jaw = null; G.fx.spark(f.hole(), 16, 3, [2, 4, 7]); G.got = null; f.next(qt(f.tw, f.s.t || [3, 6, 11])); } },
    draw(f, o) { const h = G.scr(f.hole()), s = o.at(f); o.ring(h, f); if (!f.hd || D2(h, s.x, s.y) > 60) o.link(s, h); },
  },
};
// 几个点连成的线，切成每段 step 长的小段
export const seam = (P, step) => { const o = []; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.round(a.distanceTo(b) / step)); for (let j = 0; j < n; j++) o.push(a.clone().lerp(b, j / n)); } o.push(P[P.length - 1].clone()); return o; };

// ================= 一处坏 =================
// st 第几步  p 这步几成  tw 这步用了几秒  t 坏了多久  bad 失手扣几分  qs 每步几分  view 在哪个机位看得见  w 算多重  fix 大约几秒修好
export class Fault {
  constructor(o) { Object.assign(this, { t: 0, tw: 0, st: 0, p: 0, bad: 0, qs: [], done: false, dead: false, idle: 0, view: 'all' }, o); this.fix ??= 1 + 2.4 * this.steps.length; }
  get s() { return this.steps[this.st]; } get want() { return this.s.want || null; } need() { return this.s.k; } hint() { return [this.s.k, this.s.h]; }
  hole() { return this.pos.clone(); } a() { return this.want ? this.jaw ? this.jaw.clone() : grip.t === this ? this.hole().add(this.off) : this.hole() : this.hole(); } // 正在装新零件时，画圈的地方跟着零件走
  put() { } part() { return null; } upd(dt) { this.t += dt; if(this.coat && this.s?.m==='paint' && !this.done)this.coat.sync(this.p); if (this.touched) this.tw += dt; if (this.pin > 0) this.pin -= dt; if (this.want && !this.done) this.carry(G.got === this.want && grip.t === this); if (this.done) this.dead = true; }
  carry(on) { this.put(on ? G.fl < 1 && G.tip ? G.tip.clone() : this.a() : null); if (!on) this.jaw = null; } // 新零件还在小机器人手里时，坏处空着
  stroke(k, dk) { ACT.pump.stroke(this, k, dk); }
  cutline(P, step) { this.L = seam(P, step); this.i = this.dev = this.dn = this.cut = 0; } at(i) { return this.L[Math.max(0, Math.min(this.L.length - 1, Math.floor(i)))].clone(); }
  down(x, y) { this.touched = 1; this.idle = 0; const f = ACT[this.s.m].down; return f && f(this, x, y); } move(x, y) { const f = ACT[this.s.m].move; f && f(this, x, y); } up() { const f = ACT[this.s.m].up; f && f(this); } hold(...a) { const f = ACT[this.s.m].hold; f && f(this, ...a); } draw(o) { ACT[this.s.m].draw(this, o); }
  // 这一步做完：还有下一步就停在原处等换工具，没有了才算修好
  next(q) {
    const i = this.st; this.coat=null; this.qs.push(clamp(Math.round(q - Math.min(2, this.bad)), 1, 4)); this.bad = 0; this.left && this.left(i); if (i < this.steps.length - 1) {
      G.hud.log?.moveToNext(this,i,G.hud.tool,this.qs[this.qs.length-1]);
      this.st++; this.p = this.tw = this.q = this.hit = 0; this.touched = 0; this.jaw = null; stepped(this); return; }
    this.done = true; if (G.held === this || G.weld === this) G.drop(.25); A.seat(); this.gone && this.gone(); G.rate(Math.round(this.qs.reduce((a, b) => a + b, 0) / this.qs.length), this.hole(), { w: this.w || .55 + .5 * this.steps.length });
  }
}

// ================= 时间窗一：焊完趁红吹凉 =================
// 裂缝焊上，八秒没吹凉，从中间又裂开。P 是裂缝的几个点，ws 是第几步焊，下一步就是吹凉；前面、后面都可以再接别的步
//   class Core extends Weld { constructor() { super({ label: '水箱漏水', steps: [WELD, CHILL] }, [点, 点, …]); } fx(e) { … } born() { this.split(); } }
// born 里调 split() 才看得见裂缝：先吸掉油才露出来的，等到那时候再调。step 每小段多长，机器大就写大
export const WELD = { k: TO, m: 'trace', h: '顺着裂缝拖，别快' }, CHILL = { k: LN, m:'paint', v: .66, h: '来回涂，降温', hot: 1 };
let uid = 0; const COOL = 8;
// 只在进入最后两秒时给一个短促的机械预警，不能盖掉当前手势。
function warnWindow(f) {
  if(f.hot>2) { f.warned=false; return; }
  if(f.warned || f.hot<=0 || G.hard || G.cur && G.cur!==f)return;
  f.warned=true;
  const k=[].concat(f.need())[0];
  if(!Number.isInteger(k))return;
  G.hud.flash(k,'ask');
  G.hud.buzz([18,55,18]);
  A.click(.5);
}
export class Weld extends Fault {
  constructor(o, P, ws = 0, step = .021) { super(o); this.ws = ws; this.id = ++uid; this.cutline(P, step); }
  mid(k = .5) { return this.at(this.L.length * k); } hole() { return this.mid(); } a() { return this.st === this.ws ? this.at(this.i) : this.mid(); } get red() { return this.st === this.ws + 1; }
  split(k = 0) { if (this.mesh) { this.mesh.removeFromParent(); this.mesh.traverse(o => o.geometry && o.geometry.dispose()); } this.mesh = k == null ? null : O.seams().crack(this.L.slice(k), this.dark); } gone() { this.split(null); O.seams().glow(0, this.id); } // dark：裂缝里不透光
  on(j) { if (this.st === this.ws) O.seams().bead(this.at(j), !j, this.id); else if (this.red) { O.seams().glow(1 - this.p, this.id); if (Math.random() < .3) G.fx.steam(this.mid(rnd()), 1, { a: .22, s1: .4, life: .5 }); } }
  left(i) { if (i === this.ws) { this.split(null); this.hot = this.secs || COOL; } }
  upd(dt) { super.upd(dt); if (!this.red || this.done) return; if (!(G.held === this)) { this.hot -= dt; warnWindow(this); } if (this.hot < 3 && Math.random() < dt * 9) G.fx.spark(this.mid(rnd()), 2, 1.4); if (this.hot > 0) return; const S = O.seams(), k = Math.floor(this.L.length * .5); this.st = this.ws; this.qs.length = this.ws; this.i = k; this.p = k / (this.L.length - 1); this.dev = this.dn = 0; this.touched = 0; this.bad = 1; S.unbead(this.L.length - 1 - k, this.id); S.glow(0, this.id); this.split(k); A.burst(); G.note('又裂了', this.mid(.75), 0); tell(this); }
}
// 裂缝和焊道的样子。裂缝是一条黑边里透着亮；焊道是一粒一粒的鱼鳞，每粒自己有多烫：刚焊的发白，慢慢变红，吹凉以后是暗的钢色
//   const seams = new Seams(root, { r: .03 });   每帧 seams.step(dt)   开局 seams.clear()     r 一粒多大，别的跟着它放大
export class Seams {
  constructor(root, { r = .030, max = 700, col = [3.2, 1.35, .45] } = {}) {
    const S = (color, metalness, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...o }), bm = S(0x9aa0a3, .85, .40, { envMapIntensity: 1.3 }); bm.onBeforeCompile = q => { q.fragmentShader = q.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb*=1.-.45*clamp(vColor.r,0.,1.);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vColor.rgb;'); }; bm.customProgramCacheKey = () => 'bead';
    this.root = root; this.k = r / .030; this.n = max; this.h = new Float32Array(max); this.o = new Uint16Array(max); this.v = new Map(); this.lid = new Map(); this.x = new THREE.Matrix4(); this.c = new THREE.Color(); // o：这一粒是哪条焊道的，v：那条焊道有多红
    const b = this.b = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 12, 9), bm, max); for (let i = 0; i < max; i++) b.setColorAt(i, new THREE.Color(0)); b.count = 0; b.frustumCulled = false; b.receiveShadow = true; root.add(b);
    this.m = [new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: new THREE.Color(...col), opacity: .9 }), S(0x030303, 0, 1, { side: THREE.BackSide }), S(0x050302, 0, .35), S(0xd8b7a4, .3, .5, { side: THREE.BackSide })]; this.clear(); // 黑边只画背面，里面的亮线才露得出来
  }
  clear() { this.b.count = 0; this.i = -1; this.v.clear(); this.lid.clear(); this.up = false; }
  crack(P, dark) { const z = this.k, m = this.m, j = i => Math.sin(i * 12.9898) * .5 + Math.sin(i * 7.233) * .5, c = new THREE.CatmullRomCurve3(P.filter((_, i) => i % 3 === 0 || i === P.length - 1).map((p, i, Q) => i && i < Q.length - 1 ? p.clone().add(V(0, j(i) * .016 * z, j(i + 9) * .008 * z)) : p), false, 'catmullrom', .15), g = grp(new THREE.Mesh(new THREE.TubeGeometry(c, 90, (dark ? .021 : .024) * z, 6), m[dark ? 3 : 1]), new THREE.Mesh(new THREE.TubeGeometry(c, 90, (dark ? .013 : .011) * z, 5), m[dark ? 2 : 0])); this.root.add(g); return g; }
  // 焊一粒：first 是这条焊道的头一粒，id 是哪一条。glow(v, id) 整条有多红，unbead(n, id) 后面 n 粒裂掉
  bead(p, first, id) { const b = this.b, i = this.i = (this.i + 1) % this.n, s = 1 + Math.sin(i * 2.1) * .08; b.setMatrixAt(i, this.x.makeScale(s * .72, s * 1.12, s * 1.12).setPosition(p)); this.h[i] = 1.6; this.o[i] = id; this.v.set(id, .72); b.count = Math.max(b.count, i + 1); b.instanceMatrix.needsUpdate = true; }
  glow(v, id) { this.v.set(id, v); }
  unbead(n, id) { const b = this.b, m = this.x.makeScale(0, 0, 0); for (let i = b.count - 1; i >= 0 && n > 0; i--) if (this.o[i] === id) { b.setMatrixAt(i, m); this.o[i] = 0; n--; } b.instanceMatrix.needsUpdate = true; }
  step(dt) { const b = this.b; let n = 0; for (let i = 0; i < b.count; i++) { const h0 = this.h[i], h = this.h[i] = Math.max(this.v.get(this.o[i]) || 0, h0 - dt * 1.6, 0), q = h * h; if (h === h0 && !h) continue; b.setColorAt(i, this.c.setRGB(2.4 * q, .62 * q * h, .16 * q * q)); n++; } if (n) b.instanceColor.needsUpdate = true; }
  // 焊在会掀开的盖子上的：cover(id) 记下是哪条，tuck(真) 掀开时收起来，tuck(假) 盖回去再放出来。每帧调都行
  cover(id) { this.lid.set(id, new Map()); }
  tuck(on) { const b = this.b; if (on !== this.up && this.lid.size) for (let i = 0; i < b.count; i++) { const L = this.lid.get(this.o[i]); if (!L) continue; if (on) { const m = new THREE.Matrix4(); b.getMatrixAt(i, m); L.set(i, m); b.setMatrixAt(i, this.x.makeScale(0, 0, 0)); } else if (L.has(i)) b.setMatrixAt(i, L.get(i)); b.instanceMatrix.needsUpdate = true; } this.up = on; }
}

// ================= 时间窗二：先烧红，趁热拧；凉了重烧；不烧也能硬来 =================
// 换两步就是“冻脆趁冷敲”。第 hs 步是准备（按住），下一步是趁热干，secs 秒里没干完就凉，凉了退回去重来，已经拧开的不白费
//   准备那步写 or 就许硬来：{ k: DO.heat, m: 'hold', v: .6, fire: 1, h: '按住，烧红', or: { k: DO.turn, m: 'turn', n: 4.8, t: [6, 9, 14], h: '顺时针画圈' } }，n 写成几倍就慢几倍。硬来最多算合格
// 机器照着这几个数画：heat 准备了几成  this.warm 真：正热着，还剩 this.hot / this.secs  out 拧开了几成  char 烧黑了几成
//   tint() 每帧，时间只看零件的颜色，不另外画    strain() 硬来的时候每拧过一格    cooled() 凉了的那一下    late 凉了写什么字，不写是“凉了”
export class Hot extends Fault {
  constructor(o) { super({ heat: 0, hot: 0, out: 0, raw: 0, char: 0, secs: 6, hs: 0, ...o }); }
  get prep() { return this.st === this.hs; } get warm() { return this.st === this.hs + 1; }
  get s() { const s = this.steps[this.st]; return this.force && s.or || s; }
  need() { const a = this.steps[this.hs], b = this.steps[this.hs + 1]; return this.warm ? [b.k, a.k] : this.prep ? a.or ? [a.k, a.or.k] : a.k : this.s.k; } // 两件都能用，该用的排前面
  // 拿着哪一件来的：没烧红就拿扳手是硬拧；还红着又拿火来，从现在的颜色接着烧
  use(k) { const a = this.steps[this.hs]; if (this.warm && k === a.k) { this.st = this.hs; this.qs.length = this.hs; this.heat = clamp(this.hot / this.secs) * .9; this.hot = 0; } this.force = this.prep && !!a.or && k === a.or.k; if (this.prep || this.warm) this.resume(); }
  resume() { this.p = this.force || this.warm ? this.out : this.heat; if (this.s.m === 'tap') this.hit = Math.round(this.p * this.s.n); }
  on() { if (this.force || this.warm) { if (this.force) { this.raw += Math.max(0, this.p - this.out); if (Math.floor(this.p * 8) > Math.floor(this.out * 8)) { A.creak(); this.strain && this.strain(); buzz(16); } } this.out = this.p; } else if (this.prep) this.heat = this.p; }
  left(i) { if (i === this.hs) { this.hot = this.secs; } }
  upd(dt) {
    super.upd(dt); if (this.done) return; const work = G.held === this && this.prep && !this.force; if (this.warm) { this.hot -= dt; warnWindow(this); if (this.hot <= 0) this.cold(); } if (this.prep && this.heat > 0 && !work) { this.heat = Math.max(0, this.heat - dt * .14); if (!this.force) this.p = this.heat; } if (this.heat > .5 && this.st <= this.hs || this.warm) this.char = Math.min(1, this.char + dt * .5); this.tint && this.tint();
  }
  cold() { if (!G.hard) this.secs = Math.min(this.secs * 1.6, 20); /* 标准里凉一次，下回多留六成时间：不然手慢的人一直重来，永远修不好 */ this.st = this.hs; this.qs.length = this.hs; this.hot = this.heat = 0; this.tw = 0; this.force = grip.t === this && !!this.steps[this.hs].or; this.touched = +this.force; this.resume(); G.note(this.late || '凉了', this.hole(), 1); this.cooled && this.cooled(); tell(this); } // 扳手还咬着就变成硬拧，不用重新点
  next(q) { const hard = this.force || this.warm && this.raw > .4; if (this.force) { this.st = this.hs + 1; this.qs.length = this.hs; this.force = false; } super.next(hard ? Math.min(q, 2) : q); }
}

// ================= 一步接一步，和递零件 =================
export const fits = (f, k = G.hud.tool) => [].concat(f.need()).includes(k) && (!f.want || G.got === f.want);
// 开始这一步的手势。k 是手里第几件
export function begin(f, k = G.hud.tool) { f.use && f.use(k); f.p0 = f.s.m === 'pump' ? f.p : 0; f.idle = 0; grip.take(f, spec(f)); }
// 这一步做完，还有下一步：松开工具，镜头留在原处，工具栏里闪下一件。下一步还是这一件（吸完接着打），就不松手接着来
export function stepped(f) { G.held = G.weld = null; grip.free(); f.no = 0; A.seat(); buzz(24); G.fx.pop(f.hole(), .5); tell(f); if (G.cur === f && !f.want && !f.done && O.stay(f)) { f.p0 = 0; f.touched = 1; grip.take(f, spec(f)); } }
export const axis = () => ({ x: Math.cos(O.pump), y: Math.sin(O.pump) }); // 气压枪的手柄朝哪边：往这边拉是吸，反过来推是打
export function spec(f) {
  const m = f.s.m;
  if(m==='paint'){
    if(!f.coat || f.coat.step!==f.st){
      f.coat=new FrostPatch(f.s.v,thermalProfile(f,v=>G.scr(v),frostRadius(G.hud.H)));
      f.coat.step=f.st;
    }
    f.coat.sync(f.p);
    return {mode:'paint',patch:f.coat,radius:()=>f.coat?.profile.scale||frostRadius(G.hud.H),boost:()=>(f.sprayBoost||1)*O.quick()};
  }
  if (m === 'hold' || m === 'light') return { mode: 'hold' }; if (m === 'turn' || m === 'tap') return { mode: m }; if (m === 'pump') return { mode: 'pump', dir: f.s.dir, axis, travel: Math.max(12,120*(1-(f.p0||0))) }; if (m === 'trace') return { mode: 'trace', gain: 1, base: () => G.scr(f.L[0]) };
  if (m === 'pull') return { mode: 'drag', gain: 1.25 };
  return { mode: 'drag', gain: 1.25, max: 140, from: () => { const { x, y } = O.flat(f, f.off), l = Math.hypot(x, y) || 1, m = clamp(l, 72, 128) / l; return { x: x * m, y: y * m }; } };
}
// 要换新的那一步，小机器人手里拿着它；拿抓钳点一下，就夹在抓钳上
export function offer() { const c = G.cur, L = G.faults.filter(f => !f.done && f.want && here(f)), M = G.got ? L.filter(f => f.want === G.got) : L; if (!M.length) { G.got = null; return null; } const t = M.includes(c) ? c : M.reduce((a, f) => O.gain(f) > O.gain(a) ? f : a); return { k: t.want, t }; }
export function takePart() { const o = offer(); if (!o || G.got || G.hud.tool !== GR) return; G.got = o.k; buzz(18); A.grab(); }
export function givePart() { if (!G.got) return; G.got = null; A.click(.6); }

// ================= 续命针 =================
// 一局两支，气压枪打进总注油口，所有坏处停五秒。不是故障，不排队、不计分，关键数字也不涨
//   开局    shots.start(注油口在哪, 几支)
//   每步    f.upd(shots.lag(f, dt)); 数值模型走完以后 shots.step(dt)；雾也停：fog.step(shots.still > 0 ? 0 : dt, …)
//   点中    find 里 shots.open(手里第几件) 是真的时候，把 shots.aid 也算进去；它和一处坏一样点、一样推，咬住用 begin
//   打完    镜头退回去以后 shots.again()：还有就换新的一支
//   界面    hud.frame({ shots: shots.pips(), aid: shots.look(看得见注油口吗) })；draw 里 shots.draw(p)
export class Shot extends Fault {
  constructor(pos, o) { super({ aid: 1, label: '', pos, steps: [{ k: PU, m: 'pump', dir: -1, oil: 'new', h: '左上推，争取 5 秒' }], ...o }); }
  next() { this.done = true; G.held = null; shots.hit(); }
}
export const HALT = 5; // 一支停住几秒
export const shots = {
  n: 0, all: 2, still: 0, aid: null,
  start(pos, n = 2, o) { this.n = this.all = n; this.still = 0; this.make = () => new Shot(pos.clone(), o); this.aid = n > 0 ? this.make() : null; },
  lag(f, dt) { return this.still > 0 && !f.blind && !f.done && f.t > .6 ? 0 : dt; }, // 刚坏的先让它坏出来，藏着的不停
  step(dt) { this.still = Math.max(0, this.still - dt); if (this.aid) this.aid.upd(dt); },
  hit() { this.n--; this.still = HALT; A.shot ? A.shot() : A.toolDone(7, 4); buzz([20, 30, 40]); G.fx.pop(this.aid.hole(), 1, [3.2, 1.7, .4]); O.shot && O.shot(); },
  again() { this.aid = this.n > 0 ? this.make() : null; },
  open(k) { return !!this.aid && k === PU && !this.still; },
  pips() { return { k: PU, n: this.n, of: this.all, v: this.still / HALT }; }, look(on) { return on && !G.cur && !this.still && this.aid && !this.aid.done ? { n: this.n, t: this.aid, ...G.scr(this.aid.a()) } : null; },
  draw(p) { const q = G.scr(this.aid.a()), g = p.g; p.ring(q.x, q.y, 19); g.beginPath(); g.moveTo(q.x - 7, q.y); g.lineTo(q.x + 7, q.y); g.moveTo(q.x, q.y - 7); g.lineTo(q.x, q.y + 7); p.ink(3.5, '#ffb45a'); }, // 只在手里拿着气压枪、没咬着东西时画
};

// ================= 画面上的手势图，和给手感、工具用的几个数 =================
// 圈和箭头的画法都在 hud.pen
export const marks = {
  at: f => G.scr(f.a()), R: (s, f) => Math.max(24, O.size(f) * s.k * 1.25 + 7), on: f => grip.t === f && (G.fl ?? 1) >= 1, was: f => G.now - (f.bt || 0), busy: f => marks.on(f) && grip.touch && G.hud.idle < 1.2, // bt：什么时候咬上的，刚咬上时圈往里一收
  mark(s, f) { const o = marks, r = o.R(s, f); o.p.mark(s.x, s.y, r, o.on(f), o.was(f)); return r; }, gauge(s, q, f) { const r = marks.mark(s, f); marks.p.gauge(s.x, s.y, r, q); }, ring(s, f) { marks.p.ring(s.x, s.y, marks.R(s, f), true); },
  turn(s, f, d) { const o = marks; if (f.p > 0) o.gauge(s, f.p, f); else o.mark(s, f); if (!o.busy(f)) o.p.turn(s.x, s.y, o.R(s, f), d); }, arrow(s, f) { if (!marks.busy(f)) marks.p.arrow(s.x, s.y, marks.R(s, f), way(f)); }, link: (a, b) => marks.p.link(a, b),
  pump(f){
    const s=marks.at(f);
    if(!marks.on(f)){marks.mark(s,f);return;}
    if(!piston.visible||G.hard&&!grip.touch)return;
    drawHandle(marks.p.g,piston.u*G.hud.W,piston.v*G.hud.H,way(f),G.hud.log.reduced?0:G.now,grip.touch);
  },
  tap(f) { const s = marks.at(f); if (f.p > 0) marks.gauge(s, f.p, f); else marks.mark(s, f); },
  path(f){
    const index=Math.floor(f.i);
    const points=f.L.map((_,i)=>G.scr(f.at(i)));
    const left=points.slice(index);
    left[0]=marks.at(f);
    const cut=/割|切/.test(f.s.h||'');
    marks.p.path(left,marks.on(f),G.weld===f,points.slice(0,index+1),cut);
  },
  shut(s, f) { const p = marks.p, r = marks.R(s, f) + 11; p.arc(s.x, s.y, r); p.ink(5, '#ff5a3a', .9); }, // 这时候拔不动：外面套一圈红
};
export const draw = (p, f) => { marks.p = p; const a = f ? null : armed(); if (a && a.beat) f = a; /* 要踩点的，点之前就看得到节拍 */ if (f && !f.done) f.draw(marks); };
export const spin = f => f.s.dir || 1; // 画圈往哪边
// 拖的方向（屏幕角度，往下为正），给箭头和示范用
export const way = f => { const s = f.s; if (s.m === 'pump') return O.pump + (s.dir > 0 ? 0 : Math.PI); if (s.way != null) return s.way; if (s.m === 'fit') { const a = G.scr(f.a()), h = G.scr(f.hole()); return Math.atan2(h.y - a.y, h.x - a.x); } return 0; };
const along = f => { const a = G.scr(f.at(f.i)), b = G.scr(f.at(f.L.length - 1)); return Math.atan2(b.y - a.y, b.x - a.x); };
// 咬住以后的提示，直接给 hud.frame 的 tip
// 仅给已推近的工位显示下一步。仍由玩家点中那一处开始操作。
const armed=()=>{
  const f=G.cur;
  return f && !grip.t && !f.done && !f.dead && !G.airy && fits(f) && G.hud.host.ready() ? f : null;
};
// 换手中间也保留本工位的信息。只有选对的工具能得到 arm，切工具本身不会咬合。
export function tip(bit) {
  const f=bit || G.cur;
  if(!f || f.dead || f.done || !f.hint || (!bit && (f.blind || G.airy || !G.hud.host.ready())))return null;
  const chosen=G.hud.tool;
  const need=[].concat(f.need());
  const primary=need[0];
  if(!Number.isInteger(primary))return null;
  const part=!!f.want && G.got!==f.want;
  // 允许额外补喷或强行拆卸，但切换提示必须指向新步骤的首选工具。
  const waiting=!bit && (chosen!==primary||part);
  const tool=waiting ? primary : chosen;
  if(!G.hud.o.tools[tool])return null;
  const prefix=f.constructor.name+'/'+f.st+'/'+tool+'/';
  if(waiting){
    const text=part&&chosen===GR?(f.slot?'把火花塞拖进蓝圈':'把右边的零件拖进圈'):
      (chosen<0?'选':'换')+G.hud.o.tools[tool].name;
    const arm=!part && need.includes(chosen) ? {t:f,...G.scr(f.a())} : null;
    return {key:prefix+'pick',tool,text,target:f,waiting:true,arm};
  }
  let h=f.hint();
  // 已停止强行操作、换回标准工具，但还没点工位时，use() 尚未更新 force。
  if(!bit && h?.[0]!==chosen && f.steps?.[f.st]?.k===chosen) h=[chosen,f.steps[f.st].h];
  if(!h||!h[1])return null;
  const m=grip.mode;
  const action=!bit && f.beat && G.hud.log?.id==='clock' ? '圈合拢时点圈心' : h[1]==='↘' ? '向右下拉，吸走' : h[1]==='↖' ? '向左上推，打入' :
    f.force && bit ? (m==='tap'?'硬敲较慢':m==='turn'?'硬拧较慢':h[1]) : h[1];
  const direction=m==='turn'?spin(f):m==='drag'||m==='pump'?way(f):m==='trace'?along(f):0;
  // 剩余行程不是新的一步，不重启动作示范或把再次落指误判为换了操作。
  const text=bit && m==='pump' && !grip.touch && f.p<.08 ? (f.s.dir>0?'握住把手往外拉':'按住把手往里推') : bit && m==='pump' && f.p>=.78 && !grip.touch ?
    (f.s.dir>0?'再向右下拉一点':'再向左上推一点') : action;
  return {key:prefix+action,text,tool,target:f,waiting:false,arm:bit?null:{t:f,...G.scr(f.a())},way:direction};
}
export const heat = () => { const f = grip.t; return f && !f.done && f.s.hot ? 1 - f.p * .9 : 0; }; // 喷的地方多烫。不降到零：做完自己会叮两声，不用提前再叮一遍
export const lit = () => !!(grip.t && grip.t.s && grip.t.s.fire); // 手里是橙火
export const stroke = f => f && f.s && f.s.m === 'pump' ? f.s.dir > 0 ? f.p : 1 - f.p : null; // 活塞在哪
export const OIL = { old: [.10, .06, .05], new: [1.1, 1, .8], mud: [.26, .24, .20], air: [1, 3.2, 34] }; for (const k in OIL) OIL[k] = new THREE.Color(...OIL[k]); // 气压枪管子里是什么
export const oil = f => stroke(f) == null ? null : OIL[f.s.oil] || null;
export function far(f, x, y) { const s = G.scr(f.a()); let d = D2(s, x, y); if (f.L) for (let j = f.st === (f.ws || 0) ? Math.floor(f.i) : 0; j < f.L.length; j += 4) d = Math.min(d, D2(G.scr(f.L[j]), x, y)); return d; }
// 把一件工具摆在屏幕上 x y 处，离镜头 D 远。a 手柄朝哪边（逆时针），ty 翘起多少，z 模型一个单位画多少像素
const qa = new THREE.Quaternion(), eu = new THREE.Euler();
export function put(t, x, y, D, a, ty, z) { t.position.copy(G.wld(x, y, D)); t.quaternion.copy(G.cam.quaternion).multiply(qa.setFromEuler(eu.set(0, 0, a))).multiply(qa.setFromEuler(eu.set(0, -ty, 0))); t.scale.setScalar(z / (G.h / 2 / Math.tan(G.cam.fov * Math.PI / 360) / D)); G.tip = t.position; }
