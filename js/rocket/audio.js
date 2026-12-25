// 火箭发动机的声音，全部实时合成。低沉的轰鸣是心跳：推力掉了它就弱下去，燃烧抖起来它就一顿一顿；关机那一下全没了
import { A as Base } from '../audio.js';
import { rnd, clamp } from '../kit.js';
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {}, slow: 1,
  start() {
    if (this.on) { if (this.x.state === 'suspended') this.x.resume(); return; } Base.start.call(this); if (!this.on) return; const x = this.x;
    this.mk('low', 'lowpass', 95, .9, 1.5); this.mk('mid', 'bandpass', 230, .5, .42); this.mk('hiss', 'highpass', 2300, .6, .22); this.mk('sizzle', 'highpass', 5600, .8, .10, true); this.mk('blow', 'bandpass', 1300, .7, .34); this.mk('gas', 'highpass', 3400, .9, .26); this.mk('cool', 'bandpass', 760, .8, .16);
    // 两台泵：各一根细细的啸声，跟着自己的转速走，差一点点音高，停了哪台听得出来
    this.pu = [1, 1.19].map(k => { const o = x.createOscillator(), o2 = x.createOscillator(), f = x.createBiquadFilter(), g = x.createGain(); o.type = 'sawtooth'; o2.type = 'sine'; f.type = 'bandpass'; f.Q.value = 5; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g); g.connect(this.eng); o.start(); o2.start(); return { o, o2, f, g, k }; });
  },
  mk(k, ...a) { Base.mk.call(this, k, ...a); const l = this.loops[k], p = l.p = this.x.createStereoPanner ? this.x.createStereoPanner() : null; if (p) { l.g.disconnect(); l.g.connect(p); p.connect(this.sfx); } },
  pan(k, v) { const l = this.on && this.loops[k]; if (l && l.p && Math.abs((l.pv || 0) - v) > .03) { l.pv = v; l.p.pan.setTargetAtTime(v, this.x.currentTime, .12); } }, // 声音从坏掉的那一处的方向来
  quiet() { for (const k in this.loops) this.loop(k, 0); this.pumps([0, 0], []); },
  roar(v, rough, lean) { this.loop('low', v * (rough ? .8 + rnd(-.2, .2) : 1), 70 + 45 * v); this.loop('mid', v * (.7 + .5 * lean), 170 + 120 * v + 160 * lean); },
  pumps(s, bad) { if (!this.on || !this.pu) return; const t = this.x.currentTime; this.pu.forEach((p, i) => { const v = clamp(s[i]), f = (150 + 520 * v) * p.k * (bad.includes(i) ? 1 + rnd(-.05, .05) : 1); p.g.gain.setTargetAtTime(v * v * (bad.includes(i) ? .10 : .045), t, .15); p.o.frequency.setTargetAtTime(f, t, .08); p.o2.frequency.setTargetAtTime(f * 2.01, t, .08); p.f.frequency.setTargetAtTime(f * 1.6, t, .1); }); },
  chug() { this.tn(58, .22, .8, 'sine', 30, 0, this.eng); this.nz(.10, 320, 1, .5, 120, 'lowpass', 0, this.eng); }, beep() { this.tn(980, .07, .07, 'square'); },
  valve(on) { this.tn(on ? 180 : 240, .16, .4, 'sine', on ? 90 : 120); this.nz(on ? .5 : .2, on ? 1400 : 900, .8, .35, on ? 500 : 300); }, down() { this.tn(420, 1.3, .16, 'sawtooth', 60); },
  creak(v = .5) { this.nz(.03, rnd(2600, 5200), 7, .18 * v); if (Math.random() < .3) this.tn(rnd(700, 1500), .12, .05 * v, 'triangle', 400, 0, 0, 1); }, crackle() { this.nz(.03, rnd(3000, 6000), 6, .35); }, ice() { this.nz(.25, 7200, 1, .3, 3000, 'highpass'); [2100, 3170, 4400].forEach((f, i) => this.tn(f, .25, .06, 'triangle', f * 1.1, this.T(i * .03), 0, 1)); },
  burst() { this.nz(.08, 2600, .6, .8); this.nz(.6, 900, .6, .5, 200); this.tn(150, .3, .5, 'sine', 50); }, buckle(v = 1) { this.tn(74, .9, .7 * v, 'sine', 24); this.nz(.09, 1500, .7, .7 * v); [311, 466, 740].forEach((f, i) => this.tn(f, 1 - i * .2, .09 * v, 'triangle', f * .9, this.T(.02 * i), 0, 1)); },
  cut() { this.tn(90, 1.6, .8, 'sine', 18); this.nz(1.3, 500, .5, .7, 40, 'lowpass'); }, win() { [0, 5, 7, 12, 16, 19, 24].forEach((n, i) => this.tn(110 * Math.pow(2, n / 12), 4.2, .10, 'triangle', 0, this.T(1.1 + i * .22), 0, 1)); },
});
