// 赛车的一次性音效，全部实时合成。只有一个入口：raceSfx(A, 事件)，A 是 ./audio.js 的 S，返回这一声有多长（秒），没响就返回 0
//   pass      我超过渡鸦：它的车声从前面掠到后面，一过去就闷下去，自己的发动机顶上来
//   passed    渡鸦超过我：从后面闷闷地压上来，一过去排气管正对着人，又亮又炸
//   pit       进站换轮：气扳手拧下来、换轮子、再拧紧，越拧越沉
//   grid      发车灯亮一盏，叫一次响一声
//   go        绿灯：长音，几台车一起冲出去，轮胎叫
//   ignite    点火：起动马达带着转，着了，冲一下，落到怠速。1.15 秒时着车，S.roar 可以从 2.2 秒接上
//   upshift   升挡：断一下火，排气管“啪”，转速掉一截
//   downshift 降挡：补一脚油，转速蹿上去，收油时噼啪几声
//   oil       没有油压：干磨的嗒嗒声越来越重，油泵吸空的声音往下掉
// 都从 A.eng 出去，静音、手上有活时让一让都跟着原来的走。每一声自己一条小路，响完就拆，不碰别的声道
import { burble } from './audio.js';
const { min, max, sqrt, exp, sin, cos, random, round } = Math, TAU = 6.28318, mix = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const GAP = { grid: .12, upshift: .10, downshift: .10 }; // 同一声最短隔多久；没写的是 .25 秒，免得每帧误叫一次叠成一片
const KIT = new WeakMap(); // 每个声音环境一份：做好的小样本、正在响的几声

function kit(A) {
  const x = A.x; let K = KIT.get(x); if (K) return K; KIT.set(x, K = { live: {}, last: {}, buf: {} });
  const mono = (n, f) => { const b = x.createBuffer(1, n, x.sampleRate), d = b.getChannelData(0); f(d, x.sampleRate); return b; }, stereo = w => { const b = x.createBuffer(2, w[0].length, 44100); w.forEach((c, i) => b.copyToChannel(c, i)); return b; };
  // 借 S 已经做好的两段突突声；它还没做的话自己做一份
  K.own = () => K.buf.own ||= A.bufs?.m0 || stereo(burble(0)); K.crow = () => K.buf.crow ||= A.bufs?.even || stereo(burble(0, true));
  // 金属敲击一串，每下轻重、音色都差一点。list 是 [频率, 衰减, 多响]，n 下，每秒 r 下
  K.hits = (id, n, r, list, nz, dec) => K.buf[id] ||= mono(round(x.sampleRate * n / r), (d, sr) => {
    for (let k = 0; k < n; k++) { const v = .78 + random() * .3, j = .985 + random() * .03, o = round((k + (random() - .5) * .05) * sr / r + d.length) % d.length, L = min(d.length, round(sr * .16)); let lp = 0, ne = nz; const kn = exp(-dec / sr), M = list.map(([f, c, g]) => { const r = exp(-c / sr), w = TAU * f * j / sr; return [2 * r * cos(w), r * r, 0, -g * sin(w) / r]; }); // 每个音用递推算，不逐点算正弦，手机上快几倍
      for (let i = 0; i < L; i++) { let q = 0; for (const m of M) { const y = m[0] * m[2] - m[1] * m[3]; m[3] = m[2]; m[2] = y; q += y; } lp += ((random() * 2 - 1) - lp) * .7; d[(o + i) % d.length] += (q + lp * ne) * min(1, i / 9) * v * (1 - i / L); ne *= kn; } }
    let m = 0; for (const v of d) m = max(m, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] *= .9 / m;
  });
  K.gun = () => K.hits('gun', 9, 27, [[1180, 46, .55], [2470, 60, .42], [3920, 85, .26], [240, 70, .8]], .9, 130);
  K.tick = () => K.hits('tick', 8, 22, [[3350, 150, .5], [5120, 210, .3], [1720, 120, .3]], .5, 420);
  K.rod = () => K.hits('rod', 6, 11, [[196, 34, .8], [415, 46, .7], [905, 58, .75], [1490, 80, .48], [2260, 120, .22]], .6, 170);
  ['own', 'crow', 'gun', 'tick', 'rod'].forEach((k, i) => setTimeout(() => K[k](), 400 + i * 250)); // 第一声响过以后分几次先做好，用到时不卡
  return K;
}

