import {outputGain} from './mix.js';
// 全部声音实时合成。发动机的每一响由曲轴转角触发，少一个缸就真的少一拍；配乐也跟着曲轴走
import { rnd } from './kit.js';
export const A = {
  on: false, mute: false, loops: {}, slow: 1,
  start() {
    if (this.on) { if (this.x.state === 'suspended') this.x.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; const x = this.x = new X(); this.on = true; this.out = x.createGain(); this.out.gain.value = this.mute ? 0 : .8; const c = x.createDynamicsCompressor(); c.threshold.value = -15; c.ratio.value = 5; c.release.value = .16; this.out.connect(c); c.connect(outputGain(x));
    this.sfx = x.createGain(); this.sfx.connect(this.out); this.eng = x.createGain(); this.eng.gain.value = .85; this.eng.connect(this.out); this.mus = x.createGain(); this.mus.gain.value = .5; this.mus.connect(this.out);
    // 助手的小喇叭：两个窄带通叠出“嘴”的感觉
    const vo = this.vo = x.createGain(); vo.gain.value = .9; for (const [f, q, v] of [[720, 3, 1], [1750, 5, .6]]) { const b = x.createBiquadFilter(), g = x.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = v; vo.connect(b); b.connect(g); g.connect(this.out); }
    const n = x.sampleRate * 2, b = this.nb = x.createBuffer(1, n, x.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const rv = this.rv = x.createConvolver(), rb = x.createBuffer(2, x.sampleRate * 1.6, x.sampleRate); for (let k = 0; k < 2; k++) { const q = rb.getChannelData(k); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3); } rv.buffer = rb; const rg = x.createGain(); rg.gain.value = .24; rv.connect(rg); rg.connect(this.out);
    this.mk('wind', 'bandpass', 420, .5, .34); this.mk('spray', 'highpass', 4600, .7, .30); this.mk('weld', 'bandpass', 2600, .8, .34, true); this.mk('oil', 'bandpass', 700, 2, .4); this.mk('leak', 'highpass', 3000, .6, .16); this.mk('fire', 'lowpass', 460, .6, .5, true); this.mk('hum', 'lowpass', 110, 1.2, .7);
  },
  setMute(m) { this.mute = m; if (this.on) this.out.gain.setTargetAtTime(m ? 0 : .8, this.x.currentTime, .03); },
  mk(k, ty, f, q, vol, cr) { const x = this.x, s = x.createBufferSource(); s.buffer = this.nb; s.loop = true; s.playbackRate.value = rnd(.8, 1.2); const fl = x.createBiquadFilter(); fl.type = ty; fl.frequency.value = f; fl.Q.value = q; const g = x.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(this.sfx); s.start(); this.loops[k] = { g, fl, vol, cr, v: 0 }; },
  loop(k, v, f) { if (!this.on) return; const l = this.loops[k]; if (Math.abs(l.v - v) > .02) { l.v = v; l.g.gain.setTargetAtTime(v * l.vol, this.x.currentTime, .06); } if (f) l.fl.frequency.setTargetAtTime(f, this.x.currentTime, .1); if (l.cr && v > .05 && Math.random() < v * .3) this.nz(.012, rnd(2500, 6500), 4, v * .2); },
  bite() { if (!this.on) return; this.nz(.012, 5200, 1.2, .55, 0, 'highpass'); this.nz(.03, 1500, 2.5, .8, 700, 0, this.T(.012)); this.tn(210, .07, .55, 'square', 92, this.T(.012)); [1240, 2110].forEach((f, i) => this.tn(f, .16, .10 - i * .03, 'triangle', f * .97, this.T(.014), 0, 1)); }, // 工具咬住零件：咔
  quiet() { for (const k in this.loops) this.loop(k, 0); },
  nz(d, f, q, v, f2, ty, at, dst) { if (!this.on) return; const x = this.x, t = at || x.currentTime, s = x.createBufferSource(); s.buffer = this.nb; const fl = x.createBiquadFilter(); fl.type = ty || 'bandpass'; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d); fl.Q.value = q; const g = x.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(fl); fl.connect(g); g.connect(dst || this.sfx); s.start(t, Math.random() * 1.5); s.stop(t + d + .02); },
  tn(f, d, v, ty, f2, at, dst, wet) { if (!this.on) return; const x = this.x, t = at || x.currentTime, o = x.createOscillator(), g = x.createGain(); o.type = ty || 'sine'; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(dst || this.sfx); if (wet) g.connect(this.rv); o.start(t); o.stop(t + d + .02); },
  T(s = 0) { return this.on ? this.x.currentTime + s : 0; },
  // ---- 发动机 ----
  bang(k, v) { if (!this.on) return; const s = this.slow, f = (58 + k * 1.7) * s; this.tn(f, .16 / s, .62 * v, 'sine', f * .55, 0, this.eng); this.tn(f * 2.02, .07, .16 * v, 'square', f, 0, this.eng); this.nz(.10 / s, 240 * s, .8, .55 * v, 90, 'lowpass', 0, this.eng); this.nz(.03, 1500 + k * 90, 1.4, .07 * v, 0, 0, 0, this.eng); },
  miss() { this.nz(.12, 170, 1.5, .18, 90, 0, 0, this.eng); this.nz(.05, 2600, 3, .05); },
  // 配乐：每四分之一转一步
  step(i, inten, dead) {
    if (window.parent!==window) return; // 正式游戏的配乐由主界面统一混音
    if (!this.on) return; const B = 36.71, sc = [0, 3, 7, 10, 12, 15], bar = i >> 4, root = [0, 0, -4, -2][(bar >> 1) & 3], h = n => B * Math.pow(2, (n + root) / 12); if (dead) { if (i % 4 === 0) { this.tn(h(12), .5, .30, 'sine', h(10), 0, this.mus, 1); this.tn(h(12), .4, .2, 'sine', h(10), this.T(.2), this.mus); } if (i % 16 === 0) for (const n of [24, 27, 31]) this.tn(h(n), 5, .05, 'triangle', 0, 0, this.mus, 1); return; }
    const pat = [0, 9, 0, 0, 2, 9, 0, 3, 0, 9, 0, 0, 2, 9, 3, 1][i & 15]; if (pat < 9) this.tn(h(12 + sc[pat % 6]), .2, .15 + .06 * inten, 'sawtooth', 0, 0, this.mus); if (inten > .8 && i % 2) this.nz(.03, 8000, 1, .06 * inten, 0, 'highpass', 0, this.mus); if (inten > 1.6) { this.tn(h(36 + sc[(i * 5) % 6]), .14, .035 * inten, 'square', 0, 0, this.mus, 1); if (i % 8 === 4) this.nz(.16, 1700, .7, .2, 900, 0, 0, this.mus); } if (i % 32 === 0) for (const n of [24, 31, 34, 39]) this.tn(h(n), 6, .035, 'sawtooth', 0, 0, this.mus, 1); },
  // ---- 动作 ----
  sel() { this.tn(1100, .05, .12, 'triangle', 1500); this.nz(.03, 3600, 3, .2); }, click(v = 1) { this.nz(.018, 3400, 5, .5 * v); this.tn(1700, .02, .1 * v, 'square'); }, grab() { this.nz(.04, 2200, 4, .4); this.tn(620, .06, .14, 'triangle', 900); },
  clang(v = 1) { [523, 1287, 2210, 3490].forEach((f, i) => this.tn(f, .7 - i * .13, .20 * v / (i + 1), 'triangle', f * .99, 0, 0, 1)); this.nz(.05, 2600, 1, .7 * v); this.tn(120, .12, .5 * v, 'sine', 60); }, clink() { [2720, 4110, 5630].forEach((f, i) => this.tn(f, .5 - i * .1, .07, 'sine', 0, 0, 0, 1)); }, pull() { this.nz(.14, 700, 3, .5, 2400); this.tn(300, .12, .2, 'triangle', 700); }, seat() { this.tn(210, .12, .5, 'sine', 80); this.nz(.05, 1300, 2, .6); this.clink(); },
  zap() { this.nz(.07, 5200, 2, .5); this.tn(2300, .06, .14, 'square', 300); }, slip() { this.nz(.16, 1800, 3, .5, 500); this.tn(320, .16, .2, 'sawtooth', 120); }, wrong() { this.tn(160, .1, .22, 'square'); this.tn(136, .16, .22, 'square', 0, this.T(.11)); },
  thunder() { this.nz(.12, 2600, .4, .9); this.nz(2.6, 260, .5, .95, 45, 'lowpass', this.T(.05)); this.tn(48, 1.6, .5, 'sine', 26, this.T(.06)); }, whoosh() { this.nz(.5, 300, .7, .28, 1600); }, burst() { this.nz(.4, 1900, .6, .8, 260); this.tn(120, .3, .6, 'sine', 42); }, creak() { this.tn(96, .7, .22, 'sawtooth', 148); this.nz(.6, 900, 6, .3, 1500); },
  alarm() { for (let i = 0; i < 3; i++) { this.tn(760, .11, .13, 'square', 0, this.T(i * .2)); this.tn(1014, .11, .08, 'square', 0, this.T(i * .2)); } }, low() { this.tn(520, .16, .12, 'square', 0, 0); }, dead() { this.tn(190, 1.8, .4, 'sawtooth', 22); this.nz(1.4, 700, .7, .5, 60); },
  radio() { this.nz(.03, 2400, 2, .08); },
  // 助手说话：一串短促的音节，音高跟着情绪走。声音轻、最长一秒多，不盖发动机的节拍
  voice(sec, m = 'calm') {
    if (!this.on) return; const [b, st, L] = { calm: [205, .125, [0, 3, 2, 5, 3, 0, 2, -2]], alert: [250, .105, [5, 3, 5, 7, 3, 5, 2, 5]], panic: [330, .082, [7, 10, 7, 12, 8, 12, 7, 10]], joy: [262, .100, [0, 4, 7, 4, 9, 7, 12, 12]] }[m] || [205, .125, [0]], n = Math.min(m === 'panic' ? 11 : 9, Math.max(3, Math.round(sec * 3.4)));
    for (let i = 0, t = .05; i < n; i++) { const f = b * Math.pow(2, L[i % 8] / 12), d = st * (i % 3 === 2 ? 1.05 : .72); this.tn(f, d, .20, 'sawtooth', f * (m === 'joy' ? 1.16 : i === n - 1 ? .8 : 1.05), this.T(t), this.vo); this.tn(f * 2.01, d * .7, .05, 'square', 0, this.T(t), this.vo); t += st * (i % 4 === 3 ? 1.6 : 1); }
  },
  rate(q, c) { if (q >= 2) { const s = [0, 3, 5, 7, 10, 12, 15, 17, 19], b = 392 * Math.pow(2, s[Math.min(8, c)] / 12); this.tn(b, .3, .15, 'triangle', 0, 0, 0, 1); if (q > 2) this.tn(b * 1.5, .32, .09, 'sine', 0, this.T(.05), 0, 1); if (q > 3) this.tn(b * 2, .45, .09, 'sine', 0, this.T(.10), 0, 1); } else { this.tn(q ? 180 : 140, .22, .3, 'sawtooth', q ? 130 : 66); this.nz(.08, 500, 1, .4); } },
  focus() { [523, 784, 1046, 1568].forEach((f, i) => this.tn(f, 1.4, .11, 'sine', 0, this.T(i * .06), 0, 1)); this.nz(1.1, 300, .8, .5, 6000); }, unfocus() { this.nz(.7, 4000, .8, .3, 200); },
  win() { [0, 4, 7, 12, 16, 19].forEach((n, i) => this.tn(146.8 * Math.pow(2, n / 12), 3.2, .11, 'triangle', 0, this.T(i * .13), 0, 1)); }, fail() { this.nz(1.8, 900, .5, .9, 50, 'lowpass'); this.tn(90, 1.8, .6, 'sine', 25); }, stamp() { this.tn(110, .2, .9, 'sine', 46); this.nz(.07, 700, .8, .8); },
  // ================= 手里的工具 =================
  // k 是手势编号，见 js/grip.js 的 ways()：0 画圈（扳手） 1 拖（钳子） 2 描线（焊枪） 3 按住到完（冷却） 4 按到刻度线（油壶） 5 踩点敲（铁锤） 6 烧（热割枪，描线和按住都是它）。换了工具的机器在自己的 audio.js 里盖掉要换的几个
  //   toolPick(k)          从盘里拿起来
  //   toolTouch(k, v, n)   碰到零件。铁锤的 v 是敲得准不准（1 正中，.7 稍偏），n 是第几下
  //   toolTick(k, v)       扳手转过一格、钳子又拉动一截。v 从 0 到 1：扳手是拧得多紧，钳子是拉开多远
  //   toolHold(k, v, o)    焊枪、冷却、油壶、热割枪按住时每帧调一次，v 为 0 就是松开。o.off 焊偏多少 0–1，o.hot 喷到的零件多烫 0–1，o.ok 油有没有滴准，o.p 滴满了多少 0–1
  //   toolDone(k, q, w)    做完。q 是评分 0–4，越高越干净；w 是 'out' 拧下来、'in' 放进孔里
  //   toolMiss(k)          失手
  //   toolRest()           手拿开，持续的声音立刻停
  // 只用到 x、sfx、eng、mus、nb、nz、tn 这几样，继承 A 的对象也能直接用；节点用到时才建
  kit() {
    const x = this.x; if (this.tl && this.tl.x === x) return this.tl; const L = { x, k: -1, v: 0, t: 0, u: 0, d: 0, duck: 1, e: this.eng.gain.value, m: this.mus.gain.value }, bus = L.bus = x.createGain(); bus.connect(this.sfx);
    const noise = r => { const s = x.createBufferSource(); s.buffer = this.nb; s.loop = true; s.playbackRate.value = r; s.start(); return s; }, fl = (ty, f, q) => { const n = x.createBiquadFilter(); n.type = ty; n.frequency.value = f; n.Q.value = q; return n; }, ga = v => { const n = x.createGain(); n.gain.value = v; return n; }, chain = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[n.length - 1]; }, saw = f => { const o = x.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.start(); return o; };
    // 焊枪：交流电弧，噪声被 100 赫兹一明一暗地切着，底下垫一层嗡嗡声
    const am = ga(.5); chain(noise(1), L.wf = fl('bandpass', 3300, .7), am, L.wg = ga(0), bus); chain(saw(100), ga(.5)).connect(am.gain); chain(saw(100), fl('bandpass', 900, .8), L.wb = ga(0), bus);
    // 冷却：高处是气，中间是水汽烫开的嘶声
    chain(noise(1.1), L.cf = fl('highpass', 3600, .5), L.cg = ga(0), bus); chain(noise(.83), L.hf = fl('bandpass', 2300, .55), L.hg = ga(0), bus); return this.tl = L;
  },
  to(p, v, s = .03) { p.setTargetAtTime(v, this.x.currentTime, s); },
  ring(L, v = 1, at = 0, wet = 1) { for (const [f, d, g] of L) this.tn(f, d, g * v, 'sine', f * .996, at, 0, wet); }, // 金属余音：[频率, 多长, 多响]
  duck(on) { const L = this.kit(), v = on ? .58 : 1; if (L.duck === v) return; L.duck = v; this.to(this.eng.gain, L.e * v, .07); this.to(this.mus.gain, L.m * v, .07); }, // 手上有活时发动机让一让，敲锤子要听节拍，不让
  suck() { }, // 活塞走过一格，feel.js 换成咕噜声
  toolPick(k) {
    if (!this.on) return; const T = s => this.T(s); this.nz(.05, 900, 1.2, .16, 2200); // 器械离开盘底
    [() => { this.ring([[1860, .22, .12], [4020, .16, .06]]); this.nz(.012, 3000, 5, .3); },
    () => { this.nz(.014, 2300, 6, .38); this.nz(.014, 1900, 6, .34, 0, 0, T(.075)); this.tn(610, .05, .10, 'triangle', 520, T(.075)); },
    () => { this.nz(.16, 5200, .8, .16, 2600, 'highpass', T(.02)); this.tn(2100, .03, .10, 'square', 0, T(.02)); this.ring([[1180, .16, .07]]); },
    () => { this.ring([[930, .20, .15], [2510, .12, .05]]); this.nz(.09, 4200, .6, .055, 0, 'highpass', T(.05)); },
    () => { this.tn(330, .06, .26, 'triangle', 250); this.tn(410, .07, .24, 'triangle', 290, T(.085)); this.nz(.02, 1500, 4, .2); },
    () => { this.tn(196, .08, .42, 'triangle', 130); this.nz(.03, 620, 2, .42); this.ring([[1420, .12, .05]], 1, T(.02)); },
    () => { this.nz(.03, 3400, 2, .34, 5200); this.nz(.03, 3800, 2, .30, 5600, 0, T(.07)); this.nz(.14, 300, .8, .34, 900, 0, T(.10)); this.tn(96, .09, .22, 'sine', 70, T(.10)); },
    () => { this.nz(.05, 1800, 1.4, .30, 700); this.tn(240, .06, .22, 'triangle', 330, T(.03)); this.nz(.014, 2500, 6, .28, 0, 0, T(.07)); }, // 活塞松一下
    () => { this.tn(880, .05, .12, 'sine', 1320); this.tn(1320, .07, .10, 'sine', 0, T(.06)); this.nz(.012, 3200, 6, .2); },
    () => { this.nz(.05, 700, 2, .45, 1600); this.tn(190, .07, .28, 'triangle', 260); }, // 吸住
    () => { this.tn(1180, .05, .12, 'sine', 1500); this.nz(.010, 3000, 6, .22); },
    () => { this.nz(.12, 900, 1.2, .55, 2600); this.tn(170, .10, .5, 'triangle', 420); this.nz(.016, 2100, 5, .4, 0, 0, T(.10)); if (c) this.ring([[1240, .3, .08], [2480, .2, .04]], g, T(.11)); }, // 到底，“啵”地脱开
    () => { this.tn(988, .09, .22, 'sine'); this.tn(1480, .18, .20, 'sine', 0, T(.09), 0, 1); },
    () => { this.nz(.12, 1400, 1, .6, 300); this.tn(150, .10, .4, 'triangle', 70); }, // 漏气
    () => { this.tn(420, .09, .24, 'triangle', 300); this.tn(300, .12, .22, 'triangle', 210, T(.09)); }][k](); // 打火石擦两下，噗地点着
  },
  toolTouch(k, v = 1, n = 1) {
    if (!this.on) return; const T = s => this.T(s); if (k < 2) this.duck(true);
    [() => { this.nz(.014, 2300, 4, .55); this.tn(300, .05, .32, 'triangle', 220); this.nz(.012, 3700, 6, .45, 0, 0, T(.05)); this.ring([[1510, .09, .12]], 1, T(.05), 0); }, // 套上六角
    () => { this.nz(.018, 1700, 4, .62); this.tn(430, .06, .30, 'square', 250); this.nz(.014, 2600, 7, .42, 0, 0, T(.035)); this.tn(150, .05, .28, 'triangle', 110, T(.035)); }, // 牙口咬住
    () => { for (const [t, g] of [[0, .75], [.035, .45], [.06, .6], [.10, .35]]) this.nz(.022, 3000 + g * 2600, 1.4, g, 1300, 0, T(t)); this.tn(100, .16, .34, 'sawtooth', 118); this.tn(2600, .04, .16, 'square', 500); }, // 起弧，断续几下才稳住
    () => { this.nz(.012, 2700, 6, .4); this.nz(.09, 5200, .5, .42, 3000, 'highpass', T(.01)); }, // 阀门一开
    () => { this.tn(290, .05, .42, 'triangle', 190); this.tn(180, .06, .3, 'triangle', 240, T(.06)); this.nz(.016, 1300, 4, .34); }, // 壶底按下去，弹一下
    () => { const c = v >= .95, b = 640 * [1, 1, 1.06, 1.122][Math.min(3, Math.max(1, n))]; this.nz(.012, c ? 4600 : 2100, .9, c ? .9 : .6); this.tn(c ? 190 : 150, .07, .5, 'triangle', 80); this.ring(c ? [[b, .75, .30], [b * 2.76, .55, .20], [b * 5.4, .30, .11], [b * 8.93, .16, .05]] : [[b * .94, .13, .26], [b * 2.6, .07, .10]], 1, 0, c); }, // 正中：清脆、余音长；稍偏：短、暗
    () => { this.nz(.014, 1500, 5, .42); this.tn(170, .05, .26, 'triangle', 120); this.nz(.18, 320, .7, .62, 1300, 0, T(.02)); this.tn(74, .14, .34, 'sine', 104, T(.02)); }, // 压杆按下，火呼地伸长
    () => { this.nz(.014, 1900, 5, .5); this.tn(210, .05, .3, 'triangle', 150); this.nz(.07, 700, 2, .3, 1500, 0, T(.03)); }, // 枪嘴插进去，活塞松开
    () => { this.tn(1240, .05, .16, 'triangle', 1480); this.nz(.010, 3400, 6, .3); }][k](); // 探针的屏亮起来
  },
  toolTick(k, v = 0) {
    if (!this.on) return; const T = s => this.T(s); v = Math.max(0, Math.min(1, v));
    if (k === 0) { this.nz(.009, 2300 + v * 1500, 5, .42 + v * .16); this.nz(.012, 1300 + v * 900, 3, .34 + v * .22, 0, 0, T(.013)); this.tn(1050 + v * 950, .028, .10 + v * .07, 'triangle', 0, T(.013)); this.tn(125 + v * 45, .045, .10 + v * .40, 'triangle', 80, T(.013)); if (v > .6) this.nz(.06, 520 + v * 420, 11, (v - .6) * 1.7, 700 + v * 700, 0, T(.02)); } // 咔嗒，越紧越沉、越高，最后带出吃力的吱声
    else if (k === 7) { this.nz(.07, 420 + v * 500, 4, .34 + v * .2, 900 + v * 900); this.tn(120 + v * 130, .06, .20, 'sine', 170 + v * 190); } // 咕噜，越拉越高
    else if (k === 1) { this.tn(170 + v * 250, .055, .13 + v * .10, 'sawtooth', 210 + v * 330); this.nz(.045, 700 + v * 1100, 8, .30 + v * .3, 900 + v * 1500); }
  },
  toolHold(k, v, o = {}) {
    if (!this.on || k < 2 || k > 4 && k !== 6) return; const L = this.kit(), t = this.x.currentTime, was = L.v > 0 && L.k === k, T = s => this.T(s);
    if (!(v > 0)) { if (!was) return; this.toolRest(); [() => { this.nz(.05, 4200, 1, .6, 900); this.tn(150, .07, .4, 'triangle', 52); }, () => { this.nz(.20, 4800, .6, .22, 2200, 'highpass'); this.nz(.012, 1900, 6, .4, 0, 0, T(.03)); }, () => { this.drop(.2, .5); }, 0, () => { this.nz(.10, 1500, .8, .42, 260); this.tn(104, .07, .34, 'triangle', 52, T(.02)); this.nz(.012, 1700, 6, .3, 0, 0, T(.06)); }][k - 2](); return; } // 松手：断弧、关阀、最后一滴、火噗地缩回去
    if (!was) { this.toolRest(); this.duck(true); L.k = k; L.t = t; L.u = 0; L.d = t + .05; } const dt = Math.min(.06, t - L.t); L.t = t; L.v = v; if (t < L.u) return; L.u = t + .03; const R = Math.random, step = Math.max(.03, dt);
    if (k === 2) { const e = Math.max(0, Math.min(1, o.off || 0)), gap = R() < e * .5 ? .25 : 1; this.to(L.wg.gain, (.62 - e * .2) * v * gap, .012); this.to(L.wb.gain, (.16 + e * .16) * v * gap, .02); this.to(L.wf.frequency, 3500 - e * 2000, .05); if (R() < step * (9 + e * 30)) this.nz(.012, 2200 + R() * 3600, 3, .22 + e * .5); } // 走得准：匀净的滋滋声；走偏：发粗、断续、炸
    else if (k === 6) { const e = Math.max(0, Math.min(1, o.off || 0)), n = .85 + R() * .15; this.to(L.wg.gain, (1.0 - e * .15) * v * n, .02); this.to(L.wb.gain, (.05 + e * .08) * v, .03); this.to(L.wf.frequency, 1250 - e * 450 + R() * 160, .05); if (R() < step * (4 + e * 14)) this.nz(.016, 1100 + R() * 1500, 3, .16 + e * .3); } // 就是焊枪那一路压低：呼呼的火声，少一点嗡嗡，偶尔崩一颗
    else if (k === 3) { const h = Math.max(0, Math.min(1, o.hot || 0)); this.to(L.cg.gain, .24 * v, .03); this.to(L.hg.gain, h * (.45 + R() * .55) * v * .75, .025); this.to(L.hf.frequency, 1500 + h * 1500, .08); if (R() < step * 26 * h) this.nz(.03, 900 + R() * 2200, 4, .20 + .35 * h); } // 越烫嘶得越凶，凉下来就只剩气声
    else if (t >= L.d) { const p = o.p || 0; L.d = t + (o.ok === false ? .24 : .19 - p * .06); if (o.ok === false) { this.nz(.022, 1100, 2, .28); this.tn(140, .03, .16, 'triangle', 110); } else this.drop(p, 1); } // 滴准：圆润，越滴越满、越高；滴偏：啪地打在铁上
  },
  drop(p = 0, v = 1) { const f = 360 + p * 420; this.tn(f, .075, .50 * v, 'sine', f * 1.9, 0, 0, 1); this.tn(f * .5, .05, .22 * v, 'triangle', f * .4); this.nz(.007, 2600, 3, .16 * v); },
  toolDone(k, q = 3, w) {
    if (!this.on) return; const T = s => this.T(s), c = q >= 3, g = q >= 4 ? 1 : c ? .7 : .25; this.toolRest();
    [() => { if (w === 'out') { for (let i = 0; i < 4; i++) this.nz(.009, 3000 - i * 330, 6, .4 - i * .07, 0, 0, T(i * .045)); this.ring([[2210, .30, .12 * g], [3870, .22, .08 * g]], 1, T(.17)); return; } this.nz(.012, 3300, 5, .6); this.tn(150, .13, .85, 'triangle', 58, T(.03)); this.nz(.03, 1500, 2, .7, 700, 0, T(.03)); if (c) this.ring([[1244, .5, .20], [2978, .34, .10], [5120, .2, .04]], g, T(.035)); else for (const t of [.10, .16]) this.nz(.014, 1200, 5, .34, 0, 0, T(t)); }, // 到劲那一下“咔—咚”；拧得勉强，后面跟两声松响
    () => { if (w === 'in') { this.tn(560, .07, .26, 'triangle', 240); this.nz(.02, 1500, 3, .5); this.tn(170, .08, .5, 'sine', 90, T(.04)); return; } this.tn(210, .085, .55, 'triangle', 980); this.nz(.10, 520, 1.8, .7, 3300); this.nz(.012, 3000, 5, .5, 0, 0, T(.085)); this.ring([[2740, .32, .10], [4310, .24, .06]], g, T(.12)); }, // 拔脱
    () => { this.nz(.06, 4600, 1, .7, 700); this.tn(130, .10, .6, 'triangle', 50); for (const [t, f] of [[.14, 3650], [.25, 3180], [.42, 2820]]) this.ring([[f, .16, .10]], c ? 1 : .35, T(t)); if (!c) this.nz(.12, 900, 3, .3, 400, 0, T(.1)); }, // 断弧，焊缝收缩叮叮几声
    () => { this.nz(.014, 1900, 6, .45); this.nz(.55, 2600, .6, .34, 700); for (const [t, f] of [[.10, 2320], [.27, 1760], [.36, 1980]]) this.ring([[f, .12, .12]], c ? 1 : .4, T(t)); }, // 关阀，热铁降温“叮、叮”
    () => { this.drop(.7, .8); this.tn(190, .16, .5, 'sine', 92, T(.09)); if (c) { this.nz(.5, 340, 3, .16, 900, 0, T(.13)); this.ring([[880, .4, .10], [1320, .4, .07]], g, T(.16)); } }, // 灌满，轴承重新转顺
    () => { this.tn(88, .30, .5, 'sine', 44); this.nz(.05, 520, 1, .32, 200); this.ring([[539, 1.0, .14], [1488, .7, .11], [2910, .4, .05]], c ? g : .3, T(.01)); }, // 敲到底，整个机体跟着响
    () => { this.nz(.11, 1600, .8, .5, 240); this.tn(108, .10, .55, 'triangle', 46); this.nz(.016, 1250, 4, .42, 0, 0, T(.07)); for (const [t, f] of [[.18, 1640], [.34, 1380], [.60, 1210]]) this.ring([[f, .14, .09]], c ? 1 : .35, T(t)); }, // 火缩回去，烧透的铁慢慢收，声音比焊缝低
    () => { this.tn(150, .12, .6, 'sine', 320); this.nz(.10, 620, 3, .5, 1700); this.nz(.012, 1500, 5, .5, 0, 0, T(.11)); this.tn(120, .10, .5, 'triangle', 62, T(.11)); if (c) this.ring([[988, .3, .10], [1480, .22, .06]], g, T(.14)); }, // 活塞到底，咕咚一声
    () => { this.tn(1320, .07, .2, 'triangle'); this.tn(1760, .16, .2, 'triangle', 0, T(.08)); if (c) this.ring([[2640, .3, .07]], g, T(.09)); }][k](); // 找到了，两声往上
  },
  toolMiss(k) {
    if (!this.on) return; const T = s => this.T(s); this.toolRest();
    [() => { for (let i = 0; i < 6; i++) this.nz(.010, 2700 - i * 260, 4, .9 - i * .08, 0, 0, T(i * .022)); this.nz(.13, 1900, 3, .8, 600, 0, T(.03)); this.tn(240, .13, .34, 'sawtooth', 110, T(.03)); }, // 棘爪打滑
    () => { this.nz(.05, 2600, 2, .7, 800); this.tn(520, .09, .3, 'square', 130); this.nz(.02, 900, 3, .5, 0, 0, T(.10)); }, // 牙口崩开
    () => { this.nz(.09, 2000, .8, 1, 300); this.tn(95, .20, .55, 'sawtooth', 38); this.nz(.05, 5200, 2, .4, 0, 0, T(.05)); }, // 炸弧
    () => { this.nz(.14, 3200, 1, .4, 900); this.tn(180, .10, .25, 'triangle', 90); }, () => { this.nz(.05, 900, 2, .45, 400); this.tn(130, .08, .3, 'triangle', 80); },
    () => { this.tn(104, .13, .95, 'triangle', 50); this.nz(.06, 330, .9, .9, 120, 'lowpass'); this.nz(.03, 760, 3, .4); }, // 敲空，发闷，没有余音
    () => { this.nz(.06, 900, .8, 1, 180); this.tn(82, .16, .6, 'sawtooth', 36); this.nz(.10, 420, .8, .4, 160, 0, T(.07)); }, // 回火，噗的一声闷响
    () => { this.nz(.16, 1300, 1, .7, 260); this.tn(160, .12, .35, 'sine', 70); }, // 漏气
    () => { this.tn(420, .09, .24, 'square', 300); this.tn(300, .12, .22, 'square', 220, T(.10)); }][k](); // 不是这儿，两声往下
  },
  toolRest() { const L = this.on && this.tl; if (!L || L.x !== this.x) return; this.duck(false); if (L.v > 0) { L.v = 0; for (const g of [L.wg, L.wb, L.cg, L.hg]) { g.gain.cancelScheduledValues(this.x.currentTime); this.to(g.gain, 0, .012); } } },
};
