// 星形发动机自己的几声，其余都用公用的 ../js/audio.js
import { A as Base } from './audio.js';
export const A = Object.assign(Object.create(Base), {
  shot() { this.nz(.30, 900, .8, .6, 260, 'lowpass'); this.tn(74, .5, .7, 'sine', 150); [392, 587, 784].forEach((f, i) => this.tn(f, .5, .12, 'triangle', f * 1.01, this.T(.08 + i * .07), 0, 1)); }, // 续命针打进去
  ringOut() { [1318, 1976, 2637].forEach((f, i) => this.tn(f, 2.6 - i * .5, .09 / (1 + i * .5), 'sine', f * .999, this.T(i * .05), 0, 1)); }, // 铜圈出来：一声长长的铜音
  ice() { [3100, 4300, 5200].forEach((f, i) => this.tn(f, .12, .07, 'triangle', f * .8, this.T(i * .03), 0, 1)); this.nz(.10, 6200, 3, .3); }, // 冻住、灭了
  gust(on) { this.nz(.9, on ? 420 : 1500, .6, .55, on ? 1500 : 420); this.tn(on ? 70 : 58, .7, .30, 'sine', on ? 52 : 74); this.nz(.10, 260, .8, .5, 90, 'lowpass'); }, // 给油：风声往上窜；收油：落下去
  tick(v) { this.tn(420 + 500 * v, .05, .05 + .20 * v, 'triangle'); this.nz(.02, 1800 + 2200 * v, 3, .06 + .30 * v); }, // 推杆弯了，在套管里刮
  knock(v) { this.tn(84, .11, .10 + .7 * v, 'sine', 42); this.nz(.03, 900, 1.6, .08 + .7 * v, 300); }, // 裂纹张一下合一下
  alive() { this.burst(); this.clang(1); for (let i = 0; i < 9; i++) this.nz(.08, 260, .8, .6, 90, 'lowpass', this.T(i * .06), this.eng); },
});
