// 航海钟。手势、递件、冷热窗口与局部探测使用共享模块。钟芯专属的只有回摆落点。
import { V, TAU, clamp, mod } from '../kit.js';
import { Fault, Hot, Weld, WELD, CHILL, qt } from '../chain.js';
import { Xray } from '../xray.js';
import { IW, GR, TO, LN, XR, PU } from './tools.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { G } from './game.js';
import { flashAt } from './passage.js';

const TURN = { k: IW, m: 'turn', n: 1.65, h: '顺时针画圈' };
const SUCK = { k: PU, m: 'pump', dir: 1, oil: 'old', h: '↘' };
const COLD = { k: LN, m:'paint', v: 0.68, h: '涂满，冻脆' };
const HIT = { k: IW, m: 'tap', n: 3, h: '圈合拢就敲' };
const SCAN = { k: XR, m: 'scan', h: '' };
const xyz = p => V(...p);
const job = (key, label, load, drift, steps) => ({ key, label, load, drift, steps, pos: L[key] ? xyz(L[key]) : null });

// 红锈、霜壳和油槽填充都会告诉玩家下一步应该拿什么。
function tint(obj, heat) {
  obj.material.emissive.setRGB(1.15, 0.127, 0.018).multiplyScalar(heat);
}
function smoke(p, dt) {
  if (Math.random() < dt * 6) G.fx.steam(p, 1, { a: 0.21, s0: 0.04, s1: 0.32, life: 0.63, vy: 0.44 });
}
export class Nut extends Fault {
  constructor() {
    super(job('Nut', '左轴松了', 1.18, 0.044, [TURN]));
  }
  part() {
    return G.body.Nut;
  }
  born() {
    tint(this.part(), 0.52);
  }
  gone() {
    tint(this.part(), 0);
  }
  on() {
    tint(this.part(), 0.52 * (1 - this.p));
  }
}

export class Stop extends Hot {
  constructor() {
    super({
      ...job('Stop', '右轴锈死', 1.51, -0.05, [
        {
          k: TO,
          m: 'hold',
          v: 0.57,
          fire: 1,
          h: '按住，烧红',
          or: { k: IW, m: 'turn', n: 9.6, dir: -1, h: '逆时针硬拧', t: [5, 9, 13] },
        },
        { k: IW, m: 'turn', dir: -1, n: 1.7, h: '趁热，逆时针转' },
      ]),
      secs: 6.5,
    });
  }
  part() {
    return G.body.Stop;
  }
  tint() {
    tint(this.part(), 0.15 + (this.warm ? this.hot / this.secs : this.heat) * 1.42);
  }
  born() {
    this.tint();
  }
  gone() {
    tint(this.part(), 0);
  }
  strain() {
    G.hud.buzz(17);
  }
  cooled() {
    A.nz(0.14, 2700, 0.75, 0.3, 1040);
  }
}

