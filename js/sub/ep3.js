// 第三场，别出声。黑艇的灯照着船的时候，扳手、焊割枪一响，光就由白变红，它放钩子抢样本箱
// 没声的活（冻、夹、吸）灯下照干，响的活等灯走了干；关门，泵停、灯灭。灯最后停着不走，反过来弄响，引它出钩，把钩子挂到旧锚上
import { V, clamp, lerp, damp, rnd, sm } from '../kit.js';
import { S as A } from './audio.js';
import { ELEC, GAS, MOTOR, PUMP, SILL, RED } from './sim.js';
import { G } from './game.js';
import { Flange, Crack, Rope, Cut, Hang } from './faults.js';
import { IW, GR, TO } from './tools.js';
import { grip } from './bite.js';
import { Story, clear, within, toFix } from './story.js';
import { Rover, Crate, hook, cable, anchor, rock } from './sea.js';

const LIT = [4.6, 4.95], GAP = [9, 7], WARN = 1.75, DRAG = [8, 6.5]; // 灯照几秒、离开几秒、来以前先听见几秒；箱子被拖几秒就没了
const LOUD = [1.6, 2.5], HUM = 7, KNOCK = [.42, .36], HUSH = .8, CALM = 1.5; // 一直响着几秒就暴露：开着门、关着门；开着门泵自己响，几秒；敲一下涨多少（连敲三下就暴露）；停手多久开始退，几秒退完
const HOME = V(6.98, .72, 1.2), BOX = V(6.10, -1.52, .72), HOOKED = 60;
const TEAR = [20, 17], RIP = .012, WIDE = .17, POP = [[5, 8], [4, 6.5]]; // 漏口没人管，几秒开始撕大；每秒撕大多少、最大多大；船歪了以后几秒崩第一个锁扣、再隔几秒崩一个
const PIN = V(.30, -2.46, 0), ROCK = V(8.0, -4.15, .1), EYE = V(7.30, -2.85, .75);
const WHITE = [1, .97, .90], AMBER = [1.25, .74, .10], CRIM = [1.5, .13, .05], mix = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
const css = c => c.map(v => Math.round(clamp(v) * 255)).join(',');

