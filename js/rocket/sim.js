// 燃料、推力、壁温、结冰的数值模型。不碰画面，浏览器和 node 里都能跑；出什么事由各场自己的 ep1–ep4 定
// 两档：省油（cool 0）喷管越来越红，降温（cool 1）燃料掉得快、三个阀结冰
export const F0 = 240, RED = .80, CARD = .55; // 开局多少吨燃料；头像上那道红线；冰长到这里算一处坏
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), R = (a, b) => a + Math.random() * (b - a);

export const TUNE = {
  time: 140, grav: .30,   // 推力一直是满的，多少秒入轨；推力有这么一截只用来不往下掉
  eco: .40, cool: 1.50,   // 省油每秒烧几吨；降温每秒再多几吨
  up: [.0195, .0225, .0185], down: .088, floor: .38, // 省油时三段每秒升多少；降温时每秒降多少；最低凉到多少
  surge: .18, beat: [8, 14], // 火一阵旺一阵弱：升得快慢上下差几成，几秒换一次。掐着拍子换档的人跟不上，看着头像的人不受影响
  over: .55, split: 3.5, again: 14, // 过了红线升得慢几成；过线几秒裂一道；同一段隔多久才会再裂
  soak: [70, 15, 3],    // 连着多少秒没降过温就开始热透，再过几秒到头，到头时升得快几倍：一直省油、只靠液氮枪压着过不了关
  ice: [.0150, .0115, .0095], // 降温时三个阀每秒长多少冰
  jam: .60, half: .85,    // 两个主阀都冻死、都结冰，推力剩几成；只有一个，就开平方
  coolJam: .35,           // 冷却阀冻死以后，降温只剩几成
  leak: .50, tubeLeak: .40, seam: .30, hole: 1.6, tubeHeat: 2.2, press: .75, pump: .85, holeThrust: .15, drag: .03, // 各处坏了的代价
  chill: .05, hold: 2.0,  // 液氮枪压一段：退多少，几秒不再升
  torch: .035,            // 橙火每烤一秒，三段各升多少
  brew: { eco: [13, 16], cool: [12, 15], red: [7, 9] }, // 空着的时候几秒再坏一处
  ease: .65, easeHeat: .35, jump: .90, // 降温用不了、火偏了，先收一点油门：推力剩几成，壁升得慢几成；堵住那一下壁跳到多少
  burns: 5,               // 一场最多烧穿几次还救得回来，再穿一次整个喷管就没了：从不降温的人不用补二十块钢板才输
  close: .30, low: 120,   // 标准里燃料少于 low，漏得慢一点
  lean: .010,             // 火偏了以后燃烧室每秒多升多少
  fall: .0009, freeze: [1.2, 4], crash: .12, // 关火以后越掉越快；关火前燃烧室多红，半片就冻多久；掉到这里就输
  shot: .045,             // 续命针停住的五秒里，壁自己每秒退多少
};
export const EASY = { leak: .6, up: 1, ice: 1, brew: 1, cap: 3, spare: 1, fall: 1, over: 1, surge: .6, bare: 1, waste: .5, long: 1, late: 34 },
  HARD = { leak: .8, up: 1, ice: 1, brew: 1.1, cap: 4, spare: 2, fall: 1.35, over: 1.4, surge: 3.4, bare: 4, waste: 3, long: 1.5, late: 20 }; // late：上一件没修完，最多等几秒出下一件大事
export const START = { Leak: 0, Ice: 2, Seam: 2, Hole: 1, Tube: 1, Press: 5, Pump: 4, Clog: 4, Port: 3 }; // 每种坏处第一步用第几件工具
export const MAX = { Leak: 3, Ice: 3, Tube: 3, Press: 2, Seam: 3 }; // 同一种一场最多几次
// 每帧由没修好的坏处填一遍。valve：0 好的 1 结冰 2 冻死；n 一共坏着几处
export const blank = () => ({ leak: 0, valve: [0, 0, 0], tube: -1, seam: [0, 0, 0], hole: [0, 0, 0], press: 1, pump: 1, n: 0, torch: 0 });

