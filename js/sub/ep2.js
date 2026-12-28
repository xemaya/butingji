// 第二场，压低船头。船底硌在沟沿上，像跷跷板：水在船头，爪子往下压；水在船尾，船头翘起来
// 船头漏的那处要留着，关上门让它积水；手快拧上了，反着拧又放开
import { THREE, V, clamp, lerp, damp, rnd } from '../kit.js';
import { S as A } from './audio.js';
import { ELEC, GAS, MOTOR, PUMP, CREW, SILL, LINE, RED } from './sim.js';
import { G, COMPS } from './game.js';
import { Flange, Crack, Keep, Loose, Grab, Mud } from './faults.js';
import { IW, GR } from './tools.js';
import { Story, clear, within, backMark, sign, toFix } from './story.js';
import { seabed, Outfall, vial, flake } from './sea.js';

const NEED = [.32, .50, .88], WASH = [94, 82], RUSH = 3.1; // 够第一管、第二管、漆皮要压多重；绿水多少秒冲干净；关着门，船头进水快几倍
const PIN = V(.30, -2.46, 0), TIP = V(6.06, -1.88, .72), AMP = .26; // 支点；爪尖；压满一份歪多少弧度
const MOUTH = [5.80, .20];
const turned = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return V(v.x * c - v.y * s, v.x * s + v.y * c, v.z); };

export class Press extends Story {
  constructor() {
    super({ id: 'e2', goal: '把爪子压进管口', set: { talk: false } }); this.w = 0; this.got = 0; this.need = NEED[0]; this.left = 1; this.pour = null; this.say_ = 0;
    const s = this.sea = new THREE.Group(); this.root.add(s); s.position.copy(PIN); seabed(s); this.pipe = new Outfall(s, ...MOUTH); this.items = [vial(this.root), vial(this.root), flake(this.root)]; this.gauge = { v: 0, name: '爪子还差', unit: '厘米', bar: 1, low: false }; this.meter();
  }
  heavy() { const v = G.sim.lv; return v[GAS] + 1.6 * v[CREW] + .3 * v[PUMP] - v[ELEC] - v[MOTOR]; }
  get leave() { return '别堵，留着压船头！'; }
  get reach() { return this.w >= this.need - (this.grab && this.grab.hd ? .12 : .02); }
  meter() { const g = this.gauge; g.v = Math.max(0, Math.ceil((this.need - this.w) * 100)); g.bar = this.left; g.low = this.left < .25; this.progress = this.got / 3; }
  level() { this.sea.rotation.z = -G.list; } // 船歪了，海底不跟着歪
  // 界面让出来的地方：船往左上挪，右下角留给爪子和管口。绕着船底那个支点歪，画面上支点不动
  camera(Q) {
    const w = G.w, h = G.h, B = G.hud.box.solid, bar = B[3], top = B[0].t + 26, s = Math.min((bar.t - 6 - top) / 5.15, (lerp(bar.r, w, .42) - 178) / 10.7, Q.s * 1.06), x = lerp(bar.r, w, .42) - TIP.x * s, y = bar.t - 6 + PIN.y * s; this.level();
    const p = turned(PIN.clone().negate(), -G.list).add(PIN); return { at: [p.x, p.y], x, y, s };
  }
  step(gd, dt) {
    const s = G.sim, held = s.still > 0; for (const f of this.keeps || []) { const n = f.now; if (!n.keep || n.done) continue; n.q0 = f.q * (f.k === GAS && s.shut && !this.reach ? RUSH : 1); if (held) s.lv[f.k] += n.flow() * 1.2 * dt * (1 - clamp(s.lv[f.k] / .68) ** 1.6); } /* 关上门，船头积水快；打针停的是坏处和绿水，留着的那处照样往里灌，爪子接着降 */
    this.w = damp(this.w, clamp(this.heavy(), -.6, 1.05), 3, dt); this.tilt = -this.w * AMP; this.level(); if (this.got < 3) this.left = Math.max(0, this.left - gd / WASH[+G.hard]); this.pipe.step(dt, this.left, G.h * (G.ren ? G.ren.getPixelRatio() : 1)); this.meter();
    // 留着的漏口被拧上了，换成要反着拧开的；拧开了再换回来
    for (const f of this.keeps || []) if (f.now.done && !f.end) { const was = f.now.keep; f.now = G.add(was ? new Loose(f.k, f.alt, { pri: 25 }) : new Keep(f.k, f.alt, { q0: f.q })); if (was) { this.shout('这处要留着，反着拧开！', 'panic', toFix(f.now)); G.hud.flash(IW, 'ask'); } }
    if(this.got===1)this.goal=this.mud&&!this.mud.done?'吸掉泵里的泥':'取第二管绿水';
    if(this.got===2 && this.pour)this.goal='撕下那块漆皮';
    this.instruction='';
    if(this.got<2&&!this.reach && clear() && !G.cur){
      this.instruction=this.want()===2?'开门，把船尾的水抽走':this.want()===1?'关门留水，压低船头':
        s.shut?'船头进水，爪子在往下压':'船尾的水正在抽走';
    }
    if ((this.say_ -= gd) < 0 && G.sayT > 2.4) this.warn(s); if (this.left <= 0) this.lose('wash', '污水冲干净了，没证据了');
  }
  closing(dt) { this.level(); this.pipe.step(dt, this.left, G.h * (G.ren ? G.ren.getPixelRatio() : 1)); return false; }
  warn(s) {
    if (s.lv[CREW] > LINE - .05 && this.got > 2) { this.say_ = 4; this.shout('水到胸口了，快拧上！', 'panic', toFix(this.only)); }
    else if (s.lv[CREW] > SILL && this.got === 2 && this.reach) { this.say_ = 4; this.shout('水到我腰了，快撕！', 'panic', toFix(this.grab)); }
    else if (this.left < .25 && !this.warned) { this.warned = 1; this.say_ = 5; this.shout('绿水快冲没了，快！'); }
  }
  // 该换门了没有：水要憋在船头就关；船尾有水、没有大漏，就开门抽掉
  want() {
    const s = G.sim, e = G.e, v = s.lv, tail = v[ELEC] + v[MOTOR], big = e.leak[ELEC] > .05 || e.leak[MOTOR] > .05; if (this.got > 2) return s.shut && s.air > .8 ? 2 : 0; /* 这时开门，气舱的水会往载人球灌 */ if (this.puff) return s.shut ? 2 : 0; if (!this.keeps) return 0;
    if (s.shut) return s.air > .74 && !this.reach || s.air > .86 ? 2 : !big && !this.reach && tail > .34 ? 2 : 0;
    return s.air < .34 && (big ? tail > .12 : tail < .20 || this.reach) ? 1 : 0;
  }
  words(w) { return w === 1 ? G.e.leak[ELEC] > .1 ? '挡住水' : '留水压船头' : this.puff || G.sim.air >= RED ? '要换气' : '抽干船尾'; }