// 一声：自己的总闸和一组搭线的小工具。t 都从这一声开头算起
function voice(A, K, name, len, vol) {
  const x = A.x, T = x.currentTime + .006, out = x.createGain(); out.gain.value = vol; out.connect(A.eng);
  const old = K.live[name]; if (old) { old.out.gain.setTargetAtTime(0, T, .03); old.stop(T + .2); } // 同一声还没完又叫一次：前一声很快收掉
  const S = [], set = (p, v) => { if (typeof v === 'number') { p.setValueAtTime(v, T); return; } p.setValueAtTime(v[0][1], T); for (const [t, q] of v) p.linearRampToValueAtTime(q, T + t); }; // 数字，或者 [[秒, 值], …] 连成折线
  const run = (s, a, b) => { s.start(T + a, s.buffer && s.loop ? random() * s.buffer.duration : 0); s.stop(T + b); S.push(s); return s; };
  const V = { x, T, out, len,
    gain(v) { const g = x.createGain(); set(g.gain, v); return g; },
    flt(ty, f, q = .7) { const n = x.createBiquadFilter(); n.type = ty; set(n.frequency, f); n.Q.value = q; return n; },
    pan(v) { if (!x.createStereoPanner) return x.createGain(); const p = x.createStereoPanner(); set(p.pan, v); return p; }, // 老手机没有左右声道就算了
    to(...n) { n.reduce((a, b) => (a.connect(b), b)).connect(out); }, link(...n) { n.reduce((a, b) => (a.connect(b), b)); },
    buf(b, rate, a = 0, e = len) { const s = x.createBufferSource(); s.buffer = b; s.loop = true; set(s.playbackRate, rate); return run(s, a, e); },
    noise(rate = 1, a = 0, e = len) { return V.buf(A.nb, rate, a, e); },
    osc(ty, f, a = 0, e = len) { const o = x.createOscillator(); o.type = ty; set(o.frequency, f); return run(o, a, e); },
    // 短的一下：噪声一撮、低音一沉
    puff(t, d, f, f2, q, v, ty = 'bandpass') { V.to(V.noise(1, t, t + d + .02), V.flt(ty, [[t, f], [t + d, f2]], q), V.gain([[0, 0], [t, 0], [t + .003, v], [t + d * .3, v * .34], [t + d, 0]])); },
    thump(t, d, f, f2, v, ty = 'sine') { V.to(V.osc(ty, [[t, f], [t + d, f2]], t, t + d + .02), V.gain([[0, 0], [t, 0], [t + .004, v], [t + d * .35, v * .32], [t + d, 0]])); },
    ring(t, L, v) { for (const [f, d, g] of L) V.thump(t, d, f, f * .985, g * v); },
    stop(at) { for (const s of S) try { s.stop(at); } catch { } },
  };
  K.live[name] = V; const last = x.createConstantSource?.() || x.createOscillator(), z = x.createGain(); z.gain.value = 0; last.connect(z); z.connect(out); last.onended = () => { out.disconnect(); if (K.live[name] === V) delete K.live[name]; }; last.start(T); last.stop(T + len + .15); S.push(last); // 响完自己拆掉
  return V;
}

