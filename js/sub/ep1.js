// 第一场，沉船救援。推进往前走，破口吃水；悬停停下来抽水。赶到沉船，扣上对接管，把两只救生胶囊接回来，再割断管子
import { V, TAU, clamp, lerp, damp, rnd, sm } from '../kit.js';
import { S as A } from './audio.js';
import { GAS, MOTOR, PUMP, CREW, ELEC, LINE } from './sim.js';
import { G, P, COMPS } from './game.js';
import { Flange, Crack, Fuse, Mud } from './faults.js';
import { Fault } from '../chain.js';
import { IW, GR, TO, XR, PU } from './tools.js';
import { toFix, sign } from './story.js';
import { Voyage, M, MW, MH, LINE_, STOP_, WARN_, label } from './road.js';
import { Bed, stone, block } from './stone.js';
import { eave, Slide, Wreck, Hose } from './wreck.js';
import { Pod, seats } from './people.js';
import { Xray } from '../xray.js';
import { repair } from './repair.js';
import { rack } from './sea.js';

const WAY = 123, EAVE = [27, 45], PIT = [59, 65], HIT = [50, 68];  // 沉船、岩檐、石槽，离出发点几米；船身中间在 HIT 里才会被砸着，也就是船头伸进了石槽。檐口停船往前滑四米，船头还够不着
const DOCK = 9, NEAR = 3.4, SLACK = 4.6, SNAP = 8.6;       // 离舱口几米能扣管；贴到几米就碰上；管子几米以内是松的，拉到几米就断
const FALL = [10.5, 10], LEN = 1.4;                        // 头一阵石头什么时候砸到底，以后隔几秒一阵，一阵多久
const COLLAR = V(4.36, .32, .34), CROSS = 6.2;             // 自己船上的接口；胶囊一路滑过来几秒

// 扣管：抓钳把管子拖过去扣上，扳手拧开对面的舱盖
class Dock extends Fault {
  constructor(e, again) { super({ k: -1, w: 1.6, pri: 40, label: '管子没扣上', cause: '对接管', pos: e.wreck.to(V(.3, 0, .1)), steps: [{ k: GR, m: 'pull', d: 110, way: 0, h: '往右拖，扣上去' }, { k: IW, m: 'turn', dir: -1, n: 1.6, h: '逆时针画圈' }].slice(0, again ? 1 : 2) }); this.e = e; }
  fx() { } hole() { return this.st ? this.e.wreck.lid.localToWorld(V(-.02, 0, .52)) : this.e.wreck.to(V(.34, 0, .1)); } part() { return this.e.wreck.wheel; } put(p) { this.e.hand = p ? p.clone() : null; }
  left(i) { if (!i) { this.e.join(); this.label = '舱盖没开'; } } gone() { this.e.wreck.open_ = 1; if (this.st === 0) this.e.join(); }
  upd(dt) { super.upd(dt); this.look?.lerp(this.hole(), 1 - Math.exp(-8 * dt)); }
}
// 沉船外壳下有三组灯。只有对应救生舱的灯是两短一长地跳。
class Listen extends Fault {
  constructor(e){
    const slot=1+Math.floor(Math.random()*3);
    const at=i=>e.wreck.to(V(.66+1.18*i,.12,.60));
    super({k:-1,pri:20,blind:1,view:'wall',label:'找救生灯',pos:at(slot),steps:[{k:XR,m:'scan',h:'沿舱壁扫，找在闪的灯'}]});
    this.atSlot=at;this.slot=slot;
    this.x=new Xray(this,{kind:'beacon',view:'wall',a:at(.68),b:at(3.34),half:.33,near:.78,pos:this.pos,hold:.76,
      hint:'拿探针，沿着沉船的舱壁找。',hint2:'哪盏灯还在闪？对准它，停一下。',beat:v=>A.drip(.2+v*.6)});
  }
  upd(dt){
    super.upd(dt);
    if(this.done)return;
    const x=this.x;
    x.a.copy(this.atSlot(.68));x.b.copy(this.atSlot(3.34));this.pos.copy(this.atSlot(this.slot));
    if(!x.upd(dt))return;
    this.blind=0;x.shut=1;this.done=this.dead=true;
    A.clink();G.hud.sayT=0;
    G.cancel();G.go('all',.65);
    this.eureka=G.now;
  }
  show(p){
    const g=p.g;
    g.save();
    for(let i=1;i<=3;i++){
      const q=G.scr(this.atSlot(i)),near=this.x.q&&Math.abs(this.x.q.x-q.x)<q.k*.54;
      const r=clamp(q.k*.19,10,29);
      const signal=i===this.slot&&(this.done||near);
      g.beginPath();g.arc(q.x,q.y,r,0,TAU);
      g.fillStyle='#11212e';g.fill();p.ink(2,signal?'#ffb456':'#a0baca',.86);
      g.beginPath();g.arc(q.x,q.y,r*.63,0,TAU);
      g.fillStyle=signal&&((G.now*2.9)%3<.43 || (G.now*2.9)%3>.88)?'#ffb64a':'#31495c';g.fill();
      if(signal){g.strokeStyle='#fff2bf';g.lineWidth=2;g.beginPath();g.moveTo(q.x-r*.9,q.y);g.lineTo(q.x-r*.27,q.y);g.lineTo(q.x-r*.09,q.y-r*.48);g.lineTo(q.x+r*.09,q.y+r*.39);g.lineTo(q.x+r*.37,q.y);g.lineTo(q.x+r*.9,q.y);g.stroke();}
    }
    g.restore();
  }
}
// 割断对接管：竖着一刀
class Shear extends Fault {
  constructor(e) { super({ k: -1, label: '管子拽着船', cause: '对接管', w: 1.6, pri: 60, pos: e.hose.at(.3), steps: [{ k:IW, m:'turn', dir:-1, n:1.25, h:'逆时针，松开保险' },{ k: TO, m: 'trace', v: 34, h: '顺着虚线慢慢割' }] }); this.e = e; const p = this.at0 = e.hose.at(.3); this.cutline([p.clone().add(V(0, .50, .42)), p.clone().add(V(.02, 0, .52)), p.clone().add(V(0, -.50, .42))], .02); }
  at(i) { return super.at(i).add(this.e.hose.at(.3)).sub(this.at0); } a() { return this.st ? this.at(this.i) : this.hole(); } left(i){if(!i)this.label='割断软管';} hole() { return this.e.hose.at(.3).add(V(0, 0, .5)); } fx() { } on() { if(this.st)G.fx.spark(this.a(), 3, 2); } upd(dt) { super.upd(dt); this.look?.lerp(this.at(this.L.length / 2), 1 - Math.exp(-8 * dt)); }
}