  hold(k, alt, q) { const f = { k, alt, q, now: G.add(new Keep(k, alt, { q0: q })) }; (this.keeps ||= []).push(f); return f; }
  // 爪子够得着才出现，船头一翘就缩回去
  *take(i) {
    this.need = NEED[i]; this.meter(); yield () => this.reach; const it = this.items[i], E = this, f = this.grab = G.add(new Grab({ label: i===0?'取第一管':i===1?'取第二管':'撕下漆皮', cause: '爪子够着了', pos: TIP.clone(), reach: () => E.reach, steps: [{ k: GR, m: 'pull', d: 92, way: -Math.PI / 2, h: i < 2 ? '往上提，夹出来' : '往上撕下来' }] }));
    f.put = p => { it.visible = !!p; if (p) it.position.copy(p).add(V(0, 0, .1)); }; G.fx.pop(TIP, 1.2, [.8, 2, .6]); G.hud.flash(GR, 'ask'); this.shout(i === 0 ? '够着了，快夹！' : i === 1 ? '够着了，第二管！' : '够着了，撕！', 'alert', () => toFix(f)() && this.reach); yield () => f.done; this.grab = null; this.got++; this.need = NEED[Math.min(2, i + 1)]; this.meter(); /* 表上马上换成下一样还差多少，不停在 0 */ it.visible = true; it.position.set(4.95 + i * .30, -1.02, .95); it.scale.setScalar(i < 2 ? .8 : .7); if (i > 1) this.pipe.tag.visible = false; G.fx.pop(it.position, 1.2, [.6, 2.2, .6]);
  }
  *run() {
    const s = G.sim, H = G.hard; s.strong = 1.7; s.lv[GAS] = .14; s.lv[MOTOR] = .16; yield .9;
    // 一、头尾各漏一处。船尾的拧上，船头的留着
    this.gasF = this.hold(GAS, false, .065); const t = G.add(new Flange(ELEC, true, { q0: .045 })); A.burst(); yield .5; this.shout('船头别堵，让它往下压！', 'alert'); yield 1.6; this.hint(IW);
    yield within(16, () => t.done); if (!s.shut) { yield .3; this.shout('关门留水，压低爪子！', 'alert', 1); G.cue = 1; } yield* this.take(0); if (s.shut && s.air > .4) { this.puff = 1; yield .2; this.shout('夹到了，开门换口气！', 'alert', 2); G.cue = 2; yield within(3, () => !s.shut); this.puff = 0; } // 只等他开门，不等气散完
    // 二、渡鸦开闸冲管，水柱撞裂船尾，船头翘起来
    // 夹出来紧接着就冲，不留空等：憋了多久的气，趁堵船尾的时候开着门散掉
    yield .4; this.pipe.flush = 5; A.bang(2); G.jolt(12); A.alarm(); yield .3; const c = G.add(new Crack(ELEC, false, .7)); this.left = Math.max(.2, this.left - .08); this.shout('第一管到手！他们把船尾冲裂了！', 'panic', toFix(c)); yield () => c.done; const m = this.mud = G.add(new Mud()); yield .3; this.shout('泵里堵了泥！用气压枪往回吸！', 'alert', toFix(m)); yield ()=>m.done; s.strong=3.3; s.gulp=[3.6,.4,3.6,1,1]; if(s.shut&&this.want()===2){this.shout('泵通了！开门抽干船尾！','alert',2);G.cue=2;} /* 泥吸掉了，泵有劲：船尾几秒就抽干 */ yield* this.take(1); s.strong = 1.7; s.gulp = null;
    // 三、刮掉漆，露出乌鸦。船头不够重，只能往载人球里放水
    this.pipe.skin.visible = false; G.fx.shards(this.mouth(-1.02), 14); this.need = NEED[2]; this.goalText('撕下那块漆皮'); yield .5; this.shout('编号是贴的！撕一块漆皮带走！'); yield 1.9; const l = this.only = G.add(new Loose(CREW, false, { pri: 25 })); this.shout('还差一点，拧松载人球，往我这儿放水！', 'panic', toFix(l)); G.hud.flash(IW, 'ask'); yield () => l.done; A.burst(); this.pour = this.hold(CREW, false, .25); yield* this.take(2);
    // 四、漆皮到手，把载人球那处拧回去
    this.pour.end = this.gasF.end = true; this.pour.now.done = true; this.pour.now.gone?.(); const z = this.only = G.add(new Flange(CREW, false, { q0: .10, pri: 40 })); this.goalText('把载人球拧紧'); yield .3; this.shout('漆皮到手，快拧回去！', 'panic', toFix(z)); G.hud.flash(IW, 'ask'); yield () => z.done; yield .5; this.shout('两管水，一片漆。够他们解释了！', 'joy'); yield 1.2; G.win();
  }
  // 水是自己放进来的，过了设备线多给两秒去拧
  judge() { const s = G.sim; if (s.crewT > (G.hard ? 4 : 6)) return this.lose('crew', '水进了载人球'); if (s.faint >= 3) return this.lose('air', '门关得太久，憋倒了'); return false; }
  goalText(t) { this.goal = t; }
  mouth(dy = 0) { return turned(V(MOUTH[0], MOUTH[1] + dy, .3), -G.list).add(PIN); }
  mark() { return { v: this.left / .25, note: `绿水还剩 ${Math.round(this.left * 10)} 成`, miss: '早点压低船头' }; }

