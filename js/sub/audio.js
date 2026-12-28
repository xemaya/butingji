import {outputGain} from '../mix.js';
// 深潜器的声音，全部实时合成。主泵是心跳：柱塞到顶响一下，泵停了这个声音就真的没了，配乐也跟着柱塞走
import { A as Base } from '../audio.js';
import { rnd, clamp } from '../kit.js';
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {}, slow: 1,
  start() {
    if (this.on) { if (this.x.state === 'suspended') this.x.resume(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; const x = this.x = new X(); this.on = true; this.loops = {};
    this.out = x.createGain(); this.out.gain.value = this.mute ? 0 : .85; const lp = this.lp = x.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 18000; const c = x.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; c.release.value = .18; this.out.connect(lp); lp.connect(c); const m = x.createGain(); m.gain.value = .82; c.connect(m); m.connect(outputGain(x));
    this.sfx = x.createGain(); this.sfx.connect(this.out); this.eng = x.createGain(); this.eng.gain.value = .9; this.eng.connect(this.out); this.mus = x.createGain(); this.mus.gain.value = .5; this.mus.connect(this.out);
    const n = x.sampleRate * 2, b = this.nb = x.createBuffer(1, n, x.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // 混响：钢球里又短又硬，外面的深海又长又闷，两段叠在一起
    const rv = this.rv = x.createConvolver(), rb = x.createBuffer(2, x.sampleRate * 3, x.sampleRate); for (let k = 0; k < 2; k++) { const q = rb.getChannelData(k); let l = 0; for (let i = 0; i < q.length; i++) { const t = i / x.sampleRate, w = Math.random() * 2 - 1; l += (w - l) * .12; q[i] = w * Math.exp(-t * 7) * .8 + l * Math.exp(-t * 1.5) * 1.7; } } rv.buffer = rb; const rg = x.createGain(); rg.gain.value = .26; rv.connect(rg); rg.connect(this.out);
    this.mk('sea', 'lowpass', 120, .8, .85); this.mk('jet', 'highpass', 1900, .6, .30); this.mk('jetlow', 'bandpass', 420, .7, .42); this.mk('fall', 'bandpass', 820, .5, .42); this.mk('slosh', 'lowpass', 380, 1.1, .4); this.mk('spray', 'highpass', 4600, .7, .28); this.mk('weld', 'bandpass', 2600, .8, .32, true); this.mk('oil', 'bandpass', 700, 2, .4); this.mk('fire', 'lowpass', 460, .6, .5, true); this.mk('fan', 'bandpass', 240, 1.4, .12); this.mk('grind', 'bandpass', 1500, 5, .62, true); this.mk('air', 'highpass', 5200, .4, .16);
    // 推进电机：两根略微走音的锯齿，过低通
    const mo = this.mo = { f: x.createBiquadFilter(), g: x.createGain(), o: [] }; mo.f.type = 'lowpass'; mo.f.frequency.value = 260; mo.g.gain.value = 0; for (const k of [1, 1.503, 2.01]) { const o = x.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 62 * k; o.connect(mo.f); o.start(); o.k = k; mo.o.push(o); } mo.f.connect(mo.g); mo.g.connect(this.eng);
  },
  mk(k, ...a) { Base.mk.call(this, k, ...a); const l = this.loops[k], p = l.p = this.x.createStereoPanner ? this.x.createStereoPanner() : null; if (p) { l.g.disconnect(); l.g.connect(p); p.connect(this.sfx); } },
  pan(k, v) { const l = this.on && this.loops[k]; if (l && l.p && Math.abs((l.pv || 0) - v) > .03) { l.pv = v; l.p.pan.setTargetAtTime(v, this.x.currentTime, .12); } }, // 声音从坏掉的那个舱的方向来
  setMute(m) { this.mute = m; if (this.on) this.out.gain.setTargetAtTime(m ? 0 : .85, this.x.currentTime, .03); },
  quiet() { for (const k in this.loops) this.loop(k, 0); this.motor(0); },
  muffle(on) { if (this.on && this.mf !== on) { this.mf = on; this.lp.frequency.setTargetAtTime(on ? 620 : 18000, this.x.currentTime, .12); } }, // 镜头在水下，声音闷住
  motor(v, rough = 0) { if (!this.on) return; const t = this.x.currentTime, k = .35 + .65 * v; this.mo.g.gain.setTargetAtTime(v * .085, t, .25); this.mo.f.frequency.setTargetAtTime(140 + 260 * v + rough * 900, t, .2); for (const o of this.mo.o) o.frequency.setTargetAtTime(62 * k * o.k * (1 + rough * rnd(-.05, .05)), t, .12); },
  // ---- 主泵：三个柱塞轮流到顶 ----
  thump(i, eff) { if (!this.on) return; if (eff <= .02) { this.nz(.035, 1900 + i * 160, 5, .16, 0, 0, 0, this.eng); return; } const f = 66 - i * 4; this.tn(f, .2, .5 * (.45 + .55 * eff), 'sine', f * .56, 0, this.eng); this.nz(.13, 300, .9, .34 * eff, 110, 'lowpass', 0, this.eng); this.nz(.028, 1300 + i * 150, 3, .10, 0, 0, this.T(.045), this.eng); },
  // ---- 配乐：每四分之一转一步。泵停了就只剩心跳和一根长音 ----
  step(i, inten, dead) {
    if (window.parent!==window) return; // 正式游戏的配乐由主界面统一混音

    if (!this.on) return; const B = 36.71, sc = [0, 3, 5, 7, 10, 12, 14, 15], bar = i >> 4, root = [0, -4, -2, -5][(bar >> 1) & 3], h = n => B * Math.pow(2, (n + root) / 12);
    if (dead) { if (i % 6 === 0) { this.tn(52, .16, .5, 'sine', 34, 0, this.mus); this.tn(48, .2, .34, 'sine', 30, this.T(.24), this.mus); } if (i % 18 === 0) for (const n of [12, 24, 27]) this.tn(h(n), 6, .06, 'triangle', h(n) * .985, 0, this.mus, 1); return; }
    const pat = [0, 9, 4, 9, 0, 9, 9, 3, 0, 9, 4, 9, 6, 9, 3, 9][i & 15]; if (pat < 9) this.tn(h(12 + sc[pat]), .26, .14 + .05 * inten, 'sawtooth', 0, 0, this.mus);
    if (inten > .7 && i % 2) this.nz(.025, 7000, 1, .05 * inten, 0, 'highpass', 0, this.mus); if (inten > 1.3 && i % 4 === 2) this.tn(h(36 + sc[(i * 3) % 8]), .2, .03 * inten, 'square', 0, 0, this.mus, 1); if (inten > 1.7 && i % 8 === 4) this.nz(.18, 1500, .7, .2, 800, 0, 0, this.mus);
    if (i % 32 === 0) for (const n of [24, 31, 36, 39]) this.tn(h(n), 7, .034, 'sawtooth', 0, 0, this.mus, 1); if (i % 32 === 20 && inten < 1.2) this.ping(.5);
  },
  // ---- 深海 ----
  ping(v = 1) { this.tn(1174, 2.2, .10 * v, 'sine', 1168, 0, this.mus, 1); this.tn(1174, 1.4, .035 * v, 'sine', 1168, this.T(.9), this.mus, 1); },
  groan(v = 1) { if (!this.on) return; const x = this.x, t = x.currentTime, d = rnd(1.1, 2.4), o = x.createOscillator(), o2 = x.createOscillator(), f = x.createBiquadFilter(), g = x.createGain(), b = rnd(46, 88); o.type = 'sawtooth'; o2.type = 'square'; f.type = 'bandpass'; f.Q.value = 9; for (const [k, q] of [[o, 1], [o2, 2.76]]) { k.frequency.setValueAtTime(b * q, t); k.frequency.linearRampToValueAtTime(b * q * rnd(.72, 1.25), t + d * .6); k.frequency.linearRampToValueAtTime(b * q * rnd(.8, 1.1), t + d); } f.frequency.setValueAtTime(rnd(240, 420), t); f.frequency.linearRampToValueAtTime(rnd(300, 900), t + d * .5); f.frequency.linearRampToValueAtTime(rnd(160, 360), t + d); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.42 * v, t + d * .3); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(f); o2.connect(f); f.connect(g); g.connect(this.sfx); g.connect(this.rv); o.start(t); o2.start(t); o.stop(t + d); o2.stop(t + d); if (Math.random() < .6) { this.tn(rnd(900, 1900), .25, .07 * v, 'triangle', 400, this.T(d * .4), 0, 1); this.nz(.05, 1800, 4, .25 * v, 0, 0, this.T(d * .4)); } },
  buckle() { this.tn(74, 1.1, .8, 'sine', 24); this.nz(.09, 1500, .7, .9); this.nz(1.5, 420, .6, .7, 60, 'lowpass', this.T(.03)); [311, 466, 740, 1190].forEach((f, i) => this.tn(f, 1.3 - i * .2, .12, 'triangle', f * .9, this.T(.02 * i), 0, 1)); this.groan(1.3); },
  drip(v = .3) { const f = rnd(700, 1500); this.tn(f, .06, .17 * v, 'sine', f * 1.9, 0, 0, 1); }, bubble(v = 1) { const f = rnd(260, 620); this.tn(f, .09, .10 * v, 'sine', f * 1.7, 0, 0, 1); },
  breath(i, v) { this.nz(i ? 1.0 : 1.3, i ? 900 : 620, 1.6, .16 * v, i ? 1500 : 300); }, ice() { this.nz(.25, 7200, 1, .3, 3000, 'highpass'); [2100, 3170, 4400].forEach((f, i) => this.tn(f, .25, .06, 'triangle', f * 1.1, this.T(i * .03), 0, 1)); }, crackle() { this.nz(.03, rnd(3000, 6000), 6, .35); },
  bite() { if (!this.on) return; this.nz(.012, 5200, 1.2, .55, 0, 'highpass'); this.nz(.03, 1500, 2.5, .8, 700, 0, this.T(.012)); this.tn(210, .07, .55, 'square', 92, this.T(.012)); [1240, 2110].forEach((f, i) => this.tn(f, .16, .10 - i * .03, 'triangle', f * .97, this.T(.014), 0, 1)); }, // 工具咬上零件：先一声脆的，再一声沉的
  screw(on) { this.tn(on ? 46 : 92, on ? .7 : .9, .42, 'sawtooth', on ? 104 : 34, 0, this.eng); this.nz(on ? .5 : .35, on ? 320 : 200, .8, .35, on ? 760 : 90, 'lowpass'); }, // 桨转起来、停下来
  taps(v = 1, t0 = 0) { for (let i = 0; i < 3; i++) { const t = this.T(t0 + i * .52); this.tn(210, .22, .55 * v, 'sine', 120, t); this.nz(.05, 900, 3, .55 * v, 0, 0, t); [560, 905, 1430].forEach((f, j) => this.tn(f, .7 - j * .15, .13 * v / (j + 1), 'triangle', f * .985, t, 0, 1)); } }, // 隔着水的三下敲击
  door(shut) { this.tn(shut ? 92 : 120, .35, .8, 'sine', 40); this.nz(.08, 900, 1, .9); [196, 293, 523].forEach((f, i) => this.tn(f, .9, .13, 'triangle', f * .97, 0, 0, 1)); }, lamp(on) { this.nz(.02, 3000, 4, .4); this.tn(on ? 118 : 90, on ? .5 : 1.1, .14, 'sawtooth', on ? 122 : 30); }, blackout() { this.tn(170, 1.6, .4, 'sawtooth', 24); this.nz(.06, 3600, 2, .5); this.nz(1.2, 600, .7, .4, 60); },
  flood() { this.nz(2.6, 500, .6, .8, 160); this.nz(1.4, 2600, .5, .4, 700); }, release() { this.tn(60, .8, .9, 'sine', 26); this.nz(.12, 700, .8, 1); this.nz(2.8, 240, .6, .6, 900); [220, 330, 495].forEach((f, i) => this.tn(f, 1.6, .12, 'triangle', f * .98, this.T(i * .12), 0, 1)); },
  bang(n) { this.tn(96 - n * 7, .9, .8, 'sine', 20); this.nz(.05, 2600, .5, .9); this.nz(1.1, 700, .5, .6, 50, 'lowpass'); [240, 377, 610].forEach((f, i) => this.tn(f * (1 + n * .06), .8, .09, 'triangle', f * .82, this.T(.015 * i), 0, 1)); },
  crush() { this.nz(.06, 4000, .5, 1); this.tn(120, 1.2, 1, 'sine', 18); this.nz(2.4, 1400, .5, 1, 40, 'lowpass'); this.groan(1.5); },
  win() { [0, 5, 7, 12, 16, 19, 24].forEach((n, i) => this.tn(110 * Math.pow(2, n / 12), 4.2, .10, 'triangle', 0, this.T(i * .22), 0, 1)); },
  // ---- 修的时候 ----
  hit(n) { this.nz(.04, 3800, 1.6, .8, 900); this.tn(180 - n * 14, .09, .6, 'sine', 60); for (const t of [.02, .05, .09, .14]) this.nz(.025, rnd(3600, 7200), 5, .34, 0, 0, this.T(t)); [2550, 3780].forEach((f, i) => this.tn(f * rnd(.96, 1.04), .10, .09 / (i + 1), 'triangle', f * .9, 0, 0, 1)); }, // 敲冻脆的绳子：一声脆的，再碎一地
  whoomp() { this.nz(.7, 260, .7, .9, 1500); this.nz(.10, 1800, 1, .5, 400); this.tn(62, .4, .8, 'sine', 110); }, // 电池烧起来，呼的一下
  shot() { this.nz(.9, 900, .6, .5, 3600); this.tn(74, .5, .7, 'sine', 150); [392, 587, 784].forEach((f, i) => this.tn(f, .5, .12, 'triangle', f * 1.01, this.T(.08 + i * .07), 0, 1)); }, // 续命针打进去：油压顶上来，四下静住
  knock(v) { this.tn(120, .10, .55 * v, 'sine', 62); this.nz(.03, 1100, 2, .5 * v); [640, 1010].forEach((f, i) => this.tn(f, .22, .10 * v / (i + 1), 'triangle', f * .97, 0, 0, 1)); }, // 老周推一下抛载，阀芯顶在铜圈上
  ringOut() { [1318, 1976, 2637].forEach((f, i) => this.tn(f, 2.6 - i * .5, .09 / (1 + i * .5), 'sine', f * .999, this.T(i * .05), 0, 1)); }, // 铜圈出来：一声长长的铜音，别的都静下来
  gasp() { this.nz(.7, 700, 1.4, .5, 1900); this.nz(.5, 1300, 1.2, .36, 500, 0, this.T(.62)); this.nz(1.4, 900, .5, .4, 3200, 'highpass'); }, // 憋不住了，猛吸一口，门自己弹开
  phone() { for (let r = 0; r < 2; r++) for (let i = 0; i < 8; i++) this.tn(i % 2 ? 1180 : 940, .05, .10, 'square', 0, this.T(r * 1.0 + i * .055), 0, 1); }, // 来电话，响两声
  voice(sec, m, who) { if (!this.on || who !== 'partner') return Base.voice.call(this, sec, m); const f0 = m === 'panic' ? 176 : m === 'alert' ? 146 : m === 'joy' ? 138 : 118, n = Math.min(9, Math.max(2, Math.round(sec * 3))); this.nz(.05, 1900, 2, .10); for (let i = 0, t = .05; i < n; i++) { const f = f0 * (1 + .15 * Math.sin(i * 2.4) - .12 * i / n), d = .10 + .035 * (i % 3); this.tn(f, d, .17, 'square', f * .88, this.T(t), this.vo); this.tn(f * 2.02, d * .8, .07, 'sawtooth', 0, this.T(t), this.vo); t += d + (i % 4 === 3 ? .09 : .035); } this.nz(.05, 1700, 2, .10, 0, 0, this.T(sec)); }, // 老周在水听器里喊：低，带点哑
});
