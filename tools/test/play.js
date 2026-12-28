// 手：看着屏幕上的圈、箭头、虚线和刻度决定怎么动，用一根拇指打完一局
import { Helm } from './helm.js';
import { Thumb } from './thumb.js';
import { Look } from './look.js';
const TAU = Math.PI * 2, DT = 1 / 60, er = a => (Math.random() - .5) * a, hyp = Math.hypot;
let ch; const breathe = () => new Promise(r => { ch ||= new MessageChannel(); ch.port1.onmessage = r; ch.port2.postMessage(0); }); // 网页在后台时 setTimeout 一秒才响一次，用它代替

export class Player {
  constructor(win, { side = 1, slow = 1, watch = false, raceCrew = false } = {}) {
    Object.assign(this, { w: win, slow, watch, time: 0, taps: 0, k: 0, raceCrew, reaction:0, dualTaps:0, overlaps:0 }); win.JH_HOLD = win.JH_BOT = true; win.navigator.vibrate = () => true; this.look = new Look(win); this.hud = this.look.hud; if (this.hud.P?.steer) this.helm = new Helm(this); this.thumb = new Thumb(win, side); this.render = win.JH.r.render;
    const b = win.document.getElementById('boot'); if (b) b.style.display = 'none'; // 载入画面
    const s = win.document.createElement('style'); s.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}'; win.document.head.append(s); // 淡入淡出都跳过，量到的才是停稳的样子
    if (!watch) win.JH.r.render = () => { }; win.JH.A && (win.JH.A.on = false);
  }
  // 另一只拇指只看仪表提示、颜色与换挡文字。维修手继续原动作，不直接调游戏指令。
  crewStep(release = false) {
    const h=this.hud, node=h.e.pal, f=this.finger;
    if (f) {
      if(!release && (f.left-=DT)>0)return;
      f.target.dispatchEvent(new this.w.PointerEvent('pointerup',{...f.e,buttons:0}));
      this.finger=null;return;
    }
    if (release || !h.live() || h.one || h.stuck || h.les || h.calling || h.palBusy || h.pid!=null) {
      this.reaction=0;return;
    }
    const act=this.look.d.act;
    // 熟手在入弯时早点收油，直路更早恢复，不改变游戏的计时。
    const releaseAt=this.cornering ? (act?.bend ? .37 : .66) : .48;
    const flip=act?.command!=null ? act.command!==h.held : act &&
      (h.held ? !act.oilTurn && act.v<releaseAt :
       act.oilTurn || act.v>=act.line || act.bend && act.v>=(this.cornering?.55:.66));
    if(!flip){this.reaction=0;return;}
    if((this.reaction+=DT)<.43*this.slow)return;
    this.reaction=0;
    const r=node.querySelector('.ring').getBoundingClientRect(), x=r.x+r.width/2, y=r.y+r.height/2;
    const target=this.w.document.elementFromPoint(x,y);
    if(!node.contains(target)){this.look.worst('左下换挡被遮住');return;}
    const e={pointerId:8,pointerType:'touch',isPrimary:!this.thumb.on,button:0,buttons:1,
      bubbles:true,cancelable:true,clientX:x,clientY:y};
    const held=h.grip.t;
    this.finger={target,e,left:.066};this.dualTaps++;
    target.dispatchEvent(new this.w.PointerEvent('pointerdown',e));
    if(this.thumb.on && held) {
      this.overlaps++;
      if(h.grip.t!==held)this.look.worst('换挡时维修脱手');
    }
  }
  free(hold) { if(this.raceCrew)this.crewStep(true); this.helm?.release(); this.thumb.up(); this.look.undo.forEach(f => f()); this.w.JH.r.render = this.render; this.w.JH_HOLD = !!hold; } // 还原，hold 为真就停在原处
  async step(n = 1) { for (let i = 0; i < n; i++) { this.w.JH.frame(DT, true); this.helm?.step(DT); if(this.raceCrew)this.crewStep(); this.time += DT; this.thumb.since += DT; if (++this.k % 3 === 0) this.look.check(this.thumb, DT * 3); if (this.watch) { this.thumb.draw(); await new Promise(r => this.w.requestAnimationFrame(r)); } else if (this.k % 120 === 0) await breathe(); } }
  sec(s) { return this.step(Math.max(1, Math.round(s * 60))); }
  async until(f, s) { for (let i = 0; i < s * 60; i++) { if (f()) return true; await this.step(); } return false; }

  // ---- 点一下 ----
  async tap(x, y) {
    this.taps++;
    // 单指咬着工具时，换档在抬手才触发。分别量两次派发，别把中间的剧情动作算给这次点击。
    const h=this.hud, before=h.held;
    this.thumb.down(x, y);
    const down=h.held!==before;
    await this.step(4);
    const pressed=h.held;
    this.thumb.up();
    const up=h.held!==pressed;
    await this.step(2);
    return down||up;
  }
  async tool(k) { const b = this.look.rect(this.hud.tools[k]); await this.tap((b.l + b.r) / 2, (b.t + b.b) / 2); }
  async blank() { const p = this.empty(this.bn = (this.bn || 0) + 1); if (p) await this.tap(p.x, p.y); await this.sec(.8); } // 点空白处：松开，或者退回全景
  async card() { const b = this.hud.e.cards.querySelector('button'); if (!b) return; const q = this.look.rect(b), t = b.t; await this.tap((q.l + q.r) / 2, (q.t + q.b) / 2); await this.sec(1.2); const s = (this.look.d.spots || []).find(s => s.t === t); if (s && !this.look.t && !this.clear(s)) this.look.worst('点了故障牌，转过去看不到那处的圈', 1, this.look.kind(t)); } // 点最前面的故障牌，镜头移过去
  empty(k = 0) { // 屏幕上的空白处；k 换一处，点到别的零件时下次就换个地方点
    const h = this.hud, L = [[.3, .5], [.7, .5], [.18, .6], [.82, .45], [.25, .65], [.75, .65], [.35, .75], [.65, .35], [.12, .72], [.5, .5]].map(([x, y]) => ({ x: h.W * x, y: h.H * y })).filter(p => !h.host.find(p.x, p.y) && this.clear(p)); return L[k % L.length];
  }
  spot() { const S = (this.look.d.spots || []).filter(s => this.clear(s)); return S.find(s => s.top) || S[0]; } // 最亮的那个圈；在画面外、被界面盖住的点不到
  clear(p) { return this.w.document.elementFromPoint(p.x, p.y) === this.hud.cv; }
  asked() { return this.hud.tools.findIndex((b, i) => i !== this.hud.tool && b.classList.contains('ask')); } // 只认此刻画面里还在闪的工具
  need(t) { return [].concat(this.hud.host.need(t))[0]; } fits(t) { return this.need(t) === this.hud.tool; } // 能用的不止一件时，该用的排第一

  // ---- 咬住以后：拇指停在屏幕一侧，不碰零件。每次起手的位置都换一换 ----
  home() { const h = this.hud, e = [.10, .16, .13, .20][this.hm = ((this.hm ?? -1) + 1) % 4], y = [.62, .56, .68][this.hm % 3]; return { x: h.W * (this.thumb.side > 0 ? 1 - e : e), y: h.H * y }; }
  async work(t) {
    const h = this.hud, L = this.look, T = this.thumb, tip = () => L.d.tip ? L.d.tip.key : '', k0 = tip(), same = () => h.on && L.t === t && !t.done && this.fits(t) && tip() === k0 && !this.near(), c = this.home(), v = 1 / this.slow; L.pen = {}; await this.step(2); if (!same()) return; const m = L.mode, way = (L.d.tip && L.d.tip.way) || 0;
    if (m === 'turn') { const d = (L.pen.turn && L.pen.turn[3]) || way || 1; let a = -1, x = 0, y = 0; T.down(c.x + Math.cos(a) * 36, c.y + Math.sin(a) * 36); for (let i = 0; i < 900 && same(); i++) { a += d * DT * TAU * (this.rev ? this.rev(t) : 1.6) * v; x += (er(20) - x) * .1; y += (er(20) - y) * .1; T.move(c.x + Math.cos(a) * 36 + x, c.y + Math.sin(a) * 36 + y); await this.step(); } }
    else if (m === 'drag' || m === 'pump') { const a = L.pen.arrow ? L.pen.arrow[3] : way, l = 150, n = Math.ceil(l / (420 * v) / DT), x = c.x - Math.cos(a) * l / 2, y = c.y - Math.sin(a) * l / 2; T.down(x, y); for (let i = 1; i <= n && same(); i++) { T.move(x + Math.cos(a) * l * i / n + er(4), y + Math.sin(a) * l * i / n + er(4)); await this.step(); } }
    else if (m === 'paint') await this.coat(same,c,v);
    else if (m === 'trace') await this.trace(same, c, v);
    else if (m === 'tap') await this.beat(same, c);
    else { T.down(c.x, c.y); const e = er(.04 * this.slow); for (let i = 0; i < 720 && same(); i++) { const q = L.pen.level; if (q && q[2] >= q[3] + e) break; await this.step(); } }
    T.up(); await this.step(m === 'drag' ? 18 : m === 'pump' ? 6 : 3);
  }
  async coat(same,c,v) {
    // 与玩家一样从空处起手，横扫后挪一排。只读取工位半径，不读取覆盖遮罩。
    const r=this.hud.grip.spec.radius(), T=this.thumb;
    let x=c.x,y=c.y;
    T.down(x,y); await this.step(3);
    for(let j=0;j<3&&same();j++){
      for(const [a,b] of [[-.85,-.33],[.85,-.33],[.85,.33],[-.85,.33],[-.85,0],[.85,0]]){
        if(!same()||this.singleShift())return;
        const x0=x,y0=y,x1=c.x+a*r,y1=c.y+b*r;
        const n=Math.max(3,Math.ceil(Math.hypot(x1-x0,y1-y0)/(246*v*DT)));
        for(let i=1;i<=n&&same();i++){
          x=x0+(x1-x0)*i/n;y=y0+(y1-y0)*i/n;
          T.move(x+er(1.2),y+er(1.2));await this.step();
        }
      }
    }
  }
  async trace(same, c, v) { // 看着亮点往虚线前面一点的地方推，像用触控板
    const { hud: h, look: L, thumb: T } = this, g = () => { const k = h.grip.spec.gain; return (typeof k === 'function' ? k() : k) || 1; }; let { x, y } = c, idle = 0; T.down(x, y);
    for (let i = 0; i < 1500 && same(); i++) {
      if(i>5 && this.singleShift())return; // 抬手刹车后再从已有焊道续上
      const P = L.pen.path && L.pen.path[0], q = h.grip.v; if (!P || !q) { await this.step(); if (++idle > 50) return; continue; } idle = 0; // 断了：先停住，等它自己接上，接不上就重新按
      let to = P[P.length - 1]; for (let j = 0, s = 0; j < P.length; j++) { s += j ? hyp(P[j].x - P[j - 1].x, P[j].y - P[j - 1].y) : 0; if (s > 16) { to = P[j]; break; } }
      const dx = (to.x - q.x) / g(), dy = (to.y - q.y) / g(), l = hyp(dx, dy) || 1, k = Math.min(1, 120 * v * DT / l); x += dx * k + er(1.5); y += dy * k + er(1.5); if (x < 8 || y < 8 || x > h.W - 8 || y > h.H - 8) return; T.move(x, y); await this.step(); // 快到屏幕边就抬手，换个地方接着推
    }
  }
  async beat(same, c) { // 圈缩到底时点一下，早一点晚一点都有。没有圈也不变红的（敲碎），直接一下一下敲。机器自己画的节拍（比如转圈的点）没有圈，看它变红
    const L = this.look, pen = this.hud.pen, late = er(.10 * this.slow); let q0 = null, r = 1, was = true; await this.step(2); const free = !L.pen.beat && pen.hot === undefined; for (let i = 0; i < 400 && same() && !free; i++) {
      L.pen.beat = null; await this.step(); const b = L.pen.beat; if (!b) { if (pen.hot && !was) { await this.sec(.10 + late / 2); break; } was = pen.hot; continue; }
      const q = b[3]; if (q0 != null && q < q0) r = (q0 - q) / DT; if (q / r < Math.max(0, late) + .017 || q0 != null && q > q0 + .5) { if (late < 0) await this.sec(-late); break; } q0 = q;
    }
    if (!same()) return; this.thumb.down(c.x, c.y); await this.step(4); if (free) { this.thumb.up(); await this.sec(.18 * this.slow); }
  }

  // ---- 现场的人、来电、看穿 ----
  // 该让就让：来电点一下下一句；第一次教学照着字按住、松手；头像红了、手上又没活，就按住等它退（两档对称的写 act.even，红了就换到另一档，不用换回来）；“看穿”亮了就点，看一会儿，挑出不对劲的那个
  singleShift() {
    const h=this.hud,a=this.look.d.act;
    if(!this.cornering || this.raceCrew || !this.look.d.race || !a || h.one || a.stuck ||
        h.stuck || h.palBusy || a.command!=null || this.look.d.hunt)return false;
    if(h.held)return !a.oilTurn && a.v<(a.bend&&!a.exit?.46:.66);
    return a.oilTurn || a.v>=a.line || a.bend && !a.exit && a.v>=.56 || ['减速泄压','减速护带','防串火','先降压'].includes(a.advice);
  }
  async story() {
    const h = this.hud; if (await this.rising()) return true; if (h.one && !h.calling && !h.paused && h.host.live()) { await this.sec(.8 * this.slow); const o = h.one, b = o && this.look.rect(h.e.pal.querySelector('.ring')); if (b) { await this.tap((b.l + b.r) / 2, (b.t + b.b) / 2); if (h.one === o && h.host.live()) this.look.worst('左下角那个词点了没反应'); } return true; } if (h.calling) { await this.sec(.9 * this.slow); if (h.calling) await this.tap(h.W * .5, h.H * .5); return true; } if (h.les && h.P.flip) { await this.sec(.7 * this.slow); const l = h.les; if (l && (!!h.held!==l.target || l.st===1)) await this.flip(); return true; } if (h.les && !h.held) { await this.sec(.6 * this.slow); await this.press(() => !h.les || h.les.st === 1); return true; }
    if (this.look.d.hunt) { await this.hunt(); return true; } const fog = this.look.d.fog; if (fog && !this.look.t && h.host.ready() && !this.spot() && fog.at.some(p => p.v > .6)) { await this.wipe(fog, fog.at.find(p => p.v > .6)); return true; }
    const aid = this.look.d.aid, hot = this.look.d.act; if (aid && aid.n && !this.look.t && h.host.ready() && !this.aided && (this.look.d.cards || []).length > 1 && hot && hot.v > (hot.rise ? hot.line * .5 : .82) && this.clear(aid)) { this.aided = 1; await this.shoot(aid); return true; }
    if (h.P && h.P.flip && !h.held && !h.stuck && h.e.pal.classList.contains('ask')) { await this.sec(.3 * this.slow); await this.flip(); return true; } // 键闪了：手上这处正被带得拿不稳，换到后一档再接着修，修完再换回来
    // 油门指令由第二根手指负责时，不允许维修指也去点同一按钮。
    // 否则第 0.4 秒启动的点击会和另一指 0.43 秒的反应重叠。
    { const a = this.look.d.act; if (!(this.raceCrew && a?.command!=null) && h.P && h.P.flip && a && a.want && !a.stuck && !h.stuck) { await this.sec(.4 * this.slow); const b = this.look.d.act; if (b && b.want && !b.stuck) await this.flip(); return true; } } // 机器说得清什么时候该换档的，在 act 里给 want：画面上已经看得出来该换了
    // 单手也可以按赛道颜色提前收油，等本次手势结束后才有空换挡。
    if(!this.thumb.on && this.singleShift()) {
      await this.sec(.34*this.slow); if(this.singleShift())await this.flip(); return true;
    }
    if (this.look.d.seeing) { await this.sec(2 * this.slow); const o = h.host.odd && h.host.odd(); if (o && this.look.d.seeing) await this.tap(o.x + er(20), o.y + er(20)); await this.sec(.5); return true; } if (this.look.t) return false;
    const a = this.look.d.act; if (h.P && h.P.flip) { if (!this.raceCrew && !(this.cornering && this.look.d.race) && a && a.want == null && !a.stuck && !a.rise && (h.held && !a.even ? a.v < a.line - .30 : a.v >= a.line)) { await this.sec(.3 * this.slow); await this.flip(); return true; } } else if (a && !a.steer && a.line != null && a.v >= a.line && !a.stuck) { await this.sec(.3 * this.slow); await this.press(() => { const b = this.look.d.act; return !b || b.stuck || b.v < b.line - .20; }); return true; }
    if (this.look.d.look) { await this.sec(.6 * this.slow); const b = this.look.rect(h.e.eye); await this.tap((b.l + b.r) / 2, (b.t + b.b) / 2); if (!this.look.d.seeing) await this.sec(.3); if (!this.look.d.seeing) this.look.worst('点了看穿没反应'); return true; } return false;
  }
  // 圈跟着手上的活涨、按下那一档也让它涨的机器（act 里给 rise）：涨到线的六成就停手，换到不涨的那一档，等它退下去；退到四分之一再换回来。拿探针找东西时一直用不涨的那一档
  async rising() {
    const h = this.hud, a = this.look.d.act; if (!a || !a.rise || h.calling || h.les || a.stuck || !h.on) return false; if (a.v > a.line * .62) this.hot = true; else if (a.v < a.line * .38) this.hot = false;
    if (h.held && (this.hot || this.look.d.hunt)) { await this.sec(.3 * this.slow); await this.flip(); return true; } if (this.hot) { await this.step(6); return true; } if (!h.held && a.v < a.line * .25 && !this.look.d.hunt) { await this.sec(.3 * this.slow); await this.flip(); return true; } return false;
  }
  // rev(t) 一秒画几圈，平常 1.6；快慢有讲究的机器（画快会冲）由子类给
  near() { const a = this.look.d.act; return !!(a && a.rise && a.v > a.line * .74); } // 快到线了，手上先停
  async flip() { const h = this.hud, b = this.look.rect(h.e.pal.querySelector('.ring')), was = h.held; const changed=await this.tap((b.l + b.r) / 2, (b.t + b.b) / 2); if (!changed && h.held === was && !h.stuck && h.host.live()) this.look.worst('点左下角的键没反应'); } // 点一下换一档；键正锁着、这局刚结束，都不算没反应
  async grab() { const h = this.hud; await this.sec(.4 * this.slow); const b = this.look.rect(h.e.part.querySelector('.plate')); await this.tap((b.l + b.r) / 2, (b.t + b.b) / 2); if (!h.got && h.pt && h.host.live()) this.look.worst('点了新零件没拿到'); }
  // 坏在哪没有圈，要拿探针找：机器在这一帧的数据里给 hunt { a b 能滑的一段的两头, ox oy 看的地方离手指多远, see 窗里看得见的坏处在哪（没有就是空）, deaf 窗关着 }。一头滑到另一头，看见了就回去停住。竖着找的 kind 是 up；在一块面上找的多给 path 一行一行该经过的点、hand(点) 屏要在那儿时手指放哪
  async hunt() {
    const T = this.thumb, q = () => this.look.d.hunt, at = k => { const l = q(); return l && { x: l.a.x + (l.b.x - l.a.x) * k - l.ox, y: l.a.y + (l.b.y - l.a.y) * k - l.oy + 6 }; }, to = async (g, v, f) => { for (let i = 0; i < 600; i++) { const p = g(); if (!p) return; const dx = p.x - T.x, dy = p.y - T.y, d = hyp(dx, dy), s = Math.min(1, v * DT / (d || 1)); T.move(T.x + dx * s, T.y + dy * s); await this.step(); if (d < 3 || f && f()) return; } }; await this.sec(.5 * this.slow); const t0 = this.time; let way = 1, i = 0; const end = () => { const l = q(); return l && (l.path ? l.hand(l.path[i]) : at(way ? 1.02 : -.02)); }; let p = q() && q().path ? end() : at(-.02); if (!p) return; T.down(p.x, p.y); await this.sec(.3);
    while (q() && this.time - t0 < 60) { let c = null, n = 0; await to(end, 170 / this.slow, () => { const l = q(); if (l && l.see) c = { ...l.see }; return c && (n += DT) > .24 * this.slow; }); if (!q()) break; if (!c) { const l = q(), n = l.path ? l.path.length : 0; if (!n || i + (way || -1) < 0 || i + (way || -1) >= n) way = 1 - way; if (n) i += way || -1; continue; } const e = er(10); await to(() => { const l = q(); if (!l) return null; if (l.path) { const h = l.hand(c); return { x: h.x + e, y: h.y }; } return l.kind === 'up' ? { x: T.x, y: c.y - l.oy + e } : { x: c.x - l.ox + e, y: T.y }; }, 260 / this.slow); let w = 0; while (q() && !q().deaf && w++ < 100) { T.move(T.x + er(1.5), T.y + er(1.5)); await this.step(); } await this.until(() => !q() || !q().deaf, 2); }
    T.up(); await this.step(2); if (q()) this.look.worst('拿着探针找不到坏处');
  }
  // 续命针：机器给 aid { n 还剩几支, t 注油口, x y }。换上能打的那件，点注油口，剩下的和修东西一样。一局试一次
  async shoot(p) { const h = this.hud, k = this.need(p.t); await this.sec(.4 * this.slow); if (h.tool !== k) await this.tool(k); await this.until(() => h.host.ready(), 1); const q = this.look.d.aid; if (!q || h.on && this.look.t) return; await this.tap(q.x + er(16), q.y + er(16)); await this.sec(.35); if (this.look.t !== q.t && this.look.d.aid) this.look.worst('点了注油口没反应'); }
  // 蒸汽盖住了坏处：拿 fog.tool 那件。给了 way（往哪边，屏幕角度）就在一边往那边拉一下，没给就在上面划一下，还没散再划一下
  async wipe(d, p) { const T = this.thumb, k = d.tool; await this.sec(.4 * this.slow); if (this.hud.tool !== k) await this.tool(k); for (const s of [1, -1]) { const g = this.look.d.fog; if (s < 0 && !(g && g.at.some(q => hyp(q.x - p.x, q.y - p.y) < 20 && q.v > .3))) break; if (d.way != null) { const c = this.home(), X = Math.cos(d.way), Y = Math.sin(d.way); T.down(c.x - X * 75, c.y - Y * 75); for (let i = 1; i <= 22; i++) { T.move(c.x + X * (i * 7 - 75), c.y + Y * (i * 7 - 75)); await this.step(); } await this.step(4); T.up(); await this.sec(.3); continue; } T.down(p.x - 60, p.y - 14 * s); for (let i = 1; i <= 18; i++) { T.move(p.x - 60 + i * 7, p.y - 14 * s + i * 1.6 * s); await this.step(); } await this.sec(.36); T.up(); await this.step(2); } const f = this.look.d.fog; if (f && f.at.some(q => hyp(q.x - p.x, q.y - p.y) < 20 && q.v > .6)) this.look.worst('在蒸汽上划了，没清掉'); }
  async press(end) { const b = this.look.rect(this.hud.e.pal.querySelector('.ring')); this.taps++; this.thumb.down((b.l + b.r) / 2, (b.t + b.b) / 2); await this.step(2); if (!this.hud.held) this.look.worst('按住头像没反应'); await this.until(end, 9); await this.sec(.15 * this.slow); this.thumb.up(); await this.step(2); }

  // ---- 一处故障、一整局 ----
  async fix(s) { // 点工具，点坏处，修到松开为止。返回修好没有
    const h = this.hud, L = this.look, t = s.t, sw = this.slow; if (!L.t) { const k = this.need(t); if (h.tool !== k) { await this.sec(.5 * sw); await this.tool(k); } if (h.pt && h.pt.t === t && !h.got && h.tool === h.o.parts) { await this.grab(); await this.step(2); if (L.t === t) return true; /* 就在跟前，零件直接到手里 */ } await this.sec(.5 * sw); await this.until(() => h.host.ready(), 2); const q = (L.d.spots || []).find(q => q.t === t); if (!q || !this.clear(q)) return false; await this.tap(q.x + er(22), q.y + er(22)); await this.sec(.35); }
    const b = L.t; if (!b) return false; if (!this.fits(b)) { await this.sec(.5 * sw); await this.tool(this.need(b)); return true; } // 这处换了一步，要换工具
    const r = L.rec(b), t0 = this.time; while (h.on && L.t === b && !b.done && this.fits(b) && !this.near()) { await this.work(b); if(this.singleShift())break; if (this.time - t0 > 40) { r.stuck++; await this.blank(); return false; } } r.n += b.done ? 1 : 0; await this.step(6); return true;
  }
  async game(stop = 400) { // 从现在打到出结算。返回结果
    const h = this.hud, L = this.look, end = h.end, t0 = this.time, tap0 = this.taps; let none = 0, miss = 0; while ((h.on || h.calling) && this.time - t0 < stop) { if (await this.story()) continue;
      if (L.t && !L.t.done) { await this.fix({ t: L.t }); continue; } const s = h.host.ready() ? this.spot() : null; if (s) { none = 0; const ok = await this.fix(s); miss = ok ? 0 : miss + 1; if (miss > 5) { L.worst('点了坏处没反应', 1, L.kind(s.t)); await this.blank(); miss = 0; } continue; }
      await this.step(6); if (!(L.d.cards || []).length || !h.host.ready() || L.t) { none = 0; continue; } // 有故障牌，却没有点得到的圈：先点牌，再不行就点空白退回去
      none++; if (none === 6 || none === 40) { await this.card(); const k = this.asked(); if (k >= 0 && !this.spot()) { await this.sec(.4 * this.slow); await this.tool(k); await this.sec(.9); none = 0; } } else if (none === 16 || none === 24 || none === 32) await this.blank(); else if (none > 56) { L.worst('有故障牌，却找不到地方点', 1, L.d.cards[0].text); none = 0; }
    }
    const time = this.time - t0;
    // 赛车用独立赛后计时牌。必须等到真正进入赛后页面，不能只检查后台胜负。
    if (this.w.JH.G.raceId) {
      const {G,UI}=this.w.JH;
      for(let i=0; i<900 && UI.screen!=='result';i++){
        if(h.calling) await this.story();
        else await this.step();
      }
      const ready=UI.screen==='result';
      return {win:ready && !!G.res?.won,rank:G.res?.rank||'',note:G.res?.reason||'',
        time:Math.round(time),taps:this.taps-tap0,end:ready,delta:G.res?.delta};
    }
    await this.until(() => end.classList.contains('on') || h.calling, 12); while (h.calling) await this.story(); await this.until(() => end.classList.contains('on'), 12); const win = end.classList.contains('win'); return { win, rank: end.querySelector('.h-rank').textContent, note: end.querySelector('p').textContent, time: Math.round(time), taps: this.taps - tap0, end: end.classList.contains('on') };
  }
}