export class Knock extends Voyage {
  constructor() {
    super({ id: 'e1', goal: '开到沉船边上', len: WAY }); this.worn = [9,.08,3,.20]; this.froth = .48; G.sim.seepy = .87; this.drownHelp = '船头前的绿线，是现在还能推多远。推到头之前停下来，把漏口堵上。';
    this.bed = new Bed(this.root); this.stops = [{ a: EAVE[0], b: EAVE[1], pad: 5 }]; this.eave = eave(this.root, 5.6); this.slide = new Slide(this.root); this.wreck = new Wreck(this.root); this.hose = new Hose(this.root); this.hose.o.visible = false; this.jaws = seats(this.root);
    this.pods = [0, 1].map(i => { const p = new Pod(i); this.root.add(p.o); return { i, p, st: 'ship', t: 0, at: V(i ? 3.05 : 1.45, -.47, .12), size: 1.05 }; }); this.beam_ = V(3.0, -.12, .42); this.rackn = rack(this.wreck.o, this.beam_.clone()); this.rackn.rotation.z = -.16;
    Object.assign(this, { T: 0, wx: WAY, wv: 0, wy: 0, near_k: 0, tight: 0, joined: 0, tied: 0, snaps: 0, hits: 0, bumps: 0, strain: 0, peak: 0, fallT: FALL[0], hitOn: 0, drop_: 0, beam: 1, idle: 0, gate_: 0 }); this.section=0;this.sweep = 1; this.light = G.fx.v.searchlight(); { this.big = block(this.root, stone({ tone: [1.7, 1.75, 1.65], sc: .3 }), V(), [.95, .8, .9], 3, 10); this.big.visible = false; } this.place(0);
  }
  drop() { this.light.drop(); super.drop(); }
  get gap() { return this.wx - this.x; } get meter() { return { record: Math.round(100 * (1 - clamp(G.sim.danger))), recordMeter: '离红线', recordUnit: '%' }; }
  get saved() { return this.pods.filter(q => q.st === 'seat').length; } get pins() { return !this.releaseTwo; }

