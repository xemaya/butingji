// V8 的声音，全部实时合成。突突声按真的点火顺序拼出来，左右两排间隔不匀；少一个缸就真的缺一下，停一排就只剩一边；后车是一根越来越近的高音
import { A as Base } from '../audio.js';
import { rnd, clamp } from '../kit.js';
import L from './layout.js';
const ORD = L.order, SR = 44100, F0 = 20, NC = 14; // 点火顺序；循环按每秒 20 个工作循环录，一段 14 个循环
// 一段突突声：八个缸按顺序各响一下。十字曲轴的 V8，同一排的四下间隔是不匀的，近排在左、远排在右，就有那种一轻一重的味道。
// dead 里的缸不响，换成一声闷气。even 给后车用：间隔匀、音高，是另一种发动机
export function burble(dead = 0, even = false) {
  const n = Math.round(SR / F0), N = n * NC, A = new Float32Array(N), R = new Float32Array(N); let s = 7 + dead * 31 + (even ? 999 : 0); const rn = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let c = 0; c < NC; c++) for (let j = 0; j < 8; j++) {
    const k = ORD[j], far = k > 3, off = dead >> k & 1, t0 = Math.round((c + j / 8) * n + (rn() - .5) * n * .006), pipe = even ? 1.5 : [1, .93, 1.05, .97, 1.13, 1.20, 1.09, 1.17][k], v = (even ? .8 : (far ? .82 : 1) * [1, .86, .95, .80, .94, 1, .84, .92][k]) * (.88 + rn() * .24) * (off ? .16 : 1), D = Math.round(n * (even ? .34 : .62)), l = far ? .34 : 1, r = far ? 1 : .34; let lp = 0;
    const w1 = 6.2832 * 98 * pipe / SR, w2 = 6.2832 * 212 * pipe / SR, w3 = 6.2832 * 455 * pipe / SR, w4 = 6.2832 * 930 * pipe / SR; for (let i = 0; i < D; i++) { const t = i / SR, a = Math.min(1, i / 16); lp += ((rn() * 2 - 1) - lp) * (off ? .06 : .55); let q = off ? lp * Math.exp(-t * 60) * 2.2 : Math.exp(-t * 62) * Math.sin(w1 * i) * .80 + Math.exp(-t * 95) * Math.sin(w2 * i + .4) * .70 + Math.exp(-t * 130) * Math.sin(w3 * i) * .72 + Math.exp(-t * 200) * Math.sin(w4 * i) * .50 + lp * Math.exp(-t * 120) * 1.0; q *= a * v * (1 - i / D); const x = (t0 + i + N) % N; A[x] += q * l; R[x] += q * r; }
  }
  let m = 0, a = 0, b = 0; for (let i = 0; i < N; i++) { a += A[i]; b += R[i]; } a /= N; b /= N; for (let i = 0; i < N; i++) { A[i] = Math.tanh((A[i] - a) * 1.25); R[i] = Math.tanh((R[i] - b) * 1.25); m = Math.max(m, Math.abs(A[i]), Math.abs(R[i])); } m = .92 / Math.max(m, .55); for (let i = 0; i < N; i++) { A[i] *= m; R[i] *= m; } return [A, R]; // 少了缸不把音量补回来，听得出弱了
}
export const S = Object.assign(Object.create(Base), {
  on: false, mute: false, loops: {}, slow: 1, mask: 0, bufs: {},
  start() {
    if (this.on) { if (this.x.state === 'suspended') this.x.resume(); return; } Base.start.call(this); if (!this.on) return; const x = this.x; this.out.gain.value = this.mute ? 0 : .82; this.wire();
  },
  wire() { // 一直开着的几路声音，平时音量是零
    const x = this.x; this.mk('jet', 'highpass', 1900, .6, .30); this.mk('steam', 'highpass', 4200, .5, .30); this.mk('tyre', 'bandpass', 1050, 5, .22);
    const path = q => { const f = x.createBiquadFilter(), g = x.createGain(); f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = q; g.gain.value = 0; f.connect(g); g.connect(this.eng); return { f, g }; }; this.ex = path(1.1); this.rv2 = path(.8); this.play(this.rv2, burble(0, true), 'even');
    const b = this.sq = { g: x.createGain(), f: x.createBiquadFilter(), o: [], lfo: x.createOscillator(), d: x.createGain(), v: 0 }; b.g.gain.value = 0; b.f.type = 'bandpass'; b.f.frequency.value = 2300; b.f.Q.value = 3.2; for (const [k, v] of [[1, .5], [1.013, .4], [2.02, .22]]) { const o = x.createOscillator(), g = x.createGain(); o.type = 'sawtooth'; o.frequency.value = 1150 * k; o.k = k; g.gain.value = v; o.connect(g); g.connect(b.f); o.start(); b.o.push(o); b.d.connect(o.frequency); } b.lfo.frequency.value = 9; b.d.gain.value = 90; b.lfo.connect(b.d); b.lfo.start(); b.f.connect(b.g); b.g.connect(this.sfx); b.g.connect(this.rv); // 皮带尖叫：两根差一点点的高音，跟着打滑一抖一抖
  },
  play(P, w, id) { const x = this.x, b = this.bufs[id] ||= (() => { const q = x.createBuffer(2, w[0].length, SR); q.copyToChannel(w[0], 0); q.copyToChannel(w[1], 1); return q; })(), s = x.createBufferSource(), g = x.createGain(), t = x.currentTime; s.buffer = b; s.loop = true; s.playbackRate.value = P.rate || 1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .05); s.connect(g); g.connect(P.f); s.start(t, Math.random() * b.duration); if (P.s) { const o = P.s; o.g.gain.cancelScheduledValues(t); o.g.gain.setValueAtTime(1, t); o.g.gain.linearRampToValueAtTime(0, t + .07); o.s.stop(t + .1); } P.s = { s, g }; P.id = id; },
  setMute(m) { this.mute = m; if (this.on) this.out.gain.setTargetAtTime(m ? 0 : .82, this.x.currentTime, .03); },
  quiet() { for (const k in this.loops) this.loop(k, 0); this.loop('belt', 0); this.roar(0, .4); this.rival(0, 0); },
  loop(k, v, f) { if (!this.on) return; if (k !== 'belt') return Base.loop.call(this, k, v, f); const b = this.sq, t = this.x.currentTime; if (Math.abs(b.v - v) > .01) { b.v = v; b.g.gain.setTargetAtTime(v * .30, t, .05); } if (f && v > .02) { for (const o of b.o) o.frequency.setTargetAtTime(f * .92 * o.k * rnd(.985, 1.015), t, .05); b.f.frequency.setTargetAtTime(f * 1.9, t, .05); } },
  // 突突声：thr 油门，r 转速。松油马上闷下去；哪几个缸不响看 mask
  roar(thr, r, amt = 1) { if (!this.on) return; const P = this.ex, t = this.x.currentTime, on = thr > 0 || r > .5, w = this.slow < .5 ? 0 : 1; if (on && P.id !== 'm' + this.mask) this.play(P, this.bufs['m' + this.mask] ? null : burble(this.mask), 'm' + this.mask); P.rate = .52 + 1.05 * r; if (P.s) P.s.s.playbackRate.setTargetAtTime(P.rate, t, .12); P.g.gain.setTargetAtTime(thr > 0 ? (.13 + .30 * thr) * amt * w : 0, t, .08); P.f.frequency.setTargetAtTime(420 + 4600 * thr * thr * (.5 + .5 * r), t, .09); },
  rival(v, r, d = 1) { if (!this.on) return; const P = this.rv2, t = this.x.currentTime; P.g.gain.setTargetAtTime(v * .30, t, .10); P.f.frequency.setTargetAtTime(280 + 2600 * v, t, .10); P.s.s.playbackRate.setTargetAtTime((1.7 + .8 * r) * d, t, .14); }, // 后车：匀的、更高的一根声音，d 是多普勒
  // 画面里每个缸点着的那一下，垫在突突声底下：近排低、远排高
  pot(k, v, slow = 1) { if (!this.on) return; const b = k > 3 ? 1 : 0, f = (b ? 82 : 66) * (1 + (k % 4) * .018) * slow; this.tn(f, .09 / slow, .20 * v, 'sine', f * .55, 0, this.eng); this.nz(.05 / slow, (b ? 330 : 250) * slow, .8, .14 * v, 90, 'lowpass', 0, this.eng); },
  gap(k) { this.nz(.09, 150, 1.4, .14, 80, 0, 0, this.eng); if (Math.random() < .3) this.nz(.05, 2300, 2, .10, 700, 0, 0, this.eng); }, // 没点着：闷闷一口气
  ping() { const v = rnd(.7, 1.2); [1890, 3120, 4760].forEach((f, i) => this.tn(f * rnd(.98, 1.02), .07 - i * .015, .17 * v / (1 + i * .7), 'triangle', f * .97, 0, 0, 1)); this.nz(.010, 4300, 4, .5 * v); this.tn(330, .03, .16 * v, 'square', 210); }, // 敲缸：缸里有人拿小锤敲，叮、叮叮
  thud(v = 1) { this.tn(92, .11, .8 * v, 'sine', 44); this.nz(.03, 900, 1.6, .9 * v, 300); [1430, 2210].forEach((f, i) => this.tn(f, .18, .17 * v / (i + 1), 'triangle', f * .97, 0, 0, 1)); }, // 断气门在缸里磕活塞
  pedal(on) { this.tn(on ? 150 : 210, .10, .34, 'triangle', on ? 230 : 110); this.nz(.03, 1400, 3, .4); if (!on) for (const t of [.12, .21, .27]) this.nz(.04, 520, 1.2, .5, 160, 'lowpass', this.T(t), this.eng); else this.nz(.35, 300, .8, .4, 1500, 0, 0, this.eng); }, // 松油回火两三声，踩回去吸一口
  crash() { this.nz(.09, 1800, .6, 1, 300); this.nz(.7, 240, .6, .95, 60, 'lowpass'); this.tn(74, .5, .9, 'sine', 30); [410, 987, 1630, 2750].forEach((f, i) => this.tn(f, .5 - i * .08, .16 / (i + 1), 'triangle', f * .94, this.T(.01), 0, 1)); for (const t of [.16, .27, .41]) this.nz(.05, 2600, 2, .22, 900, 0, this.T(t)); }, // 被撞：闷的一下，铁皮响，再掉几片
  ringOut() { [1318, 1976, 2637].forEach((f, i) => this.tn(f, 2.6 - i * .5, .09 / (1 + i * .5), 'sine', f * .999, this.T(i * .05), 0, 1)); }, // 铜圈出来：一声长长的铜音，别的都静下来
  voice(sec, m, who) { if (!this.on || who !== 'partner') return Base.voice.call(this, sec, m); const f0 = m === 'panic' ? 330 : m === 'alert' ? 280 : m === 'joy' ? 262 : 220, n = Math.min(9, Math.max(2, Math.round(sec * 3.4))); this.nz(.05, 2400, 2, .10); for (let i = 0, t = .05; i < n; i++) { const f = f0 * (1 + .16 * Math.sin(i * 2.1) - .10 * i / n) * (i === n - 1 && m === 'joy' ? 1.2 : 1), d = .085 + .03 * (i % 3); this.tn(f, d, .13, 'square', f * .90, this.T(t), this.vo); this.tn(f * 1.5, d * .8, .06, 'sawtooth', 0, this.T(t), this.vo); t += d + (i % 4 === 3 ? .08 : .03); } this.nz(.05, 2100, 2, .10, 0, 0, this.T(sec)); }, // 小野在车里用对讲机喊
  boil() { this.nz(2.6, 3000, .5, .5, 900, 'highpass'); this.tn(130, .8, .5, 'sine', 34); this.alarm(); }, pass() { this.nz(1.5, 500, .7, .7, 2600); this.tn(230, 1.6, .22, 'sawtooth', 110); }, alive() { this.burst(); this.clang(1); for (let i = 0; i < 6; i++) this.nz(.08, 260, .8, .6, 90, 'lowpass', this.T(i * .07), this.eng); },
  strobe(n) { this.nz(.02, 5200, 2, .5); this.tn(1240 * [1, 1.122, 1.26][Math.min(2, n - 1)], .3, .16, 'triangle', 0, 0, 0, 1); }, ice() { this.nz(.6, 5200, .8, .4, 1800, 'highpass'); [1900, 2600].forEach((f, i) => this.tn(f, .2, .06, 'triangle', f * .94, this.T(.1 + i * .16), 0, 1)); },
  hit(n) { this.nz(.05, 3600, 1.6, .8, 900); this.tn(170 - n * 14, .09, .6, 'sine', 60); for (const t of [.02, .05, .09, .14]) this.nz(.025, rnd(3200, 6800), 5, .34, 0, 0, this.T(t)); [2350, 3480].forEach((f, i) => this.tn(f * rnd(.96, 1.04), .10, .09 / (i + 1), 'triangle', f * .9, 0, 0, 1)); }, // 敲冻脆的胶皮：闷的一下，再碎一地
  whoomp() { this.nz(.7, 260, .7, .9, 1500); this.nz(.10, 1800, 1, .5, 400); this.tn(62, .4, .8, 'sine', 110); }, // 油点着了，呼的一下
  shot() { this.nz(.30, 900, .8, .6, 260, 'lowpass'); this.tn(74, .5, .7, 'sine', 150); [392, 587, 784].forEach((f, i) => this.tn(f, .5, .12, 'triangle', f * 1.01, this.T(.08 + i * .07), 0, 1)); }, // 续命针打进去：咕咚一口，发动机喘匀了
  // 配乐：每四分之一个工作循环走一步，比发动机慢一档
  step(i, inten) {
    if (window.parent!==window) return; // 正式游戏的配乐由主界面统一混音

    if (!this.on) return; const B = 41.2, sc = [0, 3, 5, 7, 10, 12, 15], bar = i >> 4, root = [0, 0, 3, -2][(bar >> 1) & 3], h = n => B * Math.pow(2, (n + root) / 12), pat = [0, 9, 0, 4, 9, 0, 3, 9, 0, 9, 0, 5, 9, 4, 3, 1][i & 15];
    if (pat < 9) this.tn(h(12 + sc[pat % 7]), .15, .14 + .05 * inten, 'sawtooth', 0, 0, this.mus); if (i % 4 === 0) this.tn(58, .10, .28 * Math.min(1, .5 + inten * .4), 'sine', 36, 0, this.mus); if (inten > .7 && i % 2) this.nz(.025, 8200, 1, .05 * inten, 0, 'highpass', 0, this.mus); if (inten > 1.4) this.tn(h(36 + sc[(i * 3) % 7]), .10, .028 * inten, 'square', 0, 0, this.mus, 1); if (i % 32 === 0) for (const n of [24, 31, 34]) this.tn(h(n), 4.5, .032, 'sawtooth', 0, 0, this.mus, 1);
  },
});
