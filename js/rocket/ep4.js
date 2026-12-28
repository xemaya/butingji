// 第四场　关火喊话
// 尾焰挡在天线和中继站中间，信号一出去就被搅碎。点「关火」，信号才过得去，可火箭跟着往下掉，中继站往画面上方飘走；点「点火」爬回来
// 关得太久，点火口结冰，要先烤化；烧得太久，飞过了头。头一回关火，点火口被渡鸦锁住。发到五盏灯，渡鸦给中继站断电：拿尾焰去照它的电池板
import { V, TAU, clamp, lerp, rnd, sm, mesh, grp, box, cyl, at } from '../kit.js';
import { IW, GR, TO, LN } from './tools.js';
import { Fault } from '../chain.js';
import * as F from './faults.js';
import { Ep, any, rail, THREE, A, damp, line, word, keep, fit, GO, COLD } from './ep.js';
import { U } from './glsl.js';
import L from './layout.js';

const K = {
  up: .14, push: .19, brake: [.30, .26], // 点着火，一秒升多少，多快升起来；还在往下掉的时候刹得多快
  fall: [.052, .064], first: [14, 10], // 关着火越掉越快；头一回关火要拆锁，越往下掉得越慢，撑得住半分钟
  rate: [.49, .44], slow: .15,        // 一秒发几盏灯；拆锁的时候发得慢
  ice: [3.8, 7.7], thaw: 5, hang: [9, 7], // 关火几秒开始结冰，几秒冻死；点着几秒化完；冻住以后越往下掉得越慢，来得及烤

  dead: 4, power: [6.2, 5.2], charge: 2.1, band: .34, // 发到第几盏断电；充满能发几秒；一秒充几秒的电；差多少高度以内照得到
  tow: [26, 20], drag: [24, 17],      // 多久没发出一点、没修动一点，渡鸦开始拖走中继站；几秒拖出画面
  split: [8, 6.5], hot: 13,           // 喷管裂着不焊，烧几秒就推不动了；冷却管漏着不修，烧几秒喷管就裂
  hush: 2.6, red: .70,                // 头一回关火，几秒以后锁块咬上来（先点了「点火」就当场咬）；冰结到几成就该点了
  snap: .5,                           // 刚点过这么久以内，不认第二下
};
// 每盏灯对应一段接通的现场通话。只在发到那一段时显示，不按播放秒数预告。
const CALLS=['松岭村呼叫…','桥断了！','有人受伤了','六个人…','在旧校舍','从东边进村','带六副担架','拜托了！'];
const N = CALLS.length, X = 4.98, Y0 = .10, H = 1.12, DISH = V(2.92, 1.14, .45), PORT = V(...L.jet), SOS = [1, 1, 1, 3, 3, 3, 1, 1, 1];

class Lock extends F.Port { // 渡鸦焊在点火口里的锁块。全章只有这一处是四步
  get kin() { return 'Port'; }
  constructor(E) { super(); Object.assign(this, { E, label: '点火口锁住了', blind: 0, t: 1, w: 3 }); this.steps = [{ k: LN, m: 'paint', v: .62, h: '涂满，冻脆' }, { k: IW, m: 'tap', n: 3, h: '敲碎' }, any({ k: GR, m: 'pull', d: 88, h: '夹出来' }, E.G), { k: TO, m: 'hold', v: .62, fire: 1, h: '伸进去，按住' }]; }
  born() { Object.assign(this.E.G.body.bits.port, { open: 1, frost: 0, hit: 0, ring: 1, glow: 1, fire: 0 }); A.pull(); A.clang(.7); } gone() { this.E.G.body.bits.port.open = 0; if (this.done && !this.E.end) this.E.light(); }
}
class Thaw extends Fault { // 关火太久，点火口冻住了
  get kin() { return 'Port'; } constructor(E) { super({ E, label: '点火口冻住了', t: 1, w: 3, pr: 40, pos: PORT.clone(), steps: [{ k: TO, m: 'hold', v: .72, fire: 1, h: '对着冰，按住' }] }); }
  on() { this.E.rime = 1 - this.p; if (Math.random() < .1) A.hiss(this.p); } gone() { if (this.done) { this.E.frost = .55; this.E.rime = 0; } }
}
class Dish extends Fault { // 天线震歪了，扳回来
  get kin() { return 'Leak'; } constructor(E) { super({ E, label: '天线歪了', w: 1.6, pr: 20, pos: DISH.clone().add(V(-.05, .13, 0)), steps: [{ k: GR, m: 'pull', d: 92, way: Math.PI / 2, h: '夹住，往下扳' }] }); }
  move(x, y) { super.move(...rail(this, x, y, '往下扳')); } a() { return this.pos.clone(); } hole() { return this.pos.clone(); } put(p) { this.E.turn = p ? 1 - .8 * clamp(this.q) : 1; } gone() { if (this.done) { this.E.turn = 0; A.seat(); A.clang(.7); } }
}

