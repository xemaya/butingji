import {outputGain} from '../mix.js';
// 火箭发动机的声音，全部实时合成。低沉的轰鸣是心跳：推力掉了它就弱下去，燃烧抖起来它就一顿一顿；关机那一下全没了
//   火：胸口那层低音 + 中间的风 + 高处的噼啪，三层一起过一个“闷”滤波器。阀上的冰越厚，听着越像隔了一堵墙
//   泵：两台各一根啸声，跟着自己的转速走，差一点点音高；哪台慢了、停了，听得出来，也听得出在左在右
import { A as Base } from '../audio.js';
import { rnd, clamp, lerp } from '../kit.js';
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {}, slow: 1,
  start() {
    if (this.on) { if (this.x.state === 'suspended') this.x.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; const x = this.x = new X(); this.on = true; this.loops = {}; this.tl = null;
    const ga = v => { const n = x.createGain(); n.gain.value = v; return n; }, fl = (ty, f, q = .7) => { const n = x.createBiquadFilter(); n.type = ty; n.frequency.value = f; n.Q.value = q; return n; }, osc = (ty, f) => { const o = x.createOscillator(); o.type = ty; o.frequency.value = f; o.start(); return o; }, chain = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[n.length - 1]; };
    this.out = ga(this.mute ? 0 : .85); const c = x.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; c.release.value = .18; const l = this.end = x.createDynamicsCompressor(); l.threshold.value = -5; l.knee.value = 2; l.ratio.value = 20; l.attack.value = .001; l.release.value = .08; chain(this.out, c, ga(.72), l, outputGain(x)); // 后一级只管压尖峰，不让它削顶
    this.sfx = ga(1); this.eng = ga(.9); this.mus = ga(.5); for (const g of [this.sfx, this.eng, this.mus]) g.connect(this.out);
    const sr = x.sampleRate, n = sr * 2, b = this.nb = x.createBuffer(1, n, sr), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // 噼啪：稀疏的尖脉冲各带一小段尾巴，火箭喷流特有的那种撕布声
    const cb = x.createBuffer(1, n, sr), q = cb.getChannelData(0); let e = 0; for (let i = 0; i < n; i++) { if (Math.random() < 260 / sr) e = .3 + Math.random() ** 3 * .7; e *= .9965; q[i] = (Math.random() * 2 - 1) * e; } for (let i = 0; i < 2000; i++) q[i] = lerp(q[n - 2000 + i], q[i], i / 2000);
    // 混响：铝壳子里又短又亮，加一条压低的长尾
    const rv = this.rv = x.createConvolver(), rb = x.createBuffer(2, sr * 2.4 | 0, sr); for (let k = 0; k < 2; k++) { const r = rb.getChannelData(k); let l = 0; for (let i = 0; i < r.length; i++) { const t = i / sr, w = Math.random() * 2 - 1; l += (w - l) * .10; r[i] = w * Math.exp(-t * 9) * .9 + l * Math.exp(-t * 2) * 1.2; } } rv.buffer = rb; chain(rv, ga(.24), this.out);
    this.mk('hiss', 'highpass', 2300, .6, .20); this.mk('whis', 'bandpass', 3100, 16, 2.0); this.mk('sizzle', 'highpass', 5600, .8, .10, true); this.mk('weld', 'bandpass', 2600, .8, .34, true); this.mk('blow', 'bandpass', 1300, .7, .34); this.mk('gas', 'highpass', 3400, .9, .26); this.mk('cool', 'bandpass', 760, 1.0, .75); this.mk('frost', 'bandpass', 5200, 3, .10, true); this.mk('slosh', 'lowpass', 420, 1.6, .9); this.mk('quake', 'lowpass', 62, 1.4, 1.5);
    // 火
    const f = this.f = { v: -1, sh: 0 }, src = (B, r) => { const s = x.createBufferSource(); s.buffer = B; s.loop = true; s.playbackRate.value = r; s.start(); return s; }; f.g = ga(0); f.mu = fl('lowpass', 9000, .5); chain(f.g, f.mu, this.eng);
    f.lo = fl('lowpass', 92, 1); chain(src(b, .5), f.lo, ga(1.25), f.g); f.mi = fl('bandpass', 240, .5); chain(src(b, .8), f.mi, f.mg = ga(.46), f.g); f.hi = fl('bandpass', 1500, .45); chain(src(cb, 1), f.hi, f.hg = ga(.34), f.g); f.su = osc('sine', 41); chain(f.su, ga(.26), f.g);
    // 燃烧不稳：一颗慢振荡器直接切轰鸣的音量，一顿一顿；再垫一层跟着切的闷响
    f.am = osc('sine', 9.5); f.ad = ga(0); chain(f.am, f.ad); f.ad.connect(f.g.gain); f.kb = osc('triangle', 54); f.kg = ga(0); f.kd = ga(0); chain(f.kb, f.kg, this.eng); chain(f.am, f.kd).connect(f.kg.gain);
    // 泵：叶片扫过的锯齿、一根纯音，加一缕跟着走的风
    this.pu = [1, 1.19].map(k => { const o = osc('sawtooth', 150), o2 = osc('sine', 300), w = src(b, 1.1), wf = fl('bandpass', 900, 9), B = fl('bandpass', 400, 4), m = fl('lowpass', 9000, .5), g = ga(0), p = x.createStereoPanner ? x.createStereoPanner() : ga(1), wb = osc('sine', 7), wg = ga(0); o.connect(B); chain(o2, ga(.7), B); chain(w, wf, ga(1.5), m); chain(B, m, g, p, this.eng); chain(wb, wg).connect(o.frequency); wg.connect(o2.frequency); return { o, o2, wf, B, m, g, p, wb, wg, k }; });
  },
  mk(k, ...a) { Base.mk.call(this, k, ...a); const l = this.loops[k], p = l.p = this.x.createStereoPanner ? this.x.createStereoPanner() : null; if (p) { l.g.disconnect(); l.g.connect(p); p.connect(this.sfx); } },
  pan(k, v) { const l = this.on && this.loops[k]; if (l && l.p && Math.abs((l.pv || 0) - v) > .03) { l.pv = v; l.p.pan.setTargetAtTime(v, this.x.currentTime, .12); } }, // 声音从坏掉的那一处的方向来
  quiet() { for (const k in this.loops) this.loop(k, 0); this.pumps([0, 0], []); this.roar(0, 0, 0); },
  // v 推力，rough 燃烧抖不抖，lean 喷偏没有，ice 最厚的那块冰（闷），hot 壁温
  roar(v, rough = 0, lean = 0, ice = 0, hot = 0) {
    if (!this.on || !this.f) return; const f = this.f, t = this.x.currentTime, S = (p, a, k = .08) => p.setTargetAtTime(a, t, k), s = this.slow; f.sh += (rough - f.sh) * .1; const a = v * (rough ? .62 : 1);
    S(f.g.gain, a); S(f.ad.gain, a * .55 * f.sh, .1); S(f.am.frequency, (9.5 + rnd(-1.6, 1.6) * f.sh) * s); S(f.kg.gain, .26 * v * f.sh, .1); S(f.kd.gain, .26 * v * f.sh, .1); S(f.kb.frequency, 54 * s);
    S(f.lo.frequency, (66 + 44 * v) * s); S(f.mi.frequency, (170 + 130 * v + 150 * lean) * s); S(f.mg.gain, .66 + .30 * v + .34 * lean); S(f.hg.gain, .05 + .40 * v * v + .12 * hot); S(f.hi.frequency, (900 + 900 * v) * s); S(f.su.frequency, (36 + 9 * v) * s);
    S(f.mu.frequency, clamp(9000 * Math.pow(.045, ice) * (s < 1 ? .25 : 1), 260, 12000), .2);
  },
  // s 两台转速，bad 哪台在晃，ice 各自阀上的冰，pan 各自在左在右
  pumps(s, bad, ice = [0, 0], pan, up = 1) {
    if (!this.on || !this.pu) return; const t = this.x.currentTime; this.pu.forEach((p, i) => {
      const v = clamp(s[i]), B = bad.includes(i), f = (120 + 560 * v * v) * p.k * this.slow, c = ice[i] || 0; p.g.gain.setTargetAtTime(v * v * (B ? .27 : .15) * up * (1 - .35 * c), t, .15); p.o.frequency.setTargetAtTime(f, t, .08); p.o2.frequency.setTargetAtTime(f * 2.01, t, .08); p.B.frequency.setTargetAtTime(f * 1.7, t, .1); p.wf.frequency.setTargetAtTime(f * 3.1, t, .1);
      p.m.frequency.setTargetAtTime(lerp(8000, 420, clamp(c * 1.15)), t, .2); p.wg.gain.setTargetAtTime(B ? f * .085 : 0, t, .1); p.wb.frequency.setTargetAtTime((5 + 8 * v) * this.slow, t, .1); if (pan && p.p.pan) p.p.pan.setTargetAtTime(pan[i], t, .15);
    });
  },
  leak(v, pan = 0) { this.pan('hiss', pan); this.pan('whis', pan); this.loop('hiss', v); this.loop('whis', v * (.6 + .4 * Math.sin((this.wt = (this.wt || 0) + .05) * 1.7)), 2700 + 700 * Math.sin(this.wt) + 260 * Math.sin(this.wt * 3.3)); }, // 断管：一大口气，里面夹一根飘着的哨音
  chug() { this.tn(58, .22, .8, 'sine', 30, 0, this.eng); this.nz(.10, 320, 1, .5, 120, 'lowpass', 0, this.eng); }, beep() { this.tn(980, .07, .07, 'square'); },
  valve(on) { const T = s => this.T(s); this.nz(.014, 1900, 5, .6); this.tn(on ? 200 : 260, .09, .5, 'triangle', on ? 90 : 120, T(.02)); this.nz(on ? .8 : .35, on ? 1500 : 900, .8, .40, on ? 420 : 260, 0, T(.05)); if (on) { this.tn(74, .5, .45, 'sine', 40, T(.06)); this.nz(.5, 5200, .6, .12, 2600, 'highpass', T(.08)); } else this.tn(150, .12, .4, 'sine', 70, T(.10)); }, down() { this.tn(420, 1.3, .16, 'sawtooth', 60); this.nz(1.1, 1400, 4, .3, 200); },
  // 冰：细的是裂纹，粗的是整块在叫；长满的那一下整条管被捂住
  creak(v = .5) { this.nz(.03, rnd(2600, 5200), 7, .22 * v); if (Math.random() < .3) this.tn(rnd(700, 1500), .12, .05 * v, 'triangle', 400, 0, 0, 1); if (Math.random() < .16 * v) { this.tn(rnd(120, 180), .5, .13 * v, 'sawtooth', rnd(70, 100), 0, 0, 1); this.nz(.4, 620, 9, .3 * v, 380); } }, crackle() { this.nz(.03, rnd(3000, 6000), 6, .35); },
  ice() { this.nz(.25, 7200, 1, .3, 3000, 'highpass'); [2100, 3170, 4400].forEach((f, i) => this.tn(f, .25, .06, 'triangle', f * 1.1, this.T(i * .03), 0, 1)); }, choke() { this.nz(.9, 2400, .7, .6, 120, 'lowpass'); this.tn(140, .8, .45, 'sine', 38); for (let i = 0; i < 6; i++) this.nz(.03, 5200 - i * 520, 7, .3, 0, 0, this.T(i * .06)); }, shatter() { for (let i = 0; i < 9; i++) { const a = rnd(0, .35); this.nz(.03, rnd(3000, 7500), 6, rnd(.15, .5), 0, 0, this.T(a)); this.tn(rnd(1900, 5200), rnd(.08, .3), .05, 'triangle', 0, this.T(a), 0, 1); } this.nz(.12, 1500, 1, .6, 500); },
  burst() { this.nz(.08, 2600, .6, .8); this.nz(.9, 1900, .6, .6, 300); this.tn(150, .3, .6, 'sine', 42); this.ring([[830, .5, .12], [1960, .3, .07]], 1, this.T(.02)); }, buckle(v = 1) { this.tn(74, .9, .7 * v, 'sine', 24); this.nz(.09, 1500, .7, .7 * v); [311, 466, 740].forEach((f, i) => this.tn(f, 1 - i * .2, .09 * v, 'triangle', f * .9, this.T(.02 * i), 0, 1)); },
  cut() { this.tn(90, 1.6, .8, 'sine', 18); this.nz(1.3, 500, .5, .7, 40, 'lowpass'); this.tn(520, 2.4, .10, 'sawtooth', 40); for (let i = 0; i < 5; i++) this.ring([[rnd(1500, 3200), .2, .05]], 1, this.T(1.2 + i * rnd(.35, .5))); }, // 关机：轰鸣掉下去，泵慢慢停，烫铁一声一声收缩
  ignite() { this.nz(.05, 3800, .7, .5); this.nz(1.5, 160, .5, 1, 1100, 'lowpass'); this.tn(34, 1.7, .9, 'sine', 62, 0, this.eng); this.tn(70, .5, .7, 'sine', 30, this.T(.55)); this.nz(.35, 500, .6, .9, 160, 'lowpass', this.T(.55)); }, spin(d = 1.6) { this.tn(60, d, .10, 'sawtooth', 620); this.tn(120, d, .07, 'sine', 1500); }, prime() { this.nz(1.2, 400, .9, .35, 1800); this.tn(62, .5, .4, 'sine', 90); },
  hit(k = 1) { const f = 1500 + k * 260; this.nz(.05, 5200, 1.2, .7); this.tn(f, .16, .22, 'triangle', f * .7); this.tn(f * 1.51, .10, .14, 'sine', f * 1.2, this.T(.012)); this.nz(.18, 2600, .8, .35, 900, 'bandpass', this.T(.02)); if (k > 2) this.shatter(); }, // 敲在冻硬的东西上：一下比一下脆
  shatter() { for (let i = 0; i < 9; i++) { const t = this.T(i * .028 + Math.random() * .03), f = 2400 + Math.random() * 3800; this.tn(f, .10 + Math.random() * .12, .10, 'sine', f * .92, t); this.nz(.03, 6400, 2, .22, 0, 'bandpass', t); } }, // 冰碎
  ringOut(low) { (low ? [880, 1318] : [1318, 1976, 2637]).forEach((f, i) => this.tn(f, (low ? 1.2 : 3.2) - i * .4, .10 / (1 + i * .5), 'sine', f * .999, this.T(i * .05), 0, 1)); }, // 铜圈出来：叮的一声，别的都静着
  tick_() { const f = 900 + Math.random() * 2200; this.tn(f, .05, .05 + Math.random() * .05, 'triangle', f * .8, 0, 0, 1); if (Math.random() < .25) this.creak(.25); }, // 火关了：铁皮收缩的轻响，飘着的东西碰到壁上
  hiss(p) { if ((this.hs = (this.hs || 0) - 1) > 0) return; this.hs = 5; this.nz(.16, 1800 + 3200 * p, 1.4, .10 + .34 * p, 2600 + 3600 * p); if (p > .4) this.nz(.10, 240, .7, .3 * p, 120, 'lowpass'); }, // 点火前：燃料进来的嘶声，越来越尖
  phone() { for (const t0 of [0, .62]) for (let i = 0; i < 9; i++) { const t = this.T(t0 + i * .045); this.tn(i % 2 ? 1180 : 940, .05, .16, 'square', 0, t, 0, 1); } },
  shot() { this.nz(.30, 900, .8, .6, 260, 'lowpass'); this.tn(74, .5, .7, 'sine', 150); [392, 587, 784].forEach((f, i) => this.tn(f, .5, .12, 'triangle', f * 1.01, this.T(.08 + i * .07), 0, 1)); },
  voice(sec, m, who) { if (!this.on || who !== 'partner') return Base.voice.call(this, sec, m); const f0 = m === 'panic' ? 176 : m === 'alert' ? 150 : m === 'joy' ? 142 : 124, n = Math.min(9, Math.max(2, Math.round(sec * 3.0))); this.nz(.05, 2400, 2, .10); for (let i = 0, t = .05; i < n; i++) { const f = f0 * (1 + .13 * Math.sin(i * 1.9) - .10 * i / n), d = .10 + .035 * (i % 3); this.tn(f, d, .15, 'square', f * .90, this.T(t), this.vo); this.tn(f * 2, d, .05, 'sawtooth', f * 1.8, this.T(t), this.vo); t += d + .035; } this.nz(.04, 2000, 2, .08, 0, 'bandpass', this.T(sec)); }, // 师傅：低一点、慢一点，隔着无线电
  win() { [0, 5, 7, 12, 16, 19, 24].forEach((n, i) => this.tn(110 * Math.pow(2, n / 12), 4.2, .10, 'triangle', 0, this.T(1.1 + i * .22), 0, 1)); },
});