  // ---- 沉船：先慢慢滑，拖久了越滑越快；管子扣上以后一阵一阵地滑 ----
  drift(gd) {
    const T = this.T; let v; if(!this.going||this.firstLook)return; if (this.off) { this.wv += gd * 5; this.wx += this.wv * gd; this.wy -= this.wv * .55 * gd; return; }
    if (this.wedge > 0) { this.wedge -= gd; v = 0; } else if(this.tied) v = this.cutf?.done ? 0 : this.cutf ? .14 : (G.hard?.36:.30)*(this.chooseBeam?1.45:1);
    else if(this.phase==='dock')v=.17;
    // 船滑出近处照明，落入海沟。只有整备完却一直不走才会脱离追赶范围。
    else v=.34+Math.max(0,T-75)*.032+Math.min(5,Math.max(0,(this.driftWait||0)-10)*.56); this.wv = damp(this.wv, v * (this.tied ? .55 + .9 * Math.max(0, Math.sin(T * .9)) : 1) * (this.tied && this.tight > .55 ? .5 : 1), 3, gd); this.wx += this.wv * gd; this.wy = damp(this.wy, this.tied ? -.10 - (this.wx - this.wx0) * .010 : 0, 2, gd);
  }
  place(dt) {
    const g = lerp(this.gap*M,1.86,this.intro||0), far = clamp((g - 5.5) / 54), w = this.wreck, k = 1 - (1 - far) ** 1.6; w.o.position.set(COLLAR.x + Math.min(g, 5.5) + k * 8.4 + Math.max(0, g - 60) * .5, COLLAR.y - .10 + this.wy + k * .5, -.05 - k * 27); w.o.rotation.z = -.07 - .05 * k + .012 * Math.sin(G.now * 1.1); w.dim(clamp(k * 1.02)); w.open = damp(w.open, w.open_ || 0, 5, dt); w.step(dt); { const k = sm(0, .25, this.sweep) * .8 * (this.cine ? 1 : this.sweep), a = V(4.35, 1.75, .5), b = w.to(V(2.2, 0, .4)); this.light.aim(a, a.clone().lerp(V(b.x, b.y + 5 * (1 - sm(0, 1, this.lit_ = Math.min(1, (this.lit_ || 0) + dt * .7))), b.z), 1), 3.4, k); }
    this.eave.position.x = ((EAVE[0] + EAVE[1]) / 2 - this.x) * M; this.bed.step(this.x);
  }
  // ---- 对接管 ----
  join() { this.joined = 1; this.hand = null; this.wx0 ||= this.wx; A.seat(); G.jolt(3); }
  rope(gd, dt) {
    const h = this.hose, a = COLLAR; this.gateo && (this.gateo.rotation.y = 0); if (!this.joined && !this.hand && !this.cutK) { h.o.visible = this.phase === 'dock' || !!this.stub; if (h.o.visible) h.lay(a, a.clone().add(V(.62, -.10 - (this.stub ? .25 : 0), 0)), .5, dt); return; }
    h.o.visible = true; const b = this.hand || this.wreck.to(V(.36, 0, .1)); if (this.cutK) { this.cutK = Math.min(1, this.cutK + gd * 2); h.lay(b.clone().lerp(a, 1 - this.cutK * .8), b, .3, dt); return; } this.tight = this.joined ? clamp((this.gap - SLACK) / (SNAP - SLACK), 0, 1.02) : 0; h.lay(a, b, this.hand ? .2 : this.tight, dt); if (!this.joined) return;
    if (this.tight > .70 && (this.ck = (this.ck || 0) - gd) < 0) { this.ck = .8; A.creak(); G.shake = Math.max(G.shake, 3); } if (this.tight >= 1) this.snap();
  }
  // 贴得太狠，撞上沉船：头一下只是震，再撞就撞松接头。管子只会被扯脱，不会被撞脱
  bump(){
    const n=++this.bumps;
    this.v=-1.58;G.jolt(Math.min(14,6+n*2));
    G.note('撞上沉船了',G.near>.5?G.wld(G.w*.5,G.h*.4,2):this.wreck.to(V(.3,.5,.3)),0);
    if(n<2)return;
    // 同一根接头每次撞击只把原处撞松，不能在同一位置摞上几套拧不完的螺栓。
    const k=n%2?PUMP:GAS;
    const open=G.open_().find(f=>f.k===k&&f instanceof Flange);
    if(open)open.q0=Math.min(.062,open.q0+.009);
    else G.add(new Flange(k,n%4<2,{q0:G.hard?.043:.032,cause:'撞上沉船'}));
    A.burst();
  }
  snap() {
    this.snaps++; this.joined = this.tied = 0; this.tight = 0; this.stub = 1; A.pull(); A.bang(2); G.jolt(12); G.flash = .2; G.cancel(); G.go('all', .4); G.fx.bubbles(this.hose.at(.5).add(V(0, 0, .5)), 26, 8, 5); for (const q of this.pods) if (q.st === 'tube') { if (q.t > .42) q.pull = 1; else { q.st = 'ship'; q.t = 0; } }
    for (const f of G.faults) if (f instanceof Dock && !f.done) f.done = f.dead = true; if(this.cutf&&!this.cutf.done){this.lose('drag','沉船把救援艇拖了下去','先跟船松一松软管，拧开保险再切断。');return;}
    if (this.snaps > 1) { this.off = 1; this.lose('lost', '管子断了，沉船滑下去了', '管子发白就是快断了。推进跟上去，松了再停稳。'); return; } this.wedge = 16; this.again = 1; this.shout('停太久，沉船滑远了，管子扯脱了！', 'panic', () => !this.joined);
  }
  // ---- 胶囊 ----
  ride(gd, dt) {
    const s = G.sim, calm = s.push < .12 && this.tight < .74; this.moving = false; for (const q of this.pods) {
      const pin = q.i === 1 && this.pins, first = q.i === 0 || this.pods[0].st === 'seat'; if (q.st === 'ship' && this.tied && this.releaseOne && !pin && first && !this.off && (q.rest = (q.rest || 0) + gd) > .35) q.st = 'tube';
      if (q.st === 'tube') { const go = !q.blocked && (q.pull || q.t > .80 || this.tied && calm); q.v = damp(q.v || 0, go ? 1 : 0, go ? 4 : 9, gd); q.t += gd * q.v / CROSS * (q.t < .2 ? 1.5 : 1); this.moving ||= go; q.stop = !go; if (q.t > .84 && !q.in) { q.in = 1; this.gate_ = 1; } if (q.t >= 1) { q.st = 'seat'; q.p.kick(-1.4); A.door(true); A.seat(); this.gate_ = 0; this.sealT = .9; G.shake = 5; G.fx.pop(q.p.o.position.clone().add(V(0, .5, 0)), 1.2, [1.2, 2.2, 1.4]); this.came?.(q); } }
      this.draw(q, dt, pin);
    } this.sealT = Math.max(0, (this.sealT || 0) - dt);
  }
  draw(q, dt, pin) {
    const o = q.p.o.position, seat = P(CREW, q.i ? -.665 : .57, -.44, .24), W = v => this.wreck.to(v), H = k => this.hose.at(k), t = q.t; let turn = 0, out = 1; if (q.st === 'ship') { o.copy(W(q.at)); turn = this.wreck.o.rotation.z; q.p.size(q.size); if (!pin && this.tied) o.y += .012 * Math.sin(G.now * 5); }
    else if (q.st === 'tube') { const a = clamp(t / .18), b = clamp((t - .18) / .62), c = clamp((t - .80) / .20); if (t < .18) { o.copy(W(q.at)).lerp(W(V(.36, 0, .16)), sm(0, 1, a)); } else if (t < .80) { o.copy(H(1 - b)); o.z += .16; const d = H(Math.max(0, .98 - b)).sub(H(Math.min(1, 1.02 - b))); turn = clamp(Math.atan2(-d.y, -d.x), -.5, .5); } else { o.copy(COLLAR).add(V(0, 0, .16)).lerp(seat, sm(0, 1, c)); o.z += .34 * Math.sin(Math.PI * Math.min(1, c * 1.35)); out = 1 - sm(.4, .9, c); } q.p.size(lerp(q.size, 1.07, clamp((t - .7) / .3))); }
    else { o.copy(seat); out = 0; } q.p.u.uC.value = CREW; q.p.u.uOut.value = out; const lost = G.over && q.st !== 'seat' && this.off; q.p.step(dt, { red:q.blocked&&this.air&&!this.air.done ? .9:0,safe: q.st === 'seat', bad: pin || q.stop && q.st === 'tube' ? 1 : 0, lost, turn, tilt: pin ? -.10 : 0, joy: this.joy ? 1 : 0, tap: this.joy ? this.tap : 0 }); const j = this.jaws[q.i ? 1 : 0]; j.value = damp(j.value, q.st === 'seat' ? 1 : 0, 7, dt);
  }
  // 胶囊过线，舱门自己合上：那一小会儿别的舱门也跟着合一下
  get sealed() { return this.sealT > 0; }

