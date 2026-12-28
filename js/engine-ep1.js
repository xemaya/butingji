// 第一场 只剩一缸：油里有水，九只缸从底下往上灭，只剩最顶上一只
// 滑翔时把灭着的缸吹干、拧紧；点爬升，火从亮着的缸一只接一只传给隔壁修好的，隔着一只没修就断在那里
// 半山腰有一道雨帘：在雨里爬升会把水吸进去，灭掉一片，最上头只剩一点火星，几秒里救不起隔壁就全灭
import { V, damp, clamp, lerp, rnd, TAU } from './kit.js';
import { G } from './game.js';
import { P, th } from './engine.js';
import { A } from './engine-audio.js';
import { PU, IW } from './gear.js';
import { Fault } from './chain.js';
import { Wet, Plug, Flood, Valve } from './faults.js';
import { Ep, ALL } from './engine-ep.js';
import { Cut, makeNotice } from './engine-notice.js';

export const RULE = { light: .5, gulp: [1.4, .5], ember: [8, 5, 3], rain: [1000, 1240], pass: 345 };
// light 爬升时火传一只缸要几秒；gulp 雨里爬升，头几秒吸不进水、往后隔几秒灭一只；ember 火星能撑几秒，一回比一回短，雨里还在给油就灭得快
export const ROUTE = { name: '离山口', goal: 'pass', len: 2400, rain: RULE.rain, pts: [[-200, 70], [0, 50], [300, 20], [700, 40], [960, 80], [1120, 140], [1260, 110], [1500, 100], [1800, 150], [2100, 220], [2300, 310], [2400, RULE.pass], [2520, 250], [2700, 170], [3600, 120]] };
const on = (k, d) => (k + d + 72) % 9, far = k => Math.min(k, 9 - k);
const turn = (n, dir) => ({ k: IW, m: 'turn', n, dir, t: [2.6, 4.8, 9], h: dir < 0 ? '逆时针画圈' : '顺时针画圈' });
class Well extends Flood { constructor(k) { super(k); this.label = `${k + 1} 号缸灌水`; this.steps[0].h = '向右下拉，抽水'; } get smoky() { return false; } } // 最底下的缸灌满了水
class Soak extends Fault { // 水泡松了火花塞：吹干，再拧紧
  constructor(k) { super({ k, label: `${k + 1} 号缸进水`, pos: P(k, 0, 3.5, .72), steps: [{ k: PU, m: 'pump', dir: -1, oil: 'air', h: '向左上推，吹干' }, turn(1.5, 1)] }); }
  get c() { return G.e.cyls[this.k]; } fx(e) { e.d += 2; } part() { return this.c.plug; } born() { this.c.wet = this.c.out = 1; G.fx.steam(this.hole(), 5, { a: .3, s1: .8 }); } gone() { this.c.wet = this.c.out = this.c.fly = 0; G.fx.spark(this.hole(), 12, 3, [2, 4, 7]); }
  on(dk) { if (this.st) return; this.c.wet = 1 - this.p * .9; this.c.fly = this.p * .5; for (let i = 0; i < dk * 40; i++) G.fx.steam(this.hole(), 1, { a: .3, s0: .08, s1: .5, life: .4, vx: rnd(-2.4, 2.4), vy: rnd(-1.6, 2.4), vz: 2 }); } left(i) { if (!i) this.c.wet = this.c.fly = 0; }
}
const NEW = { Wet, Plug, Well, Valve, Soak }, SICK = [, 'Soak', 'Plug', 'Soak', 'Well', 'Well', 'Soak', 'Valve', 'Soak'];

export class Ep1 extends Ep {
  id = 1; goal = '亮着 1 缸'; fail = '没翻过山口'; tune = { start: 330, route: ROUTE }; low = '要蹭到树梢了！';
  lit = Array(9).fill(true); dry = Array(9).fill(false); ig = Array(9).fill(0); glow = Array(9).fill(1); water = Array(9).fill(-1); // lit 响着；dry 修好了，等火传过来
  live = false; n = 9; gulp = 0; ember = 0; embers = 0; miss = 0; veil = 0; crest = -1.5; over9 = false;