export class Hide extends Story {
  constructor() {
    super({ id: 'e3', goal: '灯照来，别出声', set: { talk: true } }); const s = G.sim; s.hush = true; this.st = 'off'; this.lt = 0; this.sweep = false; this.gap = 0; this.heat = 0; this.b = 0; this.sw = 0; this.visit = 0; this.loud = 0; this.lure = false; this.locks = 3; this.say_ = 0; this.kick = 0; this.p_ = 0;
    this.rover = new Rover(this.root); const o = this.rover.o; o.visible = true; o.scale.set(-.80, .80, .80); o.position.copy(HOME); const lp = this.rover.lamp; lp.scale.set(1.7, 1.7, 1.7); lp.quaternion.setFromUnitVectors(V(0, 1, 0), V(.72, -.12, .68).normalize()); this.box = new Crate(this.root, BOX); this.rock = rock(this.root, ROCK, [2.1, 1.05, 1.1]); this.anchor = anchor(this.root, EYE); this.heel = 0; this.slip = 0; this.dull = 0; this.hk = hook(this.root); this.wire = cable(this.root);
    this.spot = G.fx.v.searchlight(); this.lamp = { k: 0, r: 3, from: V(9, 3.2, 9.5), to: V(10, 0, .5), c: V(...WHITE) }; this.gauge = { v: 3, name: '箱扣', unit: '/ 3 个', bar: 1, low: false };
  }
  drop() { this.spot.drop(); super.drop(); }
  lev(v) { const c = Math.cos(-G.list), s = Math.sin(-G.list), x = v.x - PIN.x, y = v.y - PIN.y; return V(PIN.x + x * c - y * s, PIN.y + x * s + y * c, v.z); } // 船歪了，外面的东西不跟着歪
  get lit() { return this.st === 'lit' || this.st === 'stay'; } get on() { return this.lit && !this.lure && !this.snag; } // on：这会儿一响就暴露
  get dim() { return G.sim.shut; } // 关着门，船自己的灯也灭
  get solo(){return !!(this.snag||this.dead);}
  // 响的活：灯照着的时候不画圈、不闪工具
  noisy(f) { const k = [].concat(f.need())[0]; return k === IW || k === TO; }
  mute(f) { if(this.solo)return f!==this.hf; return (this.on || this.st === 'warn' && this.lt < .8) && !f.quiet && this.noisy(f); }
  tip(bit) {
    const f=bit||G.cur;
    if(!f||f.done||!this.on||f.quiet)return null;
    const tool=bit?G.hud.tool:[].concat(f.need())[0];
    if(tool!==IW&&tool!==TO)return null;
    // 灯下提示的是下一件工具，禁止催促立即使用。光移开后由标准交接提示接管。
    const name=G.hud.o.tools[tool].name;
    return {key:'hush'+this.visit+'/'+tool,tool,quietTool:true,
      text:bit||G.hud.tool===tool?'灯照着，先停手':'灯移开再换'+name};
  }
  camera(Q) {
    const w = G.w, h = G.h, B = G.hud.box.solid, bar = B[3], top = B[0].t + 26, ax = 6.06, s = Math.min((bar.t - 6 - top) / 5.15, (lerp(bar.r, w, .42) - 178) / 10.7, Q.s * 1.06), x = lerp(bar.r, w, .42) - ax * s; const c = Math.cos(G.list), n = Math.sin(G.list); return { at: [PIN.x * c - PIN.y * n - PIN.x, PIN.x * n + PIN.y * c], x, y: bar.t - 6, s }; // 绕着船底歪
  }
  // ---- 灯：没来 → 咚一声，光从右边过来 → 照着，从船头扫到船尾 → 走了 ----
  call(sec) { if (this.st === 'off') this.lt = Math.min(this.lt, sec); this.sweep = true; }
  to(st, t) { this.st = st; this.lt = t; }
  light(gd) {
    const H = +G.hard; if (this.snag) return;
    // 停泵且没有响动，黑艇会加快扫过。还在拧或焊，灯就会在此多留一会儿。
    const past=G.sim.shut && this.heat<.12 && this.loud<.2;
    const sweep=this.st==='lit'&&past ? gd*1.56 : gd;
    this.lt-=sweep; if (this.st === 'off') { if (this.sweep && this.lt <= 0) { this.to('warn', WARN); this.visit++; A.ping(1.6); this.pinged = 0; this.nx = G.w * 1.3; } }
    else if (this.st === 'warn') { if (!this.pinged && this.lt < .9) { this.pinged = 1; A.ping(1.6); } if (this.lt <= 0) { this.to(this.park ? 'stay' : 'lit', LIT[H]); this.sw = 0; A.whoosh(); } }
    else if (this.st === 'lit') { this.sw += sweep / LIT[H]; if (this.lt <= 0) {
      const f=G.cur&&!G.cur.done?G.cur:G.open_().find(x=>!x.quiet&&this.noisy(x));
      this.clearFor=1.5;
      if(f&&this.noisy(f))this.shout([].concat(f.need())[0]===TO?'灯走了，现在焊！':'灯走了，接着拧！','alert',()=>this.st==='off'&&!f.done&&!G.held);
      this.to('off', GAP[H] + rnd(-.8, 1.2)); if (G.cue === 1) G.cue = 0; } } else if (this.st === 'stay') this.sw = damp(this.sw, .55 + .10 * Math.sin(G.now * .7), .8, gd);
  }
  // ---- 谁在响：扳手在转、焊割枪在烧，敲一下是一下；门开着，泵自己也在响 ----
  noise(gd) {
    const f = grip.t, k = G.hud.tool, open = !G.sim.shut, act = f && G.held === f && (k === IW || k === TO) && !f.quiet, d = act ? Math.abs(f.p - this.p_) : 0; this.p_ = f ? f.p : 0; this.loud = Math.max(0, this.loud - gd * 5); if (act && (d > 1e-5 && d < .4 && f.s.m !== 'tap' || G.weld === f)) this.loud = 1;
    const hit = G.kick > this.kick + .3 && k === IW; this.kick = G.kick; if (!this.lit || this.snag) { this.heat = Math.max(0, this.heat - gd / CALM); return; }
    this.rest_ = hit || this.loud > .2 ? 0 : (this.rest_ || 0) + gd; const m = this.lure ? 1.8 : 1, q = this.loud > .2 ? m / LOUD[+!open] : open ? (this.lure ? .42 : 1 / HUM) : this.rest_ > HUSH ? -1 / CALM : 0; this.heat = clamp(this.heat + q * gd + (hit ? KNOCK[+!open] * m : 0)); const n = this.heat > .66 ? 2 : this.heat > .33 ? 1 : 0; if (n > (this.hn || 0)) { A.tn(n > 1 ? 880 : 620, .16, .22, 'square', 0, 0, 0, 1); G.hud.buzz(n > 1 ? [20, 30, 20] : 14); } this.hn = n;
    if (this.heat >= 1) this.fire();
  }
  // ---- 暴露了：放钩，钩住箱子往外拖。割断缆绳，或者（最后那回）把钩子摘下来挂到锚上 ----
  fire() { if (G.cur) G.go('all'); /* 手上的先放下，退出来看钩子飞过来 */ this.snag = { t: 0, st: 'fly' }; A.alarm(); A.whoosh(); this.hk.visible = true; }
  get lens() { return this.rover.o.position.clone().add(V(-.72, .24, .30)); } get belly() { return this.rover.o.position.clone().add(V(-.10, -.40, .20)); }
  tow(gd) {
    const g = this.snag, H = +G.hard; if (!g) return; g.t += gd; const T = this.box.top;
    if (g.st === 'fly') { const k = clamp(g.t / .55), a = this.belly; this.hk.position.lerpVectors(a, T, k * k); this.hk.rotation.z = (1 - k) * 5; if (k >= 1) this.land(); }
    else if (g.st === 'drag') { this.box.x = Math.min(1, g.t / DRAG[H]); this.box.pull = 1; if (Math.random() < gd * 5) { G.fx.spark(this.box.o.position.clone().add(V(rnd(-.3, .3), -.25, .2)), 3, 1.4, [5, 3, 1]); } if (!g.hold) this.hk.position.copy(this.box.top); if (g.t > DRAG[H] - 2.4 && !g.cry) { g.cry = 1; this.shout(g.hang ? '快，挂到锚上！' : '箱子要没了，快割！', 'panic', toFix(this.hf)); } if (g.t >= DRAG[H]) { this.lost = 1; this.lose('box', '箱子被抢走了'); } }
    else if (g.st === 'cut') { this.hk.position.y -= gd * (1 + g.t * 5); this.hk.rotation.z += gd * 4; if (g.t > .9) { this.hk.visible = false; this.snag = null; this.heat = 0; this.to('off', GAP[H] + 1); } }
    if (g.st !== 'drag') this.box.x = damp(this.box.x, 0, 4, gd);
  }
  // ---- 漏口没人管：越撕越大，那一头灌沉了，船一歪，箱子在架子上晃，锁扣一个一个崩掉。手上正修着、灯照着、钩子拽着的时候都不算 ----
  tear(gd) {
    const H = +G.hard, s = G.sim, b = this.box, rest = !!this.snag || this.dead || this.done_ || this.on; let top = null, n = 0;
    for (const f of G.faults) { if (f.done || !f.flow || f.flow() < .02) continue; n++; const mine = grip.t === f || G.held === f; if (!rest && !mine) f.old = (f.old || 0) + gd; if (!(f.old > TEAR[H])) continue; if (!f.torn) { f.torn = 1; A.burst(); A.buckle(); G.jolt(7); } if (!rest && !mine) f.q0 = Math.max(f.q0, Math.min(WIDE, f.q0 + gd * RIP)); if (!top || s.lv[f.k] > s.lv[top.k]) top = f; }
    if (G.bits.rope && !n && (this.dull += gd) > 14) { this.dull = 0; G.add(new Flange(ELEC, false, { q0: .05, cause: '泵停久了，水顶开的' })); A.burst(); } // 绳子一直不管，别处也撑不住
    const lv = top && !this.dead ? s.lv[top.k] : 0, on = lv > (this.slip ? SILL - .08 : SILL - .02), stern = !!top && (top.k === ELEC || top.k === MOTOR); this.heel = damp(this.heel, top ? (stern ? 1 : -1) * sm(.28, .56, lv) : 0, 1.8, gd); this.tilt = this.heel * .14;
    b.jig = damp(b.jig || 0, on ? 1 : 0, 5, gd); if (!on) { this.slip = 0; return; } if (rest) return; const busy = grip.t === top || G.held === top;
    if (!this.slip) { this.slip = 1e-3; this.next_ = POP[H][0]; this.say_ = 3; A.groan(1.2); G.jolt(9); this.shout(stern ? '船尾沉了，箱子要掉！' : '船头沉了，箱子要掉！', 'panic', toFix(top)); return; }
    if (busy) return; if (Math.random() < gd * 5) { A.clink(); G.fx.spark(b.top, 4, 1.6, [5, 3, 1]); } if ((this.slip += gd) < this.next_) return;
    this.next_ += POP[H][1]; b.pop(3 - this.locks); this.locks--; this.gauge.v = this.locks; b.sag = 3 - this.locks; this.tore = 1; A.bang(2); A.clink(); G.jolt(12); G.fx.spark(b.top, 24, 4); this.say_ = 3;
    if (this.locks <= 0) { this.lost = 2; this.lose('tip', '漏水没堵，船歪了，箱子掉了'); } else this.shout(this.locks > 1 ? '锁扣崩了一个，快堵漏！' : '只剩一个锁扣，快堵漏！', 'panic', toFix(top));
  }
  land() {
    const g = this.snag, last = this.lure; G.jolt(10); A.bang(2); A.clink(); G.fx.spark(this.box.top, 20, 3); this.box.pop(3 - this.locks); if (!last || this.locks > 1) this.locks--; this.gauge.v = this.locks; g.st = 'drag'; g.t = 0;
    if (!last && this.locks <= 0) { this.lost = 1; this.lose('box', '箱子被抢走了'); return; }
    if (last) { g.hang = 1; const f = this.hf = G.add(new Hang(this)); this.shout('别割！挂到锚上！', 'panic', toFix(f)); G.hud.flash(GR, 'ask'); f.gone = () => { if (G.state !== 'play') return; g.st = 'hung'; g.t = 0; this.hk.position.copy(this.anchor.eye()); A.seat(); }; }
    else { const f = this.hf = G.add(new Cut(this)); this.shout('钩住箱子了，割断缆绳！', 'panic', toFix(f)); G.hud.flash(TO, 'ask'); f.gone = () => { if (G.state !== 'play') return; g.st = 'cut'; g.t = 0; A.clink(); G.fx.spark(this.box.top, 24, 4); this.shout('割断了！下次灯照来，先停手。', 'alert'); }; }
  }
  along(k) { return this.hk.position.clone().add(V(0, .24, 0)).lerp(this.belly, k); } // 缆绳上的一点
  // 灯和光柱、钩子、缆绳，每帧摆一次。赢了、输了也照样动
  show(dt) {
    const L = this.lamp, st = this.st, on = this.snag ? 1 : this.lit ? 1 : st === 'warn' ? .55 : .10, h = this.heat, c = this.snag ? CRIM : h < .5 ? mix(WHITE, AMBER, h * 2) : mix(AMBER, CRIM, h * 2 - 1); if (this.dead) this.b = 0; else this.b = damp(this.b, on, on > this.b ? 5 : 3, dt); this.c = c; L.c.set(...c);
    const x = this.snag ? 4.2 : st === 'warn' ? lerp(4.6, 9.5, clamp(this.lt / WARN)) : this.lit ? lerp(4.2, -4.4, sm(0, 1, this.sw)) : 10.5, y = this.lit || this.snag || st === 'warn' ? 0 : -4.5; this.tx = damp(this.tx ?? 11, x, st === 'off' ? 1.6 : 6, dt); this.ty = damp(this.ty ?? -4, y, 2.4, dt); L.to.set(this.tx, this.ty, .4); L.r = this.lit || this.snag ? 5.2 : 3.4; if (G.cur) { const w = G.w, q = G.scr(G.cur.a()).x, n = st === 'warn' ? lerp(q + w * .24, w * 1.3, clamp(this.lt / WARN)) : this.lit ? q + w * lerp(.13, -.13, sm(0, 1, this.sw)) : -w * .4; this.nx = damp(this.nx ?? w * 1.3, n, st === 'off' ? 2 : 7, dt); } else this.nx = this.lit ? G.w * .5 : G.w * 1.3; /* 推近时光斑在屏幕哪里 */ L.k = this.b > .15 ? (this.b - .15) * 3.0 : 0;
    this.spot.aim(this.lens, V(this.tx * .92, this.ty, .2), 1.9, this.b * (this.dead ? 0 : .95)); this.rover.lamp.material.color.setRGB(...c.map(v => v * v * (1 + 5 * this.b)));
    if (!this.dead) { const o = this.rover.o, t = G.now, q = this.snag && this.snag.st === 'drag' ? 1 : 0; o.position.copy(this.lev(V(HOME.x + Math.sin(t * .5) * .10 + q * (.16 + .05 * Math.sin(t * 23)), HOME.y + Math.sin(t * .8) * .09 + q * .10, HOME.z))); o.rotation.z = Math.sin(t * .6) * .05 - q * .16 - G.list; }
    this.rock.position.copy(this.lev(ROCK)); this.rock.rotation.z = -G.list; this.anchor.position.copy(this.lev(EYE)); this.anchor.rotation.z = -.30 - G.list;
    this.rover.step(dt); this.box.step(dt); if (this.hk.visible && !(this.snag && this.snag.st === 'cut')) this.wire.span(this.hk.position.clone().add(V(0, .24, 0)), this.belly); else this.wire.visible = false;
  }
  step(gd, dt) {
    if(!this.dead){
      this.clearFor=Math.max(0,(this.clearFor||0)-gd);
      const f=G.cur&&!G.cur.done?G.cur:G.open_().find(q=>!q.quiet);
      this.instruction='';
      if(this.snag)this.goal=this.snag.hang?'把钩子挂到锚上':'割断抢箱的缆绳';
      else if(this.lure)this.goal='引它出钩';
      else if(this.on){
        this.goal=f&&!this.noisy(f)?'灯下能冻能夹':'灯下别拧别焊';
        this.instruction=G.sim.shut?'安静些，灯会走得快':'关门，别让泵响';
      }else this.goal=this.st==='warn'?'灯快扫来了':this.clearFor?'灯走了，接着修':'守住样本箱';
    }
    if (this.dead) G.sim.air = Math.min(G.sim.air, .60); /* 黑艇翻下去的时候，别喊憋不住了 */ this.light(gd); if (G.sim.ev === 'burst' && this.on) this.heat = 1; /* 灯照着，憋不住自己开了门：当场被听见 */ if (this.on) for (const k of [IW, TO]) G.hud.tools[k].classList.remove('ask'); /* 灯照着，别闪会响的两件 */ this.noise(gd); this.tow(gd); if (G.state !== 'play' || G.over) return; this.tear(gd); this.show(dt); const g = this.gauge; g.bar = 1 - this.heat; g.low = !this.dead && (this.heat > .6 || !!this.snag); if ((this.say_ -= gd) < 0 && G.sayT > 1.6) this.warn();
  }
  over_(dt) { if (this.lost === 2) { const b = this.box; b.jig = 0; this.fall = (this.fall || 0) + dt; b.p0.y -= dt * (.4 + this.fall * 2.6); b.p0.x += dt * .35; b.sag += dt * 5; } else if (this.lost) { const o = this.box.o.position, a = this.belly; this.box.p0.y = lerp(this.box.p0.y, a.y, Math.min(1, dt * 1.6)); this.box.p0.x = lerp(this.box.p0.x, a.x - 1, Math.min(1, dt * 1.6)); this.hk.position.copy(this.box.top); } this.show(dt); }
  closing(dt) { this.show(dt); if (Math.random() < dt * 9) G.fx.bubbles(this.rover.o.position, 2, 1.5, 1); return false; }
  warn() {
    if (!this.on) return; const y = this.loud > .2; if (this.heat > (y ? .45 : .60) && !this.cried) { this.cried = 1; this.say_ = 3; if (y) this.shout('它听见了，快停手！', 'panic', () => this.on && this.loud > .05); else if (!G.sim.shut) { this.shout('泵在响，关门！', 'panic', () => this.on && !G.sim.shut); G.cue = 1; } } else if (this.heat < .2) this.cried = 0;
  }
  // 灯来了就关门，灯走了就开门换气、抽水
  want() {
    const s = G.sim; if (this.snag || this.dead) return 0; if (this.lure) return s.shut && (s.air > .80 || !G.open_().some(f => this.noisy(f))) ? 2 : 0; /* 没东西可拧了，就让泵响 */ if (this.st !== 'off') return s.shut ? s.air > .80 ? 2 : 0 : s.air < .62 ? 1 : 0;
    return s.shut && (s.air > .15 || s.shutT > 1) ? 2 : 0;
  }
  urgent(w) { const s = G.sim; return w === 1 ? !this.lure && !this.snag && !s.shut && (this.st === 'warn' ? this.loudIn() : this.on && this.loud < .2 && this.heat > .35) : s.air > .80; } // 手上在修也催关门的两种情形：灯要来了、手里拿的是会响的；灯照着、泵响得快被听见了。手上是没声的活，灯照完也听不见，不催，免得白白憋气
  loudIn() { const t = G.hud.tool; return t === IW || t === TO; }
  words(w) { return this.lure ? '弄出响' : w === 1 ? '别出声' : G.sim.air >= RED ? '要换气' : '灯走了'; }
  mark() { const n = this.kept ?? this.locks; return { v: [0, .20, .62, 1][n], note: n > 2 ? '一次也没被听见' : `锁扣还剩 ${n} 个`, miss: this.tore ? '漏口别拖着不堵' : '灯照来时别拧别焊' }; }

