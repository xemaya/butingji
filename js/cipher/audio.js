// 声音：动作、工具、助手的声音都继承 ../audio.js，这里只加机器自己的。三排鼓各有各的音高，哪排停了、慢了，听得出少一个声部
import { A as Base } from '../audio.js';
const ROW = [1980, 1420, 930]; // 红、黄铜、绿：从尖到沉
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {},
  tick(r, v) { if (!this.on || v < .06) return; this.nz(.011, ROW[r] * (.8 + .2 * v), 4, .10 + .16 * v, 0, 0, 0, this.eng); this.tn(ROW[r] * .25, .02, .05 * v, 'triangle', 0, 0, this.eng); }, // 鼓刷扫过触点，咔哒咔哒
  relay() { this.nz(.010, 3100, 3, .6); this.tn(410, .045, .40, 'square', 190); this.nz(.012, 1500, 4, .4, 0, 0, this.T(.05)); },
  cue(r) { this.nz(.025, ROW[r], 4, .29); this.tn(ROW[r] * .45, .06, .15, 'triangle', ROW[r] * .30); },
  caught(r) { this.tn(ROW[r] * .28, .16, .18, 'triangle', ROW[r] * .44); this.nz(.08, 540, .9, .29, 1300); },
  lamp(n) { this.relay(); const f = 392 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12, 14][Math.min(8, n - 1)] / 12); this.tn(f, .55, .16, 'triangle', 0, this.T(.05), 0, 1); }, // 找到一个字母，高一个音
  dead2() { this.relay(); this.tn(196, .5, .22, 'triangle', 138, this.T(.03), 0, 1); },
  halt() { this.tn(150, .10, .6, 'square', 62); this.nz(.22, 1500, 2.2, .5, 320); this.tn(70, .18, .5, 'sine', 38, this.T(.06)); }, // 离合一拉，这排刹住
  roll(v = 1) { this.nz(.35, 260, 1, .5 * v, 1500); this.tn(62, .4, .4 * v, 'sawtooth', 124); }, // 又转起来
  brake() { this.tn(120, .12, .9, 'square', 44); this.nz(.5, 1700, 1.6, .7, 220); this.tn(54, .5, .7, 'sine', 30); }, // 三排一起刹住
  found() { [523, 784].forEach((f, i) => this.tn(f, 1.1, .14, 'sine', 0, this.T(i * .09), 0, 1)); },
});