  works(k) { return this.lit[k]; }
  bad(k) { return G.faults.find(f => !f.done && f.k === k) || null; }
  put(n, k) { this.lit[k] = this.dry[k] = false; this.ig[k] = 0; return G.add(new NEW[n](k)); }
  // 从响着的缸往两边数，挨着修好的都算接得上；再往外头一只坏的，就是眼下最值得修的
  get edge() { const E = new Set(); for (const k of ALL) if (this.lit[k]) for (const d of [1, 8]) { let j = on(k, d), i = 0; while (this.dry[j] && i++ < 9) j = on(j, d); if (this.bad(j)) E.add(j); } return E; }
  get rain() { const x = G.sim.x; return x > RULE.rain[0] && x < RULE.rain[1]; }
  get ready() { return ALL.some(k => this.dry[k] && [1, 8].some(d => this.lit[on(k, d)])); }

  step(gd) {
    const s = G.sim; if (this.stop || s.still > 0) return; this.t += gd; const n = this.n = this.lit.filter(x => x).length;
    // 过了雨墙再判断。安全到能一路滑过山口，才缩短空航。要抢高度或再修，马上恢复正常。
    s.U.haste=n===9 && s.x>RULE.rain[1] && s.heat<.74 && !s.glide(s.left).hit ? 6 : 3;
    G.goal = `亮着 ${n} 缸`; if (!this.live) return;
    for (const k of ALL) if (!this.lit[k] && !this.dry[k] && !this.bad(k)) this.dry[k] = true; const E = this.edge; for (const f of G.faults) if (!f.done && f.k != null) f.quiet = !E.has(f.k) && G.cur !== f; this.idle = G.cur ? 0 : this.idle + gd;
    // 火只在爬升时往隔壁传。火星快灭的时候，隔壁一干就接过去
    const fan = s.up && s.thrust > .35 || this.ember > 0; for (const k of ALL) { if (!this.dry[k]) continue; if (fan && [1, 8].some(d => this.lit[on(k, d)])) { if ((this.ig[k] += gd) > RULE.light) this.fire(k); } else this.ig[k] = 0; }
    if (this.rain && s.up && s.thrust > .3) { this.gulp += gd; if (this.gulp > RULE.gulp[0]) { this.gulp -= RULE.gulp[1]; this.drown(); } } else this.gulp = Math.max(0, this.gulp - gd * 2);
    if (this.ember > 0) { if (n > 1) { this.ember = 0; this.yell('接上了！', 'joy'); } else if ((this.ember -= gd * (this.rain && s.up ? 2.6 : 1)) <= 0) { this.out(0); G.failText = '最后一点火灭了'; G.lose(); return; } }
    if (n === 9 && !this.over9) { this.over9 = true; A.alive(); G.shake = 10; G.flash = .4; this.yell('九缸全响！', 'joy'); } if (n < 9) this.over9 = false;
    this.look.fall = 0; if (s.x >= s.len) { G.progress = 1; G.win(); }
  }
  // 雨里给油是错的，先喊停；别的照平常
  urge(s) { if (this.rain && s.up && this.gulp > .25) return 'down'; const u = super.urge(s); return u === 'up' && (this.rain || this.ember > 0) && s.eta > 1.5 ? null : u; }
  tick(gd, dt) { super.tick(gd, dt); if (this.press === 'down' && this.rain) G.act.advice = '进水了'; }
  open(s) { return super.open(s) && !(s.x > RULE.rain[0] - 200 && s.x < RULE.rain[0] + 60 && s.up) && (s.x < s.len - 420 || s.spare() > 90); }
  fire(k) { this.lit[k] = true; this.dry[k] = false; this.ig[k] = 0; const c = G.e.cyls[k], p = P(k, 0, 3, .8); c.beat = 1; G.fx.spark(p, 14, 3.4); G.fx.pop(p, 1.1, [4, 1.7, .35]); A.bang(k, 1); A.zap(); G.shake = Math.max(G.shake, 4); G.hud.buzz(14); }
  out(k) { if (!this.lit[k]) return; this.lit[k] = false; G.fx.smoke(P(k, 0, 3.2, .8), 3, .05, { s1: .9, life: 1 }); A.miss(); }
  // 吸进一口水：离顶上最远的先灭
  drown() {
    this.miss++; const L = ALL.filter(k => k && this.lit[k]).sort((a, b) => far(b) - far(a) || b - a), k = L[0]; if (k != null) { this.out(k); this.put('Wet', k); G.fx.steam(P(k, 0, 3.2, .8), 9, { a: .4, s1: 1 }); A.slip(); G.shake = 8; G.hud.buzz([30, 20, 40]); if (L.length > 1) { this.yell('雨吸进去了！', 'panic', () => this.rain && G.sim.up, true); return; } }
    if (!this.ember) { this.ember = this.ember0 = RULE.ember[Math.min(2, this.embers++)] * (G.hard ? .8 : 1); if (G.cur && far(G.cur.k ?? 0) !== 1) G.go('all', .4); this.yell('就剩一点火星了！', 'panic', () => this.ember > 0, true); A.alarm(); } }
  event() { const k = ALL.filter(k => k && this.lit[k] && !this.bad(k)).sort((a, b) => far(b) - far(a))[0]; if (k == null) return; this.miss++; this.out(k); this.put('Valve', k); this.yell(`烧过头了，${k + 1} 号缸粘住了！`, 'panic', () => !!this.bad(k)); }
  env(e) { super.env(e); if (this.ember > 0) e.power = .05; if (!this.live) e.hold = true; }
  margin() { return this.n / 9 * .55 + clamp((G.sim.alt - RULE.pass) / 110) * .45; }
  gradeFlight(r) { r.text = `${this.n} 缸翻过山口`; if (this.miss && r.rank === 'S') r.rank = 'A'; r.score = G.score = Math.round(15000 * r.v + 1000 * this.n / 9); }
  // 两边各有一只能修：头几秒不替玩家定，愣住了才指一处。火星要灭时只指挨着它的
  lead(L) { const M = L.filter(f => !f.quiet); if (this.ember > 0) return M.find(f => far(f.k) === 1) || null; if (M.length < 2) return undefined; if (this.idle < 4 || G.hard) return null; return M.slice().sort((a, b) => a.steps.length - b.steps.length || a.k - b.k)[0]; }