  // ---- 掉石头 ----
  // 檐下修完、水也抽干了，手空着，可这一阵快来了、来不及冲：这一阵往后让一让，别叫人干等。每停一次只让一回
  rocks(gd) {
    const wait = this.x >= EAVE[0] && this.x < HIT[0] && !G.sim.on && !G.cur && !G.hud.grip.t && !G.open_().some(f => !f.calm) && G.sim.danger < .19; if (!wait) this.ease = 0; else if (!this.ease && this.fk > -6 && this.fk < -2.8) { this.ease = 1; this.fallT = this.T + 6; }
    const T = this.T, k = this.fk = T - this.fallT; if (k > LEN + 1 && this.x < PIT[1] + 6) { this.fallT += FALL[1]; this.hitOn = 0; return; } const cx = ((PIT[0] + PIT[1]) / 2 - this.x) * M; this.slide.show(k, cx);
    if (this.x < PIT[1] + 8 && k > -2.6 && k < 0 && Math.random() < gd * 7) { const p = V(cx + rnd(-1.8, 1.8), 3.4, rnd(-.6, .8)); G.fx.shards(p, 1); } if (k > 0 && k < LEN) { if (!this.boom) { this.boom = 1; A.nz(1.9, 180, .5, .8, 60, 'lowpass'); A.bang(2); G.shake = Math.max(G.shake, 7); } } else this.boom = 0;
    if (k > -.1 && k < LEN && this.x > HIT[0] && this.x < HIT[1] && !this.hitOn) { this.hitOn = 1; this.hits++; this.v = -2; G.jolt(15); A.buckle(); G.flash = .25; const p = V(rnd(-2, 1), 2.4, .4); G.fx.shards(p, 20); G.fx.bubbles(p, 14, 6, 5); this.smash = 0; G.flash = .5; this.shout(`石头砸中${this.hits % 2 ? '电舱' : '气舱'}了！`, 'panic', () => this.smash < 3); const k=this.hits%2?ELEC:GAS;
      // 同一接头二次受撞会加深原伤，不在同一热区重叠生成第二件零件。
      const hole=G.faults.find(f=>!f.done&&f.k===k&&f.alt&&f instanceof Flange);
      if(hole)hole.q0=Math.min(.12,hole.q0+.03);
      else G.add(new Flange(k,true,{q0:.049,cause:'落石砸松接头'}));
      A.burst(); }
  }

  // 砸中船的那一块：砸在艇背上，弹起来滚下去
  thud(dt) { if (this.smash == null) return; const t = this.smash += dt, q = this.big; this.slow = t < .45 ? .35 : 1; q.visible = t < 1.5; if (t < .1) q.position.set(.2, lerp(4.4, 2.35, t / .1), 1.0); else { const u = t - .1; q.position.set(.2 - 2.6 * u, 2.35 + 2.4 * u - 5.2 * u * u, 1.0 + .9 * u); } q.rotation.z += dt * 5; }
  get slip() { const s = G.sim; let v = this.v, p = s.push, x = this.x; for (let i = 0; i < 40 && v > .05; i++) { p = Math.max(0, p - 3.4 * .05); v += (p * this.top - v) * .13; x += v * .05; } return x; } // 现在松手停船，会滑到哪

  // ---- 每帧 ----
  step(gd, dt) {
    if(this.cine)gd=0;
    this.T+=this.going?gd:0;
    if(!this.rockPath){
      const inCover=this.x>EAVE[0]-1&&this.x<HIT[0]&&!G.sim.on;
      this.underShelf=inCover?(this.underShelf||0)+gd:0;
      if(this.underShelf>=1.55)this.rockPath='cut';
      else if(this.x>=HIT[0])this.rockPath='dash';
    }
    if(this.air&&!this.air.done)this.airLeft-=gd;
    this.gear = this.phase !== 'dock' ? this.x > HIT[1] ? 1.2 : 1 : this.joined || this.snaps ? .225 : clamp(.225 + .775 * (this.gap - 6.5) / 6, .225, 1); const near = this.wx - NEAR, v0 = this.v; this.cap = this.off || !this.phase ? 1e9 : near; const x0 = this.x; super.step(gd, dt); if (this.x >= near - .01 && v0 > 1.1 && !this.off && (G.sim.on || v0>1.8)) this.bump();
    if (this.tied && this.tight > .74 && !this.end_) this.strain += gd; this.drift(gd); this.place(dt); this.rocks(gd); this.thud(dt); this.back_(gd); this.rope(gd, dt); this.ride(gd, dt); this.peak = Math.max(this.peak, G.sim.danger); this.near_k = damp(this.near_k, this.phase && !this.end_ ? 1 : 0, 2.2, dt); this.ahead = lerp(62, 20, this.near_k);
    if (!this.phase && this.gap < 15 && this.going) this.phase = 'dock'; const far = this.gap > DOCK; for (const f of G.faults) if (f instanceof Dock) { f.later = () => this.gap > DOCK; if (!f.done && G.cur === f && this.gap > DOCK + .5) { G.cancel(); G.go('all'); } }
    const n = this.saved; this.goal = this.end_ ? '两个人都上来了' : !this.phase ? '开到沉船边上' : !this.tied && !this.cutf ? far ? '再靠近一点' : '扣上对接管' : this.cutf ? '割断对接管' : n ? '再接第二只' : '接第一只';
    this.gauge = this.phase && (this.joined || n || this.again) ? { v: n, name: '接回', unit: '/ 2', bar: 1 - this.tight, low: this.tight > .72 } : { v: Math.max(0, Math.ceil(this.gap - 5)), name: '离沉船', unit: '米', bar: clamp(1 - this.gap / WAY, .02, 1), low: false }; this.progress = clamp((this.phase ? .5 : .5 * this.x / WAY) + n * .2);
    if(this.action&&!this.end_&&!this.cutf&&!this.again)this.goal=this.action;
    if(this.section===1&&!this.rockPath&&this.x>=10&&this.x<EAVE[0]){
      // 把落石的先兆提前到玩家还可以选择路线的位置。
      this.goal=this.slip<EAVE[0]?'前面有落石，留意岩檐':'现在悬停，躲进岩檐';
    }
    if(this.section===1 && this.rockPath==='dash' && !this.end_){
      const f=G.cur||G.lead();
      this.goal=f&&!f.done?f.label:'追上沉船';
    }
    if(this.air&&!this.air.done)this.goal='一号氧气剩 '+Math.max(0,Math.ceil(this.airLeft))+' 秒';
    if(this.snaps && !this.tied && !this.off)this.goal=far?'推进，跟上沉船':'重新扣管';
    if(this.cutf&&!this.off)this.goal=this.cutf.st?'割断软管':'松开保险';
    const marks=[0,.01,.21,.38,.52,.69,.9];
    this.progress=this.off?1:Math.max(this.miles||0,marks[this.section]||0,Math.min(.2,.20*this.x/WAY));
    this.miles=this.progress;
    const hand = !G.cur && !G.hud.grip.t, busy = this.moving || G.sim.push > .3 || G.sim.lv.some((v, i) => i < 4 && v > .05); this.idle = hand && !busy ? this.idle + dt : 0; this.instruction = !this.phase || this.off || this.end_ || G.hard ? '' : far && !this.joined ? G.sim.on ? '' : '点推进，再靠近一点' : this.tied && this.tight > .5 ? G.sim.on || G.sayT < 3.4 ? '' : '管子绷紧了，推进跟上去' : this.tied && G.sim.push > .3 && !this.pins ? '悬停，胶囊才滑得动' : ''; this.coach(gd);
  }
  stepSim(dt,e){if(!this.cine)G.sim.step(dt,e);}
  lean() { return this.cutf && !this.cutf.done ? -.03 - .15 * clamp(this.pullT / 14) : .022 * G.sim.push - (this.tight > .7 ? .03 : 0); }
  judge() {
    if(this.cine)return false;
    if(this.air&&!this.air.done&&this.airLeft<=0)return this.lose('air','一号胶囊的灯灭了','一号停在管子里时，先用气压枪给它补气。');
    if(this.going && this.T>(G.hard?292:355) && !this.off)return this.lose('lost','沉船滑下了海沟','管子发白就推进，管子松了再悬停接人。');
    if (super.judge()) return true; if (this.off) return false; if (!this.joined && !this.phase && this.wx > WAY + 69) { this.off = 1; return this.lose('lost', '沉船滑出灯光了', '它一直在往下滑。漏得慢的时候，就推进赶一段。'); }
    if (this.cutf && !this.cutf.done && this.pullT > (G.hard ? 14 : 18)) return this.lose('drag', '被沉船拖下去了', '先用扳手拧松保险，再用焊割枪割断软管。'); return false;
  }

