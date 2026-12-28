// 咬住：工具选对以后留在零件上，手指挪到屏幕哪里都行，按相对动作算。
// 这个文件不认识任何机器。它只做一件事：把真手指的动作，换算成零件旁边的一根虚拟指针，再喂给机器原来的手势代码。
//
//   const grip = new Grip(host);
//   grip.take(t, spec)          咬住零件 t；手指已经按着就接着用，不用抬手
//   grip.down(x, y, first)      真手指按下。first 为真表示“点零件咬住”的那一下，不算动作
//   grip.move(x, y)  grip.up()  真手指移动、抬起。up() 返回 true 表示只是点了一下，没有动
//   grip.step(dt)               每帧一次
//   grip.free()                 松开
//   grip.broke(sec)             机器说这一下断了（断弧、滑脱）；sec 秒后手指还按着就重新起头
//
// spec.mode   turn  画圈：在哪画、画多大都行，只看转向
//             drag  拖：手指走多少，零件跟多少（乘 gain）。松手停在原处，再按接着拖
//             trace 描线：像触控板，按下从落点起，走 gain 倍；松手就停
//             hold  按住：焊枪对准一点加热
//             paint 液氮涂抹：相对移动喷头，进度由工件上新增的覆盖面积决定
//             tap   敲：点任何地方都算
//             pump  活塞：顺着手柄的方向拉或推。spec.dir 1 是往回拉（吸），-1 是往前推（打）；spec.axis 返回屏幕上手柄朝哪边 { x, y }，长度 1；
//                   spec.travel 手指走多少像素算一整下，不写是 120。有阻力，再快也要三分之一秒。松手停在原处，再按接着来
// spec.gain   数字，或返回数字的函数；机器放大缩小以后手指要走的距离不变，就靠它
// spec.from   drag 起手时零件已经离开原位多少 { x, y }（像素）
// spec.max    drag 最多离开原位多远（像素），拖过头也不会越拖越远
// spec.base   trace 用：返回一个不动的参照点 { x, y }，镜头推近时落点才不会漂
//
// host 要给六个函数，坐标都是屏幕像素：
//   at(t) → { x, y }            零件现在在哪（镜头在动、零件在转都没关系，每帧重新问）
//   press(t, x, y) → 真假       虚拟指针按下；返回 false 表示这一下已经办完，不用跟着动
//   drag(t, x, y)               虚拟指针移动
//   place(t, x, y)              只是把虚拟指针摆在这里（手指停着或抬着，镜头在动）
//   lift(t)                     虚拟指针抬起
//   notch(t)                    画圈每转过一格，拿来震动
//   stroke(t, k, dk)            活塞走到哪了，0 到 1；只有用到 pump 的机器要给
//
// 工具按手势认。每台机器有自己的工具表，每件写明用哪种手势（by），排第几、叫什么、长什么样都随意：
//   export const TOOLS = [{ name: '套筒', by: 'turn' }, { name: '胶枪', by: 'trace' }, …四到六件];
//   by     turn 画圈  drag 拖  trace 描线  hold 按住到完  fill 按到刻度线  tap 踩点敲  pump 拉推活塞  scan 滑着找
//   没写 by 的按它排第几算，顺序就是上面这六种：第一件画圈，第二件拖……前两台机器就是这样
// ways(TOOLS) 换成手势编号 [0, 2, …]，js/hand.js 和 js/feel.js 用它；MODE[编号] 是对应的 spec.mode
export const BY = ['turn', 'drag', 'trace', 'hold', 'fill', 'tap', 'fire', 'pump', 'scan'], MODE = ['turn', 'drag', 'trace', 'hold', 'hold', 'tap', 'trace', 'pump', 'drag']; // 6 是烧，工具表里写 fire 就行，不用写 by
export const ways = T => T.map((t, i) => { const k = t.by==='paint' ? 3 : t.by ? BY.indexOf(t.by) : i; if (k < 0) throw new Error(`${t.name}：没有 ${t.by} 这种手势`); return k; });

const TAU = Math.PI * 2, hyp = Math.hypot, wrap = a => a - TAU * Math.round(a / TAU), val = v => typeof v === 'function' ? v() : v ?? 1;
export const SLACK = 6, STEP = 6, REACH = 70; // 手指动几像素才算动；画圈每走几像素量一次方向；虚拟指针离零件多远画圈
const SPIN = TAU * 2.6; // 画圈最快一秒两圈半，手抖出来的小圈不能当成飞快地拧