  *run() {
    const s = G.sim; if (!this.told.s1) { this.tell('s1'); yield* this.show(new Cut({ make: makeNotice, dur: 5.9, lines: [[0, '', ''], [2.75, '渡鸦', '停航令：这架老飞机不准飞。'], [4.5, '阿岚', '村里断药了，我得飞。']], cues: [[.95, () => { A.clang(.6); }], [1.38, () => A.click(1)], [1.66, () => { A.click(1); A.seat(); }], [2.86, () => A.slip()]] })); }
    yield .9; for (const L of [[4, 5], [3, 6], [2, 7], [1, 8]]) { L.forEach(k => this.out(k)); yield .62; }
    for (let k = 1; k < 9; k++) this.put(SICK[k], k); this.live = true; this.yell('还有一缸亮着。够了。', 'alert', () => this.n < 2); yield .5; const a = this.bad(1);
    if (this.first('blow')) { yield* this.hand(a, PU, '选气压枪，点冒水的缸。'); this.tell('blow'); }
    this.wait = 0; yield () => this.ready && !G.cur || this.n > 1; yield .35; yield* this.key('up', '点「爬升」，火会传过去。', true);
    yield () => s.x > RULE.rain[0] - 210; if (s.x < RULE.rain[0]) this.yell('前头有雨。', 'alert', () => s.x < RULE.rain[0]);
    yield () => s.x > RULE.rain[0] - 50 && !G.cur || s.x > RULE.rain[0] + 60; if (s.x < RULE.rain[1]) yield* this.key('down', '点「滑翔」，雨水就吸不进来。', false);
    yield () => s.x > RULE.rain[1]+28; if (s.x < RULE.rain[1] + 85) this.yell('出雨墙了！', 'calm', () => s.x < RULE.rain[1] + 200);
    yield () => s.x > s.len - 460; this.yell('山口就在前头！', 'alert', () => s.x < s.len); yield () => false;
  }

