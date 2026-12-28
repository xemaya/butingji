// 水、舱门、闷、下沉的数值模型。不碰画面，浏览器和 node 里都能跑；“先救哪个”就是拿它往后推演
import L from './layout.js';
export const D0 = 1200;          // 开局离压溃深度多少米
export const SILL = .5;          // 门槛线：开着门，水过了就漫到隔壁
export const LINE = .62;         // 设备线：过了设备停转，再久就坏；载人球过了，老周就淹了
export const RED = .65;          // 闷到这里起白雾
export const ELEC = 0, GAS = 1, MOTOR = 2, PUMP = 3, CREW = 4;
const NC = 5, VOL = L.comps.map(c => c.vol), LINKS = L.links;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

export const TUNE = {
  pump: .110, suck: .20,           // 主泵总排量，舱/秒；单个舱抽得多快跟着水位走，浅了抽不动
  dark: .40, wet: .35, lift: 2.0,  // 停电、泵舱淹了剩几成；往上浮时外面压力小，抽得快
  spill: 1.1,                      // 漫过门槛后的流速
  press: .5, up: .7, hardLeak: 1.15, // 水压从开局到压溃，漏得多出这么多倍；往上浮时漏得少；严苛多漏
  sink: 2.2, thrust: 1.6, weight: 3, // 什么都没坏也会沉；推进停了多沉；一整舱水多沉，都是米/秒
  core: 1.5, rise: 5,              // 阀盖拆开时多沉；抛载以后往上走
  dense: [.10, 1.85], hardDense: [.12, 1.75], // 快到底时和刚开局时，下沉各乘多少：给落后的人留余地
  trap: .68,                       // 关着门，空气压在舱顶，水灌到这里就进不去了
  seepTo: .5, seepShut: 1.6, sea: .13, hardSea: .15, // 倒灌：灌到这里就和外面平了；关着门灌得快这么多倍；阀盖拆开又开着门，每舱进多少
  coreJet: .25, bail: .164, coreStale: [.078, .076], coreVent: .205, // 主阀盖揭开后，两个门道各自的倒灌、关门闷度增量、开门换气
  shut: 1 / 20, vent: 1 / 8,       // 关着门每秒闷多少，开着每秒散多少
  still: 1.15, hardStill: 1.4, fire: .03, can: .015, thin: .015, hardAir: 1.12, // 断电没风机、着火、吸收罐满了、气舱漏气，关着门各闷快多少
  thinVent: .12, canVent: .5, wetVent: .5, fireVent: .3,       // 开着门换气剩几成
  stuck: 8, faint: 3,              // 闷满了老周自己开门，几秒按不动；几次就输
  drown: 3,                        // 载人球过设备线撑几秒
  hit: 4, wash: .12,               // 一个舱泡过设备线几秒、或者从门洞冲进来多少水，设备就坏
  float: { kick: [14, 8], crush: 935, rise: 20, weight: 6.6, tow: 23, lose: 5, fill: .034, push: .070, swell: 1 / 16, ball: 1 / 21, sigh: 1 / 2.6, gust: .12, thin: .9, bat: [54, 51], hard: 1.1 }, // 往上浮：铁一掉往上窜多快、几秒退完，压溃深度、空船多快、水和拖缆多重、开着门气跑了慢多少；开门灌、关门顶，每秒几成；没口子的舱、载人球几秒胀满，开门几秒消下去；开着门另外多散多少闷；到水面时胀得快这么多倍；电池几秒
  lurch: 85,                       // 冲进来这么多水的那一下，船猛地一沉：多掉六十米上下
};

// 每帧由没修好的故障填一遍。black 是老周拉了总闸，seep 是主阀倒灌，sea 是阀盖拆开
export const blank = () => ({ leak: [0, 0, 0, 0, 0], fuse: false, black: false, motor: 1, pump: 1, can: false, thin: false, fire: 0, heavy: 0, seep: 0, sea: false, rise: false });