export class Grip {
  constructor(host) { this.h = host; this.t = null; this.spec = null; this.v = null; this.touch = false; this.n = 0; this.ang = 0; this.dx = this.dy = this.k = 0; this.clear(); }
  clear() { this.wait = false; this.cool = 0; this.q = 1; this.notch = 0; this.dx = this.dy = 0; }
  get mode() { return this.t ? this.spec.mode : null; }
  get on() { return !!this.v; } // 虚拟指针正按着

  take(t, spec) {
    if (this.v && this.t) { this.v = null; this.h.lift(this.t); } this.t = t; this.spec = spec; this.clear(); this.n = 0; this.k = this.kw = 0; const f = val(spec.from); if (spec.from) { this.dx = f.x; this.dy = f.y; }
    this.wait = this.touch; this.x0=this.x; this.y0=this.y; this.mv = 0; this.tt = 0; // 手指一直按着（一处接一处地拧）：画圈不用重新起头，其余的动一动或按稳了再开始
  }
  free() { const t = this.t, v = this.v; this.t = this.v = null; this.clear(); if (t && v) this.h.lift(t); }
  broke(sec = .4) { this.v = null; this.cool = sec; this.dx = this.dy = 0; this.mv = 0; }

  // 虚拟指针该在哪
  nozzle(p){
    if(this.mode!=='paint')return p;
    const {patch,radius}=this.spec,r=radius();
    const o=patch.profile?.offset;
    return {...p,x:p.x+(o?.x||0)+patch.x*r,y:p.y+(o?.y||0)+patch.y*r};
  }
  spot() { const p = this.h.at(this.t), m = this.spec.mode; if (m==='paint')return this.nozzle(p); if (m === 'turn') return { x: p.x + Math.cos(this.ang) * REACH, y: p.y + Math.sin(this.ang) * REACH }; if (m === 'drag') return { x: p.x + this.dx, y: p.y + this.dy }; if (m === 'trace' && this.v) { const b = this.base(); return { x: b.x + this.dx, y: b.y + this.dy }; } return { x: p.x, y: p.y }; }
  base() { return this.spec.base ? this.spec.base() : { x: 0, y: 0 }; }
  start() { this.wait = false; if (!this.t || this.v || this.cool > 0) return; const v = this.spot(), t = this.t; this.n++; if (this.spec.mode === 'trace') { const b = this.base(); this.dx = v.x - b.x; this.dy = v.y - b.y; } if (this.h.press(t, v.x, v.y) !== false && this.t === t) this.v = v; }
  feed() { if (!this.v || !this.t) return; this.v = this.spot(); this.h.drag(this.t, this.v.x, this.v.y); }

