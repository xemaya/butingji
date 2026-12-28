// 液压、钢梁和落脚。重量全靠低频和金属的余音。
import { A as Base } from '../audio.js';
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {},
  pump(up) { if (!this.on) return; this.tn(up ? 58 : 96, 1.0, .20, 'sawtooth', up ? 104 : 50, 0, this.eng); this.nz(1.05, up ? 520 : 900, 1.4, .22, up ? 1150 : 300, 'bandpass', 0, this.eng); this.nz(.10, 1900, 1, .3, 500); },
  stomp(v = 1) { if (!this.on) return; this.tn(62, .42, .75 * v, 'sine', 27); this.nz(.30, 190, .7, .85 * v, 55, 'lowpass'); this.nz(.09, 1500, 1.2, .34 * v, 420); [311, 467, 702].forEach((f, i) => this.tn(f, .8 - i * .2, .05 * v, 'triangle', f * .985, this.T(.03), 0, 1)); },
  groan(v = 1) { if (!this.on) return; this.tn(148, .75, .10 * v, 'sawtooth', 92, 0, 0, 1); this.tn(221, .6, .07 * v, 'sawtooth', 171, this.T(.12), 0, 1); this.nz(.5, 700, 5, .14 * v, 340); },
  snap() { if (!this.on) return; this.nz(.07, 3200, .8, .9, 700); this.nz(.5, 420, .8, .7, 80, 'lowpass', this.T(.02)); this.tn(88, .3, .5, 'square', 36); },
});
