// 光环是一道低沉的长音，跟着供电起伏；收紧时线圈往上“嗡”地提起来；快碰壁时噼啪放电
import { A as Base } from '../audio.js';
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {},
  coil(on) { this.nz(.12, on ? 420 : 1300, 2, .34, on ? 1500 : 300); this.tn(on ? 82 : 164, .42, .34, 'triangle', on ? 165 : 74); this.tn(on ? 246 : 330, .30, .09, 'sawtooth', on ? 392 : 180); },
  arc(v = 1) { this.nz(.05, 5200, 1.4, .30 * v, 1800); this.nz(.03, 2600, 3, .24 * v, 0, 0, this.T(.04)); this.tn(1900, .05, .05 * v, 'square', 500); },
  light(i) { this.tn(196 * Math.pow(2, [0, 4, 7, 12, 16][i] / 12), .5, .16, 'triangle', 0, this.T(.04)); this.nz(.05, 3200, 2, .10, 1400, 0, this.T(.04)); },
  dark(i) { this.tn(150 - i * 14, .34, .30, 'square', 48, this.T(i * .22)); this.nz(.10, 900, 1, .30, 160, 0, this.T(i * .22)); },
});