// 一台车从身边掠过。near 是并排那一刻，h 是隔多远（米），v 是相对多快；远近、变调、左右、亮不亮都从距离来
function fly(V, b, { near, h = 3.4, v = 17, rate, bend = .11, from, before, after, vol, rev = 0 }) {
  const P = [], N = round(V.len / .04); for (let i = 0; i <= N; i++) { const t = i * .04, u = v * (t - near), d = sqrt(h * h + u * u), c = u / d; P.push([t, h / d, c]); }
  const fade = t => clamp(t / .14) * clamp((V.len - t) / .30), side = c => .5 + .5 * c; // side：0 还没到，1 已经过去
  const shape = f => P.map(([t, g, c]) => [t, f(t, g, c)]), pan = V.pan(shape((t, g, c) => clamp(from * -c * .85, -1, 1))); pan.connect(V.out);
  const g = V.gain(shape((t, g, c) => vol * (g ** .8) * fade(t) * mix(before[1], after[1], side(c)))), lp = V.flt('lowpass', shape((t, g, c) => mix(before[0], after[0], side(c)) * (.45 + .55 * g)), .9);
  V.link(V.buf(b, shape((t, g, c) => rate * (1 - bend * c) * (1 + rev * t))), lp, g, pan);
  V.link(V.noise(.9), V.flt('bandpass', shape((t, g, c) => 420 + 2100 * g * g * (1 - .3 * c)), .6), V.gain(shape((t, g) => vol * 1.15 * g ** 2.2 * fade(t))), pan); // 车身推开的风
  V.link(V.noise(1.2), V.flt('highpass', 3800, .5), V.gain(shape((t, g) => vol * .34 * g ** 1.6 * fade(t))), pan); // 轮胎碾着地
  V.thump(max(0, near - .03), .24, 74, 38, vol * .55); // 并排那一下，空气拍过来
}