export class Sim {
  // h 是机器那边：add(哪种, 第几段或第几个阀) 放一处坏，放不下返回空；没有就只算数
  constructor(hard, h = null) {
    Object.assign(this, { hard: !!hard, X: hard ? HARD : EASY, h, fuel: F0, v: 0, T: [.50, .55, .48], ice: [.20, .12, .10], hold: [0, 0, 0], red: [0, 0, 0], since: [0, 0, 0], cool: 0, cold: 0, run: 0, dry: 0, thrust: 1, use: .4, spd: [1, 1], still: 0, t: 0, brew: 0, luck: Math.random(), last: -1, next: 2, low: F0,
      quiet: true, armed: false, stuck: false, lean: false, off: false, surgeTime: 0, drive: 0, fallT: 0, fallV: 0, v0: 0, hot0: .6, lit: 0, flips: 0, burns: 0, gone: false, gust: 1, gt: 0, gv: Math.random() < .5 ? 1.01 : .99 }); // quiet 不添新毛病  armed 下一次点降温就堵  stuck 冷却管堵着  lean 火偏了  off 火关着
  }
  get hot() { return Math.max(...this.T); } get over() { return clamp((.50 - this.hot) * 10); } get cap() { return this.X.cap; } get late() { return this.X.late; }
  // 换档。返回假：按不动，或者按下去才发现堵了
  set(on) { if (this.stuck || this.lean || this.off || !!this.cool === !!on) return false; if (on && this.armed) { this.block(); return false; } this.cool = +on; this.run = 0; this.flips++; return true; }
  block() { this.armed = false; this.stuck = true; this.cool = 0; for (let z = 0; z < 3; z++) this.T[z] = Math.max(this.T[z], TUNE.jump - z % 2 * .03); }
  clear() { this.stuck = this.quiet = false; this.red.fill(0); }
  tilt() { this.lean = this.quiet = true; this.cool = 0; }
  shut(w = 0) { this.off = true; this.cool = 0; this.v0 = this.v; this.hot0 = this.T[0]; this.fallT = 0; this.fallV = -TUNE.fall * this.X.fall * w; } // w：刚熄火还往上冲的几秒，过了才开始掉
  get left() { const a = TUNE.fall * this.X.fall, h = Math.max(0, this.v - TUNE.crash), b = this.fallV; return (Math.sqrt(Math.max(0, b * b + 2 * a * h)) - b) / a; } // 关着火，还有几秒掉到底
  light() { this.off = this.lean = this.quiet = false; this.lit = this.t; this.brew = 0; }
  get frost() { return TUNE.freeze[0] + TUNE.freeze[1] * Math.max(0, this.hot0 - .4); } // 半片叶子要冻几秒
  press(z) { this.T[z] = Math.max(TUNE.floor, this.T[z] - TUNE.chill); this.hold[z] = TUNE.hold; } // 液氮枪压一段

