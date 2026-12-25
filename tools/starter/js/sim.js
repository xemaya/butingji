// 规则：只算数，不碰画面，这样随时能拿当前局面往后推演
export const START = 1000; // 开场的转速，到 0 就输
export class Sim {
  constructor(hard) { this.v = START; this.rate = 0; this.k = hard ? 1.5 : 1; }
  step(dt, load) { this.rate = -(2 + load) * this.k; this.v = Math.max(0, this.v + this.rate * dt); } // 什么都没坏也慢慢掉；load 是所有故障每秒多掉的
}