export class Sim {
  constructor(hard) { Object.assign(this, { hard: !!hard, d: D0, vs: -TUNE.sink * 1.5, t: 0, shut: false, air: 0, stuck: 0, faint: 0, crewT: 0, still: 0, power: true, pumpEff: 1, motorEff: 1, want: 0, flips: 0, shutT: 0, ev: null, load: 0, dens: null, hang: false, cut: new Set(), stale: 1, strong: 1, gulp: null, hush: false, up: null }); this.lv = [0, 0, 0, 0, 0]; this.net = [0, 0, 0, 0, 0]; this.out = [0, 0, 0, 0, 0]; this.flow = LINKS.map(() => 0); this.wetT = [0, 0, 0, 0, 0]; this.wash = [0, 0, 0, 0, 0]; this.fell = [0, 0, 0, 0, 0]; }
  clone() { const s = Object.create(Sim.prototype); Object.assign(s, this); for (const k of ['lv', 'net', 'out', 'flow', 'wetT', 'wash', 'fell']) s[k] = this[k].slice(); if (this.up) s.up = { ...this.up, gas: this.up.gas.slice(), broken: this.up.broken.slice() }; return s; }
  ok(k) { return this.lv[k] < LINE; }
  // load 这一场另外坠着多少，米/秒；dens 快到底时和刚开局时，下沉各乘多少，不写就照 TUNE；hang 船停着，不沉；cut 撞死的通道，水和人都过不去；stale 多了人喘气，闷得快几成；strong 主泵比平时有劲几成；gulp 每个舱抽得多快，再各乘多少；hush 关门时泵停、灯灭，船不出声
  // 换档：真是关门。按不动的那几秒返回 false
  set(on) { if (this.stuck > 0 || on === this.shut) return false; this.shut = on; this.flips++; return true; }
  get press() { return 1 + TUNE.press * (1 - clamp(this.d / D0)); }
  // 关门截住两侧来水，载人球底部的单向排水口才压得开。水越深排得越快。
  // 只排球里的积水，不替玩家堵漏。越晚关，越可能在水退到警戒线前淹没。
  bail(dt) {
    const excess = Math.max(0,this.lv[CREW]-.18);
    const drained = Math.min(excess,TUNE.bail * ease(.18,.56,this.lv[CREW]) * dt);
    this.lv[CREW]-=drained;
    this.out[CREW]=drained/Math.max(dt,1e-5);
  }
  // 抛了压载铁往上浮，泵坏了，全靠气。越往上外面压力越小，舱里的气越胀：关着门，气把水从漏口顶出去；门一开气就跑了，海水灌回来
  // 里面有水又没有口子的舱，气没处去，玻璃往外鼓，鼓到头就崩；载人球没有口子，只能开门泄
  lift() { const start = TUNE.float.crush - this.d; this.up = { h:start, start, drag:0, bat: 1, jet: 0, jetSpent: false, gas: [0, 0, 0, 0, 0], broken: [0, 0, 0, 0], slow: [1, 1, 1, 1], kick: 1, pop: -1, x: 1 }; this.vs = 0; this.hang = true; } // slow：这个舱鼓得慢几成，轮到它才放开；kick：压载铁刚掉，船往上窜的那一下还剩几成
  float(dt, e) {
    const T = TUNE, F = T.float, u = this.up, lv = this.lv, was = lv.slice(), open = !this.shut, held = this.still > 0, H = this.hard ? F.hard : 1, x = u.x = 1 + (1 - clamp(u.h / u.start)) ** 2 * F.thin; this.t += dt; this.still = Math.max(0, this.still - dt); this.ev = null; u.pop = -1; this.power = true; this.motorEff = this.pumpEff = .7;
    for (let k = 0; k < CREW && !held; k++) {
      const b = u.broken[k], q = b ? 1 : Math.min(1, e.leak[k] / .06), o = open ? F.fill * q * (b ? 2.2 : 1) * (1 - ease(.55, .80, lv[k])) : -F.push * q * (b ? .6 : 1) * x; lv[k] += o * dt; this.out[k] = Math.max(0, -o);
      if (q >= .15) u.gas[k] = Math.max(0, u.gas[k] - dt * .5); else if (!open && lv[k] > .04) u.gas[k] += F.swell * H * u.slow[k] * x * dt; if (u.gas[k] >= 1) { u.gas[k] = 0; u.broken[k] = 1; u.pop = k; lv[k] = .95; this.ev = 'pop'; }
    }
    this.out[CREW]=0; if(!open)this.bail(dt);
    if (!held) u.gas[CREW] = clamp(u.gas[CREW] + (open ? -F.sigh : F.ball * H * x) * dt); lv[CREW] -= .02 * dt; this.spill(dt, held, false);
    let W = 0; for (let k = 0; k < NC; k++) { lv[k] = clamp(lv[k]); W += lv[k] * VOL[k]; this.net[k] = open ? 0 : ((lv[k] - was[k]) / dt); }
    // 距压溃深度和离水面深度始终相加为实际耐压深度。拖缆是额外下拉力，割断才去掉。
    u.kick = Math.max(0, u.kick - dt / F.kick[1]);
    // 第一次拧松泵舱，压缩空气从下方推出积水。趁关着门借这股力上浮，开门会泄掉余压。
    if(!u.jetSpent && !u.broken[PUMP] && e.leak[PUMP]>.01 && u.gas[PUMP]>.1){
      u.jet=1;
      u.jetSpent=true;
    }
    u.jet=Math.max(0,u.jet-dt*(open?.55:.102));
    this.want = F.rise - F.weight * W + F.kick[0] * u.kick - (open ? F.lose : 0) - F.tow * u.drag +
      (open ? 0 : 17*u.jet);
    this.vs += (this.want - this.vs) * (1 - Math.exp(-dt * 1.2));
    u.h = Math.max(0,u.h-this.vs*dt);
    if(u.h===0)this.vs=0;
    this.d = clamp(F.crush - u.h, 0, F.crush);
    if (!held) u.bat = Math.max(0, u.bat - dt / F.bat[+this.hard]); this.breathe(dt, e, open); if (open) this.air = Math.max(0, this.air - F.gust * dt); this.crewT = lv[CREW] > LINE ? this.crewT + dt : 0;
  }
  step(dt, e) {
    if (this.up) return this.float(dt, e); const T = TUNE, lv = this.lv, was = lv.slice(), H = this.hard, open = !this.shut, held = this.still > 0; this.t += dt; this.still = Math.max(0, this.still - dt); this.ev = null;
    this.power = !e.fuse && !e.black && this.ok(ELEC); this.motorEff = this.power && this.ok(MOTOR) ? e.motor : 0;
    this.pumpEff = e.black || this.hush && !open ? 0 : this.strong * e.pump * (this.power ? 1 : T.dark) * (lv[PUMP] < LINE ? 1 : T.wet);
    // 进水。打着续命针就停在原地：不进、不漫、不沉
    const pm = (e.rise ? T.up : 1) * this.press * (H ? T.hardLeak : 1);
    if (!held) for (let k = 0; k < NC; k++) { let q = e.leak[k]; if (k < CREW) { if (e.seep) q += e.seep * (1 - ease(T.seepTo - .15, T.seepTo + .05, lv[k])) * (open ? 1 : T.seepShut); if (e.sea && open) q += H ? T.hardSea : T.sea; } lv[k] += q * pm * dt / VOL[k] * (open ? 1 - ease(.9, 1, lv[k]) : 1 - clamp(lv[k] / T.trap) ** 1.6); }
    // 主泵：按水位分给抽得到的舱。关着门只抽得到泵舱
    let w = 0; const ws = lv.map((v, k) => { const q = v > .002 && (open || k === PUMP) ? .18 + v : 0; w += q; return q; }), cap = T.pump * (e.rise ? T.lift : 1) * this.pumpEff * dt;
    for (let k = 0; k < NC; k++) { const o = w ? Math.min(lv[k] * VOL[k], cap * ws[k] / w, T.suck * (this.gulp ? this.gulp[k] : 1) * (lv[k] + .02) * VOL[k] * dt) : 0; lv[k] -= o / VOL[k]; this.out[k] = o / dt; }
    // 漫过门槛：横着找平，竖着往下灌（下面满了就灌不进去）。冲进去的水记在 wash 里
    const rush = !e.sea && !e.seep && Math.max(...e.leak) > .08; // 裂缝还在往里灌、门又开着，才会冲得船往下坠；堵住以后开门放水不算
    this.spill(dt, held, rush);
    // 只有揭开主阀时，海水会沿两条开着的通道直接冲向载人球；水位接近 38% 时这股水自行减弱。
    if(e.sea && !open)this.bail(dt);
    if (e.sea && open && !held) {
      const jet = T.coreJet * pm * (1 - ease(.23, .38, lv[CREW]));
      for (let i = 0; i < LINKS.length; i++) if (LINKS[i][1] === CREW) {
        this.flow[i] += jet;
        lv[CREW] += jet * dt / VOL[CREW];
      }
    }
    for (let k = 0; k < NC; k++) if (lv[k] < .06 && this.wash[k] > 0) { this.wash[k] = Math.max(0, this.wash[k] - dt * .02); this.fell[k] = 0; }
    let W = 0; for (let k = 0; k < NC; k++) { lv[k] = clamp(lv[k]); W += lv[k] * VOL[k]; this.net[k] += ((lv[k] - was[k]) / dt - this.net[k]) * Math.min(1, dt * 2.5); this.wetT[k] = lv[k] >= LINE ? this.wetT[k] + dt : Math.max(0, this.wetT[k] - dt * .5); }
    // 下沉
    let want = -(this.load + T.sink + T.thrust * (1 - this.motorEff) + T.weight * W + e.heavy + (e.sea ? T.core : 0)); if (e.rise) want = T.rise - T.weight * W * .8 - (1 - this.motorEff) * T.thrust * .6;
    if (want < 0) { const [a, b] = this.dens || (H ? T.hardDense : T.dense); want *= a + (b - a) * clamp(this.d / D0); } this.want = want; this.vs += (want - this.vs) * (1 - Math.exp(-dt * 1.4)); if (this.hang) this.vs = 0; else if (!held) this.d = clamp(this.d + this.vs * dt, 0, D0 * 1.4);
    this.breathe(dt, e, open);
    this.crewT = lv[CREW] > LINE ? this.crewT + dt : 0;
  }
  // 门开着，水漫过门槛流到隔壁
  spill(dt, held, rush) {
    const T = TUNE, lv = this.lv, open = !this.shut; LINKS.forEach(([a, b, ty], i) => { this.flow[i] = 0; if (!open || held || this.cut.has(i)) return; const ha = Math.max(0, lv[a] - SILL), hb = Math.max(0, lv[b] - SILL); let q = (ty === 'v' ? T.spill * ha * (1 - ease(.86, .98, lv[b])) : T.spill * .6 * (ha - hb)) * dt; q = q > 0 ? Math.min(q, ha * VOL[a] * .5) : -Math.min(-q, hb * VOL[b] * .5); lv[a] -= q / VOL[a]; lv[b] += q / VOL[b]; this.flow[i] = q / dt; const t = q > 0 ? b : a; this.wash[t] += Math.abs(q); if (rush && !this.hang && this.wash[t] > T.wash && !this.fell[t]) { this.fell[t] = 1; this.vs -= T.lurch; this.ev = 'lurch'; } });
  }
  // 闷。续命针管不着这个
  breathe(dt, e, open) {
    const T = TUNE, H = this.hard;
    if (this.stuck > 0) this.stuck = Math.max(0, this.stuck - dt);
    if (open) this.air -= dt * (e.sea ? T.coreVent : T.vent) * (e.thin ? T.thinVent : e.can ? T.canVent : 1) * (this.ok(GAS) ? 1 : T.wetVent) * (1 - (1 - T.fireVent) * e.fire);
    else { this.shutT += dt; this.air += dt * this.stale * (H ? T.hardAir : 1) * (T.shut * (e.black ? H ? T.hardStill : T.still : 1) + T.fire * e.fire + (e.can ? T.can : 0) + (e.thin ? T.thin : 0)); }
    // 断电封舱，先逼近红线，再放缓。留给玩家松手通风的时间。
    if (e.sea && !open) this.air += dt * T.coreStale[+H] * (1 - ease(.55, .80, this.air));
    this.air = clamp(this.air); if (this.air >= 1 && !open) { this.shut = false; this.stuck = T.stuck; this.faint++; this.ev = 'burst'; }
  }
  // 哪个舱的设备该坏了：泡得够久，或者冲进来的水够多。没有就是 -1
  get hurt() { for (let k = 0; k < CREW; k++) if (this.wetT[k] > TUNE.hit * (this.hard ? .7 : 1) || this.wash[k] > TUNE.wash) return k; return -1; }
  spare(k, all = true) { this.wetT[k] = all ? -14 : 0; this.wash[k] = all ? -TUNE.wash : 0; this.fell[k] = 0; } // 坏过一次，隔一阵才会再坏
}

// 往后推演：返回少掉多少米（泡坏设备、老周淹着也折成米），以及每个舱多少秒后过门槛线、设备线
export function ahead(sim, e, H = 20, dt = .5) {
  const s = sim.clone(), sill = [], line = [], d0 = s.d; s.still = 0; let bad = 0;
  for (let t = 0; t < H; t += dt) { s.step(dt, e); for (let k = 0; k < NC; k++) { if (sill[k] == null && s.lv[k] >= SILL) sill[k] = t + dt; if (line[k] == null && s.lv[k] >= LINE) line[k] = t + dt; if (s.lv[k] >= LINE) bad += dt * (k === CREW ? 4 : 1.5); } if (!s.power) bad += dt * 1.5; }
  let W = 0; s.lv.forEach((v, k) => W += v * VOL[k]); return { loss: d0 - s.d + (s.air - sim.air) * 40 + bad + W * 26 * s.press, sill, line };
}
