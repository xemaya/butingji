// 第一场 只剩一缸：响着的缸把隔壁的干缸点着；坏缸往两边漫水，淹到谁谁灭；迎风那半边点不着。山脊前九个缸要全响
// 修好那一刻隔壁得有一个响着，不然火点不着，水漫回来，白修一趟
// 后半场反过来用：雨墙压过来，只有背风最里头那个缸还响着，它就是火种。这时候换边，火种也灭
import { V, damp, clamp, lerp, rnd, TAU } from './kit.js';
import { G } from './game.js';
import { P, th } from './engine.js';
import { A } from './engine-audio.js';
import { side } from './engine-sim.js';
import { PU, IW } from './gear.js';
import { Fault } from './chain.js';
import { Wet, Plug, Flood, Valve } from './faults.js';
import { Ep, ALL, half, RAVEN } from './engine-ep.js';

export const RULE = { rate: [-26, -16.5, -14, -11.5, -8.6, -6.8, -4.4, -2.4, -1.2, 8], hard: 1.03, near: [23, 18], far: [38, 29], light: .8, cold: [2.4, 1], rest: [3, 3], back: [85, 150], come: 2.3, wall: [7.3, 8.3], ember: 2.6, ridge: [111, 92] };
// rate 响几个缸时每秒涨跌几米，严苛掉得更快；near、far 几秒漫到隔壁、再隔壁；light 几秒点着；cold 修好了火传不过来，几秒又灌满；rest 雨墙里宽限几秒，等得到雨墙过去就不算白修；back 白修一趟掉多少
// come 雨墙几秒压到；wall 压多久；ember 火种迎着雨墙几秒灭；ridge 几秒到山脊
const on = (k, d) => (k + d + 72) % 9;
const turn = (n, dir) => ({ k: IW, m: 'turn', n, dir, t: [2.6, 4.8, 9], h: dir < 0 ? '逆时针画圈' : '顺时针画圈' });
class Well extends Flood { constructor(k) { super(k); this.label = `${k + 1} 号缸灌水`; this.steps[0].h = '向右下拉，抽水'; } get smoky() { return false; } } // 最底下的缸灌满了水
class Soak extends Fault { // 水泡松了火花塞：吹干，再拧紧
  constructor(k) { super({ k, label: `${k + 1} 号缸进水`, pos: P(k, 0, 3.5, .72), steps: [{ k: PU, m: 'pump', dir: -1, oil: 'air', h: '向左上推，吹干' }, turn(1.5, 1)] }); }
  get c() { return G.e.cyls[this.k]; } fx(e) { e.d += 2; } part() { return this.c.plug; } born() { this.c.wet = this.c.out = 1; G.fx.steam(this.hole(), 5, { a: .3, s1: .8 }); } gone() { this.c.wet = this.c.out = this.c.fly = 0; G.fx.spark(this.hole(), 12, 3, [2, 4, 7]); }
  on(dk) { if (this.st) return; this.c.wet = 1 - this.p * .9; this.c.fly = this.p * .5; for (let i = 0; i < dk * 40; i++) G.fx.steam(this.hole(), 1, { a: .3, s0: .08, s1: .5, life: .4, vx: rnd(-2.4, 2.4), vy: rnd(-1.6, 2.4), vz: 2 }); } left(i) { if (!i) this.c.wet = this.c.fly = 0; }
}
const NEW = { Wet, Plug, Well, Valve, Soak };