export class Cart extends Fault {
  constructor() {
    super({
      ...job('Cart', '发条轴断了', 1.89, -0.059, [
        { k: GR, m: 'pull', d: 84, h: '拖出断轴' },
        { k: GR, m: 'fit', want: 'arbor', h: '拖回轴心' },
        TURN,
      ]),
      off: V(0.42, 0.23, 0.07),
    });
  }
  part() {
    return G.body.Cart;
  }
  born() {
    tint(this.part(), 0.51);
  }
  put(p) {
    const a = this.part();
    a.visible = this.st !== 1 || !!p;
    a.position.copy(p || this.pos);
  }
  left(i) {
    if (i === 0) {
      this.label='接新发条轴';
      this.part().visible = false;
      tint(this.part(), 0);
    }
    if (i === 1) {
      this.label='拧紧新轴';
      this.part().visible = true;
      this.part().position.copy(this.pos);
      A.click();
    }
  }
  gone() {
    const a = this.part();
    a.visible = true;
    a.position.copy(this.pos);
    tint(a, 0);
  }
}
export class Cup extends Fault {
  constructor() {
    super(job('Cup', '右轴过热', 1.53, -0.05, [{...CHILL,h:'来回喷，让轴降温'}, {...SUCK,h:'往回拉，吸出旧油'}, { k: PU, m: 'pump', dir: -1, oil: 'new', h: '往前推，注入新油' }]));
  }
  part() {
    return G.body.Cup;
  }
  left(i){this.label=i===0?'抽出旧油':'补充新油';}
  born() {
    tint(this.part(), 1);
    G.body.oil(1, true);
  }
  on() {
    if (!this.st) tint(this.part(), 1 - this.p);
    else G.body.oil(this.st === 1 ? 1 - this.p : this.p, this.st === 1);
  }
  upd(dt) {
    super.upd(dt);
    if (!this.st) smoke(this.pos, dt);
  }
  gone() {
    G.body.oil(1);
    tint(this.part(), 0);
  }
}
export class Dust extends Fault {
  constructor() {
    super(job('Dust', '发条盒进水', 1.22, -0.041, [{ ...SUCK, oil: 'air', h:'向右下拉到底' }]));
  }
  born() {
    G.body.Dust.visible = true;
    G.body.Dust.scale.setScalar(1);
  }
  on() {
    G.body.Dust.scale.setScalar(Math.max(.19, 1 - .78*this.p));
  }
  gone() {
    G.body.Dust.visible = false;
  }
}

// 三次冲击只接受回摆时刻。第一声高，半圈后低。快速重复触碰同一齿只判第一次。
// 标准收尾保留前两拍，等下次合圈补最后一下。严苛的最后两拍要求相连。
class Beat extends Fault {
  get beat() { return this.s?.m === 'tap'; }
  constructor(o, low = false) {
    super(o);
    this.n = 0;
    this.err = 0;
    this.lastSlot = -99;
    this.lock = -99;
    this.target = low ? 0.5 : 0;
    this.furthest = 0;
    this.until = Infinity;
  }
  phase() {
    return mod(G.turn - this.target, 1);
  }
  late() {
    const f = this.phase();
    return (f > 0.5 ? f - 1 : f) / G.pace();
  }
  down(x, y) {
    if (this.s.m !== 'tap') return super.down(x, y);
    this.touched = 1;
    this.idle = 0;
    const slot = Math.round(G.turn - this.target) + this.target;
    if (G.turn < this.lock || slot === this.lastSlot) return false;
    this.lastSlot = slot;
    const final = this.key === 'Prime' && this.n === 2 && !G.hard;
    const late = this.late(),
      grade = G.sim.tap(late, this.n >= this.furthest, final && this.missedLast);
    G.kick = 1;
    G.spin += 0.8;
    if (!grade) {
      G.combo = 0;
      this.lock = G.turn + 0.24;
      this.bad = Math.min(2, this.bad + 1);
      A.slip();
      if (final) this.missedLast = true;
      const dark = this.beacon && flashAt(G.turn).slot === 2;
      if (dark) G.sim.nav.stats.darkHits++;
      G.note(dark ? '停一拍' : final ? '再补一下' : G.sim.rattle ? '等圈合拢' : late < 0 ? '早了' : '晚了', this.hole(), 1);
      return false;
    }
    if (this.beacon) G.sim.nav.stats.flashes++;
    const count = this.s.n;
    this.n++;
    this.p = this.n / count;
    this.err += 4 - grade;
    this.furthest = Math.max(this.furthest, this.n);
    G.hud.buzz(grade === 4 ? 24 : 14);
    G.fx.spark(this.hole(), 6, 1.8, [2.4, 1.5, 0.51]);
    A.strike(grade);
    this.lock = G.turn + 0.46;
    this.chip?.(this.n);
    if (this.n >= count) this.next(this.err <= 1 ? 4 : this.err === 2 ? 3 : 2);
    else if (this.key === 'Prime') {
      this.lock = G.turn + 0.18;
      this.target = this.n === 1 ? 0.5 : 0;
      if (this.n === 2) this.until = slot + 0.75;
    }
    return false;
  }
  draw(o) {
    if (this.s.m !== 'tap') return super.draw(o);
    const s = o.at(this),
      r = clamp(o.R(s, this), 22, Math.min(46, G.h * 0.122));
    o.p.mark(s.x, s.y, r, true, o.was(this));
    o.p.beat(s.x, s.y, r, 1 - this.phase(), this.n, this.s.n, Math.abs(this.late()) <= G.sim.tapWindow);
  }
}
export class Pin extends Beat {
  constructor(low = false) {
    super(job('Pin', low ? '摆轮走快了' : '摆轮走慢了', 1.95, low ? 0.073 : -0.064, [HIT]), low);
  }
  born() {
    tint(G.body.Pin, 0.49);
  }
  gone() {
    tint(G.body.Pin, 0);
  }
}
export class Counter extends Pin {
  constructor() {
    super(true);
    // 走慢时每拍补一下；走快时只敲相隔一拍的两下。空拍不会缩小判定窗口。
    this.halfTime=true;
    this.steps=[{...HIT,n:2,h:'隔一拍，圈合拢再敲'}];
  }
  phase(){return mod(G.turn-this.target,2)*.5;}
  late(){const f=this.phase();return (f>.5?f-1:f)*2/G.pace();}
}

