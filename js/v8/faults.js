// 故障。每种写清：看见的（label）、病根（cause）、对整台车的影响（fx）、一步一步怎么修（steps）
// 手势怎么算、一步接一步怎么走、焊完吹凉、烧红趁热拧，都是公用的 ../chain.js；这里只管零件长什么样、影响什么
import { THREE, V, TAU, clamp, lerp, rnd } from '../kit.js';
import { IW, GR, TO, LN, XR, PU, DO } from './tools.js';
import { Fault, Weld, Hot, WELD, CHILL, qt, stepped, host } from '../chain.js';
import { Xray } from '../xray.js';
import { S as A } from './audio.js';
import L from './layout.js';
import { G } from './game.js';
import { BK } from './space.js';
import { WRAP, BEAR } from './parts.js';
import { cutEnd } from './evidence.js';

export const no = (b, i) => b ? i * 2 + 2 : i * 2 + 1; // 第几排第几个 → 几缸
const xy = p => V(...p);
const OLD = 'old', NEW = 'new', MUD = 'mud'; // 气压枪管子里是什么：脏油、新油、泥

// ================= 散热 =================
export class Clamp extends Fault { // 水管卡箍松了
  constructor(i = 0) { super({ i, label: '水管喷水', cause: '卡箍松了', pos: xy(L.clamp[i]), steps: [{ k: IW, m: 'turn', n: 2, h: '顺时针画圈' }] }); } fx(e) { e.leak += .029 * (1 - .8 * this.p); e.cool *= .78; e.drag += .25; } part() { return G.body.n['clamp' + this.i]; } jet() { return { p: this.hole(), n: V(-.3, .5, .8).normalize(), q: 1 - this.p * .8 }; }
}
// 水箱护网。碎石来之前扣好，石子砸出来的裂缝就短。过了碎石路没扣，网自己掉了。
export class Guard extends Fault {
  constructor() { super({ label: '水箱护网松了', cause: '护网的卡扣松了', pos: V(-4.03, .98, .62), steps: [{ k: IW, m: 'turn', n: 1.6, h: '顺时针画圈，扣紧护网' }] }); }
  fx() { }
  born() {
    const g = this.net = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: .75, roughness: .35 });
    const bar = (w, h, d, x, y, z) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); g.add(q); };
    for (let i = 0; i < 9; i++) bar(.018, 1.05, .018, 0, 0, -.96 + i * .24); for (let i = 0; i < 5; i++) bar(.018, .018, 1.95, 0, -.5 + i * .25, 0);
    this.nut = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .06, 6).rotateZ(Math.PI / 2), m); this.nut.position.set(-.03, -.02, .62); g.add(this.nut);
    g.position.set(-4.10, 1.0, 0); G.body.root.add(g); this.on();
  }
  on() { this.net.rotation.z = .16 * (1 - this.p); this.nut.rotation.x = this.p * TAU * 1.6; }
  gone() { G.guarded = this.done; if (this.done && G.state === 'play') return; this.clear(); }
  clear() { this.net?.removeFromParent(); this.net?.traverse(o => o.geometry?.dispose()); this.net = null; }
  upd(dt) { super.upd(dt); if (this.net && !this.done) this.net.rotation.z = (.16 + .03 * Math.sin(G.now * 31)) * (1 - this.p); if (this.done) this.dead = G.sim.distance > this.at0 ? (this.clear(), true) : false; }
}
// 左弯前给曲轴头打一层新油。左弯断油时先磨这层油，过了弯没打就算了。
export class Lube extends Fault {
  constructor() { super({ label: '轴承缺油膜', cause: '左弯断油时，轴承先磨这层油', pos: BEAR.clone(), steps: [{ k: PU, m: 'pump', dir: -1, oil: NEW, h: '往前推，打一层新油' }] }); }
  fx() { } clear() { } gone() { if (this.done) G.sim.film = .4; }
}
export class Core extends Weld { // 水箱裂了
  constructor() { super({ label: '水箱漏水', cause: '接缝裂了', steps: [WELD, CHILL] }, (G.guarded ? L.core.slice(0, 4) : L.core).map(xy)); } fx(e) { e.cool *= this.st ? .90 : .70; if (!this.st) { e.drag += .3; e.leak += .036 * (1 - .8 * this.p); } } born() { this.split(); }
  get pressureWeld() { return !this.st && !this.done && (G.raceId===1 || G.raceId===4); }
  get surge() { return this.pressureWeld && G.sim.waterJet; }
  hint() {
    if(this.surge)return [TO,'先减速，水停了再焊'];
    if(this.pressureWeld && G.sim.slow)return [TO,'水停了，顺着裂缝焊'];
    return super.hint();
  }
  hold(gd,x,y,rd) {
    if(this.surge) {
      // 高压段只暂停焊道，不撤销焊好的部分；收油能提前止喷。
      G.weld=null;
      if(!this.warn || this.warn<G.now){this.warn=G.now+1.4;A.burst();}
      return;
    }
    if(!this.st) G.weld=this;
    super.hold(gd,x,y,rd);
  }
  jet() { return this.st || ([1,4].includes(G.raceId)&&!this.surge) ? null : { p: this.at(lerp(this.i, this.L.length - 1, .4)), n: V(-.75, .15, .55).normalize(), q: this.surge?1.35:.42 * (1-this.p*.8), wide: 1.6 * (1 - this.p) }; }
}
export class Mud extends Fault { // 泥沙糊住水箱：吸走
  constructor() { super({ label: '水箱糊住', cause: '泥沙糊住进风口', pos: xy(L.mud), steps: [{ k: DO.clear, m: 'pump', dir: 1, oil: MUD, h: '往回拉，吸掉' }] }); } fx(e) { e.cool *= lerp(.62, 1, this.p); } born() { G.body.mud(1); } gone() { G.body.mud(0); }
  on(dk) { G.body.mud(Math.max(0, 1 - this.p)); for (let i = 0, n = dk * 60; i < n; i++) { const a = rnd(TAU), r = rnd(.35, .75), u = V(-.12, Math.sin(a) * r, Math.cos(a) * r); G.fx.smoke(this.hole().add(u), 1, .10, { c: [.16, .11, .065], vx: 0, vy: -u.y * 3.2, vz: -u.z * 3.2, s0: .12, s1: .03, life: .3, a: .6, w: 0 }); } } // 往枪口缩
}
export class Fan extends Fault { // 轮胎皮缠住风扇：冻脆，敲碎，剩下的风扇自己甩干净
  constructor() { super({ label: '风扇卡住', cause: '轮胎皮缠住了', pos: WRAP.clone(), steps: [{ k: LN, m:'paint', v: .60, h: '涂满，冻硬' }, { k: IW, m: 'tap', n: 3, h: '敲碎' }] }); } fx(e) { e.jammedFan = true; e.cool *= .60; }
  born() { G.body.p.chip.forEach(c => { c.userData.gone = 0; }); G.body.p.fly = []; this.v = G.body.p.wrap = { frost: 0, hit: 0 }; } gone() { G.body.p.smash(4); G.body.p.wrap = null; } on(n) { if (!this.st) { this.v.frost = this.p; return; } this.v.hit = n; G.body.p.smash(n); G.fx.spark(this.hole(), 8, 2.4, [2.4, 3.4, 4.2]); G.shake = Math.max(G.shake, 4); A.hit(n); } left(i) { if (!i) { this.v.frost = 1; A.ice(); } }
}
const HOOK = V(-.30, .30, .34);
export class Belt extends Fault { // 皮带断了：扯掉旧的，接过新的套上，拧紧张紧轮
  constructor(reason) { super({ overloaded:reason==='overload', label: '皮带断了', cause: '皮带断了，水泵停了', pos: xy(L.belt), off: HOOK, steps: [{ k: GR, m: 'pull', h: '扯掉旧的' }, { k: GR, m: 'fit', want: 'belt', h: '拖回去套上' }, { k: IW, m: 'turn', n: 2, h: '顺时针画圈' }] }); } fx(e) { e.belt = true; e.cool *= .52; e.pow *= this.overloaded ? .72 : .97; } hole() { return this.st ? this.pos.clone() : G.body.p.tip.clone(); } part() { return G.body.n.tens; }
  born() { this.look = this.pos.clone().lerp(G.body.p.tip, .5); G.m.snap = 1; this.v = G.body.p.torn = {}; A.burst(); } gone() { G.m.snap = G.m.slack = 0; G.body.p.torn = G.body.p.loop = null; } put(p) { if (!this.st) this.v.at = p; else G.body.p.loop = p; } on() { G.m.slack = 1 - this.p; } left(i) { if (!i) G.body.p.torn = null; else if (i === 1) { G.body.p.loop = null; G.m.snap = 0; G.m.slack = 1; } }
}
// ================= 点火、排气、油门 =================
export class Lead extends Fault { // 点火线烧断：拔掉旧的，接过新的插上
  constructor(b, i, how) { super({ b, i, how, label: `${no(b, i)}缸断火`, cause: how ? '点火线让人剪过' : '点火线烧断了', pos: b ? BK(1, L.far[i], ...L.lead) : BK(0, L.near[i], ...L.coil), off: V(...L.loose), steps: [{ k: GR, m: 'pull', d: 84, h: '拔掉旧的' }, { k: GR, m: 'fit', want: 'lead', h: '拖回去插上' }] }); } fx(e) { if (!(e.cut && !this.b)) { e.dead += 1; e.shorted = true; if(!this.st)e.liveWire=true; } } cyl() { return this.b * 4 + this.i; } get key() { return 'lead' + this.cyl(); }
  born() { const n = G.body.n[this.key]; n.userData.burn = this.sound ? 0 : .5; if (this.how) { this.paint = cutEnd(3.4); this.paint.position.set(0, .05, 0); n.add(this.paint); } } gone() { const n = G.body.n[this.key]; this.unpaint(); n.position.copy(n.userData.p0); n.userData.burn = 0; } put(p) { const n = G.body.n[this.key]; if (this.st) n.userData.burn = p ? 0 : 1; n.position.copy(p || n.userData.p0); } // burn：0 好的，.5 烧黑了，1 拔掉了
  unpaint() { this.paint?.removeFromParent(); this.paint = null; } left(i) { if (!i) this.unpaint(); }
  upd(dt) { super.upd(dt); if (this.done) return;
    if (this.sound) return;
    if (Math.random() < dt * 5) { G.fx.spark(this.hole().add(V(0, .06, .06)), 5, 2, [2, 4, 7]); A.nz(.02, 5200, 3, .12); } if (!this.st && Math.random() < dt * 5) G.fx.smoke(this.hole().add(V(0, .12, .05)), 1, .04, { s0: .04, s1: .22, life: .7, a: .35, vx: .8, vz: .1, w: 0 }); }
}
export class Spring extends Fault { // 油门弹簧掉了：接过新的挂上。没挂上之前加速减速键按不动
  constructor() { super({ label: '油门卡死', cause: '收不了油，进弯会往外冲', pos: xy(L.spring), off: V(-.339, .327, -.259), steps: [{ k: GR, m: 'fit', want: 'spring', h: '拖回去挂上' }] }); } fx(e) { e.stuck = true; } born() { this.put(null); } gone() { const n = G.body.n.spring; n.visible = true; n.position.copy(n.userData.p0); } put(p) { const n = G.body.n.spring; n.visible = !!p; if (p) n.position.copy(p); }
}
const HARD = 3; // 不烧硬拧要慢几倍
export class Header extends Hot { // 排气管松了，螺栓锈死。烧红了趁热拧，很快就开；凉了要重烧。不烧也能硬拧，慢三倍，最多算合格
  constructor(j = 0) { super({ j, label: '排气漏火', cause: '螺栓锈死了', pos: BK(0, L.header[j], 2.02, L.pipe[1]), steps: [{ k: DO.heat, m: 'hold', v: .60, fire: 1, h: '按住，烧红', or: { k: DO.turn, m: 'turn', n: 1.6 * HARD, t: [6, 9, 14], h: '硬拧，要很多圈' } }, { k: DO.turn, m: 'turn', n: 1.6, h: '顺时针画圈' }] }); } fx(e) { if (!e.cut) { e.dead += .8; e.exhaust = true; } } part() { return G.body.n['flange' + this.j]; } jet() { return { p: this.hole(), n: V(0, -.1, 1), q: 1 - this.out, fire: 1 }; }
  born() { this.tint(); } gone() { G.body.rust(this.j, 0, .5 * clamp(this.hot / this.secs), this.char * .5); } tint() { G.body.rust(this.j, this.char ? .6 : 1, this.st ? clamp(this.hot / this.secs) : this.heat, this.char); } // 时间只看螺栓的颜色
  strain() { G.shake = Math.max(G.shake, 3); } cooled() { A.nz(.18, 2600, 1.2, .3, 900); }
}
export class Bearing extends Fault { // 轴承干磨：先降温，吸出烧黑的脏油，打进新油
  constructor() { super({ label: '轴承干磨', cause: '曲轴头上没油了', pos: BEAR.clone(), steps: [{ k: LN, m:'paint', v: .72, h: '来回涂，降温', hot: 1 }, { k: PU, m: 'pump', dir: 1, oil: OLD, h: '往回拉，吸油' }, { k: PU, m: 'pump', dir: -1, oil: NEW, h: '往前推，打油' }] }); } fx(e) { if (G.raceId === 2) { e.pow *= .98; e.hot *= 1.04; return; } e.pow *= this.st ? .95 : .89; e.hot *= this.st ? 1.03 : 1.12; } born() { this.v = G.body.p.bear; this.v.hot = this.v.dry = this.v.dirt = 1; } gone() { this.v.hot = this.v.dry = this.v.dirt = 0; if (this.done && G.raceId === 2) { G.sim.wear = Math.max(0, G.sim.wear - 1); G.damage?.once.delete('wear' + Math.floor(G.sim.wear + 1)); } } on() { if (!this.st) this.v.hot = 1 - this.p; else if (this.st === 1) this.v.dirt = 1 - this.p; else this.v.dry = 1 - this.p; }
  upd(dt) { super.upd(dt); if (this.done) return; if (!this.st && Math.random() < dt * 14) G.fx.spark(this.hole().add(V(-.04, rnd(-.1, .1), .12)), 3, 2.4); if (Math.random() < dt * (this.st ? 2 : 9) * (1 - this.p * .6)) G.fx.smoke(this.hole(), 1, .06, { s0: .07, s1: .5, life: .9, a: .35, vx: .6, vy: .7, vz: .3, w: 0 }); }
}
// ================= 缸盖罩上的两处 =================
const OIL0 = [0, L.deck + .75, .06], GREASE = L.grease.map(([x, z]) => BK(0, x, L.deck + .745, z)), FIRE = { k: LN, m:'paint', v: .85, h: '涂满火区，灭火' }, LIGHT = { k: TO, m: 'light', h: '' };
export class Grease extends Weld { // 罩子上一摊油，底下是裂缝。先吸干净，才看得见裂在哪；没吸干净就拿火去点，会顺着油烧开
  constructor() { super({ label: '缸盖上全是油', cause: '罩子裂了，往外冒油', pos: BK(0, ...OIL0), steps: [{ k: PU, m: 'pump', dir: 1, oil: OLD, h: '往回拉，吸油' }, WELD, CHILL], suck: 0, fire: 0, soot: 0, dark: 1 }, GREASE, 1); }
  fx(e) { e.oilLeak = this.st < 2; if (this.fire) { e.dead += 1; e.hot *= 1.2; e.drag += .5; } else if (!this.st) { e.pow *= .94; e.hot *= 1.10; } else e.pow *= this.st > 1 ? .985 : .96; }
  get s() { return this.fire ? FIRE : !this.st && this.torch ? LIGHT : this.steps[this.st]; } need() { return this.fire ? LN : this.st ? this.steps[this.st].k : [PU, TO]; } // 有油时焊割枪也点得上去：点了就知道后果
  a() { return this.st ? super.a() : this.pos.clone(); } hole() { return this.st ? super.hole() : this.pos.clone(); }
  use(k) { if (this.st || this.fire) return; this.torch = k === TO; this.p = this.torch ? 0 : this.suck; }
  born() { this.paint(); G.body.seams.cover(this.id); } gone() { super.gone(); G.body.oil(0, 0, this.soot); } paint() { G.body.oil(this.st ? 0 : 1 - this.suck, this.fire, this.soot, this.fr || 0); }
  on(j) { if (this.fire) { this.fire = Math.max(.02, 1 - this.p); if (Math.random() < .4) G.fx.steam(this.spot(), 1, { a: .3, s1: .5, life: .6 }); this.paint(); } else if (this.st) super.on(j); else { this.suck = this.p; this.paint(); } }
  spot() { let x, z; do { x = rnd(-1, 1); z = rnd(-1, 1); } while (x * x + z * z > 1); const k = Math.min(1, this.fr || 1) * (.35 + .65 * (1 - this.suck)); return BK(0, x * .42 * k, L.deck + .75, .06 + z * .26 * k); } // 油上随便一点，只在火已经跑到的地方
  ignite() { // 点着了：火从枪口往外顺着油跑
    this.fire = 1; this.fr = .12; this.p = this.tw = 0; this.touched = 0; this.bad += 1; this.burns = (this.burns || 0) + 1; this.label = '着火了'; this.torch = false; G.lit(this); A.whoomp(); G.fx.pop(this.pos, 1.2, [4, 1.6, .3]);
  }
  next(q) { if (!this.fire) { this.label = '缸盖上全是油'; super.next(q); return; } this.fire = this.fr = 0; this.soot = 1; this.p = this.suck; this.tw = 0; this.label = '缸盖上全是油'; this.paint(); A.ice(); for (let i = 0; i < 6; i++) G.fx.smoke(this.spot(), 1, .05, { s0: .12, s1: .7, life: 1, a: .5, w: 0 }); stepped(this); } // 灭了，剩下的油还在
  left(i) { super.left(i); if (!i) { this.soot *= .6; this.paint(); this.split(); this.touched = 0; } }
  upd(dt) {
    super.upd(dt); if (this.done) return; if (this.fire) { const real = dt > 0 ? 1 : 0; this.fr = Math.min(1.1, this.fr + dt * 1.5); for (let n = dt * 60 * this.fire * Math.min(1, this.fr) + rnd(); n >= 1; n--) G.fx.fire(this.spot(), 1, .86); if (real && Math.random() < dt * 14) G.fx.smoke(this.spot().add(V(0, .25, 0)), 1, .03, { s0: .12, s1: .8, life: 1.1, a: .5, vy: 1.4, w: 0 }); this.paint(); }
    else if (this.st === 1 && Math.random() < dt * 8) G.fx.oil(this.at(lerp(this.i, this.L.length - 1, rnd())), 1, BK(0, 0, 1, .4), .8);
  }
}
const site = x => BK(0, x, L.deck + .62, L.duct[1]), DX = [-1.25, -.78, -.28, .28, .78, 1.25];
export class Duct extends Weld { // 罩子里面的水管漏了：外面什么都看不出来，只有水温一直涨。拿探针找到，隔着切开的那一块焊上、吹凉
  constructor(k = Math.floor(Math.random() * DX.length)) { const x = DX[k], P = Array.from({ length: 9 }, (_, i) => BK(0, x - .16 + i * .04, L.deck + .62 + .085 * Math.cos(.55), L.duct[1] + .085 * Math.sin(.55))); super({ x0: x, blind: 1, label: '水温一直涨', cause: '罩子里的水管漏了', pos: site(x), steps: [{ k: XR, m: 'scan', h: '' }, WELD, CHILL], view: 'duct' }, P, 1); this.x = new Xray(this, { view: 'duct', kind: 'duct', a: site(-1.7), b: site(1.7), pos: site(x), keep: .40, hint: '外面没漏，拿X光探针照一照。', hint2: '看水从哪儿往外喷。', beat: v => { A.nz(.05, 2400 + 1500 * v, 1.4, .05 + .5 * v, 900); } }); }
  fx(e) { if (this.st < 2) e.leak += .016; e.cool *= this.st > 1 ? .94 : this.st ? .82 : .76; } born() { G.body.duct = { x: this.x0, q: 1 }; } gone() { super.gone(); this.x.shut = 1; G.body.seams.unbead(99, this.id); G.body.duct.q = 0; }
  a() { return this.st ? super.a() : this.pos.clone(); } hole() { return this.st ? super.hole() : this.pos.clone(); }
  find() { this.blind = 0; this.view = 'all'; this.t = 1; this.next(qt(this.x.tw, [5, 9, 15])); this.split(); A.burst(); G.mark(); G.view = 'all'; G.aim(this); }
  on(j) { super.on(j); if (this.st === 1) G.body.duct.q = 1 - this.p; } left(i) { super.left(i); if (i === 1) G.body.duct.q = 0; }
  upd(dt) { if (this.x.upd(dt)) this.find(); if (this.done) { this.t += dt; if (this.x.o <= 0 || !this.x.shut) this.dead = true; return; } super.upd(dt); if (this.st === 1) { G.body.duct.q = 1 - this.p; if (Math.random() < dt * 40 * (1 - this.p)) G.fx.steam(this.at(lerp(this.i, this.L.length - 1, .5)), 1, { vx: rnd(-.6, .6), vy: rnd(.6, 1.6), vz: rnd(.2, .9), s0: .03, s1: .22, a: .28, life: .4 }); } }
}
// ================= 断气门：找是哪一缸，停一排开盖，切断，夹出来 =================
export const valveAt = (i, o = .17) => BK(0, L.near[i] + o, L.deck + .16, .19); // 第 i 缸右边那根排气门；o 是 0 就是两根的正中
export class Knock extends Fault { // 缸里咚咚响，不知道是哪一缸。看哪根气门歪着不动
  constructor() { const k = G.body.p.jk; super({ k, blind: 1, boss: 1, w: 2, view: 'bank', label: '查弯气门', cause: '气门断了', pos: valveAt(k), steps: [{ k: XR, m: 'scan', h: '' }] }); this.x = new Xray(this, { view: 'bank', kind: 'valve', a: valveAt(0, 0), b: valveAt(L.near.length - 1, 0), pos: valveAt(k), hint: '拿探针，找歪掉的黄铜气门。', hint2: '对准弯掉的那根，停住。', beat: v => A.nz(.035, 1030 + v * 1600, 2, .06 + v * .24, 750) }); }
  fx() { } upd(dt) { this.t += dt; const hit = this.x.upd(dt); if (this.done) { if (G.view !== 'bank' || !G.found) this.dead = true; return; } if (hit) { G.found = this.pos; this.next(qt(this.x.tw, [6, 10, 16])); if (!G.sim.stopped) { G.earlyKnock = true; G.yell('找到了，就是这缸！进站直接拆盖。', 'joy'); G.later = .8; } } }
}
// 敲缸：弯气门每转一圈撞一下。液氮冻住那一片，能消停二十来秒；气门不换，过后还会敲。
export class Rap extends Fault {
  constructor() { super({ label: '缸里在敲', cause: '弯气门一下下撞活塞', pos: BK(0, valveAt(G.body.p.jk).x, L.cover + .04, .02), steps: [{ k: LN, m: 'paint', v: .75, h: '冻住，敲得就轻了' }] }); }
  fx() { } gone() { if (this.done && !this.off2) G.sim.quiet = 24; }
  upd(dt) { super.upd(dt); if (!this.done && !G.cur && (this.tk = (this.tk || 0) - dt) < 0) { this.tk = .62; G.shake = Math.max(G.shake, 2.2); G.fx.spark(this.hole(), 3, .9, [3, 2, 1]); } }
}
// 冲刺时点火线被锁盒震松。压着它，八缸都响，机器更热；撒手就少一缸。压多久由玩家定，过线为止。
export class Loose extends Fault {
  constructor() { super({ finishLead:true, label: '八号缸断火', cause: '最后一弯，点火线震松了', pos: BK(1, L.far[3], ...L.coil), steps: [{ k: GR, m: 'hold', v: .02, h: '压住不放，保住八缸' }] }); }
  get pressed() { return host.grip.t === this && !!host.grip.touch; }
  fx(e) { if (this.pressed) e.hot *= 1.08; else { e.dead += 1; e.shorted = true; } } cyl() { return 7; } get key() { return 'lead7'; }
  born() { G.body.n[this.key].userData.burn = .5; } gone() { const n = G.body.n[this.key]; n.userData.burn = 0; n.position.copy(n.userData.p0); }
  upd(dt) { super.upd(dt); const n = G.body.n[this.key], k = this.pressed ? 0 : 1; n.userData.burn = .5 * k; n.position.copy(n.userData.p0); n.position.y += k * (.05 + .02 * Math.sin(G.now * 40)); this.p = Math.min(this.p, .9); }
}
export class Nut extends Fault { // 缸盖两头的快拆。拧开第一颗，近的一排就停：哪一刻停，玩家定
  constructor(i) { super({ i, row: 1, boss: 1, w: 1.4, label: i ? '后端螺母' : '前端螺母', cause: '气门断在缸里', pos: BK(0, L.nut[i], L.cover + .10, 0), steps: [{ k: IW, m: 'turn', n: .5, dir: -1, t: [3, 5, 9], h: '逆时针画圈' }] }); } fx(e) { e.pow *= .94; } part() { return G.body.n['nut' + this.i]; } on() { G.m['nut' + this.i] = this.p; if (G.m.lever < .5 && !this.cutoff) G.stopRow(); } left() { A.clink(); }
}
export class Valve extends Fault { // 断气门卡在缸口：切断，趁活塞下去夹出来，杆上套着一只不该有的铜圈
  constructor() { const X = L.near[G.body.p.jk]; super({ view: 'head', boss: 1, w: 4, label: '气门卡住', cause: '杆弯了，卡在缸口', pos: BK(0, X - .10, L.deck + .02, .06), steps: [{ k: TO, m: 'trace', v: 20, h: '顺着虚线切断' }, { k: GR, m: 'pull', d: 64, k2: .6, way: Math.PI, h: '取出卡住的气门' }] }); const q = BK(0, .62, .34, .72).normalize(), c = BK(0, X - .20, L.deck - .10, -.16).addScaledVector(q, .40), n = BK(0, 0, 1, .3).normalize().multiplyScalar(.045), s = V().crossVectors(q, BK(0, 0, 1, .2)).normalize(); this.cutline([c.clone().addScaledVector(s, .13).add(n), c.clone().addScaledVector(s, -.13).add(n)], .011); }
  a() { return this.st ? this.hole() : this.at(this.i); } born() { const p = G.body.p; this.v = p.jam = { cut: 0, glow: 0 }; p.miss = p.hoop = true; } gone() { G.body.p.jam = null; G.body.p.hoop = false; if (G.state !== 'play') { G.body.p.ring.visible = false; return; } G.reveal(); } on() { this.v.cut = this.p * .99; this.v.glow = this.p; } get free() { return G.sim.stopped || !this.st || G.body.rise(G.body.p.jk) < .60; } // 活塞在下半截，手里才松
  left(i) { if (!i) { this.v.cut = 1; this.v.fly = .001; G.tween(this.v, 'fly', 1, .5); } A.clink(); G.fx.spark(this.hole(), 14, 3); } put(p) { this.v.at = p; }
}

// 冷却液已经漏失，即便堵上裂口也不会凭空补满。允许玩家决定何时补、要不要冒险跑完。
export class Refill extends Fault {
  constructor() {
    super({ label: '冷却液不足', cause: '漏掉的水还没补上', pos: xy(L.cap),
      steps: [{ k: PU, m: 'pump', dir: -1, oil: 'new', h: '往前推，补冷却液' }] });
  }
  born() { this.start = G.sim.coolant; }
  on() { G.sim.coolant = Math.max(G.sim.coolant, lerp(this.start, 1, this.p)); }
  fx(e) { e.cool *= .99; }
  left() { G.sim.coolant = 1; G.note('冷却液已满', this.pos, 4); }
}