export class Ep1 extends Ep {
  id = 1; goal = '九缸接力点火'; fail = '点亮的气缸太少，飞不起来了'; warn = 90; sinking = '快掉下去了！'; good = [500, 310];
  tune = { start: G.hard ? 480 : 515, top: 900, flip: [15, 17], T: [.3, .3], heat: [0, 0], late: 0, low: 0 }; look = { alt: .6 };
  lit = Array(9).fill(true); age = Array(9).fill(0); cold = Array(9).fill(0); ig = Array(9).fill(0); wet = Array(9).fill(0); last = Array(9).fill(''); glow = Array(9).fill(1); rv = Array(9).fill(-1);
  live = false; n = 9; held = 0; wind = 0; ease = 1; come = 0; wall = 0; seed = -1; dying = 0; gone = 0; miss = 0; veil = 0; up = 0; crest = -1.5; self = true; // ease 头一回玩、还没教完键的时候掉得慢些；seed 火种是几号；self 1 号自己点得着

  get h() { return +G.hard; } get left() { return RULE.ridge[this.h] - this.t; } // 离山脊几秒
  works(k) { return this.lit[k]; }
  bad(k) { return G.faults.find(f => !f.done && f.k === k) || null; }
  put(n, k) { const f = new NEW[n](k); this.last[k] = n; this.age[k] = this.cold[k] = this.ig[k] = this.wet[k] = 0; this.lit[k] = false; return G.add(f); }
  drowned(k) { const r = RULE, h = this.h; for (const d of [1, 8]) { if (this.age[on(k, d)] > r.near[h]) return true; if (this.age[on(k, d * 2)] > r.far[h] && !this.bad(on(k, d))) return true; } return false; }
  blown(k) { return this.wall > 0 ? side(k) !== G.sim.lee : !(G.sim.lag > 0) && side(k) === G.sim.side; } // 风正吹着，火传不过去。雨墙里连最上面那个也点不着
  // 火传得过来吗。隔壁响着就行，有风也不要紧，火舌舔着等换边；隔壁没响，要看是不是正一个挨一个往这边点，碰到水、碰到风就断。雨墙里换不了边，有风也算断
  reach(k) { if (this.drowned(k)) return false; const wind = this.blown(k); if (this.near(k)) return !(this.wall > 0 && wind); if (wind) return false; for (const d of [1, 8]) for (let j = on(k, d), i = 0; i < 8; i++, j = on(j, d)) { if (this.lit[j]) return true; if (this.bad(j) || this.drowned(j) || this.blown(j)) break; } return false; }
  get doomed() { return ALL.find(k => this.cold[k] > .02 && !this.lit[k] && !this.bad(k)) ?? -1; }
  // 白修的那一下，停手看清楚：火舌断在哪、水从哪漫回来
  get busy() { return this.live && (!!this.surge || !(this.wall > 0) && this.doomed >= 0); }
  near(k) { return [1, 8].some(d => this.lit[on(k, d)]); } // 隔壁有响着的
  waits(k) { return !this.lit[k] && !this.bad(k) && !this.drowned(k) && this.near(k) && this.blown(k); } // 干的，隔壁有火，就是有风