export class Ep4 extends Ep {
  constructor(G, id) {
    super(G, id); const h = +this.hard; Object.assign(this, { keys: ['点火', '关火'], h, on: false, cut: false, g: .06, vel: -.022, sig: 0, off: 0, frost: 0, rime: 0, turn: 0, tap: 9, sun: 0, power: null, dark: 0, iced: 0, offs: 0, burnt: 0, city: 0, wave: [], mute: 0, sosT: .6, sosI: 0, more: '少冻一回', wait: 4.6, goal_: '发求救信号', rings: [], boost: 0, sent: 0, stall: 0, best: 0, tow: 0 });
    this.s.T = [.52, .56, .50]; this.s.v = .6; this.s.fuel = 90; G.hud.e.mini.style.visibility = ''; this.face = null; const im = new Image(); im.onload = () => { this.face = im.getAttribute('src'); }; im.src = 'assets/crew/radio.svg'; this.build();
  }
  // ================= 按顺序出什么事 =================
  *flow() {
    const G = this.G, Hd = G.hud, on = () => this.offs > 0; yield .5; if (!on()) this.bot('唐工！这边只能听见火箭的轰鸣声！', 'alert', on); yield () => on() || this.t > 2.9; if (!on()) { this.goal_ = '关火发信号'; this.yell('我来关火，趁安静把村里的求救信号转出去！', 'calm', on); }
    if (!on() && this.first('key')) { const t0 = this.t + 1.3; yield () => on() || this.t > t0; if (!on()) Hd.lesson({ text: '点「关火」，把求救信号发出去', done: () => false }); } yield on; Hd.les = null; // 头一回关火，什么都不说，只有滴滴声
    yield () => this.trip || this.off > K.hush; this.mute = 0; this.lock = this.add(new Lock(this)); this.lockT = 0; this.goal_ = '砸锁点火'; this.yell('点不着！渡鸦给点火口上了把锁！', 'panic', () => G.cur === this.lock);
    yield () => !this.cut; yield .7; this.leak = this.add(new F.Leak('K')); this.dish = this.add(new Dish(this)); this.turn = 1; A.creak(1); this.goal_ = '扳正天线'; this.yell('天线歪了，往下扳正！', 'alert', () => !!G.cur);
    yield () => this.dish.done; this.goal_ = '接着发信号';
    // 断电
    yield () => this.sig >= K.dead; this.power = 0; this.dark = .01; A.down(); A.alarm(); G.jolt(.5); this.goal_ = '照亮电池板'; this.hold_ = this.t + 1.4; const go = this.flip(); this.yell('电池没电了！点火，让尾焰照着它！', 'panic', () => go() || this.t > this.hold_ && this.cut);
    yield () => this.power > 2; this.goal_ = '关火发信号'; yield () => this.sig >= N;
    // 发完了：先点着，再听回话
    this.sent = this.t; this.power = null; this.goal_ = '点火入轨'; for (let i = 0; i < 4; i++) this.wave.push(-i * .6); this.yell('八盏都亮了！点火送它上去！', 'joy', () => !this.cut);
    yield () => !this.cut; this.goal_ = '入轨'; this.fly = 1; this.clean(); if (G.cur || G.close) G.go('all', .5); yield 2.2; // 没修完的不用修了，镜头退出来看着它升上去
    let said = 0; const f = this.face; Hd.call([{ name: '救援队', who: 'mate', ...(f ? { face: f } : {}), text: '收到！六副担架，走东边。唐工，我们出发了！', mood: 'joy' }], () => { said = 1; }); yield () => said; this.end = 'win'; // 回话一完就进结尾，界面不再亮起来
  }
  // ================= 关火、点火 =================
  get ready() { return !this.turn && (this.power == null || this.power > .4) && this.sig < N; } // 现在关火，信号过得去
  press(on) { if (on && this.cut) return true; if (!on && this.lock === 1) { this.trip = 1; this.G.hud.hold(true); return true; } /* 头一回去点「点火」：锁块当场咬上来，键还是关着火的那一档 */ if (this.tap < K.snap) return false; this.tap = 0; if (on) this.shut(); else this.light(); return true; }
  shut() { const G = this.G; this.on = this.cut = true; this.off = 0; if (++this.offs === 1) this.lock = 1; /* 头一回关火，锁就等在那里了：还没咬上来，也不让点着 */ this.mute = this.offs < 2 ? 1.9 : .7; G.hud.sayT = 0; G.shake = 0; G.flash = 0; A.cut(); A.quiet(); this.sosT = this.offs < 2 ? 1.0 : .5; this.sosI = 0; this.rings.length = 0; }
  light() { const G = this.G, p = V(L.lip, 0, .2); this.on = this.cut = false; this.tap = 0; this.mute = 0; G.hud.hold(false); G.flash = .35; G.shake = 14; A.ignite(); G.fx.fire(p, 5, 1); G.fx.spark(p, 10, 3.5); /* 点着了，不是炸了 */ this.boost = 1; if (this.offs === 3 && !this.seam) this.crack = .9; } // 第三回点着，喷管震裂了
  // 现在点火，停住的时候会掉到哪：1 就是掉出去
  get reach() { return this.g + (this.vel > 0 ? this.vel * this.vel / (2 * K.brake[this.h]) : 0); }
  get late() { return this.cut && !this.iced && (this.offs > 1 || this.sent) && (this.reach > .50 || this.frost > K.red); } // 再不点着就来不及了
  step(dt) {
    const G = this.G, s = this.s, h = this.h; if (!dt) return; this.tap += dt; this.mute = Math.max(0, this.mute - dt); const lock = this.lock instanceof Lock && !this.lock.done, first = this.offs === 1 && this.cut;
    if (this.cut) {
      this.off += dt; this.vel = first || this.iced ? damp(this.vel, (1.12 - this.g) / (first ? K.first : K.hang)[h], first ? 1.2 : 2.5, dt) : this.vel + K.fall[h] * dt; s.thrust = 0;
      const pw = this.power == null || this.power > 0; this.sending = !this.turn && pw && this.sig < N && this.off > .9;
      if (this.sending) { const o = Math.floor(this.sig); this.sig = Math.min(N, this.sig + (first ? K.slow : K.rate[h]) * dt); if (this.power != null) this.power = Math.max(0, this.power - dt); if (Math.floor(this.sig) > o) this.lamp(o); }
      if (!first && !this.iced) { this.frost = clamp(this.frost + (this.off > K.ice[0] ? dt / (K.ice[1] - K.ice[0]) : 0)); if (this.frost > .06 && !this.cold_) { this.cold_ = 1; this.say('别让冰封死点火口。', 'alert', () => !this.cut || !!this.iced); } if (this.frost >= 1) { this.iced = 1; this.times = (this.times || 0) + 1; this.rime = 1; A.ice(); A.choke(); this.thaw = this.add(new Thaw(this)); this.bot('点火口冻住了！', 'panic', () => G.cur === this.thaw); } }
      if (this.iced && this.thaw.done) this.iced = 0;
    } else {
      this.sending = false; this.off = 0; this.frost = Math.max(0, this.frost - dt / K.thaw); const weak = (this.leak && !this.leak.done ? .78 : 1) * this.lift(dt), to = -K.up * weak * (this.sent ? 1.5 : 1) * (this.g < -.35 ? .5 : 1) * (this.offs ? 1 : [.19, .24][h]); this.vel = this.vel > to ? Math.max(to, this.vel - (this.vel > 0 ? K.brake[h] : K.push) * dt) : Math.min(to, this.vel + K.push * dt); s.thrust = 1; if (!this.offs) this.vel = Math.max(this.vel, -.045); if (this.fly) { this.vel += (-2.2 * this.g - 2.9 * this.vel) * dt * 2; this.orb = Math.min(1, (this.orb || 0) + dt / 2); s.v = damp(s.v, 1.2, 1, dt); } // 入轨：升到和中继站一样高，停在它旁边
      const lit = Math.abs(this.g) < K.band; this.sun = damp(this.sun, lit ? 1 : 0, 6, dt); if (lit && this.power != null && this.power < K.power[h]) { const o = this.power; this.power = Math.min(K.power[h], o + K.charge * dt); this.fed = (this.fed || 0) + this.power - o; if (o <= 0) A.prime(); if (Math.floor(o) !== Math.floor(this.power)) A.tn(420 + 90 * this.power, .10, .18, 'triangle', 0, 0, 0, 1); }
    }
    if (this.cut) this.sun = damp(this.sun, 0, 8, dt); this.g += this.vel * dt; if (!this.sent && this.g < -1) { this.end = '飞过中继站了'; return; } if (this.g > 1) { this.end = this.seam && !this.seam.done && !this.seam.st && this.gap > 5 ? '喷管还在漏火，推不上去了' : '掉回大气层了'; return; }
    if (!this.cut && !this.sent && this.g < -.55 && !(this.passT > 0)) { this.passT = 9; this.yell('要飞过中继站了，关火！', 'panic', () => this.cut || this.g > -.5); } this.passT = Math.max(0, (this.passT || 0) - dt);
    if (this.offs && !this.sent) this.towing(dt); if (this.end) return;
    if (this.crack > 0 && (this.crack -= dt) <= 0) this.seam = this.add(new F.Seam(2));
    this.boost = Math.max(0, this.boost - dt * .8); for (let k = 0; k < 2; k++) s.spd[k] = damp(s.spd[k], this.cut ? 0 : 1, 1.4, dt); s.T[2] = clamp(s.T[2] + (this.cut ? -.05 : .016) * dt, .3, .76); s.T[1] = clamp(s.T[1] + (this.cut ? -.05 : .014) * dt, .3, .80);
    // 求救信号：点一下、停一下。烧着火听着发闷
    if (!this.sent && (this.sosT -= dt) <= 0) { const l = SOS[this.sosI], q = this.sosI = (this.sosI + 1) % 9; this.beep(l); this.sosT = l * .11 + (q % 3 ? .13 : q ? .34 : .95); }
    this.score = clamp(1 - .34 * (this.times || 0) - Math.max(0, G.time - (h ? 78 : 90)) / 90); this.tail = `关了 ${this.offs} 次火`; if (!this.times) this.more = '再快些';
  }
  // 喷管裂着，火从侧面漏，越漏越推不动，最后往下掉。焊好那道缝就止住
  lift(dt) {
    const f = this.seam; if (this.leak && !this.leak.done && !f && (this.dryT = (this.dryT || 0) + dt) > K.hot) this.crack = this.crack > 0 ? this.crack : .01; if (!f || f.done) return 1; if (f.st) return .85;
    const o = this.gap || 0; this.gap = o + dt; const t = K.split[this.h]; if (o < t * .55 && this.gap >= t * .55 && this.G.cur !== f) this.yell('喷管漏火，快焊！', 'panic', () => this.G.cur === f || f.st > 0); return clamp(1 - this.gap / t, -.8, .85);
  }
  // 一直不发、不修：渡鸦把中继站拖走。先喊一声，再看着它往右边去；接着发，它就慢慢回来
  towing(dt) {
    const h = this.h, q = this.sig + (this.lock && this.lock.st || 0) + [this.lock, this.leak, this.dish, this.seam].filter(f => f && f.done).length + (this.times || 0) + .1 * (this.fed || 0); if (q > this.best + .02 || this.thaw && !this.thaw.done) { this.best = Math.max(q, this.best); this.stall = 0; } else this.stall += dt;
    if (this.stall > K.tow[h]) { const w = this.tow; if (!w) { A.alarm(); A.clang(1); this.G.jolt(.5); if (!this.G.cur) this.G.go('all', .5); const go = this.flip(); this.yell('渡鸦在拖走中继站！', 'panic', () => go() || this.stall < 1 || !!this.G.cur); } this.tow += dt / K.drag[h]; if (w < .55 && this.tow >= .55) { A.alarm(); const go = this.flip(); this.yell('快拖走了，接着发！', 'panic', () => go() || this.stall < 1 || !!this.G.cur); } if (this.tow >= 1) this.end = '中继站被渡鸦拖走了'; } else this.tow = Math.max(0, this.tow - dt * .12);
  }
  beep(l) { const c = this.cut, v = c ? .20 : .05; A.tn(c ? 880 : 440, l * .10, v, 'sine', 0, 0, 0, c ? 1 : 0); if (!c) A.nz(l * .09, 1400, 1, .05); this.rings.push({ t: 0, l }); if (this.rings.length > 14) this.rings.shift(); }
  lamp(i) { A.tn(523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16][i] / 12), .5, .20, 'triangle', 0, 0, 0, 1); this.G.fx.spark(this.at(i), 10, 1.6, [2, 3.2, 2.6]); this.G.hud.buzz(14); this.pulse = 1; }
  // 现在该不该点键。烧着：能发了、爬得够高了就关；关着：掉得快来不及了、要冻住了、发完了、没电了就点着
  get want() {
    if (this.fly || this.lock instanceof Lock && !this.lock.done || this.iced) return false; if (this.cut) return this.offs > 1 ? this.late || !!this.sent || !this.ready && this.g > .30 : !!this.sent;
    if (!this.offs) return this.t > 3; return this.ready && this.g < (this.power != null && this.power < K.power[this.h] - .3 ? -.62 : -.30) || this.g < -.80;
  }
  top() { return this.G.cur || this.thaw && !this.thaw.done && this.thaw || (this.late ? null : undefined); } /* 该点火了：工具栏不同时催别的 */ flame() { return this.cut ? 0 : 1 + .25 * this.boost; } get tight() { return !!this.iced && this.reach > .6; }

  // ================= 给界面 =================
  get gauge() { const o = this.orb || 0; return { v: Math.max(0, Math.round(50 * (1 - this.g) * (1 - o) + 100 * o)), name: '高度', unit: '%', bar: clamp((1 - this.g) / 2 * (1 - o) + o), low: this.g > .5 }; } get goal() { return this.mute > 0 ? '等信号接通' :
    this.tow>0&&!this.G.cur ? '抢回中继站' :
    this.iced ? '烤化点火口的冰' :
    !this.G.cur && !this.turn && this.power===0 ? '点火充电' :
    !this.G.cur && this.power!=null && this.power>0 && !this.cut && !this.sent ? '给电池充电' :
    this.goal_; }
  get progress() { return this.sent ? this.fly ? 1 : .96 : clamp(this.sig / N * .94); }
  act() {
    const locked = this.lock && (this.lock === 1 || !this.lock.done), late = this.late, v = this.cut ? Math.max(clamp((this.reach + .2) / 1.0), this.frost * 1.1) : clamp((-this.g - .1) / .85);
    return { v: this.offs ? v : 0, line: .80, want: this.want, on: this.cut, stuck: '', now: late && this.t > (this.hold_ || 0), busy: this.fly ? '入轨' : this.iced ? '冻住了' : locked && this.lock !== 1 && this.cut ? '锁住了' : this.tap < K.snap ? this.cut ? '点火' : '关火' : '',
      advice: this.mute > 0 || locked || this.fly ? '' : this.cut ? late ? '快点火' : this.sent ? '点火' : '' : this.want && this.offs ? this.ready ? '能关了' : '飞太高了' : '' };
  }
  get mini() {
    return g=>{
      g.clearRect(0,0,118,78);
      if(this.fly||this.orb||this.G.over)return;
      const live=this.sending && !this.sent, n=Math.floor(this.sig), now=this.G.now;
      const status=this.sent?'接通':this.turn?'天线歪了':this.power===0?'断电':live?'传送中':this.cut?'呼叫中':'尾焰干扰';
      const tint=this.sent||live?GO:this.cut?'#efa557':'#aeb9b9';
      g.save();g.fillStyle='rgba(3,16,20,.88)';g.beginPath();g.roundRect(0,0,118,51,6);g.fill();
      g.fillStyle=tint;g.font='700 11px sans-serif';g.textAlign='left';g.textBaseline='middle';
      g.fillText(status,7,11);
      for(let i=0;i<13;i++){
        const rise=live ? (this.G.hud.log.reduced?2:1+3.5*Math.abs(Math.sin(now*10+i*1.8)*Math.cos(i*2+now*4))) : 1;
        g.fillRect(57+4*i,11-rise,2,2*rise);
      }
      g.font='bold 13px sans-serif';g.fillStyle='#fff0d3';
      g.fillText(CALLS[n-1]||'灾区电台',7,28,106);
      for(let i=0;i<N;i++){
        const x=7+13*i;
        g.fillStyle='#344a4b';g.fillRect(x,41,10,4);
        if(this.sig>i){g.fillStyle=GO;g.fillRect(x,41,10*clamp(this.sig-i),4);}
      }
      g.restore();
    };
  }
  eye(v) {
    const h = this.G.hud, id = h.box && h.box.id; if (v === 'orbit' && id) { const t = this.G.wt || 0, s = Math.min(h.H / 3.4, h.W / 9.4) * (1.02 - .022 * t); return { s, look: [2.7, .06, 0], x: h.W * (.52 - .010 * t), y: h.H * (.46 - .006 * t), n: [-.06 - .035 * t, .08 + .010 * t, 1] }; } /* 收尾一直在动：镜头慢慢退开、绕过去，火箭和中继站往前走 */ if (!id || v !== 'all') return null; if (this.eid !== id) { this.eid = id; // 上方不再显示小图，保留暂停位置。让开点火口左侧的对白、头像和屏幕挖孔。
      const S=h.box.solid, l=S[0].l, right=S[2].r;
      const b={...h.box,solid:[
        ...S.filter((q,i)=>i!==1 && i!==2 && i!==4 && i!==6),
        {...S[1],b:S[1].b+18}, // 故障牌往下再留一截：天线那个圈整个落在牌子下面，也躲开牌子底下看不见的可点范围
        {l:0,t:0,r:l+165,b:h.H},
        {l:right-48,t:0,r:h.W,b:S[2].t+48},
        {l:right,t:0,r:h.W,b:h.H}
      ]};
      const P = [[-.62, .05, .16, .6], [1.92, .86, .16, .1], [DISH.x - .05, DISH.y + .13, .2, DISH.z], [X, Y0 + H * .62, .50, 0], [X, Y0 - H * .62, .40, 0], [X + 1.20, 0, .1, 0]]; this.ea = { ...fit({ box: b }, P, [2.4, .1], 18), look: [2.4, .1, 0] }; } return this.ea;
  }
  get spot() { return V(X + 2.5 * this.tow + (this.away || 0), Y0 + this.g * H + .25 * (this.away || 0), 0); } at(i) { const a = TAU / 4 + (i + .5) / N * TAU, p = this.spot; return V(p.x - Math.cos(a) * .47, p.y + Math.sin(a) * .47, .12); } // 第几盏灯
  draw(p) {
    const G = this.G, g = p.g, now = G.now; if (this.mute > 0) { const k = Math.min(1, this.mute / .5) * (this.offs < 2 ? .62 : .4), w = G.hud.W, h = G.hud.H, q = g.createRadialGradient(w * .62, h * .45, h * .35, w * .62, h * .45, w * .72); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, `rgba(0,0,0,${k})`); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    if (G.view !== 'all' || G.cur && !this.cut) return; g.save(); { const h = G.hud, S = h.box.solid; for (const i of [0, 1]) { if (i && !(h.ord && h.ord.length)) continue; const q = S[i]; g.beginPath(); g.rect(-9, -9, h.W + 18, h.H + 18); g.rect(q.l - 6, q.t - 6, q.r - q.l + 12, q.b - q.t + 12); g.clip('evenodd'); } }
    const a = G.scr(this.horn), c = G.scr(this.spot), px = G.scr(V(X + 1, 0, 0)).x - G.scr(V(X, 0, 0)).x, ang = this.turn ? -1.25 : Math.atan2(c.y - a.y, c.x - a.x), far = Math.hypot(c.x - a.x, c.y - a.y);
    for (const r of this.rings) { // 一圈一圈的信号。烧着火，碰到尾焰就碎
      const k = r.t * 1.5, R = px * (.15 + k * 1.7); if (k > 1.9 || !this.turn && this.cut && R > far) continue; const broke = !this.cut && R > px * .85, al = clamp(1.4 - k * (broke ? 1.6 : .75)), w = r.l > 1 ? 5 : 3; if (al <= 0) continue;
      if (!broke) { g.beginPath(); g.arc(a.x, a.y, R, ang - .34, ang + .34); p.ink(w, this.turn ? '#ffb45a' : GO, al); continue; }
      const z = clamp((R - px * .85) / (px * 2.3)), c0 = this.turn ? '#ffb45a' : GO; for (let i = 0; i < 9; i++) { // 碰到尾焰，弧断成一粒粒，被火吹走、变红、没了
        const q = ang - .36 + i * .09, e = Math.sin(i * 7.3), x = a.x + Math.cos(q) * px * .85 + z * px * (1.1 + .5 * e), y = a.y + Math.sin(q) * px * .85 + z * px * (.10 * Math.cos(i * 5.1) - .12 * (i - 4) / 4); g.globalAlpha = 1 - z * z; g.fillStyle = 'rgba(10,16,15,.8)'; g.beginPath(); g.arc(x, y, 5.6 * (1 - .5 * z), 0, TAU); g.fill(); g.fillStyle = z < .18 ? c0 : z < .5 ? '#ffb45a' : '#ff5a3a'; g.beginPath(); g.arc(x, y, 4 * (1 - .5 * z), 0, TAU); g.fill(); g.globalAlpha = 1;
      }
    }
    const i = Math.floor(this.sig); if (this.sending && i < N) { const q = G.scr(this.at(i)); p.arc(q.x, q.y, Math.max(8, px * .12), -Math.PI / 2, -Math.PI / 2 + TAU * (this.sig - i)); p.ink(4, GO); }
    if (this.power != null) { const w = px * .9, y = c.y + px * .74, k = this.power / K.power[this.h], lit = !this.cut && Math.abs(this.g) < K.band, hot = this.power < 2 && this.cut; g.fillStyle = 'rgba(10,16,15,.8)'; g.beginPath(); g.roundRect(c.x - w / 2 - 3, y - 3, w + 6, 15, 4); g.fill(); g.fillStyle = hot ? '#ff5a3a' : lit ? '#ffd45a' : GO; if (k > 0) g.fillRect(c.x - w / 2, y, w * k, 9); word(p, c.x, y + 22, lit && k < 1 ? '充电' : !this.cut && k < 1 ? this.g > 0 ? '太低，照不到' : '太高，照不到' : this.power <= 0 ? '没电' : '', lit ? '#ffd45a' : !this.cut ? '#ffb45a' : '#ff8a6a', 13); }
    const sink = !this.cut && !!this.offs && !this.fly && this.vel > .03; if (sink || this.cut && this.offs > 1 && this.reach > .45) { const k = sink ? .4 : .5 + .5 * Math.sin(now * 14); /* 刚点着还在往下掉的那一下，也照样画着，停住了才收 */ for (let j = 0; j < 3; j++) { const y = c.y - px * (.70 + .16 * j) + 5; if (y < 6) break; line(p, [{ x: c.x - 13, y: y + 8 }, { x: c.x, y }, { x: c.x + 13, y: y + 8 }], sink ? '#ffb45a' : '#ff5a3a', .35 + .65 * k, 5); } } // 飘走了
    if ((this.frost > .02 || this.iced) && !G.cur && !this.fly) { const q = G.scr(PORT), f = this.iced ? 1 : this.frost, hot = this.cut && f > K.red, c = this.iced ? '#ff5a3a' : hot ? '#ffb45a' : COLD, w = 64, x = q.x - w / 2, y = q.y - 46; g.fillStyle = 'rgba(10,16,15,.85)'; g.beginPath(); g.roundRect(x - 3, y - 3, w + 6, 15, 4); g.fill(); g.globalAlpha = hot && !this.iced ? .78 + .22 * Math.sin(now * 14) : 1; g.fillStyle = c; g.fillRect(x, y, w * f, 9); g.globalAlpha = 1; word(p, q.x, y - 13, this.iced ? '冻住了' : this.cut ? '结冰' : '化冰', c, 14); } // 点火口上的冰：一条横的，不画成圈，免得当成要点的地方。满了变红，键上也写“冻住了”
    g.restore();
  }

  // ================= 画面和声音 =================
  build() {
    const M = (c, m, r, o) => new THREE.MeshStandardMaterial({ color: c, metalness: m, roughness: r, envMapIntensity: 1.4, ...o }), wh = M(0xc9cfd0, .35, .42), dk = M(0x252c30, .6, .4), gd = M(0xc99a45, .9, .3), st = M(0xa7afb2, .9, .3);
    // 中继站：一只圆环，八盏灯，两翼电池板
    const S = this.st = new THREE.Group(); S.add(mesh(new THREE.TorusGeometry(.47, .075, 10, 44), wh, false), mesh(at(cyl(.21, .52, 24), 0, 0, -.08, TAU / 4), wh, false), mesh(at(cyl(.15, .60, 24), 0, 0, -.06, TAU / 4), gd, false), ...[0, 1, 2, 3].map(i => mesh(at(box(.94, .045, .05, .01), 0, 0, 0, 0, 0, i * TAU / 8 + TAU / 16), st, false)), mesh(at(cyl(.014, .5, 6), 0, .72, 0), st, false));
    this.pv = new THREE.ShaderMaterial({ uniforms: { k: { value: 0 } }, vertexShader: 'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 q;uniform float k;void main(){vec2 g=abs(fract(q*vec2(5.,4.))-.5);float l=smoothstep(.44,.48,max(g.x,g.y));vec3 c=mix(vec3(.012,.035,.11),vec3(.30,.34,.38),l*.6)+vec3(.02,.05,.10)*q.y;c+=k*mix(vec3(1.7,.95,.26),vec3(.6,.3,.1),l);gl_FragColor=vec4(c,1.);}' });
    for (const x of [-1, 1]) S.add(mesh(new THREE.PlaneGeometry(.58, .46).translate(x * .90, 0, .03), this.pv, false), mesh(at(box(.62, .50, .03, .01), x * .90, 0, 0), dk, false), mesh(at(cyl(.02, .16, 8), x * .56, 0, 0, 0, 0, TAU / 4), st, false));
    this.lm = Array.from({ length: N }, (_, i) => { const m = mesh(new THREE.SphereGeometry(.062, 14, 10), new THREE.MeshStandardMaterial({ color: 0x0d1513, emissive: 0x52ffb4, emissiveIntensity: 0, roughness: .3 }), false), a = TAU / 4 + (i + .5) / N * TAU; m.position.set(-Math.cos(a) * .47, Math.sin(a) * .47, .085); S.add(m); return m; }); this.root.add(S);
    // 渡鸦的拖缆：断不开的黑夹子，红灯
    this.tug = grp(mesh(at(box(.16, .62, .16, .03), 1.24, 0, .02), dk, false), mesh(at(cyl(.022, 4, 8), 3.3, 0, 0, 0, 0, TAU / 4), dk, false), ...[-.2, .2].map(y => mesh(new THREE.SphereGeometry(.035, 10, 8).translate(1.24, y, .12), M(0x300000, .2, .4, { emissive: 0xff2a10, emissiveIntensity: 5 }), false))); this.tug.visible = false; S.add(this.tug);
    // 天线：尾舱外的一只小锅
    const D = this.dishM = new THREE.Group(); D.add(mesh(new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2(i / 8 * .24, (i / 8) ** 2 * .10)), 28), M(0xe3e6e2, .2, .4, { side: THREE.DoubleSide }), false), mesh(at(cyl(.010, .20, 6), 0, .10, 0), st, false), mesh(at(new THREE.SphereGeometry(.03, 10, 8), 0, .20, 0), M(0x300000, .3, .4, { emissive: 0xff7a2a, emissiveIntensity: 2.2 }), false)); D.position.copy(DISH).add(V(0, .16, 0)); this.root.add(D, mesh(at(cyl(.026, .52, 10), DISH.x, DISH.y - .08, DISH.z), st, false), mesh(at(box(.42, .07, .16, .02), DISH.x - .15, DISH.y - .36, DISH.z), dk, false));
    // 锁块：点火口外面一圈黑铁，两点红灯
    const rg = this.lockM = grp(mesh(at(new THREE.TorusGeometry(.150, .030, 8, 30), 0, 0, 0), dk, false), ...[0, 1, 2, 3].map(i => mesh(at(box(.07, .09, .06, .01), Math.cos(i * TAU / 4 + TAU / 8) * .17, Math.sin(i * TAU / 4 + TAU / 8) * .17, 0, 0, 0, i * TAU / 4 + TAU / 8), dk, false)), ...[0, 1].map(i => mesh(new THREE.SphereGeometry(.018, 8, 6).translate(i ? .13 : -.13, .12, .04), M(0x300000, .2, .4, { emissive: 0xff2a10, emissiveIntensity: 5 }), false))); rg.position.copy(PORT).add(V(0, 0, .02)); rg.visible = false; this.root.add(rg);
    // 八盏全亮：一圈一圈往全网转发
    this.wm = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.965, 1, 72), new THREE.MeshBasicMaterial({ color: 0x8dffcf, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); m.visible = false; m.renderOrder = 6; this.root.add(m); return m; });
    // 冰
    this.im = mesh(new THREE.IcosahedronGeometry(.17, 2), new THREE.MeshStandardMaterial({ color: 0xcfeeff, metalness: 0, roughness: .22, transparent: true, opacity: .8, flatShading: true, envMapIntensity: 1.6 }), false); this.im.position.copy(PORT); this.im.visible = false; this.root.add(this.im);
  }
  get horn() { return DISH.clone().add(this.turn ? V(.02, .36, 0) : V(.18, .20, 0)); }
  frame(dt) {
    const G = this.G, now = G.now, c = this.spot, win = G.state === 'win', S = this.st; this.red_(G.state === 'play' && this.cut && (!!this.iced || this.lock instanceof Lock && !this.lock.done)); for (const r of this.rings) r.t += dt; this.rings = this.rings.filter(r => r.t < 1.4);
    S.position.copy(c); S.rotation.set(.10 * Math.sin(now * .4), -.34 + .08 * Math.sin(now * .3), .02 * Math.sin(now * .5)); if (this.dark) this.dark += dt; this.pulse = Math.max(0, (this.pulse || 0) - dt * 2);
    const pw = this.power == null || this.power > 0, hid = this.cut || win || this.sent ? 1 : lerp(.25, 1, clamp(Math.abs(this.g) * 1.3)); this.lm.forEach((m, i) => { const on = this.sig >= i + 1 && (pw || this.dark < .25 + (N - i) * .14); m.material.emissiveIntensity = on ? (2.6 + 1.6 * this.pulse + (this.sent ? 1.4 * Math.sin(now * 9 - i * .8) : 0)) * hid : 0; }); this.pv.uniforms.k.value = this.sun * (this.power != null ? 1 : .35);
    this.tug.visible = this.tow > 0;
    const to = this.turn * 1.15, D = this.dishM; D.rotation.z = damp(D.rotation.z, -TAU / 4 * .92 + to + (this.turn && !(G.cur === this.dish) ? .05 * Math.sin(now * 11) : 0), 12, dt); if (!this.turn) D.rotation.z = damp(D.rotation.z, Math.atan2(c.y - D.position.y, c.x - D.position.x) - TAU / 4, 12, dt);
    const lk = this.lock instanceof Lock && !this.lock.done && !this.lock.dead; this.lockM.visible = lk; if (lk) { const k0 = this.lockT / .22, k = Math.min(1, (this.lockT += dt) / .22); this.lockM.scale.setScalar(1 + 3 * (1 - k) ** 2); this.lockM.rotation.z = 1.2 * (1 - k); if (k0 < 1 && k >= 1) { A.clang(1.3); G.jolt(.8); G.fx.spark(PORT.clone().setZ(PORT.z + .1), 18, 3); } /* 锁块从外面咬上来 */ this.lockM.position.x = PORT.x + (this.lock.st > 2 ? .3 : 0); this.lockM.visible = this.lock.st < 3; }
    const f = this.iced ? this.rime : this.frost * .6; this.im.visible = f > .03; this.im.scale.setScalar(.5 + .62 * f); this.im.material.opacity = .35 + .5 * f;
    // 脚下：灾区一片黑，发出去以后一片片亮起来
    const lit = this.sent ? this.city = win ? Math.min(1, this.city + dt * .16) : damp(this.city, this.fly ? .24 : .12, .9, dt) : 0; U.uCi.value.set(lerp(.075, .21, lit), 1.9 * Math.min(1, lit * 3)); /* 收尾的几秒灯一直往外亮开 */ if (this.fly && !win) G.shake = Math.max(G.shake, 3);
    if (this.sent) this.wm.forEach((m, i) => { this.wave[i] += dt; if (this.wave[i] > 2.4) this.wave[i] -= 2.4; const w = this.wave[i]; m.visible = w > 0; m.position.copy(c); m.scale.setScalar(.6 + w * 2.6); m.material.opacity = .75 * clamp(1 - w / 2.2); });
  }
  flows(gd) { const X_ = this.G.fx; if (this.seam && !this.seam.done && !this.seam.st && !this.cut && Math.random() < gd * (14 + 6 * (this.gap || 0))) { const p = this.seam.mid(); X_.fire(p, 1, .35 + .06 * Math.min(8, this.gap || 0)); } if (this.cut && this.off < 1.6 && Math.random() < gd * 26) X_.smoke(V(L.lip + rnd(-.1, .4), rnd(-.5, .5), .2), 1, .5, { a: .10, vx: rnd(.3, 1.2), vy: rnd(-.1, .1), vz: 0, w: .2, s0: .2, s1: rnd(.5, .9) }); if (this.frost > .4 && Math.random() < gd * 14) X_.steam(PORT, 1, { vx: rnd(-.2, .2), vy: rnd(-.5, -.1), vz: .2, s0: .05, s1: .2, life: .6, a: .2 }); }
  get hiss() { return this.leak && !this.leak.done && !this.cut ? .5 : 0; }
  sound() { } // 键点不动的时候（锁住了、冻住了）整个变红，和能点的蓝、该点的黄分开
  red_(on) { if (this.rd !== on) { this.rd = on; const e = this.G.hud.e.pal.style; on ? e.setProperty('--ice', '#ff7a5c') : e.removeProperty('--ice'); } }
  get last() { return 'orbit'; }
  after(dt, t) { const G = this.G; if (G.state !== 'win') { this.g += dt * (this.g > 0 ? .5 : -.5); return; } this.g = damp(this.g, 0, 1.4, dt); this.s.v = damp(this.s.v, 1.2, 1, dt); this.away = .055 * t; this.sun = damp(this.sun, 0, 5, dt); G.m.flame = damp(G.m.flame, .6, 1.2, dt); } // 火一直烧着，和中继站并排飞，地面往下退
  log() { return `高${this.g.toFixed(2)} 速${this.vel.toFixed(2)} ${this.cut ? '关' : '烧'}${this.off.toFixed(1)} 灯${this.sig.toFixed(1)} 霜${this.frost.toFixed(1)}${this.iced ? '冻' : ''} 电${this.power == null ? '-' : this.power.toFixed(1)} 天线${this.turn}`; } sum() { return `关${this.offs}冻${this.times || 0}`; }
  gone() { this.red_(false); this.G.hud.e.mini.style.visibility = ''; const b = this.G.body; if (b) b.bits.port.open = 0; }
}
