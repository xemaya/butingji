// 声音：动作、工具、助手的声音都继承 ../audio.js，这里只加机器自己的。三排鼓各有各的音高，哪排停了、慢了，听得出少一个声部
import { A as Base } from '../audio.js';
const ROW = [1980, 1420, 930]; // 红、黄铜、绿：从尖到沉
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {},
  tick(r, v) { if (!this.on || v < .06) return; this.nz(.011, ROW[r] * (.8 + .2 * v), 4, .10 + .14 * v, 0, 0, 0, this.eng); this.tn(ROW[r] * .25, .02, .05 * v, 'triangle', 0, 0, this.eng); }, // 鼓刷扫过触点，咔哒咔哒
  relay() { this.nz(.010, 3100, 3, .6); this.tn(410, .045, .40, 'square', 190); this.nz(.012, 1500, 4, .4, 0, 0, this.T(.05)); },
  lamp(n) { this.relay(); const f = 392 * Math.pow(2, [0, 4, 7, 9, 12, 14][Math.max(0, Math.min(5, n - 1))] / 12); this.tn(f, .6, .16, 'triangle', 0, this.T(.05), 0, 1); }, // 找到一个字母，高一个音
  lost(n) { this.relay(); this.tn(262 - 14 * Math.max(0, 4 - n), .5, .24, 'triangle', 138, this.T(.03), 0, 1); }, // 灭一格
  roll(v = 1) { this.nz(.35, 260, 1, .5 * v, 1500); this.tn(62, .4, .4 * v, 'sawtooth', 124); }, // 又转起来
  brake() { this.tn(120, .12, .9, 'square', 44); this.nz(.5, 1700, 1.6, .7, 220); this.tn(54, .5, .7, 'sine', 30); }, // 三排一起刹住
  mesh(r) { this.tn([150, 120, 96][r], .12, .7, 'square', 48); this.nz(.06, 900, 1.6, .6, 300); this.tn(64, .22, .5, 'sine', 36, this.T(.03)); }, // 一排咬上
  gear(slow) { this.nz(.09, slow ? 900 : 500, 2, .5, slow ? 300 : 1500); this.tn(slow ? 210 : 120, .28, .3, 'sawtooth', slow ? 96 : 230); this.tn(180, .05, .5, 'square', 90); }, // 换档：往下沉、往上提
  jolt() { this.tn(230, .06, .7, 'square', 88); this.nz(.03, 1500, 1.5, .7); this.tn(84, .10, .5, 'sine', 46); }, land() { this.nz(.02, 2100, 3, .28); }, // 凸块顶了工具一下；落回来
  liftBeat(r) { this.tn([412, 365, 288][r], .17, .16, 'triangle', [662, 575, 464][r]); this.nz(.06, 640, 1.15, .22, 1500); },
  squeak(v = 1) { this.tn(1650 + Math.random() * 500, .16, .05 * v, 'sawtooth', 2300); }, // 干磨
  ice() { [3100, 3900, 5200].forEach((f, i) => this.tn(f, .16, .06, 'sine', f * .7, this.T(i * .03), 0, 1)); this.nz(.12, 5200, 3, .3); },
  shot() { this.nz(.5, 500, .8, .5, 2600); this.tn(98, .7, .5, 'sine', 196, 0, 0, 1); this.tn(392, .8, .14, 'triangle', 588, this.T(.08), 0, 1); }, // 续命针
  ringOut() { [1480, 2217, 2960].forEach((f, i) => this.tn(f, 1.6 - i * .3, .10, 'sine', 0, this.T(.02 * i), 0, 1)); }, // 铜圈
  phone() { for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) for (const f of [1180, 1480]) this.tn(f, .05, .12, 'triangle', 0, this.T(k * 1.1 + i * .062), 0, i % 4 === 0); }, // 老式电话铃
  found() { [523, 784].forEach((f, i) => this.tn(f, 1.1, .14, 'sine', 0, this.T(i * .09), 0, 1)); },
});