  // 真正靠上以前，沉船一直在滑。路段取决于过岩檐时是走还是停。
  probeFit(view) {
    if(view!=='wall'||!this.sonar || this.sonar.done)return;
    const {w,h}=G,a=this.sonar.x.a,b=this.sonar.x.b;
    const spread=Math.min(w*.26,h*.51);
    return G.frame([a,b],V(0,.04,1).normalize(),{l:w/2-spread,r:w/2+spread,t:h*.28,b:h*.56});
  }
  *run() {
    const s=G.sim, H=G.hud, old=this.old;
    const beside=(pos,label,ops,model,more={})=>repair(this,-1,label,ops,
      {pos:pos(),follow:pos,model,...more});
    const hull=(x,y,z=.74)=>()=>this.wreck.to(V(x,y,z));
    const tube=(u,y=.03)=>()=>this.hose.at(u).add(V(0,y,.52));
    const wait=(...works)=>()=>works.every(f=>f.done);
    const task=(i,tip)=>{
      this.section=i;this.action=tip;
    };
    const point=(label,say,f)=>{
      this.action=label;
      if(!G.cur&&!H.grip.touch)this.shout(say,'alert',()=>!f.done&&G.cur!==f&&!H.grip.t);
    };
    this.cine=true; this.intro=1;
    s.lv[MOTOR]=.23; A.quiet?.();
    // 先看沉船，再沿应答声拉开距离。不在这段扣水和走船。
    yield old?.25:1.2;
    this.knock([1.35,2.75,1.35].map(x=>()=>this.wreck.to(V(x,.25,.35))));
    this.blink=1;
    if(!old){
      yield 1.6;
      H.call([{text:this.scene.opening,mood:'alert'}],()=>{});
      yield .1;
    }
    G.tween(this,'intro',0,old?.5:1.55);
    G.tween(this,'sweep',0,1.65);
    yield old?.56:1.65;
    this.seen();this.going=1;
    task(1,'追上沉船');
    const seal=G.add(new Flange(MOTOR,false,{q0:.027,cause:'老接头松了'}));
    yield ()=>seal.done || this.x>14 || this.T>8;
    const light=G.add(new Fuse());
    point('接通探照灯','灯灭了，看不见落石！',light);
    yield wait(seal,light);
    this.action='穿过落石坡';this.readyToGo=true;
    this.shout('看见落石了。冲过去，还是躲到岩檐下？','calm',()=>this.x<53&&!this.rockPath);
    // 选择前就能看见那道口子，灯一亮先照到船顶松脱的防撞网。
    const net=repair(this,ELEC,'防撞网翘了','抓拖 扳拧',{
      model:'rail',pos:P(ELEC,-.07,.93,.49),hints:['把网架拉回卡口','压紧网架，护住舱顶']
    });
    yield wait(net);
    yield ()=>this.rockPath;
    if(this.rockPath==='cut'){
      G.jolt(5); A.buckle();
      const cover=repair(this,PUMP,'进水口堵了','扳松 气吸',{model:'pump',fx:e=>{e.pump*=.56;}});
      const ski=repair(this,MOTOR,'滑橇卡住了','焊切 抓拖',{model:'rail',pos:P(MOTOR,-.12,-.74,.60),fx:e=>{e.motor*=.27;}});
      point('脱离岩檐','滑橇卡住了，先把它拖出来！',ski);
      yield wait(ski);
      const spot=repair(this,CREW,'探照灯撞歪了','抓拖 扳拧 焊焊',{pos:P(CREW,.66,.64,.57),model:'cable',hints:['把灯头拖回圆圈','拧紧灯架','沿断口焊牢']});
      this.sweep=.68; yield wait(cover,spot); this.sweep=0;
    }else{
      G.jolt(8);A.bang(1);
      const shell=G.add(new Crack(ELEC,false,2));shell.q0=.066;
      const drive=repair(this,MOTOR,'桨轴被砸弯了','焊烤 扳敲 扳拧',{model:'wheel',fx:e=>{e.motor*=.42;}});
      point('扶正推进器','左桨被砸歪了，咱们在打转！',drive);
      yield ()=>drive.done || shell.done;
      const guard=repair(this,CREW,'护栏压住窗口','扳松 抓拔',{pos:P(CREW,.5,.31,.58),model:'rail'});
      yield wait(shell,drive,guard);
    }
    this.action='追上沉船';
    // 船还没并到一起，探针先能收到回波。可以边靠近边扫，抓钳仍须在臂长以内。
    yield ()=>this.gap<=32;
    task(2,'找到幸存者');
    this.knock([1.35,2.75,1.35].map(x=>()=>this.wreck.to(V(x,.25,.35))));
    this.sonar=G.add(new Listen(this));
    point(this.action,'哪格还有人？拿探针照那几盏灯。',this.sonar);
    yield wait(this.sonar);
    this.shout('灯在跳！他们还活着！','joy',()=>!G.cur);
    this.action='靠近那盏灯';
    yield ()=>this.gap<=8.5;
    this.action='清开沉船的入口';
    const lid=beside(hull(1,.45),'舱外挡板','焊切 抓拖','panel');
    const cable=beside(hull(2.12,-.1),'钢缆缠住舱门','冻 焊切','cable',{art:'chain',hints:['先喷冷，别让钢缆弹回来','沿虚线切断']});
    yield wait(lid,cable);
    if(this.rockPath==='dash'){
      const leak=repair(this,CREW,'窗边渗水','扳拧 气打',{pos:P(CREW,.76,.72,.52),fx:e=>{e.leak[CREW]+=.026;},hints:['拧紧压条','向左上推，打胶封住']});
      yield wait(leak);
    }else{
      const dent=beside(hull(.75,-.62),'外板卡住舱盖','扳松 抓拖','rail');
      yield wait(dent);
    }
    task(3,'打开救生舱');
    const rust=beside(hull(.40,.20),'舱盖锈死了','焊烤 扳松','wheel');
    yield wait(rust);
    this.action='';
    yield ()=>this.gap<DOCK;
    yield* this.dock();
    this.action='清理对接管';
    const sand=beside(tube(.31),'管里都是沙','气吸','pump');
    yield* this.hold(wait(sand));
    const track=beside(tube(.64),'滑轨错位','扳敲 焊焊 冻','rail');
    yield* this.hold(wait(track));
    task(4,'接回一号');
    const [first,second]=this.pods;
    this.releaseOne=true;
    yield* this.hold(()=>first.t>=.39);
    first.blocked=true;
    const knot=beside(tube(.68,-.24),'电线缠住一号','焊切 抓拔','cable');
    const air=beside(()=>first.p.o.position.clone().add(V(0,.28,.45)),'一号快没气了','气打','pump',{hints:['向左上推，给一号补气']});
    this.air=air; this.airLeft=G.hard?29:40;
    point('救出一号','一号的灯快灭了！',air);
    yield* this.hold(wait(knot,air));first.blocked=false;
    const ring=beside(tube(.42),'卡箍漏水','扳敲','bolt');
    yield* this.hold(()=>first.st==='seat'&&ring.done);
    yield* this.pauseAtSeat();
    this.action='接好通风管';
    const vent=repair(this,CREW,'通风管脱落','抓装 扳拧 气打',{pos:P(CREW,-.52,.70,.58),model:'pipe'});
    yield* this.hold(wait(vent));
    task(5,'把二号救出来');
    const brace=beside(hull(2.98,-.11,.91),'架子压着二号','冻 扳敲 抓拖','rail');
    this.rackf=brace;
    const snap=G.sim.flips;
    this.chooseBeam=true;
    this.shout('管子绷白就先跟船。松着，先救二号！','alert',()=>this.chooseBeam);
    yield* this.hold(()=>brace.touched || (s.on&&s.flips!==snap&&this.tight<.5));
    this.chooseBeam=false;
    this.beamPath=brace.touched?'lift':'chase';
    if(this.beamPath==='chase'){
      brace.steps[0]={k:TO,m:'hold',v:.57,h:'按住，烤松卡住的架子'};
      this.action='把卡死的架子抬开';
      const hot=repair(this,MOTOR,'推进器过热','冻 气打',{model:'wheel',fx:e=>{e.motor*=.66;}});
      yield* this.hold(wait(hot,brace));
    }else yield* this.hold(wait(brace));
    this.rackn.visible=false;
    const split=this.beamPath==='lift';
    if(split){
      const splitPipe=beside(()=>this.hose.at(.33).add(V(0,0,.61)),'软管扯裂了','抓拖 焊焊','pipe',
        {art:'hose',off:V(.28,.13,.02),hints:['把断管拖回接头','沿裂口焊好软管']});
      this.action='封住裂口'; yield* this.hold(wait(splitPipe));
    }
    this.action='修好二号滑轨';
    const runner=beside(tube(.79),split?'滑轨被压弯':'滑轨被掰裂',split?'焊烤 抓拖':'焊焊 冻 扳敲','rail');
    yield* this.hold(wait(runner));
    this.releaseTwo=true;
    this.action='让二号滑过来';
    const drain=G.add(new Mud());
    yield* this.hold(()=>second.st==='seat'&&drain.done);
    task(6,'封好舱门');
    const hullLeak=G.add(new Crack(CREW,true,2));hullLeak.q0=.042;
    const battery=repair(this,ELEC,'电池舱进水','气吸 焊焊 扳拧',{model:'panel',fx:e=>{e.leak[ELEC]+=.046;}});
    yield* this.hold(wait(battery,hullLeak));
    const closer=repair(this,CREW,'闸门还差一截','扳敲 焊焊',{model:'panel',pos:P(CREW,.94,.38,.69)});
    yield* this.hold(wait(closer));
    yield* this.cut();
  }
  *pauseAtSeat(){
    yield ()=>!G.cur&&!G.hud.grip.touch;
    this.cine=true;
    this.firstLook=true;
    G.go('all',.45);
    this.shout('一号进来了。二号，听得到吗？','calm');
    this.knock([()=>this.wreck.to(V(3,-.35,.23))]);
    yield 2.9;
    this.shout('他在敲！','joy');
    this.firstLook=false;yield 1.7;this.cine=false;
  }

