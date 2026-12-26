// 规则：天亮、三排、八个字母。只算数，不碰画面，看穿和小图拿它往后推演，node 里也能跑
// 三排转满点亮一盏灯，已经亮的永不倒扣。拉住一排只耽搁那排的时间。
export const N = 8;               // 八个字母都找到就赢了
export const LAP = [6.8, 8.6, 10.4]; // 红、黄铜、绿，一圈几秒。红排快，停一次丢得少；绿排慢，停一次最心疼
export const TUNE = {
  dawn: 256, hard: 180,           // 离天亮几秒
  up: 1.6, down: 7,               // 一排加速、减速的快慢
  back: 20,                       // 主离合拆开以后，往回溜一整圈要几秒
  hardBack: 15,
  half: .5,                       // 半圈仅供机械表与自动试玩判断
  moving: 1, still: 1.22,         // 不停也用正常手速。停稳更容易，转着修能追拍。
  press: .94,                     // 工具压着鼓时的转速
  cut: .025,                      // 打滑一次，手上的活只退一小点
  chase: 2.4,                     // 连着修好，接下来几秒加速追赶
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), E = 1e-6;
export const blank = () => ({ row: [1, 1, 1], shaft: 1 }); // 每帧由没修好的故障填一遍：每排剩几成转速、主轴剩几成

export class Sim {
  constructor(hard) {
    this.hard = !!hard; this.t = hard ? TUNE.hard : TUNE.dawn;
    this.q = [0, 0, 0]; this.v = [1, 1, 1]; this.off = [false, false, false];
    this.rpm = 1; this.hold = false; this.loose = [false, false, false];
    this.lost = 0; this.stops = 0; this.chase = [0, 0, 0]; this.waited = 0;
    this.limit = N;
  }
  clone() {
    const s = Object.assign(Object.create(Sim.prototype), this);
    for (const k of ['q', 'v', 'off', 'loose', 'chase']) s[k] = [...this[k]];
    return s;
  }
  get lamps() { return Math.min(N, Math.floor(Math.min(...this.q) + E)); }
  phi(r) { return clamp(this.q[r] - this.lamps); } // 这一圈转了几成
  full(r) { return this.phi(r) > 1 - 1e-4; }
  halt(r) { if (!this.off[r]) { this.off[r] = true; this.stops++; } }
  jam(r) {
    const w = this.full(r) ? 0 : Math.min(this.phi(r), (this.hard ? 1.2 : .65) / LAP[r]);
    this.q[r] -= w; this.lost += w * LAP[r]; return w;
  }
  free(r) { this.off[r] = false; }
  step(dt, e, clock = true) { // e 见 blank()
    if (clock) this.t = Math.max(0, this.t - dt); this.rpm += (e.shaft - this.rpm) * (1 - Math.exp(-dt * 2.2)); const n = this.lamps, top = Math.min(this.limit, n + 1);
    for (let r = 0; r < 3; r++) {
      const stopped = this.off[r] || this.hold || this.loose[r];
      const to = stopped ? 0 : e.row[r] * this.rpm * (this.chase[r] > 0 ? 1.85 : 1);
      this.v[r] += (to - this.v[r]) * (1 - Math.exp(-dt * (to < this.v[r] ? TUNE.down : TUNE.up)));
      if (this.off[r]) this.waited += dt;
      if (!stopped && this.q[r] < top) this.chase[r] = Math.max(0, this.chase[r] - dt);
      // 主离合拆下时只回溜还没有锁定的一圈，校准好的格子留在原位。
      if (this.loose[r]) this.q[r] = Math.max(n, this.q[r] - dt / (this.hard ? TUNE.hardBack : TUNE.back));
      else if (!stopped) this.q[r] = Math.max(this.q[r], Math.min(top, this.q[r] + this.v[r] / LAP[r] * dt));
    }
    return this.lamps - n;
  }
  eta(e) { // 照现在这样转下去，还要几秒。停着修的那排，按马上修好算
    const n = this.lamps; if (n >= N) return 0; const v = r => Math.max(.02, (this.off[r] ? 1 : e.row[r]) * e.shaft), S = [0, 1, 2]; return Math.max(...S.map(r => (n + 1 - this.q[r]) * LAP[r] / v(r) + (this.off[r] ? 2 : 0))) + (N - n - 1) * Math.max(...S.map(r => LAP[r] / v(r)));
  }
}
// 停好还是不停好。r 是要修的那排，sec 停着修要几秒，slow 不停要几秒，next 是别的坏着的排按次序各在几秒以后修好。
// 往后推到再找到两个字母，返回各自要几秒，小的那个好；wait 是等它转满再停
export function weigh(sim, e, r, sec, slow, next = []) {
  const run = mode => {
    const s = sim.clone(), g = { row: [...e.row], shaft: e.shaft }, n = Math.min(N, s.lamps + 2); s.limit = N; let t = 0, d = mode === 'go' ? slow : sec; if (mode === 'stop') s.halt(r); else if (g.row[r] < 1) g.row[r] *= TUNE.press;
    while (t < 120 && s.lamps < n) { if (mode === 'wait' && !s.off[r] && g.row[r] < 1) { if (s.full(r)) s.halt(r); else d += .2; } if (t >= d) { g.row[r] = 1; s.free(r); } for (const [k, at] of next) if (t >= d + at) g.row[k] = 1; s.step(.2, g, false); t += .2; } return t;
  };
  return { stop: run('stop'), go: run('go'), wait: sim.full(r) || sim.phi(r) < .6 ? 1e3 : run('wait') };
}
