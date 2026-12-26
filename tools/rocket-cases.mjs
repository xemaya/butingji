// 火箭发动机：把各种局面推一遍，看“加冷”和“先救哪头”有没有固定答案，会不会有救不回来的死局。纯计算，几秒钟
//   node tools/rocket-cases.mjs
import { Sim, blank, ahead, TUNE, F0 } from '../js/rocket/sim.js';
const pc = (a, n) => `${a}/${n}（${Math.round(a / n * 100)}%）`;

// 一、加冷：同一个局面，接下来 25 秒里一直开、一直关、只在壁红的时候开，哪个剩得多
const net = s => s.fuel + s.v * TUNE.time * TUNE.burn * 1.25, tally = { 一直关: 0, 一直开: 0, 红了才开: 0 }, WIN = {}; let n = 0, worst = 0;
for (const T of [.25, .45, .6, .75, .9]) for (const c of [0, .5, .8]) for (const v of [0, .5, .8]) for (const kind of ['没坏', '停一台泵', '在抖', '管断了', '火焰偏']) {
  const run = mode => {
    const s = new Sim(false), e = blank(); s.frost = 1; s.T = [T, T, T]; s.ice = [v, v * .8, c]; if (kind === '停一台泵') { e.off[0] = 1; s.spd[0] = 0; } if (kind === '在抖') e.shake = 1; if (kind === '火焰偏') e.lean = 1; if (kind === '管断了') e.tube[2] = TUNE.tube;
    for (let t = 0; t < 25; t += .1) { if (mode === '一直开') s.cool = 1; else if (mode === '红了才开') s.cool = s.hot > .62 ? 1 : s.hot < .42 ? 0 : s.cool; s.step(.1, e); for (let k = 0; k < 3; k++) if (s.red[k] >= TUNE.split && !e.seam[k]) e.seam[k] = 1; } let r = net(s); for (let k = 0; k < 3; k++) r -= s.jam[k] * 9 + s.ice[k] * 4 + s.hole[k] * 16 + e.seam[k] * 4 + Math.max(0, s.T[k] - .4) * 7; return r;
  };
  const r = Object.keys(tally).map(m => [m, run(m)]).sort((a, b) => b[1] - a[1]); n++; if (r[0][1] - r[1][1] > .3) tally[r[0][0]]++; else for (const [m, x] of r) if (r[0][1] - x <= .3) tally[m] += .5; WIN[kind] ??= {}; WIN[kind][r[0][0]] = (WIN[kind][r[0][0]] || 0) + 1;
}
console.log('一、加冷，局面', n, '个。每种打法拿第一的次数（差不到 0.3 吨算并列，各记半次）'); for (const k in tally) console.log('  ', k, pc(tally[k], n)); console.log('   按局面分：', JSON.stringify(WIN));

// 二、先救哪头：一处快冻死的阀，一处在变红的壁，修好各要几秒
const two = { 先救红的: 0, 先救冰的: 0 }; let m = 0;
for (const ice of [.5, .7, .85, .95]) for (const T of [.3, .5, .7, .85]) for (const k of [0, 2]) for (const hot of ['管断了', '在抖', '裂缝']) for (const [fi, fh] of [[4, 5], [7, 9]]) {
  const run = first => {
    const s = new Sim(false); s.frost = 1; s.T = [T, T, T]; s.ice = [.2, .2, .2]; s.ice[k] = ice; const melt = ice / TUNE.melt; let hotOn = 1, t1 = first === 'hot' ? fh : fi + fh, i0 = first === 'hot' ? fh + fi - melt : fi - melt;
    for (let t = 0; t < 30; t += .1) { const e = blank(); hotOn = t < t1 ? 1 : 0; if (hotOn) { if (hot === '管断了') e.tube[2] = TUNE.tube; if (hot === '在抖') e.shake = 1; if (hot === '裂缝') e.seam[1] = 1; } if (t >= i0 && t < i0 + melt + (s.jam[k] ? 3 : 0)) { e.blow = k; } else if (t >= i0 + melt && s.jam[k] && s.ice[k] < .1) s.jam[k] = 0; s.step(.1, e); }
    let r = net(s); for (let q = 0; q < 3; q++) r -= s.jam[q] * 9 + s.ice[q] * 4 + s.hole[q] * 16 + Math.max(0, s.T[q] - .4) * 7; return r;
  };
  const a = run('hot'), b = run('ice'); m++; if (Math.abs(a - b) < .3) { two.先救红的 += .5; two.先救冰的 += .5; } else two[a > b ? '先救红的' : '先救冰的']++;
}
console.log('二、一头冰一头红，局面', m, '个'); for (const k in two) console.log('  ', k, pc(two[k], m));

// 三、死局：只剩一成燃料、三处全冻死、壁烧穿一处，从 80% 的路程开始，全部修好以后还到不到得了
for (const [v, f] of [[.5, .3], [.7, .2], [.85, .1]]) { const s = new Sim(false); s.v = v; s.fuel = F0 * f; for (let t = 0; t < 300 && s.v < 1 && s.fuel > 0; t += .1) s.step(.1, blank()); console.log('三、走了', v, '剩燃料', f, '→', s.v >= 1 ? `到得了，还剩 ${s.fuel.toFixed(0)} 吨` : '到不了'); }
// 四、什么都不修，多久烧光
{ const s = new Sim(false); s.frost = 1; let t = 0; for (; s.fuel > 0 && s.v < 1; t += .1) { const e = blank(); e.leak = .9; s.step(.1, e); } console.log('四、漏一处、冰不管：', t.toFixed(0), '秒，走到', s.v.toFixed(2)); }
{ const s = new Sim(false); let t = 0; for (; s.fuel > 0 && s.v < 1; t += .1) s.step(.1, blank()); console.log('   什么都没坏：', t.toFixed(0), '秒入轨，剩', s.fuel.toFixed(0), '吨'); }
{ const s = new Sim(false); s.frost = 1; const e = blank(); e.off[0] = 1; const o = []; for (let i = 1; i <= 400; i++) { s.step(.1, e); if (i % 50 === 0) o.push(s.hot.toFixed(2)); } console.log('   停一台泵，每 5 秒的壁温：', o.join(' ')); }
{ const s = new Sim(false); const e = blank(); e.tube[2] = TUNE.tube; const o = []; for (let i = 1; i <= 140; i++) { s.step(.1, e); if (i % 20 === 0) o.push(s.T[2].toFixed(2)); } console.log('   断一根冷却管，每 2 秒的壁温：', o.join(' ')); }