  // 扣上，直到舱盖也开了
  *dock(again) { this.stub = 0; const f = this.dockf = G.add(new Dock(this, again)); yield () => f.done || this.off; if (this.off) { yield () => false; } this.tied = this.joined ? 1 : 0; }
  // 等到 ok：中间扯脱了，就重新扣一次
  *hold(ok) { while (this.again || !ok()) { yield () => ok() || this.again; if (!this.again) return; this.again = 0; yield 2.4; this.shout(this.rackf?.done && this.pods[1].st !== 'seat' ? '它卡住了，追上去再扣。架子不用再顶。' : '它卡住了，追上去再扣！', 'panic', () => !this.joined); yield () => this.gap < DOCK; yield* this.dock(1); } }
  *cut() {
    if(!this.joined)yield* this.hold(()=>this.joined);
    this.shout('两盏灯，都亮着！','joy'); yield 1.4;
    if(!this.joined)yield* this.hold(()=>this.joined);
    { this.pullT = 0; const f = this.cutf = G.add(new Shear(this)); G.jolt(10); A.groan(1.4); this.shout('船往下拽！先松保险，再割软管！', 'panic', toFix(f)); G.hud.flash(IW, 'ask'); f.gone = () => { if (G.state === 'play' && !G.over) this.freeW(); }; yield dt => { if (!this.off) this.pullT+=dt;return this.off; }; }
    G.cancel(); this.cine = true; for (const f of G.faults) f.done = f.dead = true; G.go('all', .7); yield 3.1; this.knock(this.pods.map(q => () => q.p.o.localToWorld(V(0, .35, .2))), 1.25); G.shake = 3; this.joy = 1; yield 1.8; this.shout('听，又是那三下。', 'joy'); yield 2.6; G.win();
  }
  freeW() { this.off = 1; this.joined = this.tied = 0; this.cutK = .01; this.wv = .4; this.end_ = this.bye = 1; A.release(); G.jolt(9); }
  coach(gd) {
    if (this.cine||this.off||this.end_||this.cutf)return;
    const T=this.tight;
    if(T<.3)this.cry=0;
    if(this.tied && !G.sim.on && T>.48&&!this.cry){
      this.cry=1;
      this.cries=(this.cries||0)+1;
      if(this.cries<=2)this.shout(this.cries===1?'管子绷紧了，推进跟上！':'别把管子扯断了！','panic',
        ()=>this.tied&&this.tight>.35&&!G.sim.on);
      A.creak();
    }
    this.teach(gd);
    const safe=this.x<EAVE[0]-1 || this.x>HIT[1] || this.fk>LEN || this.fk< -6;
    const move=this.readyToGo && !G.sim.on && !this.phase && !G.cur && !G.hud.les &&
      !G.hud.grip.touch && !G.open_().some(f=>!f.calm) && this.reach()>23;
    this.driftWait=move?(this.driftWait||0)+gd:0;
    if(!move)this.urged=false;
    this.goNow=this.driftWait>=5&&safe;
    if(this.goNow&&!this.urged&&this.driftWait>=6){
      this.urged=true;
      this.shout('灯光快追不上了，往前推！','alert',()=>this.goNow&&!G.sim.on&&!this.phase);
    }
    if(this.driftWait>6)this.goal=safe?'推进，追上沉船':'等落石过去再推进';
  }
  act(){
    const a=super.act();if(!a||this.off||this.end_||this.cutf)return a;
    if(!a.on&&(this.goNow||this.tied&&this.tight>.48)){
      a.want=true;a.advice=this.tied?'管子绷紧了':'追上沉船';
    }
    return a;
  }
  // 停着的时候沉船在滑远：头一回，手空下来就说
  back_() {
    const H = G.hud; if (G.sim.on || !this.going || this.phase || this.told('back')) { this.g0 = this.gap; return; } this.g0 = Math.min(this.g0 ?? this.gap, this.gap); if (this.gap - this.g0 < 1.1 || this.x > EAVE[0] - 4 || this.reach() < 24 || G.hard || G.cur || H.grip.t || H.grip.touch || H.les || this.cine || H.calling) return;
    this.tell('back'); this.tell('go'); H.lesson({ text: '沉船在往下滑，停着就越离越远。点推进，追上去', target: true, done: () => { H.les = null; return false; }, after: '' });
  }
  // 冲坡时挡网能承受一次撞击，继续挨砸才伤评级。接人考验软管和船距。
  mark(){
    const {snaps,hits,bumps,strain}=this;
    const extra=Math.max(0,hits-(this.rockPath==='dash'?1:0));
    const score=1-.43*snaps-.16*extra-.105*bumps-.034*strain;
    const note=snaps ? '重新扣回软管' : hits ? '扛住了 '+hits+' 次落石，救回两人' : '两只胶囊都接住了';
    const miss=snaps||strain>2?'管子一绷紧就推进':bumps?'贴近沉船前先悬停':
      extra?'挨过第一下，别留在石头底下':'管子松了再接人';
    return {v:clamp(score),note,miss};
  }
  closing(dt, gd) { this.drift(gd); this.place(dt); this.rope(gd, dt); for (const q of this.pods) this.draw(q, dt, false); return false; }