export class Prime extends Beat {
  constructor() {
    super(
      job('Prime', '给钟上弦', 2.21, -0.053, [
        { ...TURN, h: '顺时针上弦' },
        HIT,
      ])
    );
  }
  part() {
    return G.body.Prime;
  }
  on() {
    G.wind = this.p;
  }
  left(i) {
    if (i !== 0) return;
    G.silent = false;
    G.sim.turn = G.turn = Math.ceil(G.turn) + 0.24;
    G.leg = 6;
    G.sim.waveHit(-0.82);
    this.label = '接回三拍';
    G.yell('听见了！再跟我敲三下。', 'alert');
  }
  upd(dt) {
    super.upd(dt);
    if (!this.done && this.n === 2 && G.turn > this.until) {
      this.until = Infinity;
      if (G.hard) {
        this.n = 1;
        this.p = 1 / 3;
        this.target = 0.5;
        this.bad = Math.min(2, this.bad + 1);
        G.note('连敲两拍', this.a());
      } else if (!this.missedLast) G.note('再补一下', this.a());
    }
  }
  hint() {
    return this.st ? [IW, this.n === 2 ? '圈合拢再敲一下' : '圈合拢就敲'] : super.hint();
  }
}
export class Block extends Beat {
  constructor() {
    super(job('Block', '轴承积盐', 1.51, 0.054, [COLD, { ...HIT, h: '圈合拢就敲碎它' }]));
  }
  born() {
    const o = G.body.Block;
    o.visible = true;
    o.scale.setScalar(1);
    o.material.color.set(0xb29771);
  }
  on() {
    G.body.Block.material.color.setRGB(0.46 + 0.48 * this.p, 0.35 + 0.56 * this.p, 0.23 + 0.77 * this.p);
  }
  left(i) {
    if (!i) A.ice?.();
  }
  chip(n) {
    G.body.Block.scale.setScalar(1 - n * 0.29);
  }
  gone() {
    G.body.Block.visible = false;
  }
}

