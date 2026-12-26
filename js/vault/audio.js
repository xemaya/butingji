// 声音：动作、工具、助手的声音都继承 ../audio.js，这里加机器自己的。这台要安静：平时只有三只钟在走，偶尔里面的人敲两下
import { A as Base } from '../audio.js';
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {},
  start() { const was = this.on; Base.start.call(this); if (!was && this.on) { this.mk('fan', 'lowpass', 300, 1.4, .5); this.mk('vent', 'bandpass', 900, .6, .12); this.mk('rum', 'lowpass', 85, 3, 1.3); this.mk('ring', 'bandpass', 5200, 26, 1.1); this.mk('hiss', 'highpass', 3400, .6, .13); this.mk('burr', 'bandpass', 3100, 20, .5); } },
  tick(k, v = 1) { const f = [2350, 2900, 3500][k], d = this.T(k * .035); this.nz(.010, f, 9, .34 * v, 0, 0, d, this.eng); this.tn(f * .42, .022, .07 * v, 'triangle', 0, d, this.eng); }, // 三只钟，三种高低。停一只就少一声
  stop() { this.tn(900, .25, .12, 'triangle', 240); this.nz(.05, 1400, 5, .3); },
  // 里面的人敲两下门。气越少，敲得越轻、越稀
  knock(n, k) { const every = k > .6 ? 9 : k > .3 ? 14 : 21; if (n % every) return; const v = .22 + .5 * k; for (const t of [0, .26]) { this.tn(92, .16, .7 * v, 'sine', 58, this.T(t)); this.nz(.05, 240, 1.6, .55 * v, 0, 'lowpass', this.T(t)); } },
  bolt(n) { this.tn(96, .22, .8, 'triangle', 46); this.nz(.03, 1500, 2, .6); this.ring([[430 + n * 12, .5, .10], [1180 + n * 20, .34, .06]], 1, this.T(.02)); }, // 一根栓退到底
  shoot() { this.nz(.03, 2600, 2, .8); this.tn(170, .16, .8, 'triangle', 60); this.ring([[760, .6, .16], [2100, .4, .10]], 1, this.T(.01)); }, // 弹回去一根
  // 冲击扳手两档：轻拧是一声一声的咔，冲起来是一串密的哒哒，低得多也响得多。换档那一下另有一声
  ratchet() { this.nz(.014, 3600, 6, .40); this.tn(1500, .018, .08, 'square'); },
  impact(n) { this.nz(.020, 1500 + (n % 3) * 160, 2.4, .85, 600); this.tn(150, .035, .60, 'square', 84); this.nz(.008, 5200, 2, .30); },
  shift(on) { on ? (this.tn(180, .10, .30, 'sawtooth', 520), this.nz(.05, 2600, 1.4, .5)) : (this.tn(420, .10, .16, 'triangle', 170), this.nz(.03, 1200, 3, .25)); },
  crack() { for (const [t, f] of [[0, 6200], [.03, 4800], [.07, 7100], [.16, 5600]]) this.nz(.018, f, 6, .8, 0, 0, this.T(t)); this.ring([[3900, .5, .12], [5300, .4, .08]], 1, this.T(.02)); },
  fan(on) { this.tn(on ? 90 : 170, .5, .22, 'sine', on ? 180 : 70); this.nz(.02, 1800, 4, .5); },
  ice() { for (const [t, f] of [[0, 5200], [.05, 6400], [.12, 7300]]) this.nz(.03, f, 8, .35, 0, 0, this.T(t)); },
  hit(n = 1) { this.nz(.03, 1800, 1.4, .9); this.tn(210 + n * 16, .16, .7, 'triangle', 90); this.ring([[620 + n * 90, .5, .14], [1730 + n * 120, .3, .07]], 1, this.T(.01)); },
  rattle(v) { this.nz(.018, 2500 + 1500 * v, 10, .06 + .5 * v); this.tn(900 + 500 * v, .03, .04 + .12 * v, 'triangle'); }, // 断弹簧在里面磕，越近越响
  strum(v) { this.tn(196 + 60 * v, .16 + .14 * v, .05 + .28 * v, 'triangle', 190); this.nz(.01, 3000, 6, .04 + .16 * v); }, // 绷紧的线
  taut() { this.tn(240, .55, .22, 'sawtooth', 640); this.nz(.5, 2400, 9, .20, 4200); }, twang() { this.tn(520, .35, .20, 'triangle', 380); this.nz(.03, 2800, 4, .4); },
  snap() { this.nz(.03, 4200, 2, .9); this.tn(700, .5, .34, 'triangle', 120); this.ring([[1450, .5, .10]], 1, this.T(.03)); },
  coin() { this.ring([[2637, 2.4, .20], [3951, 1.8, .10], [5274, 1.2, .06]]); }, // 铜圈：叮的一声
  room(s, e, q) { const k = Math.max(0, (q - .3) / .7), f = s.on ? 1 : 0; this.loop('fan', f * .6, 240 + 160 * f); this.loop('vent', f * (e.vent ? .25 : .7)); this.loop('hiss', e.leak ? .8 : 0); this.loop('rum', Math.min(1, k * k * 1.2), 70 + 60 * k); this.loop('burr', e.rattle ? .5 : 0); this.loop('ring', q > .62 ? (q - .62) / .38 * .7 : 0, 4600 + 1400 * q); }, // 门震得越凶，低吼越响；快到线了，玻璃开始尖叫
});