  // ---- 画面：响着的缸窗口长亮，灭的整缸压黑，修好没点着的透一点蓝，外面盖一层火舌和水 ----
  draw3(dt) {
    const F = G.flame, s = G.sim, t = G.now, x = s.x; F.show(true); this.veil = damp(this.veil, this.rain ? 1 : x < RULE.rain[0] ? .5 * clamp(1 - (RULE.rain[0] - x) / 90) : 0, 3, dt); this.look.rain = (x>RULE.rain[1] ? .04 : .55) + 2 * this.veil; this.look.fall = .6 * this.veil;
    const q = clamp((x - 1450) / 950), z = G.state === 'win' ? -1.9 : -1.45 + 1.35 * q ** 1.4 + .45 * q * clamp((RULE.pass + 30 - s.alt) / 160, -.6, 1); this.crest = damp(this.crest, z, G.state === 'win' ? 1.3 : 2.4, dt); G.crest.step(this.crest, G.w / G.h);
    for (const k of ALL) {
      const c = G.e.cyls[k], L = this.lit[k], f = this.bad(k), dry = this.dry[k], hot = !k && this.ember > 0 ? .28 + .25 * Math.abs(Math.sin(t * 11)) : 1, g = this.glow[k] = damp(this.glow[k], L ? hot * (.74 + .26 * s.thrust) : 0, L ? 9 : 5, dt); c.keep = .66 * g; c.dim = (1 - g) * (dry ? .35 : 1); if (!L) c.temp = Math.min(c.temp, .4);
      this.water[k] = damp(this.water[k], f && f.c !== undefined || f instanceof Wet || f instanceof Well ? .02 : -1, 6, dt); F.a[k].set(g, (1 - g) * (dry ? .3 : 1), this.water[k], c.beat || 0); if (dry && Math.random() < dt * 2.4) G.fx.spark(P(k, 0, 3.5, .8), 3, 1.4, [1.4, 3, 7]);
      const lick = d => { const j = on(k, d); if (!L || !this.dry[j]) return [0, 0]; const v = this.ig[j] / RULE.light; return [v > 0 ? .54 + .6 * v : .36 + .10 * Math.sin(t * 6 + k), v > 0 ? 0 : 1]; }, a = lick(1), b = lick(8); F.b[k].set(a[0], a[1], b[0], b[1]);
    }
    F.step(dt, G.near, 0);
  }
  draw(p) {
    const g = p.g; if (this.veil > .02) this.curtain(g); if (G.cur || G.view !== 'all' || !this.live || G.near > .35) return; if (this.ember > 0) this.spark(g); this.gap(g);
    if (!G.hard) for (const f of G.shown_()) { const s = G.scr(f.a()), k = [].concat(f.need())[0], m = G.hud.img[k]; g.beginPath(); g.arc(s.x, s.y, 16, 0, TAU); g.fillStyle = 'rgba(6,18,26,.62)'; g.fill(); if (m && m.complete && m.naturalWidth) g.drawImage(m, s.x - 15, s.y - 15, 30, 30); } // 圈里画上要用的工具
  }
  // 雨帘：头几滴先打在机鼻前，随后整片竖着压下来
  curtain(g) {
    const W = G.w, H = G.h, v = this.veil, t = G.now, n = G.near > .5 ? .45 : 1; g.fillStyle = `rgba(120,152,166,${.20 * v * n})`; g.fillRect(0, 0, W, H);
    g.save(); g.lineCap = 'round'; for (let i = 0; i < 80 * v; i++) { const r = Math.sin(i * 91.7) * .5 + .5, y = ((i * .377 + t * (2.4 + r)) % 1) * (H + 120) - 60, x = (i * .61803 % 1) * W, l = 30 + 46 * r; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * .10, y - l); g.lineWidth = .8 + 1.6 * r; g.strokeStyle = `rgba(214,232,238,${(.14 + .32 * r) * v * n})`; g.stroke(); } g.restore();
  }
  // 火星：圈一圈圈少下去，就是还能撑多久
  spark(g) { const s = G.scr(P(0, 0, 3.1, .8)), t = G.now, r = 21 + Math.sin(t * 18) * 1.6; g.save(); g.lineWidth = 6; g.strokeStyle = 'rgba(8,14,16,.8)'; g.beginPath(); g.arc(s.x, s.y, r, 0, TAU); g.stroke(); g.lineWidth = 3.6; g.strokeStyle = '#ff6a40'; g.beginPath(); g.arc(s.x, s.y, r, -TAU / 4, -TAU / 4 + TAU * clamp(this.ember / this.ember0)); g.stroke(); g.restore(); }
  // 跳着修的：修好了，火却被中间那只坏的隔着。在断的地方打个叉
  gap(g) {
    if (!G.sim.up) return; const c0 = G.scr(V(0, 0, 0)); for (const k of ALL) { if (!this.dry[k]) continue; for (const d of [1, 8]) { const j = on(k, d); if (!this.bad(j)) continue; let q = on(j, d), i = 0; while (!this.lit[q] && i++ < 3) q = on(q, d); if (!this.lit[q]) continue; const a = th(j), c = G.scr(V(Math.cos(a) * 4.5, Math.sin(a) * 4.5, .9)), z = 7; if (Math.hypot(c.x - c0.x, c.y - c0.y) < 9) continue; g.save(); g.lineCap = 'round'; for (const [w, col] of [[8, 'rgba(8,14,16,.9)'], [4, '#ff5a40']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); g.moveTo(c.x - z, c.y - z); g.lineTo(c.x + z, c.y + z); g.moveTo(c.x + z, c.y - z); g.lineTo(c.x - z, c.y + z); g.stroke(); } g.restore(); } }
  }
  start() { super.start(); G.noCards = !G.hard; }
}