// 卡簧冻硬后还得等摆轮松开。先在宽松的半拍上夹稳，抬手前卡簧不会反弹。
export class Catch extends Fault {
  constructor() {
    super(job('Catch', '卡簧压住了', 1.75, -0.059, [COLD, { k: GR, m: 'pull', d: 82, h: '变蓝就拖出' }]));
  }
  born() {
    G.body.Catch.visible = true;
    this.put(null);
    this.on();
  }
  get loose() {
    return Math.cos(G.turn * TAU) > -0.18;
  }
  get free() {
    return this.caught || this.loose;
  }
  down(x, y) {
    if (this.st) this.caught = this.loose;
    return super.down(x, y);
  }
  up() {
    this.caught = false;
    super.up();
  }
  on() {
    const o = G.body.Catch;
    o.material.color.setRGB(0.48 + 0.35 * this.p, 0.21 + 0.61 * this.p, 0.06 + 0.91 * this.p);
  }
  put(p) {
    G.body.Catch.position.copy(p || this.hole());
  }
  upd(dt) {
    super.upd(dt);
    if (!this.done && this.st) G.body.Catch.material.emissive.setRGB(...(this.free ? [0.05, 0.36, 0.48] : [0.64, 0.026, 0.003]));
  }
  gone() {
    const o = G.body.Catch;
    o.visible = false;
    tint(o, 0);
  }
}
export class Seam extends Weld {
  constructor() {
    super({ key: 'Seam', label: '钟架开裂', load: 1.83, drift: 0.066, steps: [WELD, CHILL] }, L.Seam.map(xyz));
  }
  born() {
    this.split();
    this.site = this.hole();
  }
}
export class Flux extends Weld {
  constructor() {
    super({ key: 'Flux', label: '油封漏了', load: 1.95, drift: -0.058, steps: [SUCK, WELD, CHILL] }, L.Flux.map(xyz), 1);
  }
  born() {
    this.site = this.hole();
    G.body.spill.visible = true;
    G.body.spill.scale.setScalar(1);
  }
  on(j) {
    if (!this.st) G.body.spill.scale.setScalar(Math.max(0.04, 1 - this.p));
    else super.on(j);
  }
  left(i) {
    if (!i) {
      G.body.spill.visible = false;
      this.split();
    }
    super.left(i);
  }
  gone() {
    G.body.spill.visible = false;
    super.gone();
  }
}

// 看清轮齿需要停下观察。正常轮子不给错判，也不关窗，继续滑就行。
class ClockProbe extends Xray {
  wrong(){
    this.from=null;
    this.still=0;
    if(G.hard||G.now<(this.againAt||0))return;
    this.againAt=G.now+2.1;
    this.review=this.kind==='Ring'?'这只转向正常，再找找。':'这只还在转，再找找。';
    G.say(this.review);
  }
  hit(){
    if(this.review&&!G.hud.pals&&G.hud.e.line.textContent===this.review)G.hud.sayT=0;
    return super.hit();
  }
  readout(p){
    super.readout(p);
    const win=this.win;
    if(!this.held||!win||win.w<27||G.hard)return;
    // 仅在镜框露出相应齿轮时标出停转或反转，静止一帧也能辨认。
    const hit=G.scr(this.pos);
    if(Math.abs(hit.x-win.x)>.79*win.w||Math.abs(hit.y-win.y)>.7*win.h)return;
    const g=p.g,r=Math.min(win.h*.42,18);
    g.save();
    g.translate(hit.x,hit.y);g.lineJoin='round';
    if(this.kind==='Jam'){
      g.fillStyle='#320e0ccc';g.beginPath();g.arc(0,0,r*.63,0,TAU);g.fill();
      g.fillStyle='#ffab76';
      for(const k of [-1,1])g.fillRect(k*r*.19-1.7,-r*.34,3.4,.68*r);
    }else{
      g.strokeStyle='#ff9a71';g.lineWidth=2.4;
      g.beginPath();g.arc(0,0,r,.04,4.6);g.stroke();
      g.beginPath();g.moveTo(-r*.35,-r*1.25);g.lineTo(1,-r);g.lineTo(-r*.28,-r*.67);g.stroke();
    }
    g.restore();
  }
}