  step(gd) {
    if (this.stop || G.sim.still > 0) return; const r = RULE, h = this.h; this.idle = G.cur || !G.open_().length ? 0 : this.idle + gd;
    if (!this.live) { this.n = this.lit.filter(x => x).length; return; }
    if (this.up) this.up += gd; else this.t += gd; if (this.come > 0 && (this.come -= gd) <= 0) this.hit(); if (this.wall > 0) this.storm(gd);
    for (const k of ALL) { const f = this.bad(k); if (f) { this.lit[k] = false; this.age[k] += gd; } else if (this.age[k]) { this.age[k] = 0; this.cold[k] = .01; } } // 修好了，水马上退
    for (const k of ALL) {
      if (this.bad(k)) continue; const wet = this.drowned(k);
      if (wet && this.lit[k]) { this.lit[k] = false; A.slip(); G.fx.steam(P(k, 0, 3.2, .8), 8, { a: .4, s1: 1 }); this.yell(`隔壁漏水，淹灭了 ${k + 1} 号缸！`, 'panic', () => !this.lit[k]); }
      if (this.lit[k]) { this.cold[k] = 0; continue; }
      if (!wet && (!k && this.self || this.near(k) && !this.blown(k))) { this.ig[k] += gd; if (this.ig[k] > r.light) this.fire(k); continue; }
      this.ig[k] = 0; if (!(this.cold[k] > 0)) continue; const way = this.reach(k); if (way) this.cold[k] = .01; else { if (this.cold[k] < .02) G.words = []; if ((this.cold[k] += gd) > (this.wall > 0 ? r.rest[h] : r.cold[h])) this.waste(k); }
    }
    const n = this.n = this.lit.filter(x => x).length; G.progress = this.up ? lerp(this.p0, 1, clamp(this.up / 1.6)) : Math.min(1, this.t / r.ridge[h]); this.held = n === 9 ? this.held + gd : 0;
    const hand = G.cur && !G.cur.done, windy = !this.dying && !(this.wall > 0) && !hand && ALL.some(k => this.waits(k)) && !ALL.some(k => this.bad(k) && this.near(k) && !this.blown(k)); // 手上有活、没风这边还有该修的，都不催换边；火种要灭了才催
    G.act = { v: this.dying ? 1 : 0, line: this.dying ? .5 : null, want: false, even: !windy, advice: windy || this.dying ? G.sim.side ? '右边淋雨' : '左边淋雨' : '' };
    this.look.alt = this.up ? 1 : .62 - .3 * G.progress; if (this.left < 20 && !this.near0 && !this.up) { this.near0 = 1; this.yell('山脊快到了！', 'panic', () => this.n < 9, true); A.alarm(); }
    G.failText = n ? this.fail : '火全灭了'; this.gone = n ? 0 : this.gone + gd; if (this.gone > 1.6 && !this.self) { G.lose(); return; } // 火种没了，再也点不着
    if (this.left <= 0 && n < 9 && !this.up) { G.failText = '撞上山脊了'; G.shake = 30; G.lose(); }
  }
  fire(k) { this.lit[k] = true; this.ig[k] = this.cold[k] = this.wet[k] = 0; G.e.cyls[k].beat = 1; const p = P(k, 0, 3, .8); G.fx.spark(p, 14, 3.4); G.fx.pop(p, 1.1, [4, 1.7, .35]); A.bang(k, 1); A.zap(); G.shake = Math.max(G.shake, 3); G.hud.buzz(14); }
  out(k) { if (!this.lit[k]) return; this.lit[k] = false; this.wet[k] = 0; G.fx.smoke(P(k, 0, 3.2, .8), 3, .05, { s1: .9, life: 1 }); A.miss(); }
  // 白修：两边的水漫回来，又灌满，还把隔壁一起淹了
  waste(k) { const m = RULE.back[this.h]; this.miss++; if (G.cur) G.go('all', .4); this.put(this.last[k], k); this.age[k] = RULE.near[this.h] + .1; G.sink(m); G.word(`火没传过来 -${m} 米`, 0); this.yell('旁边没亮，火传不过来！', 'alert', () => !!this.bad(k) && this.age[k] < RULE.near[this.h] + 4); G.fx.steam(P(k, 0, 3.4, .8), 12, { a: .4, s1: 1.2 }); A.clang(.8); G.shake = 12; G.hud.buzz([40, 30, 60]); this.surge = { k, t: 0 }; }
  // 雨墙：吹着的那半边和最上面的全灭，背风这边能留住火种和紧挨着的一缸。三处坏一处挨着火种，两处在雨里
  hit() {
    const R = !G.sim.side, seed = this.seed = R ? 2 : 7; this.wall = RULE.wall[this.h]; this.self = false; G.strike(); A.gust(G.sim.side); const dry = R ? 3 : 6;
    ALL.forEach(k => { if (k !== seed && (k !== dry || G.sim.lag > 0)) this.out(k); });
    (R ? [['Valve', 4], ['Soak', 6], ['Plug', 8]] : [['Valve', 5], ['Soak', 3], ['Plug', 1]]).forEach(([n, k]) => this.put(n, k)); G.hud.buzz([60, 40, 60]);
  }
  storm(gd) {
    this.wall = Math.max(0, this.wall - gd); let d = 0, dry = 0; for (const k of ALL) if (this.lit[k]) { if (this.blown(k) && k) { this.wet[k] += gd; d = Math.max(d, this.wet[k] / RULE.ember); if (this.wet[k] > RULE.ember) this.out(k); } else { this.wet[k] = Math.max(0, this.wet[k] - gd * 2); dry++; } }
    this.dying = !dry && d > 0 ? d : 0; if (this.dying && !this.cry) { this.cry = 1; this.yell('火种要灭了，快挡雨！', 'panic', () => this.dying > 0, true); A.alarm(); } if (!this.dying) this.cry = 0; if (this.wall <= 0) { this.dying = 0; this.wet.fill(0); }
  }
  env(e) { const r = RULE, h = this.h, s = G.sim, n = this.n; e.d = 0; e.fire = [0, 0]; e.m = [1, 1]; e.base = this.stop ? 0 : this.up ? 34 : n === 9 && this.come > 0 ? (h ? 15 : 23) : r.rate[n] * (r.rate[n] < 0 ? h ? r.hard : this.ease : 1); if (this.stop) s.still = Math.max(s.still, .05); }
  event() { }
  gradeFlight(r) {
    // 淹灭后再修同一只缸不能刷高分。速度只取真正飞向山脊的时间。
    r.text = this.miss ? '重新点火 ' + this.miss + ' 次' : '九缸传火';
    if (this.miss) {
      if (r.rank === 'S') r.rank = 'A';
      r.note = '\n先救亮着的缸旁边那一只';
    }
    const v = this.miss ? Math.min(.87, r.v) : r.v;
    r.score = G.score = Math.round(15000 * v + 1000 * clamp(this.left / 65));
  }
  // 几处一起坏时不替玩家定先后；头一处、只剩一处、发了七秒呆，才指一下
  lead(L) { if (L.length < 2) return undefined; if (this.idle < 7 || G.hard) return null; return L.slice().sort((a, b) => this.cost(a) - this.cost(b))[0]; }
  cost(f) { const k = f.k; return (this.near(k) ? 0 : [1, 8].some(d => !this.bad(on(k, d)) && this.near(on(k, d))) ? 10 : 50) + (this.blown(k) ? 3 : 0) + f.steps.length - f.st; }