  // ---- 镜头：赶路时船靠左，前面多留一截；接人时把沉船也放进来 ----
  camera(Q) {
    if(this.intro>.01 || this.firstLook){
      const z=this.firstLook?1:this.intro, a=this.firstLook?3.4:8.1;
      return {at:[lerp(.55,a,z),.05],x:G.w*.5,y:Q.y,s:Q.s*lerp(.94,1.35,z)};
    }
    const w = G.w, h = G.h, k = sm(0, 1, this.near_k), a = { at: [.55, .02], x: w * .50 + Q.s * .30, y: Q.y, s: Q.s * .95 }, L = -4.0, R = 11.2, l = Math.max(w * .12, 100), r = w - 8, sB = Math.min((r - l) / (R - L), Q.s), b = { at: [(L + R) / 2, Q.at[1]], x: (l + r) / 2, y: Q.y, s: sB }; return { at: [lerp(a.at[0], b.at[0], k), lerp(a.at[1], b.at[1], k)], x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), s: 1 / lerp(1 / a.s, 1 / b.s, k) };
  }
  // ---- 右上角：掉石头的那一段、沉船、管子 ----
  far_(g, px) {
    if (this.x < PIT[1] + 10) { const a = px(PIT[0] - 1), b = px(PIT[1] + 1), k = this.fk ?? -20, live = k > -.1 && k < LEN; if (a < MW) { g.fillStyle = live ? 'rgba(255,90,58,.42)' : 'rgba(255,207,90,.17)'; g.fillRect(a, 14, b - a, MH - 22); const y = k < 0 ? lerp(18, 52, clamp((k + 9.5) / 9.5)) : live ? 56 : 18; g.fillStyle = live ? STOP_ : WARN_; for (let i = 0; i < 4; i++) { const x = a + (b - a) * (i + .5) / 4, r = 3 + (i % 2) * 1.2, z = y + (i % 2 ? 3 : -2); g.beginPath(); for (let j = 0; j < 6; j++) { const q = j / 6 * TAU + i, n = r * (.8 + .35 * ((i * 7 + j * 3) % 5) / 4); g.lineTo(x + Math.cos(q) * n, z + Math.sin(q) * n); } g.closePath(); g.fill(); } } }
    const x = Math.min(px(this.wx) + 1, MW + 9), y = 41 + (this.off ? this.wv * 3 : 0); if (this.joined) { const T = this.tight; g.strokeStyle = T > .70 ? '#fff' : '#f3b61f'; g.lineWidth = T > .70 ? 3 : 5; g.setLineDash(T > .45 ? [] : [3, 1.5]); g.beginPath(); g.moveTo(X_, 40); g.quadraticCurveTo((X_ + x) / 2, 40 + 16 * (1 - T), x, y); g.stroke(); g.setLineDash([]); }
    g.save(); g.translate(x, y); g.rotate(.09); g.fillStyle = '#0b1414'; g.fillRect(-1.5, -9.5, 37, 19); g.fillStyle = '#f2611a'; g.beginPath(); g.roundRect(0, -8, 34, 16, 6); g.fill(); g.fillStyle = '#2a1408'; g.fillRect(3, -4, 24, 8); for (const q of this.pods) if (q.st === 'ship') { g.fillStyle = '#ffd257'; g.beginPath(); g.arc(9 + q.i * 11, 0, 3, 0, TAU); g.fill(); } g.restore();
  }
  near_(g, px) {
    if (!this.phase && (G.sim.on || this.v > .4)) { const q = this.slip, x = px(q), bad = q > HIT[0] && q < HIT[1], ok = q >= EAVE[0] && q <= HIT[0]; g.setLineDash([3, 2]); g.lineWidth = 2; g.strokeStyle = bad ? STOP_ : ok ? LINE_ : '#e9e4d2'; g.beginPath(); g.ellipse(x, 43, 11, 6.5, 0, 0, TAU); g.stroke(); g.setLineDash([]); }
    for (const q of this.pods) if (q.st === 'tube') { const x = lerp(px(this.wx), X_ - 6, clamp((q.t - .1) / .8)); g.fillStyle = '#ffd257'; g.strokeStyle = '#0b1414'; g.lineWidth = 2; g.beginPath(); g.arc(x, 41, 4.5, 0, TAU); g.fill(); g.stroke(); }
    if (this.joined) { const x = px(this.x + SNAP); g.strokeStyle = STOP_; g.lineWidth = 2.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x, 16); g.lineTo(x, 62); g.stroke(); g.setLineDash([]); label(g, '断', x, 10, STOP_); }
  }
  bar(g, px) { if (this.joined) return; super.bar(g, px); }
  // 现在停住会停在哪、躲没躲进去：岩檐前后才画。石头落的那一条，主画面上也标出来
  paint(p) {
    if(this.sonar && !this.sonar.done && G.view==='wall')this.sonar.show(p);
    super.paint(p); if (this.joined && this.tight > .7 && !(G.near > .5)) { const a = G.scr(this.hose.at(.5)); p.arc(a.x, a.y, 30 + 4 * Math.sin(G.now * 12)); p.ink(3, STOP_, .8); }
    const g = p.g, w = G.w, h = G.h; if (this.smash < .9) { const k = 1 - this.smash / .9, q = g.createRadialGradient(w / 2, h / 2, h * .35, w / 2, h / 2, w * .6); q.addColorStop(0, 'rgba(255,40,20,0)'); q.addColorStop(1, `rgba(255,40,20,${(.75 * k).toFixed(2)})`); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    if (this.phase || this.cine || G.near > .5 || this.x < EAVE[0] - 14 || this.x > HIT[1]) return; const X = m => G.scr(V((m - this.x) * M, 0, .4)).x, a = X(PIT[0] - 1), b = X(PIT[1] + 1), live = this.fk > -.1 && this.fk < LEN, y0 = 86, y1 = h * .80;
    if (a < w) { g.fillStyle = live ? 'rgba(255,90,58,.26)' : 'rgba(255,207,90,.10)'; g.fillRect(a, y0, b - a, y1 - y0); g.save(); g.setLineDash([9, 7]); g.beginPath(); g.moveTo(a, y0); g.lineTo(a, y1); g.moveTo(b, y0); g.lineTo(b, y1); p.ink(2.5, live ? STOP_ : WARN_, .85); g.restore(); }
    const s = this.slip, bad = s > HIT[0], c = G.scr(V(5.3, 1.5, .4)); if (s < EAVE[0] || s > HIT[1]) return; const on = G.sim.on || this.v > .4; sign(p, bad ? on ? '现在停，会被砸' : '停在这儿会被砸' : on ? '现在停，砸不到' : '躲好了', Math.min(c.x + 40, w - 70), Math.max(c.y, 104), bad ? STOP_ : LINE_, bad ? '#5a1408' : '#0d3a4c');
  }
}
const X_ = 26;