  *run() {
    const s = G.sim, H = G.hard, quiet = () => !this.snag, free = f => () => f.done && !this.snag; s.lv[MOTOR] = .20; s.lv[GAS] = .10; this.lt = 1e9; yield .5;
    // 一、刚拿起扳手，灯来了
    const a = G.add(new Flange(MOTOR, false, { q0: .055, cause: '壳子上的旧伤', steps: [{ k: IW, m: 'turn', n: 4, h: '顺时针画圈', t: [6, 10, 16] }] })); A.burst(); this.progress = .05; yield .4; this.hint(IW); yield .5; this.call(0); yield 1.1; if (s.shut) this.shout('灯来了，别出声！', 'panic', () => this.st !== 'off'); else { this.shout('他们盯着样本箱！关门停泵！', 'panic', 1); G.cue = 1; } yield () => this.st === 'off' && quiet();
    if (s.shut) G.cue = 2; yield free(a); this.progress = .2; yield .9;
    // 二、它贴过来，尾流把船推到岩壁上，气舱裂了。灯下冻，灯走了焊
    A.groan(1.2); yield .5; G.jolt(13); A.bang(2); A.buckle(); const c = G.add(new Crack(GAS, false)); this.call(.3); yield 1.7; if (!c.done && !c.st) { this.shout('先用液氮冻住，灯走再焊！', 'panic', () => toFix(c)() && !c.st); if (!s.shut) G.cue = 1; } yield free(c); this.progress = .42; yield 1.1;
    // 三、缆绳碎头卷进主泵。冻和夹没声，敲最响
    const r = G.add(new Rope()); this.shout('泵里卷了绳子，先冻脆！', 'alert'); this.call(H ? 1.2 : 2); yield 4; const e = G.add(new Flange(ELEC, true, { q0: .045, cause: '壳子上的旧伤' })); yield free(r); this.progress = .62; yield within(H ? 5 : 9, free(e)); yield quiet; yield .8;
    // 四、灯停住不走了。再躲就是闷死
    if (this.st === 'off') this.call(.2); this.park = true; yield () => this.st === 'stay'; this.kept = this.locks; const b = G.add(new Flange(MOTOR, true, { q0: .06, cause: '壳子上的旧伤' })); A.burst(); yield H ? 2.1 : 2.45; yield quiet; this.kept = this.locks; this.shout('它不走了！拧响接头，引它出钩！', 'panic', () => !this.snag && this.loud < .2); this.lure = true; b.pri = 40; this.goal = '弄出响，引它出钩'; if(!b.done)G.hud.flash(IW, 'ask'); this.progress = .72;
    let t = 0; yield d => { t += d; if (t > 7 && !this.snag) { t = 0; if(b.done){if(s.shut)this.shout('开门，让泵响起来！','panic',2);}else{this.shout('拧响接头，把钩子引下来！','panic',()=>toFix(b)()&&!this.snag);G.hud.flash(IW,'ask');} } return this.snag && this.snag.st === 'hung'; }; this.kept = Math.min(this.kept, 3); this.progress = .9; this.goal = '甩掉黑艇';
    // 五、黑艇猛退，缆绳绷直，自己把自己拽翻
    yield* this.flip(); this.park = this.sweep = false; this.st = 'off'; this.lt = 1e9; this.progress = 1; this.shout('这回，轮到他们被钩住了！', 'joy'); yield 1.45; G.win();
  }
  *flip() {
    const o = this.rover.o, p0 = o.position.clone(), eye = this.anchor.eye(); this.dead = false; this.done_ = 1; G.cancel(); for (const f of G.faults) if (!f.done) f.done = f.dead = true; G.fog.clear(); G.cue = 0; /* 它一翻，剩下的漏口和雾都不用管了 */ G.go('all', .4); A.groan(1.4); let t = 0; const S = this; this.dead = true; this.b = 1; const beam = this.spot; this.slow = 1; let hit = 0, snap = 0;
    yield d => {
      t += d; if (t < .9) { const k = t / .9; o.position.set(p0.x + .22 * Math.sin(k * Math.PI * .5) + rnd(-.03, .03), p0.y + .42 * k, p0.z); o.rotation.z = -.35 * k + rnd(-.02, .02); if (Math.random() < d * 30) G.fx.bubbles(o.position.clone().add(V(.9, 0, .3)), 3, 2, 1); return false; }
      if (!snap) { snap = 1; S.slow = .35; A.buckle(); A.bang(1); G.shake = 14; G.flash = .2; G.fx.spark(eye, 24, 3); } const k = clamp((t - .9) / .85), q = k * k; o.position.set(lerp(p0.x + .22, 7.15, q), lerp(p0.y + .42, -1.55, q), lerp(p0.z, 1.0, q)); o.rotation.z = -.35 + 2.75 * sm(0, 1, k);
      if (k >= 1 && !hit) { hit = 1; S.slow = 1; A.crush && A.bang(0); G.jolt(12); G.flash = .45; G.fx.shards(S.lens, 30); G.fx.spark(o.position.clone().add(V(-.3, -.3, .5)), 40, 4); G.fx.bubbles(o.position, 24, 5, 1); S.rover.lamp.visible = false; S.heat = 0; S.snag = null; S.hk.position.copy(eye); beam.visible = false; S.off = 1; if (G.sim.shut) { G.hud.hold(false); G.sim.set(false); A.door(false); } /* 没人听了，灯自己亮 */ } return hit && t > 2.5;
    };
  }