// 两次都要在遮住的机芯里找。探针有一个可移动的小窗，定位后在同一镜头接着修。
const clutch = i => xyz(L.clutch[i]).add(V(0, 0, 0.16));
class Clutch extends Beat {
  constructor(slot, ring = false) {
    const pos = clutch(slot);
    super({
      key: ring ? 'Ring' : 'Jam',
      slot,
      pos,
      blind: 1,
      label: ring ? '齿轮倒转' : '齿轮不动',
      load: ring ? 2.87 : 1.83,
      drift: ring ? 0.079 : -0.074,
      steps: ring
        ? [
            SCAN,
            { ...TURN, n: 1.28, dir: -1, h: '逆时针拧开压板' },
            { k: TO, m: 'trace', v: 17, fire: 1, h: '沿线切断销子' },
            { k: GR, m: 'pull', d: 83, h: '夹出铜箍' },
          ]
        : [SCAN, COLD, { ...HIT, n: 2, h: '圈合拢就敲' }],
    });
    this.x = new ClockProbe(this, {
      kind: this.key,
      a: clutch(0),
      b: clutch(3),
      pos,
      half: 0.39,
      keep: 0.454,
      hint: '选探针，在齿轮下方左右滑。',
      hint2: ring ? '找反向转的红针，按住别松。' : '找到不动的红针，按住别松。',
      beat: v => A.nz(0.042, 2150 + 1180 * v, 2, 0.06 + v * 0.36, 1250),
    });
    if (ring)
      this.cutline(
        [V(-0.172, 0.094, 0.052), V(-0.021, 0.132, 0.052), V(0.165, 0.083, 0.052)].map(q => q.add(pos)),
        0.0135
      );
  }
  born() {
    G.body.cover(this, true);
  }
  a() {
    return this.st === 2 && this.key === 'Ring' ? this.at(this.i) : this.hole();
  }
  part() {
    return G.body.latch;
  }
  upd(dt) {
    if (this.x.upd(dt)) {
      this.blind = 0;
      this.label = this.key === 'Ring' ? '拧开压板' : '齿缝卡住';
      this.next(qt(this.x.tw, [5, 9, 15]));
      G.aim(this);
    }
    if (this.done) {
      this.t += dt;
      if (this.x.o <= 0) this.dead = true;
      return;
    }
    super.upd(dt);
  }
  gone() {
    this.x.shut = true;
    if (this.key === 'Ring' && this.done && G.state === 'play') G.reveal();
    G.body.cover(this, false);
  }
}
export class Jam extends Clutch {
  on() {
    G.body.Jam.material.color.setRGB(0.54 + 0.41 * this.p, 0.09 + 0.74 * this.p, 0.055 + 0.91 * this.p);
  }
  chip(n) {
    G.body.Jam.scale.setScalar(1 - n * 0.44);
  }
}
export class Ring extends Clutch {
  constructor(slot) {
    super(slot, true);
  }
  put(p) {
    G.body.Ring.position.copy(p || this.pos);
  }
  left(i) {
    if (i === 1) {
      G.body.latch.visible = false;
      G.body.pinBar.visible = true;
      G.body.Ring.visible = true;
      A.clink();
    }
    if (i === 2) {
      G.body.pinBar.visible = false;
      G.fx.spark(this.pos, 10, 1.64);
      A.clink();
    }
  }
  on() {
    if (this.st === 2) G.body.pinBar.scale.x = Math.max(0.01, 1 - this.p);
  }
}

// 航标对时。两次闪光后隔一拍才有下一次真灯，缩圈同样隔一拍。
export class Signal extends Pin {
  constructor(n = 4) {
    super();
    this.beacon = true;
    this.label = '跟灯敲'+(n===2?'两':'四')+'下';
    this.steps = [{ ...HIT, n, h: '圈合拢就敲，空拍等' }];
  }
  born() { super.born(); G.sim.nav.light = true; }
  gone() { super.gone(); G.sim.nav.light = false; }
  phase() { return flashAt(G.turn).phase; }
  late() { return flashAt(G.turn).late / G.pace(); }
  draw(o) {
    super.draw(o);
    if (this.done) return;
    const hot = Math.abs(this.late()) <= G.sim.tapWindow;
    const s = o.at(this), g = o.p.g, r = clamp(o.R(s, this), 22, Math.min(46, G.h * .122));
    // 两盏金灯和一格短线，与左下灯塔的亮灭严格同步。
    const slot = flashAt(G.turn).slot;
    g.save();
    for (let i = 0; i < 3; i++) {
      const x = s.x + (i - 1) * 20, y = s.y - r - 15;
      g.beginPath();
      if (i === 2) g.roundRect(x - 6, y - 2, 12, 4, 2);
      else g.arc(x, y, i === slot && hot ? 7 : 5, 0, TAU);
      g.fillStyle = i === slot ? (i === 2 ? '#ff805b' : hot ? '#fff39d' : '#eda84c') : '#15393b';
      g.fill();
      g.lineWidth = 1.4; g.strokeStyle = '#f5e3a3'; g.stroke();
    }
    g.restore();
  }
}

