// V8 的声音，全部实时合成。八个缸一个一个响，左右两排音高不同，少一个缸就真的缺一拍；后车是一根越来越近的高音
import { A as Base } from '../audio.js';
import { rnd, clamp } from '../kit.js';
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {}, slow: 1,
  start() {
    if (this.on) { if (this.x.state === 'suspended') this.x.resume(); return; } Base.start.call(this); if (!this.on) return; const x = this.x; this.out.gain.value = this.mute ? 0 : .82;
    this.mk('jet', 'highpass', 1900, .6, .30); this.mk('steam', 'highpass', 4200, .5, .30); this.mk('glue', 'bandpass', 900, 3, .30); this.mk('belt', 'bandpass', 1500, 9, .55); this.mk('chain', 'bandpass', 2700, 7, .30, true); this.mk('tyre', 'bandpass', 1050, 5, .22);
    const voice = (F, ty, f0) => { const m = { f: x.createBiquadFilter(), g: x.createGain(), o: [], f0 }; m.f.type = 'lowpass'; m.f.frequency.value = 400; m.g.gain.value = 0; for (const k of F) { const o = x.createOscillator(); o.type = ty; o.frequency.value = f0 * k; o.connect(m.f); o.start(); o.k = k; m.o.push(o); } m.f.connect(m.g); m.g.connect(this.eng); return m; }; this.ro = voice([1, 1.498, 2.005], 'sawtooth', 58); this.rv2 = voice([1, 1.333, 2.01], 'sawtooth', 132);
  },
  setMute(m) { this.mute = m; if (this.on) this.out.gain.setTargetAtTime(m ? 0 : .82, this.x.currentTime, .03); },
  quiet() { for (const k in this.loops) this.loop(k, 0); this.roar(0, .4); this.rival(0, 0); },
  tone(m, v, r, cut) { if (!this.on) return; const t = this.x.currentTime; m.g.gain.setTargetAtTime(v, t, .10); m.f.frequency.setTargetAtTime(cut, t, .10); for (const o of m.o) o.frequency.setTargetAtTime(m.f0 * r * o.k, t, .10); },
  roar(thr, r) { if (this.on) this.tone(this.ro, thr > 0 ? .035 + .075 * thr : 0, .55 + .75 * r, 160 + 620 * thr); }, // 油门声：松油马上闷下去
  rival(v, r) { if (this.on) this.tone(this.rv2, v * .085, .8 + .5 * r, 300 + 1500 * v); },
  // 一个缸响一下：近排低、远排高
  pot(k, v, slow = 1) { if (!this.on) return; const b = k > 3 ? 1 : 0, f = (b ? 82 : 66) * (1 + (k % 4) * .018) * slow; this.tn(f, .10 / slow, .44 * v, 'sine', f * .55, 0, this.eng); this.tn(f * 2.01, .05, .11 * v, 'square', f, 0, this.eng); this.nz(.07 / slow, (b ? 330 : 250) * slow, .8, .40 * v, 90, 'lowpass', 0, this.eng); },
  gap(k) { this.nz(.09, 150, 1.4, .10, 80, 0, 0, this.eng); if (Math.random() < .3) this.nz(.05, 2300, 2, .10, 700, 0, 0, this.eng); }, // 没点着：闷闷一口气
  ping() { this.tn(rnd(1700, 2300), .06, .07, 'triangle', 1500, 0, 0, 1); this.nz(.012, 4200, 5, .16); }, // 敲缸：清脆的叮当
  pedal(on) { this.tn(on ? 150 : 210, .10, .34, 'triangle', on ? 230 : 110); this.nz(.03, 1400, 3, .4); if (!on) for (const t of [.12, .21, .27]) this.nz(.04, 520, 1.2, .5, 160, 'lowpass', this.T(t), this.eng); else this.nz(.35, 300, .8, .4, 1500, 0, 0, this.eng); }, // 松油回火两三声，踩回去吸一口
  boil() { this.nz(2.6, 3000, .5, .5, 900, 'highpass'); this.tn(130, .8, .5, 'sine', 34); this.alarm(); }, pass() { this.nz(1.5, 500, .7, .7, 2600); this.tn(230, 1.6, .22, 'sawtooth', 110); }, alive() { this.burst(); this.clang(1); for (let i = 0; i < 6; i++) this.nz(.08, 260, .8, .6, 90, 'lowpass', this.T(i * .07), this.eng); },
  strobe(n) { this.nz(.02, 5200, 2, .5); this.tn(1240 * [1, 1.122, 1.26][Math.min(2, n - 1)], .3, .16, 'triangle', 0, 0, 0, 1); }, ice() { this.nz(.6, 5200, .8, .4, 1800, 'highpass'); [1900, 2600].forEach((f, i) => this.tn(f, .2, .06, 'triangle', f * .94, this.T(.1 + i * .16), 0, 1)); },
  // 配乐：每四分之一个工作循环走一步，比发动机慢一档
  step(i, inten) {
    if (!this.on) return; const B = 41.2, sc = [0, 3, 5, 7, 10, 12, 15], bar = i >> 4, root = [0, 0, 3, -2][(bar >> 1) & 3], h = n => B * Math.pow(2, (n + root) / 12), pat = [0, 9, 0, 4, 9, 0, 3, 9, 0, 9, 0, 5, 9, 4, 3, 1][i & 15];
    if (pat < 9) this.tn(h(12 + sc[pat % 7]), .15, .14 + .05 * inten, 'sawtooth', 0, 0, this.mus); if (i % 4 === 0) this.tn(58, .10, .28 * Math.min(1, .5 + inten * .4), 'sine', 36, 0, this.mus); if (inten > .7 && i % 2) this.nz(.025, 8200, 1, .05 * inten, 0, 'highpass', 0, this.mus); if (inten > 1.4) this.tn(h(36 + sc[(i * 3) % 7]), .10, .028 * inten, 'square', 0, 0, this.mus, 1); if (i % 32 === 0) for (const n of [24, 31, 34]) this.tn(h(n), 4.5, .032, 'sawtooth', 0, 0, this.mus, 1);
  },
});