  // 留着的漏口：蓝色虚线圈、往下的箭头、“留着”小牌。拧死了要反着拧：旁边画反向的弯箭头
  paint(p) {
    const g = p.g, t = G.now; this.keeps_(p, (this.keeps || []).map(q => q.end ? null : q.now)); if (G.cur && G.cur.back && !G.cur.done) backMark(p, G.cur);
    if (G.cur || this.got > 2) return; const c = G.scr(TIP), d = G.scr(TIP.clone().add(V(0, -Math.max(.02, (this.need - this.w)) * AMP * 5.8, 0))), up = this.w < this.pw_ - .001, ok = this.reach, col = ok ? '#9dff6a' : '#ffe14d'; this.pw_ = this.w;
    const y1 = Math.min(d.y, G.h - 12); g.save(); g.setLineDash([6, 6]); g.beginPath(); g.moveTo(c.x, c.y + 6); g.lineTo(c.x, y1); p.ink(3.5, col); g.restore(); g.beginPath(); g.moveTo(c.x - 24, y1); g.lineTo(c.x + 24, y1); p.ink(4.5, col); if (!ok) { const y = c.y + (y1 - c.y) * (.4 + .5 * ((t * 1.2) % 1)); g.beginPath(); g.moveTo(c.x - 9, y - 7); g.lineTo(c.x, y + 3); g.lineTo(c.x + 9, y - 7); p.ink(4, col); if (G.sim.still > 0) sign(p, `还差 ${this.gauge.v} 厘米`, c.x, c.y - 44, col); /* 打针时左上让给“缓冲几秒”，差多少写在爪子上面 */ }
  }
}