  *run() {
    const s = G.sim, go = this.first('s1'), yell = (...a) => this.yell(...a), idle = () => !G.cur; G.hush = true; s.breed = false; G.shy = !G.hard; this.ease = .7;
    if (go) { G.hud.call([{ name: '渡鸦', face: RAVEN, text: '停航令下来了！这老飞机不准飞。', mood: 'calm' }, { who: 'partner', text: '村里等着药呢，我得飞！', mood: 'alert' }], () => { }); this.tell('s1'); yield .1; } else { yield .7; yell('村里等着药呢，我得飞！', 'alert'); }
    yield .75; for (const L of [[4, 5], [3, 6], [2, 7], [1, 8]]) { L.forEach(k => this.out(k)); if (L[0] === 3) yell('就剩这点火了！先救它旁边的缸！', 'panic', () => !this.live); yield .71; }
    this.live = true; const a = this.put('Wet', 1), more = () => [this.put('Plug', 3), this.put('Well', 5), this.put('Valve', 7)]; if (G.hard) more(); yield .5; yell('旁边这个缸进水了！', 'panic', () => this.n < 2);
    if (this.first('blow')) { yield* this.hand(a, PU, '选气压枪，点冒水的缸。'); this.tell('blow'); }
    if (!G.hard) { yield () => a.done && this.lit[2] && !G.cur; yield .5; const L = more(); G.shy = go; if (go) this.mate('先修亮缸旁边，火会自己传过去。', 'alert', () => !L.some(f => f.touched)); }
    // 头一次被风挡住：手上没活的时候停下来，只教点一下键
    if (go) { let t = 0; yield d => s.side === 1 || idle() && half(1).every(k => this.lit[k] || (t += d) > 30 && this.bad(k)); if (s.side === 0 && this.near(8)) { yield* this.key('左缸淋雨了，点「护住左侧」。换边会掉高度。',1); yield () => s.side === 1; G.hud.les = null; } G.shy = false; }
    this.ease = .9;
    yield () => this.n === 9 && idle(); yield .7;
    // 九个缸全部复燃时，趁雨墙抵达前爬升。重试依旧先救一个缸，教学不重复。
    // 反转：雨墙。这回不能换边，得护住背风那个火种，先修挨着它的
    this.come = RULE.come; A.thunder(); yell('暴雨来了！得保住一边的火！', 'alert', () => this.come > 0); yield () => this.wall > 0; yield .35;
    (go ? (t, ...a) => this.mate(t, ...a) : yell)('别换边，先修火种旁边的缸！', 'alert', () => this.wall > 0 && !this.dying); const use = () => ALL.some(k => this.bad(k) && this.near(k) && !this.blown(k)); yield () => !(this.wall > 2.5) || !use() && idle() && !this.dying; if (this.wall > 2.5) yell('这边点着了，别让火种淋雨！', 'alert', () => this.wall > 0 && !this.dying); yield () => !(this.wall > 0); if (this.n) yell('雨小了，换边让火传过去！', 'joy', () => ALL.some(k => this.waits(k)));
    yield () => this.held > 1.6; yell('九缸都响了！能翻过去了！', 'joy'); this.up = .01; this.p0 = G.progress; A.gust(0); yield 2.8; G.win(); // 九个缸一起使劲，从山脊上头翻过去
  }

