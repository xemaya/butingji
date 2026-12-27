// 擒纵叉左右两次撞击，附带一层木盒回响。滴、答和画面都从同一相位越过落点时触发。
import { A as Base } from '../audio.js';
export const S = Object.assign(Object.create(Base), {
  on: false,
  mute: false,
  loops: {},
  tick(high, drift = 0, echo = false) {
    if (!this.on) return;
    const f = high ? 2650 : 1360;
    this.nz(0.014, f, 2.6, 0.48, 0, 0, 0, this.eng);
    this.tn(f * 0.74, 0.061, 0.16, 'sine', f * 0.65, 0, this.eng);
    this.tn(high ? 218 : 146, 0.084, 0.141, 'triangle', 112, 0, this.eng);
    this.nz(0.013, 3500, 2.5, 0.21, 0, 0, this.T(0.022), this.eng);
    if (drift > 0.73) this.nz(0.06, 700, 1.8, 0.24, 270, 0, this.T(0.035), this.eng);
    if (echo) {
      this.tn(1020, 0.08, 0.2, 'triangle', 890, this.T(0.142), this.eng);
      this.nz(0.026, 2150, 2, 0.25, 0, 0, this.T(0.142), this.eng);
    }
  },
  helm(on) {
    this.nz(0.043, 860, 3, 0.28, on ? 1480 : 397);
    this.tn(on ? 115 : 176, 0.16, 0.17, 'triangle', on ? 182 : 92);
  },
  rocks() {
    this.nz(1.1, 265, 1.4, 0.74, 680, 'lowpass');
    this.tn(64, 0.78, 0.37, 'sine', 43);
    this.nz(0.48, 2050, 1, 0.24, 170, 0, this.T(0.22));
  },
  salute(i) {
    // 三条船用不同的汽笛回声回应，不依赖对白。
    const f=[178,127,149][i];
    this.nz(.93,642,1.1,.113,225);
    this.tn(f,.79,.135,'sawtooth',f*.987);
    this.tn(2.018*f,1.06,.103,'sine',2*f);
    this.tn(.99*f,1.48,.056,'triangle',.976*f,this.T(.125));
  },
  clearWater() {
    this.nz(1.13, 820, 0.87, 0.36, 210);
    this.ring(
      [
        [728, 0.94, 0.13],
        [1690, 0.57, 0.075],
        [4812, 0.29, 0.044],
      ],
      1,
      this.T(0.18)
    );
  },
  strike(grade) {
    const v = grade === 4 ? 1 : 0.7;
    this.nz(0.011, 3760, 2, 0.46);
    this.tn(209, 0.073, 0.31, 'sine', 94);
    this.ring(
      v > 0.9
        ? [
            [1240, 0.22, 0.22],
            [3380, 0.14, 0.071],
          ]
        : [[981, 0.124, 0.18]],
      1,
      0,
      v > 0.9
    );
  },
});
