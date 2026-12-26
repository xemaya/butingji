// 声音：动作、工具、助手的声音都继承 ../audio.js，这里加机器自己的。这台要安静：平时只有三只钟在走，偶尔里面的人敲两下
import { A as Base } from '../audio.js';
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {},
  start() { const was = this.on; Base.start.call(this); if (!was && this.on) { this.mk('fan', 'lowpass', 300, 1.4, .5); this.mk('vent', 'bandpass', 900, .6, .12); this.mk('rum', 'lowpass', 85, 3, 1.3); this.mk('ring', 'bandpass', 5200, 26, 1.1); this.mk('hiss', 'highpass', 3400, .6, .13); } },
  tick(k, v = 1) { const f = [2350, 2900, 3500][k], d = this.T(k * .035); this.nz(.010, f, 9, .34 * v, 0, 0, d, this.eng); this.tn(f * .42, .022, .07 * v, 'triangle', 0, d, this.eng); }, // 三只钟，三种高低。停一只就少一声
  stop() { this.tn(900, .25, .12, 'triangle', 240); this.nz(.05, 1400, 5, .3); },
  // 里面的人敲两下门。气越少，敲得越轻、越稀
  knock(n, k) { const every = k > .6 ? 9 : k > .3 ? 14 : 21; if (n % every) return; const v = .22 + .5 * k; for (const t of [0, .26]) { this.tn(92, .16, .7 * v, 'sine', 58, this.T(t)); this.nz(.05, 240, 1.6, .55 * v, 0, 'lowpass', this.T(t)); } },
  bolt(n) { this.tn(96, .22, .8, 'triangle', 46); this.nz(.03, 1500, 2, .6); this.ring([[430 + n * 12, .5, .10], [1180 + n * 20, .34, .06]], 1, this.T(.02)); }, // 一根栓退到底
  shoot() { this.nz(.03, 2600, 2, .8); this.tn(170, .16, .8, 'triangle', 60); this.ring([[760, .6, .16], [2100, .4, .10]], 1, this.T(.01)); }, // 弹回去一根
  crack() { for (const [t, f] of [[0, 6200], [.03, 4800], [.07, 7100], [.16, 5600]]) this.nz(.018, f, 6, .8, 0, 0, this.T(t)); this.ring([[3900, .5, .12], [5300, .4, .08]], 1, this.T(.02)); },
  fan(on) { this.tn(on ? 90 : 170, .5, .22, 'sine', on ? 180 : 70); this.nz(.02, 1800, 4, .5); },
  scope(q, p) { this.tn(64 + 20 * p, .12, .75 * q, 'sine', 40); this.nz(.016, 1900, 7, .4 * q); }, // 听筒里：静的时候一下一下很清楚
  reply(strong) { // 敲门声闷而短，留出高频给玩家回敲的木槌。
    this.tn(strong ? 112 : 147, .13, .55, 'sine', 72);
    this.nz(.032, 370, 1.4, .45, 0, 'lowpass');
  },
  room(s, e, q) { const k = Math.max(0, (q - .3) / .7); this.loop('fan', s.spin * (e.blade ? .9 : .6), 240 + 160 * s.spin); this.loop('vent', s.spin * (e.vent ? .25 : .7)); this.loop('hiss', e.leak ? .8 : 0); this.loop('rum', Math.min(1, k * k * 1.2), 70 + 60 * k); this.loop('ring', q > .62 ? (q - .62) / .38 * .7 : 0, 4600 + 1400 * q); }, // 门震得越凶，低吼越响；快到线了，玻璃开始尖叫
});