  // ---- 画面：响着的缸窗口长亮，灭的整缸压黑，外面盖一层火舌和水 ----
  draw3(dt) {
    const F = G.flame, s = G.sim, r = RULE, h = this.h, t = G.now; F.show(true); this.wind = damp(this.wind, this.live && (this.wall > 0 || !(s.lag > 0)) ? s.side ? 1 : -1 : 0, 5, dt); this.veil = damp(this.veil, this.wall > 0 ? 1 : this.come > 0 ? .55 * (1 - this.come / r.come) : 0, this.wall > 0 ? 9 : 3, dt); this.look.rain = 1 + 1.6 * this.veil;
    const q = G.progress || 0, z = this.up ? this.up < 1.25 ? -.15 : -1.9 : -1.45 + 1.75 * q ** 1.5; this.crest = damp(this.crest, z, this.up > 1.25 ? 1.5 : 2.6, dt); // 赢了：山脊迎面过来，从底下翻过去
     G.crest.step(this.crest, G.w / G.h);
    if (this.surge && (this.surge.t += dt) > 1.1) this.surge = null;
    for (const k of ALL) {
      const c = G.e.cyls[k], L = this.lit[k], f = this.bad(k), hot = this.wall > 0 && k === this.seed ? 1 - .75 * Math.min(1, this.wet[k] / r.ember) : 1, g = this.glow[k] = damp(this.glow[k], L ? hot : 0, L ? 9 : 5, dt); c.keep = .66 * g; c.dim = 1 - g; c.temp = Math.min(c.temp, .4 + .6 * g);
      const goal = f ? clamp(this.age[k] / r.near[h], 0, 1) + clamp((this.age[k] - r.near[h]) / (r.far[h] - r.near[h])) : this.cold[k] > .3 && !this.lit[k] ? -.42 + .42 * this.cold[k] / (this.wall > 0 ? r.rest[h] : r.cold[h]) : -1; this.rv[k] = goal < this.rv[k] ? Math.max(goal, this.rv[k] - dt * 3.2) : Math.min(goal, Math.max(this.rv[k], -.42) + dt * 2.4);
      F.a[k].set(g, 1 - g, this.rv[k], c.beat || 0);
      const lick = d => { const j = on(k, d); if (!L || this.lit[j]) return [0, 0]; const b = !this.bad(j) && this.blown(j) && this.live, x = this.ig[j] / r.light; return b ? [.44 + .08 * Math.sin(t * 15 + k), 1] : x > 0 ? [.54 + .6 * x, 0] : [.54 + .12 * Math.sin(t * 6 + k), 0]; }, a = lick(1), b = lick(8); F.b[k].set(a[0], a[1], b[0], b[1]);
    }
    F.step(dt, G.near, this.wind * .8);
  }
  draw(p) {
    const g = p.g, all = !G.cur && G.view === 'all'; if (this.veil > .02) this.curtain(g); if (!all || !this.live || G.near > .35) return; if (this.wall > 0) this.ember(g); if (this.surge) this.gap(g, this.surge.k); else if (this.doomed >= 0) this.gap(g, this.doomed); if (G.hard) return;
    // 每个圈里画上要用的工具。先修哪处不替玩家定，所以不出故障牌，免得最前面那张红的把人带偏
    for (const f of G.shown_()) { const s = G.scr(f.a()), k = [].concat(f.need())[0], m = G.hud.img[k]; g.beginPath(); g.arc(s.x, s.y, 16, 0, TAU); g.fillStyle = 'rgba(6,18,26,.62)'; g.fill(); if (m && m.complete && m.naturalWidth) g.drawImage(m, s.x - 15, s.y - 15, 30, 30); }
  }
  // 雨墙：从迎风那边的屏幕边上压到机器中间
  curtain(g) {
    const W = G.w, H = G.h, v = this.veil, d = this.wind, t = G.now, c = G.scr(V(0, 0, 0)).x, x0 = d > 0 ? W : 0, x1 = lerp(x0, c, Math.min(1, v * 1.05)), n = G.near > .5 ? .5 : 1, q = g.createLinearGradient(x0, 0, x1, 0); q.addColorStop(0, `rgba(150,176,184,${.5 * v * n})`); q.addColorStop(.8, `rgba(130,158,168,${.3 * v * n})`); q.addColorStop(1, 'rgba(130,158,168,0)'); g.fillStyle = q; g.fillRect(Math.min(x0, x1), 0, Math.abs(x1 - x0), H);
    g.save(); g.lineCap = 'round'; for (let i = 0; i < 70; i++) { const r = Math.sin(i * 91.7) * .5 + .5, y = ((i * .377 + t * (2.1 + r)) % 1) * (H + 120) - 60, u = i * .61803 % 1, x = lerp(x0, x1, u) - d * (y / H - .5) * 60, l = 26 + 40 * r; g.beginPath(); g.moveTo(x, y); g.lineTo(x + d * l * .42, y - l); g.lineWidth = .8 + 1.5 * r; g.strokeStyle = `rgba(214,232,238,${(.16 + .34 * r) * v * n * (1 - u * .5)})`; g.stroke(); } g.restore();
  }
  // 火种：橙圈一圈圈少下去，就是雨墙还剩多久；迎着雨了，圈发红
  ember(g) {
    const k = this.lit[this.seed] ? this.seed : ALL.find(k => this.lit[k]); if (k == null) return; const s = G.scr(P(k, 0, 3.1, .8)), t = G.now, bad = this.dying > 0, c = bad ? '#ff5038' : '#ffb547', r = 20 + (bad ? Math.sin(t * 22) * 2 : 0); g.save(); g.lineWidth = 6; g.strokeStyle = 'rgba(8,14,16,.8)'; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); g.stroke(); g.lineWidth = 3.4; g.strokeStyle = c; g.beginPath(); g.arc(s.x, s.y, r, -TAU / 4, -TAU / 4 + TAU * (bad ? 1 - this.dying : this.wall / RULE.wall[this.h])); g.stroke();
    g.font = '700 13px "Noto Sans SC",sans-serif'; const out = Math.sign(s.x - G.scr(V(0, 0, 0)).x), x = s.x + out * 44, y = s.y; g.fillStyle = 'rgba(40,18,4,.9)'; g.beginPath(); g.roundRect(x - 21, y - 11, 42, 22, 5); g.fill(); g.strokeStyle = c; g.lineWidth = 1.4; g.stroke(); g.fillStyle = '#ffe2b0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('火种', x, y + .5); g.restore();
  }
  // 修好了可隔壁没响：从最近的火那边拉一条虚线过来，断在水那里，打个叉
  gap(g, k) {
    let best = null; for (const d of [1, 8]) for (let i = 1; i < 9; i++) if (this.lit[on(k, d * i)]) { if (!best || i < best.n) best = { d, n: i }; break; } if (!best) return;
    const r = 4.0, pt = i => { const a = th(k) + (best.d === 1 ? -1 : 1) * i * TAU / 9; return G.scr(V(Math.cos(a) * r, Math.sin(a) * r, .9)); }, stop = j => this.bad(j) || this.drowned(j) || this.blown(j), z = G.h < 330 ? 7 : 9; let x = best.n - 1; while (x > 0 && !stop(on(k, best.d * x))) x--; x = Math.min(x + .5, best.n - .45);
    const line = (a, b, L, w) => { g.beginPath(); for (let i = 0; i <= 14; i++) { const q = pt(lerp(a, b, i / 14)); i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y); } g.lineWidth = w; g.strokeStyle = L; g.stroke(); }; g.save(); g.lineCap = 'round'; g.setLineDash([2, 8]); line(x, 0, 'rgba(8,14,16,.7)', 6); line(x, 0, '#9fb0ae', 3); g.setLineDash([]); line(best.n, x, 'rgba(8,14,16,.8)', 8); line(best.n, x, '#ffa53a', 4.4);
    const c = pt(x); for (const [w, q] of [[8, 'rgba(8,14,16,.9)'], [4, '#ff5a40']]) { g.lineWidth = w; g.strokeStyle = q; g.beginPath(); g.moveTo(c.x - z, c.y - z); g.lineTo(c.x + z, c.y + z); g.moveTo(c.x + z, c.y - z); g.lineTo(c.x - z, c.y + z); g.stroke(); } g.restore();
  }
  // 右上角的点火环：响的橙，灭的灰，坏的蓝，漫到哪蓝边画到哪
  mark(g, M) {
    const C = M / 2, at = k => [C + Math.cos(th(k)) * 31, C - Math.sin(th(k)) * 31], r = RULE, h = this.h; g.lineCap = 'round';
    for (const k of ALL) if (this.bad(k) && this.age[k] > .5) { const v = Math.min(1, this.age[k] / r.near[h]) + Math.max(0, Math.min(1, (this.age[k] - r.near[h]) / (r.far[h] - r.near[h]))), a = -th(k), w = v * TAU / 9; g.beginPath(); g.arc(C, C, 31, a - w, a + w); g.lineWidth = 13; g.strokeStyle = 'rgba(40,140,210,.55)'; g.stroke(); }
    for (const k of ALL) { const [x, y] = at(k), L = this.lit[k], f = this.bad(k), b = G.e.cyls[k].beat || 0; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fillStyle = L ? `rgb(255,${150 + b * 90 | 0},${40 + b * 120 | 0})` : f ? '#1c6fa8' : '#20282a'; g.fill(); g.lineWidth = 1.6; g.strokeStyle = L ? '#fff0c0' : f ? '#bfe8ff' : '#566468'; g.stroke(); g.fillStyle = L ? '#201005' : '#dfe9ea'; g.fillText(k + 1, x, y + .7); }
  }
  start() { super.start(); G.miniMark = g => this.mark(g, 84); G.noCards = !G.hard; }
}