// 海水在发条端积聚。先处理积水，右侧的额外盐蚀就不会发生。
export class Inrush extends Dust {
  constructor() {
    super();
    this.label = '钟箱进水';
    this.load = 2.46;
    this.steps = [{ ...SUCK, oil: 'air', h: '向右下拉，抽水' }];
  }
  born() { super.born(); G.sim.nav.beginFlood(); }
  gone() {
    super.gone();
    if (this.done && !G.sim.nav.flood?.spilled) {
      // 防住传播的收益高于故意养出额外盐垢再刷一次维修。
      G.score += 500;
      G.sim.nav.bonus=1.45;
    }
    G.sim.nav.drain();
    if (this.done && this.deposits) G.add(this.deposits);
  }
  upd(dt) {
    super.upd(dt);
    if (this.done || !G.sim.nav.fill(dt, G.sim.travel, this.p)) return;
    const salt = new Block();
    salt.label = '右轴结盐';
    salt.fallout = true;
    salt.w = .2;
    // 教学段先显示右轴被淹的水迹，排干后再处理盐垢。后续倒灌立即传播。
    if (!G.hard && G.time < 30) this.deposits = salt;
    else G.add(salt);
    G.combo = 0;
    G.sim.waveHit(-.46);
    G.yell('水漫过去了，右轴上都是盐！', 'panic');
    A.rocks();
  }
}

// 抓钳仍用共用拖动手势。只计算船在两标之间时新拖过的长度。
// 松开、转舵或出界不会抹掉此前的进度，也不能提前拖完等标门扫过来。
export class Tow extends Catch {
  constructor(kind) {
    super();
    this.kind = kind;
    this.label = kind === 'line' ? '拖索挂钩' : '冻脆封蜡';
    this.steps = [
      ...(kind === 'line' ? [] : [{ ...COLD, h: '来回喷，把蜡冻脆' }]),
      { k: GR, m: 'pull', way: kind === 'line' ? 0 : Math.PI, h: '标门变绿再拖' },
    ];
    this.blockedUntil = -1;
  }
  born() {
    super.born();
    G.body.seal.visible = this.kind === 'seal';
    G.fog.clear();G.go(.38);
    if (this.s.m === 'pull') this.enter();
  }
  left(i) {
    if (this.steps[i].m === 'paint'){this.label='取下铅封';this.enter();}
  }
  enter() {
    G.sim.nav.mark(G.sim, this.kind);
    G.objective = '对准两标';
  }
  get free() { return this.s.m !== 'pull' || !!G.sim.nav.gate?.open; }
  hint() {
    return this.s.m === 'pull' ? [GR, this.free ? (this.kind === 'line' ? '向右拖出挂钩' : '向左取下铅封') : '转舵，对准标门'] : super.hint();
  }
  down(x,y) {
    this.previousX = x;
    return super.down(x,y);
  }
  move(x,y) {
    if (this.s.m !== 'pull') return super.move(x,y);
    const dx = (x - this.previousX) * (this.kind === 'line' ? 1 : -1);
    this.previousX = x;
    if (dx <= 0) return;
    if (!this.free) {
      if (G.time > this.blockedUntil) {
        this.blockedUntil = G.time + 1.1;
        G.sim.nav.stats.refused++;
        G.hud.buzz(11);
        A.slip();
      }
      return;
    }
    this.idle = 0;
    this.q = this.p = clamp(this.p + dx / (G.hard ? 129 : 104));
    const start = G.scr(this.hole());
    this.jaw = G.wld(start.x + Math.cos(this.s.way)*58*this.p, start.y, start.d - .12);
    this.put(this.jaw);
    if (this.p >= 1) {
      A.pull();
      this.hd = false; this.jaw = null;
      this.next(qt(this.tw,[3,6,11]));
    }
  }
  gone() {
    super.gone();
    G.body.seal.visible = false;
    G.sim.nav.stats.gates++;
    G.sim.nav.clearMark(G.sim);
    if (this.kind === 'seal' && this.done) G.reveal(true);
  }
}