  down(x, y, first) {
    this.touch = true; this.x = this.x0 = this.hx = x; this.y = this.y0 = this.hy = y; this.ha = null; this.mv = 0; this.tt = 0; if (!this.t) return; const m = this.spec.mode; this.wait = !!first;
    if (first) return; if (m === 'tap') { const t = this.t, p = this.spot(); this.n++; if (this.h.press(t, p.x, p.y) !== false && this.t === t) this.h.lift(t); } else if (m === 'hold' || m === 'trace') this.start();
  }
  move(x, y) {
    if (!this.touch) return; const dx = x - this.x, dy = y - this.y; this.x = x; this.y = y; this.mv += hyp(dx, dy); if (!this.t) return; const m = this.spec.mode, g = val(this.spec.gain);
    if (m === 'turn') { // 圆心在哪都不管：手指走的方向转过多少，就是拧了多少
      const l = hyp(x - this.hx, y - this.hy); if (l < STEP) return; const a = Math.atan2(y - this.hy, x - this.hx); this.hx = x; this.hy = y; let d = this.ha == null ? 0 : wrap(a - this.ha); this.ha = a; if (Math.abs(d) > 2.1) return; /* 原路折回，不是转 */ d = Math.max(-this.q, Math.min(this.q, d)); this.q -= Math.abs(d); if (!d) return;
      if (!this.v) this.start(); const k = Math.ceil(Math.abs(d) / .8); for (let i = 0; i < k && this.v; i++) { this.ang = wrap(this.ang + d / k); this.feed(); } if (this.t && (this.notch += Math.abs(d)) > TAU / 12) { this.notch = 0; this.h.notch && this.h.notch(this.t); } return;
    }
    if(m==='paint'){
      const {patch,radius,boost}=this.spec, r=radius();
      const first=!this.v;
      if(first){
        if(hyp(x-this.x0,y-this.y0)<SLACK)return;
        const p=this.h.at(this.t),o=patch.profile?.offset,u=(this.x0-p.x-(o?.x||0))/r,w=(this.y0-p.y-(o?.y||0))/r;
        // 落在工作区内可直接涂；在外面起手，保留上次位置并用相对位移。
        if(Math.abs(u)<1.18&&Math.abs(w)<.83)patch.position(u,w);
        this.start();
        if(!this.v)return;
      }
      patch.stroke((first?x-this.x0:dx)/r,(first?y-this.y0:dy)/r,boost?.()||1);
      this.feed();
      return;
    }
    if (m === 'pump') { const a = this.spec.axis ? this.spec.axis() : { x: 1, y: 0 }, d = (dx * a.x + dy * a.y) * (this.spec.dir || 1); this.kw = Math.max(this.k, Math.min(1, this.kw + d / (this.spec.travel || 120))); if (!this.v && this.mv >= SLACK && d > 0) this.start(); return; }
    if (m === 'tap' || m === 'hold') return; if (this.mv < SLACK && !this.v) return; if (!this.v) this.start(); if (!this.v) return;
    const t = this.t, n = m === 'drag' ? Math.ceil(hyp(dx, dy) * g / 16) || 1 : 1, M = val(this.spec.max ?? 0); // 拖：甩得再快也一小步一小步走，不会从要对准的地方跳过去
    for (let i = 0; i < n && this.v && this.t === t; i++) { this.dx += dx * g / n; this.dy += dy * g / n; const l = hyp(this.dx, this.dy); if (M && l > M) { this.dx *= M / l; this.dy *= M / l; } this.feed(); }
  }
  // 从托盘一笔落到孔位。和点接、再拖走同一个工件的判断，保留手指的实际落点。
  fitAt(x,y) {
    if(!this.t || this.t.s?.m!=='fit' || this.mode!=='drag' || this.touch || this.v)return;
    const hole=this.h.at(this.t);
    this.dx=x-hole.x;this.dy=y-hole.y;
    this.start();
    this.feed();
  }

  pumpTo(next) {
    const t=this.t, old=this.k;
    // 120px 行程只剩不到半个指尖时，圆头描边看起来已经闭合。活塞、黄圈和完成用同一个终点。
    const span=this.spec.travel||120;
    this.k=next>=.5 && (1-next)*span<=6.0001 ? 1 : Math.max(this.k,next);
    if (this.k<=old) return;
    const delta=this.k-old;
    if ((this.notch+=delta)>.125) {
      this.notch=0;
      this.h.notch?.(t);
    }
    if (this.t===t) this.h.stroke?.(t,this.k,delta);
  }
  up(cancel=false) {
    const tap=this.mv<10 && this.tt<.35 && !(this.v && this.mode==='pump');
    this.touch=false;this.wait=false;
    const t=this.t, mode=this.mode;
    // 手已经拉到头而动画还在跟随时，按实际手势结算。切后台或中断不能替人完成。
    if (!cancel && this.v && mode==='pump' && !tap && this.kw>this.k) this.pumpTo(this.kw);
    if (this.t===t && this.v && (mode==='hold'||mode==='paint'||mode==='trace'||mode==='pump')) {
      this.v=null;
      this.h.lift(t);
    }
    return tap;
  }

  step(dt) {
    this.tt += dt; this.q = Math.min(1.2, this.q + SPIN * dt); if (!this.t) return; const m = this.spec.mode;
    if(m==='paint')this.spec.patch.burst=Math.max(0,this.spec.patch.burst-dt);
    if (this.cool > 0) { if ((this.cool -= dt) <= 0) { this.cool = 0; if (this.touch && m === 'trace') this.start(); } return; }
    if (this.wait && this.touch && m === 'hold' && this.tt > .2) this.start(); // 点零件的那一下没有抬手：按稳了就开始
    if (m==='pump') {
      if (!this.v) { this.kw=this.k; return; }
      const t=this.t;
      this.pumpTo(Math.min(this.kw,this.k+dt*3));
      if(this.t!==t || !this.v)return;
    }
    if (!this.v) return; this.v = this.spot(); if (m === 'hold' && this.touch) this.h.drag(this.t, this.v.x, this.v.y); else this.h.place(this.t, this.v.x, this.v.y);
  }
}