  // 推近修东西时，船外那道真光柱在画面外头。这里补一道：灯在右边沿，光柱连着光斑从右往左扫过来，罩住手上这处，再从左边出去。
  // 主要靠把光外面压暗来显形，光里面只亮一点点，手上这处一直看得清
  // 先画在八分之一大小的小画布上再放大，边自然就虚了，像真的光，也省
  beam(p, k) {
    const g = p.g, w = G.w, h = G.h, c = css(this.c || WHITE), R = Math.min(h * .40, w * .22), sx = w + 6, sy = h * .37, x = this.nx, y = G.scr(G.cur.a()).y, d = Math.hypot(x - sx, y - sy), u = Math.atan2(y - sy, x - sx), m = this.mask ||= document.createElement('canvas'), z = 1 / 8, mw = Math.ceil(w * z), mh = Math.ceil(h * z); if (m.width !== mw || m.height !== mh) { m.width = mw; m.height = mh; }
    const o = m.getContext('2d'), rgb = a => `rgba(${c},${a.toFixed(3)})`, cone = r => { o.beginPath(); if (d <= r + 6) { o.arc(x, y, r, 0, 7); return; } const e = Math.asin(r / d), l = Math.sqrt(d * d - r * r); o.moveTo(sx, sy); o.lineTo(sx + Math.cos(u + e) * l, sy + Math.sin(u + e) * l); o.arc(x, y, r, u + Math.PI / 2 + e, u - Math.PI / 2 - e, true); o.closePath(); };
    o.setTransform(z, 0, 0, z, 0, 0); o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, w, h); o.fillStyle = `rgba(3,9,14,${this.lit ? .58 : .32})`; o.fillRect(0, 0, w, h);
    o.globalCompositeOperation = 'destination-out'; for (const [r, a] of [[1.16, .30], [1.06, .45], [.96, .65], [.86, 1]]) { cone(R * r); o.fillStyle = `rgba(0,0,0,${a})`; o.fill(); }
    o.globalCompositeOperation = 'source-over'; const far = d > R + 6, f = far ? o.createLinearGradient(sx, sy, x, y) : o.createRadialGradient(x, y, 0, x, y, R); for (const [t, a] of far ? [[0, .42], [.30, .22], [.70, .09], [1, .03]] : [[0, .03], [1, .08]]) f.addColorStop(t, rgb(a)); o.fillStyle = f; for (const r of [1.10, .98, .84]) { cone(R * r); o.fill(); }
    g.save(); g.globalAlpha = k; g.imageSmoothingEnabled = true; g.drawImage(m, 0, 0, mw / z, mh / z); const q = g.createRadialGradient(sx, sy, 0, sx, sy, h * .24); for (const [t, a] of [[0, 1], [.12, .95], [.24, .46], [.55, .13], [1, 0]]) q.addColorStop(t, rgb(a)); g.fillStyle = q; g.fillRect(sx - h * .24, sy - h * .24, h * .48, h * .48); g.restore(); // 灯头：一团光，不描边
  }
  // 灯照着：屏幕四边亮起来，颜色跟着光柱走。灯还没到，先从右边亮。推近的时候光柱另画，四边只管“快被听见了”
  paint(p) {
    const g = p.g, w = G.w, h = G.h, k = this.dead ? 0 : this.b, c = css(this.c || WHITE), st = this.st, near = G.cur && !this.snag ? G.near : 0; if (near > .3 && !this.dead && k > .12 && this.nx > -w * .3) this.beam(p, clamp((k - .10) * 2.2) * near);
    if (k > .15 && (this.lit || this.snag || st === 'warn')) {
      const a = (this.lit || this.snag ? (near ? 0 : .30) + (near ? .75 : .45) * Math.max(this.heat, this.snag ? .8 + .2 * Math.sin(G.now * 12) : 0) : near ? 0 : .34) * k, d = Math.min(w, h) * (.16 + .10 * this.heat), S = st === 'warn' ? [[w, 0, w - d * 2.4, 0]] : [[0, 0, d, 0], [w, 0, w - d, 0], [0, 0, 0, d], [0, h, 0, h - d]]; for (const q of S) { const G_ = g.createLinearGradient(...q); G_.addColorStop(0, `rgba(${c},${a})`); G_.addColorStop(1, `rgba(${c},0)`); g.fillStyle = G_; g.fillRect(0, 0, w, h); }
    }
    if (this.snag && this.snag.st === 'drag' && !(G.cur && G.near > .5 && !this.snag.hang)) { const b = G.scr(this.box.o.position), r = 27; p.arc(b.x, b.y, r + 9, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - this.box.x)); p.ink(5, '#ff4b2b'); }
    if (this.snag && this.snag.hang && this.snag.st === 'drag') { const e = G.scr(this.anchor.eye()), r = (G.cur ? 34 : 20) + 4 * Math.sin(G.now * 7); p.arc(e.x, e.y, r); p.ink(5, '#ffe14d'); }
  }
}