const PLAY = {
  pass: [1.5, .66, (V, K) => {
    fly(V, K.crow(), { near: .52, rate: 2.05, from: -1, before: [5200, 1], after: [900, .62], vol: .80 });
    V.to(V.buf(K.own(), [[0, 1.12], [1.1, 1.46], [1.5, 1.50]]), V.flt('lowpass', [[0, 900], [.55, 3600], [1.5, 2400]], .8), V.gain([[0, 0], [.15, .16], [.6, .40], [1.0, .34], [1.5, 0]])); // 自己顶上来
  }],
  passed: [1.8, .56, (V, K) => {
    fly(V, K.crow(), { near: .74, rate: 1.92, from: 1, before: [620, .72], after: [6400, 1.22], vol: .88, rev: .05 });
    for (const t of [.98, 1.09]) V.puff(t, .06, 1500, 420, .9, .34); // 它在前面放两声
  }],
  pit: [2.35, 1.15, (V, K) => {
    const rat = K.gun();
    const gun = (a, e, r0, r1, m0, m1) => { // 扳机一扣：气一冲，马达转起来，锤头打成一片
      V.puff(a, .07, 2600, 5200, .8, .30); V.to(V.buf(rat, [[a, r0], [e, r1]], a, e + .02), V.flt('peaking', 1900, 1), V.gain([[0, 0], [a + .05, 0], [a + .09, .62], [e - .02, .72], [e, 0]]));
      V.to(V.osc('sawtooth', [[a, m0 * .5], [a + .10, m0], [e, m1]], a, e + .05), V.flt('bandpass', [[a, m0 * 1.6], [e, m1 * 2]], 2.2), V.gain([[0, 0], [a, 0], [a + .07, .20], [e - .02, .15], [e + .04, 0]]));
      V.to(V.noise(1, a, e + .3), V.flt('highpass', 3200, .6), V.gain([[0, 0], [a, 0], [a + .03, .20], [e, .15], [e + .03, .26], [e + .28, 0]])); // 松扳机，余气泄掉
    };
    gun(0, .52, .92, 1.16, 420, 610); // 拧下来：越来越松、越转越快
    V.thump(.76, .16, 104, 52, .85); V.puff(.76, .05, 900, 320, 1, .5); V.ring(.77, [[612, .22, .16], [1490, .14, .09]], 1); // 旧轮子落地
    V.thump(1.04, .10, 150, 84, .8); V.ring(1.045, [[830, .26, .20], [2140, .16, .12]], 1); // 新轮子套上
    gun(1.28, 1.98, 1.12, .72, 600, 300); // 拧紧：越打越沉
    V.thump(2.0, .10, 170, 70, .7); V.ring(2.0, [[1320, .28, .15], [2790, .18, .09]], 1); // 到底
  }],
  grid: [.34, .80, V => {
    V.puff(0, .018, 2900, 1700, 3, .5); // 继电器吸合
    V.to(V.osc('square', 466), V.flt('lowpass', 1500, .8), V.gain([[0, 0], [.008, .34], [.20, .30], [.27, 0], [.34, 0]])); V.to(V.osc('sine', 932), V.gain([[0, 0], [.008, .22], [.20, .18], [.30, 0]]));
  }],
  go: [1.75, .90, (V, K) => {
    V.puff(0, .02, 3400, 2000, 3, .5); V.to(V.osc('square', 932), V.flt('lowpass', 2600, .8), V.gain([[0, 0], [.008, .30], [.48, .26], [.62, 0]])); V.to(V.osc('sine', 1864), V.gain([[0, 0], [.008, .12], [.48, .09], [.62, 0]]));
    V.to(V.buf(K.own(), [[0, .95], [.35, 1.5], [.55, 1.28], [1.75, 1.62]]), V.flt('lowpass', [[0, 1200], [.25, 4600], [1.75, 3000]], .8), V.gain([[0, 0], [.10, .10], [.30, .54], [1.1, .44], [1.75, 0]]));
    V.to(V.buf(K.crow(), [[0, 1.5], [.45, 2.2], [.62, 1.9], [1.75, 2.35]]), V.flt('lowpass', [[0, 700], [.4, 2600], [1.75, 900]], .8), V.pan(.6), V.gain([[0, 0], [.14, .06], [.38, .30], [1.75, 0]]));
    for (const [f, v] of [[1010, .15], [1385, .10]]) { const o = V.osc('sawtooth', [[.08, f * .86], [.24, f * 1.06], [.95, f * .93]], .08, 1.05), w = V.osc('triangle', 23, .08, 1.05), d = V.gain(38); w.connect(d); d.connect(o.frequency); V.to(o, V.flt('bandpass', f * 1.5, 2.4), V.gain([[0, 0], [.08, 0], [.2, v], [.6, v * .8], [1.02, 0]])); } // 轮胎抓地前叫一声
    V.to(V.noise(1, .05, 1.1), V.flt('bandpass', 1500, 1.1), V.gain([[0, 0], [.05, 0], [.18, .26], [.6, .18], [1.08, 0]]));
  }],
  ignite: [2.9, .80, (V, K) => {
    const C = 1.15; V.puff(0, .02, 1900, 900, 3, .8); V.thump(0, .06, 190, 90, .7); // 电磁阀“咔”
    const n = [], w = []; let t = .07, r = 7.5; while (t < C + .05) { const d = 1 / r; n.push([t, .22], [t + d * .45, 1], [t + d * .92, .30]); w.push([t, 1.05], [t + d * .5, .86], [t + d * .92, 1.03]); V.thump(t + d * .42, .07, 88, 50, .42); t += d; r = min(12.5, r + .55); } // 每顶过一次压缩就吃力一下：越转越顺
    const am = V.gain([[0, 0], [.06, 0], ...n, [C + .10, 0]]); const whine = (k, ty, v, f) => { const o = V.osc(ty, [[0, 120 * k], ...w.map(([a, q]) => [a, 268 * k * q * mix(.82, 1.10, a / C)]), [C + .12, 500 * k]], 0, C + .14); V.link(o, V.flt('bandpass', f, 1), V.gain(v), am); }; whine(1, 'sawtooth', .70, 640); whine(2.98, 'sawtooth', .60, 1500); V.link(V.noise(1, 0, C + .14), V.flt('bandpass', 1900, 1.4), V.gain(.80), am); V.to(am);
    for (const [q, v] of [[.74, .5], [.93, .75], [1.06, .95]]) { V.puff(q, .10, 420, 130, .8, v, 'lowpass'); V.thump(q, .09, 96, 52, v * .7); } // 先着了一两个缸
    V.to(V.buf(K.own(), [[C, .42], [C + .16, .80], [C + .42, 1.34], [C + .70, .92], [C + 1.05, .60], [2.9, .53]], C - .02), V.flt('lowpass', [[C, 700], [C + .34, 4400], [C + .75, 1500], [2.9, 620]], 1), V.gain([[0, 0], [C - .02, 0], [C + .08, .46], [C + .40, .66], [C + .80, .36], [2.35, .26], [2.9, 0]]));
    V.puff(C, .5, 260, 1300, .7, .42); V.thump(C, .28, 70, 40, .7); // 着了
  }],
  upshift: [.46, .84, (V, K) => {
    V.puff(0, .016, 2400, 1500, 3, .75); V.thump(0, .05, 230, 120, .55, 'triangle'); // 拨叉
    V.puff(.045, .10, 2100, 340, .7, 1.1); V.puff(.045, .13, 620, 120, .8, 1.2, 'lowpass'); V.thump(.045, .14, 118, 48, 1.0); // 排气管“啪”
    V.ring(.05, [[1240, .07, .10], [2310, .05, .07]], 1);
    V.to(V.buf(K.own(), [[.05, 1.62], [.15, 1.16], [.46, 1.26]], .04), V.flt('lowpass', [[.05, 5200], [.46, 2600]], .9), V.gain([[0, 0], [.05, 0], [.075, .46], [.26, .30], [.46, 0]])); // 转速掉一截再往上爬
  }],
  downshift: [.86, .98, (V, K) => {
    V.to(V.buf(K.own(), [[0, .92], [.13, 1.66], [.22, 1.60], [.62, 1.12], [.86, 1.04]]), V.flt('lowpass', [[0, 1300], [.13, 5400], [.26, 2200], [.86, 700]], .9), V.gain([[0, 0], [.02, .24], [.12, .56], [.24, .34], [.55, .20], [.86, 0]])); // 补一脚油
    V.puff(.145, .018, 1900, 1100, 3, .8); V.thump(.145, .07, 176, 82, .75, 'triangle'); // 挡位咬上，比升挡沉
    for (const [t, v] of [[.31, 1.25], [.39, .75], [.50, 1.05], [.63, .5]]) { const q = t + random() * .02; V.puff(q, .05, 1500, 380, .8, v); V.puff(q, .06, 520, 130, .8, v, 'lowpass'); } // 收油，没烧完的在排气管里炸
  }],
  oil: [1.9, 1.15, (V, K) => {
    const tick = K.tick(), rod = K.rod();
    V.to(V.buf(tick, [[0, 1.1], [1.9, .86]]), V.gain([[0, 0], [.05, .46], [.9, .62], [1.6, .52], [1.9, 0]])); // 气门挺柱没了油，嗒嗒嗒
    V.to(V.buf(rod, [[0, 1.1], [1.9, .84]]), V.gain([[0, 0], [.25, .08], [.9, .66], [1.6, .92], [1.9, 0]])); // 连杆瓦开始磕，越来越重
    const o = V.osc('sawtooth', [[0, 640], [.5, 590], [1.9, 300]]), w = V.osc('triangle', [[0, 13], [1.9, 7]]), d = V.gain([[0, 12], [1.9, 46]]); w.connect(d); d.connect(o.frequency); V.to(o, V.flt('bandpass', [[0, 1300], [1.9, 640]], 3), V.gain([[0, 0], [.10, .36], [1.3, .30], [1.8, 0]])); // 油泵吸空，声音往下掉、发抖
    V.to(V.noise(1), V.flt('bandpass', [[0, 2700], [1.9, 1500]], 5), V.gain([[0, 0], [.6, .10], [1.5, .34], [1.9, 0]])); // 干磨
  }],
};

export function raceSfx(A, event) {
  const P = PLAY[event], x = A && A.x; if (!P || !A?.on || !x || x.state !== 'running' && !x.startRendering) return 0; // 声音还没开、被系统挂起：不攒着，免得回来一起炸
  const K = kit(A), t = x.currentTime; if (t - (K.last[event] ?? -9) < (GAP[event] || .25)) return 0; K.last[event] = t; const V = voice(A, K, event, P[0], P[1]); P[2](V, K); return P[0];
}