  step(dt, e) {
    const Q = TUNE, X = this.X; this.t += dt; const st = this.still > 0; this.still = Math.max(0, this.still - dt); this.cold += ((this.cool ? 1 : 0) - this.cold) * Math.min(1, dt * 2.2);
    if (this.off) { this.fallT += dt; this.fallV += Q.fall * X.fall * dt; this.v = Math.max(0, this.v - this.fallV * dt); this.thrust = 0; this.use = 0; for (let k = 0; k < 2; k++) this.spd[k] += (0 - this.spd[k]) * Math.min(1, dt * 1.1); for (let z = 0; z < 3; z++) this.T[z] = Math.max(.15, this.T[z] - .06 * dt); return; }
    // 推力，往轨道上冲
    let th = e.press * e.pump; for (const k of [0, 1]) th *= e.valve[k] > 1 ? Math.sqrt(Q.jam) : e.valve[k] ? Math.sqrt(Q.half) : 1; if (this.stuck || this.lean) th *= Q.ease; const holes = e.hole[0] + e.hole[1] + e.hole[2]; th *= (1 - Q.holeThrust * holes) * (1 - Q.drag * e.n); this.thrust = th;
    for (let k = 0; k < 2; k++) { const to = e.press * (e.valve[k] > 1 ? .55 : 1) * (this.stuck || this.lean ? .8 : 1); this.spd[k] += (to - this.spd[k]) * Math.min(1, dt * 1.6); }
    // 复燃后，没新故障且热度适中时切回省油，把无事可做的滑行变为一次主动冲刺。
    // 动了冷却阀、喷喉过热或下一处损坏都会退出，不能靠一直停在一档取胜。
    const spooling = this.lit>0 && this.v<.92 && !e.n && !this.cool && this.hot>=.48 && this.hot<RED-.04;
    this.drive=clamp((this.drive||0)+(spooling?1:-2.5)*dt);
    if(spooling) this.surgeTime+=dt;
    this.v += Math.max(0, th * (1 + Q.grav) - Q.grav) * (1+this.drive*1.2) / Q.time * dt;
    // 燃料
    const L = st ? 0 : e.leak * X.leak * (!this.hard && this.fuel < Q.low && this.hot < RED + .08 ? Q.close : 1); this.use = Q.eco * (.4 + .6 * th) + L + (this.cool && !st ? Q.cool * (1 + X.waste * this.over) : 0); this.fuel = Math.max(0, this.fuel - this.use * dt); this.low = Math.min(this.low, this.fuel); if (this.cool) { this.run += dt; if (this.run > 1) this.dry = 0; } else { this.run = 0; if (!this.stuck && !this.lean) this.dry += dt; } const soak = 1 + clamp((this.dry - Q.soak[0]) / Q.soak[1]) * (Q.soak[2] - 1);
    // 壁温。火一阵旺一阵弱
    if ((this.gt -= dt) <= 0) { this.gt = R(...Q.beat) * X.long; const w = Q.surge * X.surge; this.gv = 1 + (this.gv > 1 ? -1 : 1) * w * R(.6, 1); } this.gust += (this.gv - this.gust) * Math.min(1, dt * .8);
    const cj = e.valve[2] > 1 ? Q.coolJam : 1, ease = this.stuck || this.lean;
    for (let z = 0; z < 3; z++) {
      this.since[z] += dt; this.hold[z] = Math.max(0, this.hold[z] - dt); let d = Q.up[z] * X.up * this.gust * soak * (e.tube === z ? Q.tubeHeat : 1) * (cj < 1 ? 1.4 : 1) * (ease ? Q.easeHeat : 1) + (!z && this.lean ? Q.lean : 0); if (this.cool) d -= Q.down * cj + Q.up[z]; if (d > 0 && this.T[z] > RED) d *= Math.min(1, Q.over * X.over * soak);
      if (d > 0 && (this.hold[z] > 0 || st)) d = 0; if (st) d -= Q.shot; if (e.torch) d += Q.torch; this.T[z] = clamp(this.T[z] + d * dt, Q.floor, 1);
      if (e.hole[z]) { this.T[z] = Math.min(this.T[z], .78); this.red[z] = 0; continue; }
      if (this.T[z] >= 1) { if (this.burns >= Q.burns) this.gone = true; else if (this.h && this.h.add('Hole', z)) { this.burns++; this.T[z] = .72; this.red[z] = 0; } else this.T[z] = .995; continue; }
      this.red[z] = this.T[z] > RED ? this.red[z] + dt : 0; if (this.red[z] > Q.split && !e.seam[z] && this.since[z] > Q.again && e.n < X.cap && !this.quiet && this.h && this.h.add('Seam', z)) { this.since[z] = 0; this.red[z] = 0; }
    }
    // 结冰：只在降温时长。喷管已经不红了还开着，冷的全冻在阀上
    if (this.cool && !st) for (let k = 0; k < 3; k++) { if (e.valve[k] > 1) continue; this.ice[k] = Math.min(1, this.ice[k] + Q.ice[k] * X.ice * (1 + X.bare * this.over) * dt); if (this.ice[k] > CARD && !e.valve[k] && !(e.n < X.cap && this.h && this.h.add('Ice', k))) this.ice[k] = CARD; }
    // 空着的时候再坏一处：坏什么看这时候是哪一档
    if (st || this.quiet) return; const m = this.hot > RED ? 'red' : this.cool ? 'cool' : 'eco', [a, b] = Q.brew[m]; this.brew += dt / ((a + (b - a) * this.luck) * X.brew);
    if (this.brew >= 1 && e.n < X.spare && this.h) { this.brew = 0; this.luck = Math.random(); const C = (m === 'cool' ? ['Leak', 'Press'] : ['Tube', 'Press']).filter(k => START[k] !== this.last && START[k] !== this.next).sort(() => Math.random() - .5); for (const k of C) if (this.h.add(k, null, m)) break; } // last 上一处、next 下一件大事第一步用的工具：不连着用同一件起头
  }
}
