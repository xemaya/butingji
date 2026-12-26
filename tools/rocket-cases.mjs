// 火箭发动机的难度表：不开浏览器，用 js/rocket/sim.js 和 flight.js 打很多场，人只有一只手，换工具、点、修都要时间
//   node tools/rocket-cases.mjs              全部表格
//   node tools/rocket-cases.mjs trace [h]    打一局，逐条打印；加 h 是严苛
// 手指点偏、看错、被挡住都不算，那些看 tools/bot-rocket.js 和 tools/test/
import { Sim, TUNE as Q, F0, blank, START, MAX } from '../js/rocket/sim.js';
import { flight, runner } from '../js/rocket/flight.js';
const R = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), pick = L => L[Math.floor(Math.random() * L.length)], NAME = ['冲击扳手', '机械抓钳', '焊割枪', '液氮枪', 'X光探针', '气压枪'];
const [IW, GR, TO, LN, XR, PU] = [0, 1, 2, 3, 4, 5];
// 每一步：工具、手速 1 的人要几秒；pr 越大越先修。和 js/rocket/faults.js 的 steps 一一对应
const FAULT = {
  Leak: { s: [[IW, 2.0]], pr: 7 }, Ice: { s: [[TO, 1.9]], pr: 5 }, Jam: { s: [[TO, 2.4], [IW, 1.6]], pr: 8 }, Seam: { s: [[TO, 2.6], [LN, 1.3]], pr: 6 }, Hole: { s: [[GR, 1.7], [TO, 2.8], [LN, 1.3]], pr: 8.5 },
  Tube: { s: [[GR, 1.2], [GR, 1.8], [IW, 1.8]], pr: 8.2 }, Press: { s: [[PU, 1.5]], pr: 7.5 }, Pump: { s: [[XR, 0], [TO, 1.8], [GR, 1.3]], pr: 6.5 }, Clog: { s: [[XR, 0], [TO, 1.9], [PU, .9]], pr: 9 }, Port: { s: [[LN, 1.6], [IW, 1.5], [GR, 1.4], [TO, 1.8]], pr: 99 },
};
export function play(o = {}) {
  const sk = o.skill || 1, think = o.think ?? 1, dt = .05, F = [], kinds = {}, tool = {}, starts = [], log = [], n = k => kinds[k] || 0, has = (k, z) => F.find(f => (f.k === k || k === 'Ice' && f.k === 'Jam') && (z == null || f.z === z)), base = () => F.filter(f => f.k !== 'Port').length;
  let s, end = null, hand = IW, wipes = 0, ln = 0, fog = 0, busyT = 0, two = 0, shots = 2, rush = 0;
  const note = t => log.push(`${s.t.toFixed(0)}s 飞到${s.v.toFixed(2)} 油${s.fuel.toFixed(0)} 壁${s.hot.toFixed(2)} ${t}`), add = (k, z) => {
    if (F.length >= s.cap && !(k === 'Hole' && has('Seam',z))) return null;
    if (k === 'Hole') { const c = has('Seam', z); if (c) F.splice(F.indexOf(c), 1); } else if (z == null && has(k) || z != null && has(k, z) || n(k) >= (MAX[k] ?? 9) - (s.adding ? 1 : 0)) return null; if (k === 'Tube' && z == null) z = pick([1, 2]); if (has(k, z)) return null;
    const f = { k, z, st: 0, t: 0, hot: 0, done: false }; F.push(f); kinds[k] = n(k) + 1; starts.push(START[k]); s.last = START[k]; note('+ ' + k + (z ?? '')); return f;
  };
  s = new Sim(o.hard, { add: (k, z, m) => { if (m && n(k) >= 2) return null; return add(k, z); } }); const run = runner(flight(s, { busy: base, has, n, add, on: k => { if (k === 'block') s.luckT = s.t; }, jam: k => { s.ice[k] = 1; const f = has('Ice', k) || add('Ice', k); if (f) { f.k = 'Jam'; f.st = 0; } } }));
  const step = () => {
    if (F.length) busyT += dt; if (F.length > 1) two += dt; const e = blank(); e.n = base(); e.torch = rush; for (const f of F) { f.t += dt; const k = f.k, z = f.z; if (k === 'Leak') e.leak += Q.leak; else if (k === 'Ice') e.valve[z] = 1; else if (k === 'Jam') e.valve[z] = 2; else if (k === 'Seam') { e.seam[z] = 1; if (!f.st) e.leak += Q.seam; } else if (k === 'Hole') { e.hole[z] = 1; e.leak += Q.hole; } else if (k === 'Tube') { e.tube = z; e.leak += Q.tubeLeak; } else if (k === 'Press') e.press = Q.press; else if (k === 'Pump') e.pump = Q.pump; }
    s.step(dt, e); for (const f of F) { if (f.k === 'Ice' && s.ice[f.z] >= 1) { f.k = 'Jam'; f.st = 0; } if (f.k === 'Seam' && f.st && !(s.still > 0) && (f.hot += dt) > 8) f.st = f.hot = 0; }
    fog = clamp(fog + (s.cool && F.some(f => /Leak|Ice|Jam|Tube|Pump/.test(f.k)) ? dt / 7 : -dt / 4)); if (run(dt)) end = 'win'; else if (s.fuel <= 0) end = '油烧光'; else if (s.gone) end = '喷管烧没了'; else if (s.off && s.v < Q.crash) end = '掉下去';
  };
  const go = sec => { for (let t = 0; t < sec && !end; t += dt) step(); }, use = (k, sec) => { tool[k] = (tool[k] || 0) + 1; go(sec / Math.sqrt(sk) * R(.85, 1.2)); }, take = (k, sec) => { go((hand === k ? 0 : .6) + sec); hand = k; };
  const key = to => { if (s.stuck || s.lean || s.off || !!s.cool === !!to) return false; go(.6); if (!end) s.set(to); return true; }; let red = 0;
  const mind = () => { // 看着头像换档
    const P = o.key || 'smart', T = s.hot; red = T > .8 ? red || s.t : 0; if (s.stuck || s.lean || s.off) return false; if (P === 'cool') return key(1); if (P === 'eco') return key(0); if (P === 'beat') return key(s.t % (o.per || 15) < (o.len || 4) ? 1 : 0);
    if (P === 'late') return s.cool ? T < .52 ? key(0) : false : red && s.t - red > 1.3 ? key(1) : false; return s.cool ? T < .50 || s.run > 5.5 && T < .62 ? key(0) : false : T > .76 ? key(1) : false;
  };
  const chill = z => { take(LN, .6); use(LN, 1.2); s.press(z); ln++; }, seen = new Set();
  while (!end) {
    if (s.off) { const f = has('Port'); for (let i = 0; i < 4 && !end; i++) { const [k, t] = FAULT.Port.s[i]; take(k, .6 + (i ? think * .35 : think * .6)); use(k, i ? t : s.frost); } if (end) break; F.splice(F.indexOf(f), 1); f.done = true; s.light(); s.fell = s.v0 - s.v; note('点着了'); continue; }
    if (mind()) continue; if (end) break;
    if (fog > .6 && F.length && o.fog !== false) { take(PU, .2); use(PU, .6); fog = 0; wipes++; continue; }
    if (shots && o.shot !== 'none' && !(s.still > 0) && (base() >= 3 || s.stuck && s.hot > .93 || s.hot > .95 && !s.cool)) { take(PU, .6); use(PU, .7); s.still = 5; shots--; continue; }
    const z = s.T.indexOf(s.hot); if (s.hot > (o.key === 'eco' ? .80 : s.stuck ? .92 : .88) && !has('Hole', z) && s.hold[z] <= 0 && !(o.noLN && !s.stuck)) { chill(z); continue; }
    const ig = has('Port'); if (ig && (o.rush || !o.hang && base() === 0 && (s.T[0] < .66 || ig.t > 9) || ig.t > (o.patience ?? 14))) { go(.6 + think * .5); if (end) break; s.shut(); note('关火'); continue; }
    const P = f => FAULT[f.k].pr + (f.st ? 9 : 0), f = F.filter(f => f.k !== 'Port').sort((a, b) => P(b) - P(a))[0]; if (!f) { go(.15); continue; }
    if (!seen.has(f)) { seen.add(f); let t = think * R(.6, 1.4); while (t > 0 && !end) { go(.2); t -= .2; if (mind()) break; } if (!F.includes(f)) continue; go(.4); }
    const q = FAULT[f.k].s[f.st]; if (!q) continue; const [k, t] = o.raw && f.k === 'Ice' ? [IW, 6] : q, k0 = f.k, st0 = f.st; take(k, .6); if (!F.includes(f) || f.k !== k0 || f.st !== st0) continue;
    if (k === XR) { tool[XR] = (tool[XR] || 0) + 1; let t = R(3.5, 7) / sk ** 1.1; while (t > 0 && !end) { go(.5); t -= .5; if (s.stuck && s.hot > .92 && s.hold[s.T.indexOf(s.hot)] <= 0 || o.key === 'eco' && !o.noLN && s.hot > .8) chill(s.T.indexOf(s.hot)); else if (!s.stuck && s.hot > .80 && !s.cool) mind(); } hand = XR; }
    else { rush = +(k === TO && f.k !== 'Seam' && f.k !== 'Hole' && f.k !== 'Pump'); use(k, t); rush = 0; } if (end || !F.includes(f) || f.k !== k0) continue;
    if (++f.st >= FAULT[f.k].s.length || o.raw && f.k === 'Ice') { F.splice(F.indexOf(f), 1); f.done = true; if (/Ice|Jam/.test(f.k)) s.ice[f.z] = 0; if (/Seam|Hole/.test(f.k)) { s.T[f.z] = Math.min(s.T[f.z], .6); s.since[f.z] = s.red[f.z] = 0; } if (f.k === 'Tube') s.T[f.z] = Math.min(s.T[f.z], .72); note('修好 ' + f.k); go(.35); }
  }
  note(end); let same = 0; for (let i = 1; i < starts.length; i++) same += starts[i] === starts[i - 1]; return { end, t: s.t, fuel: s.fuel, v: s.v, tool, kinds, wipes, ln, shots: 2 - shots, busy: busyT / s.t, two: two / s.t, fell: s.fell || 0, fallT: s.fallT, flips: s.flips, same, log };
}
const av = (A, f) => A.length ? A.reduce((a, r) => a + f(r), 0) / A.length : NaN;
export const batch = (o, n = 1000) => { const A = Array.from({ length: n }, () => play(o)), W = A.filter(r => r.end === 'win'), why = {}; for (const r of A) if (r.end !== 'win') why[r.end] = (why[r.end] || 0) + 1; const f = W.map(r => r.fuel).sort((a, b) => a - b), t = A.map(r => r.t).sort((a, b) => a - b); return { A, W, pass: (W.length / n * 100).toFixed(0) + '%', left: W.length ? Math.round(av(W,r=>r.fuel)) : '—', p5: W.length ? Math.round(f[Math.floor(f.length*.05)]) : '—', t: Math.round(av(W.length ? W : A, r => r.t)), t95: Math.round(t[Math.floor(n * .95)]), tmax: Math.round(t[n - 1]), v: W.length===n?'—':av(A.filter(r => r.end !== 'win'), r => r.v).toFixed(2), fall: W.length ? av(W, r => r.fallT).toFixed(0) : '—', flips: av(A, r => r.flips).toFixed(1), why: JSON.stringify(why) }; };
if (process.argv[1] && process.argv[1].endsWith('rocket-cases.mjs')) {
  if (process.argv[2] === 'trace') { const r = play({ hard: process.argv[3] === 'h' }); console.log(r.log.join('\n')); console.log(r.tool, r.kinds); process.exit(); }
  const N = +process.argv[2] || 1000, ROW = [['看着换，想1秒', {}], ['手有点慢，想1.8秒', { skill: .8, think: 1.8 }], ['手慢一半，红了才换', { key: 'late', skill: .5, think: 2.5 }], ['一直降温', { key: 'cool' }], ['一直省油', { key: 'eco', noLN: 1 }], ['一直省油，液氮压', { key: 'eco' }], ['掐拍子', { key: 'beat' }], ['掐拍子，密一点', { key: 'beat', per: 12, len: 3.5 }], ['掐拍子，手慢', { key: 'beat', skill: .5, think: 2.5 }], ['看着换，不打针', { shot: 'none' }], ['手有点慢，不打针', { skill: .8, think: 1.8, shot: 'none' }], ['手慢一半，不打针', { key: 'late', skill: .5, think: 2.5, shot: 'none' }], ['结冰都硬敲', { raw: 1 }], ['火一偏马上关', { rush: 1 }], ['马上关，手有点慢', { rush: 1, skill: .8, think: 1.8 }], ['拖二十五秒才关', { patience: 25, hang: 1 }]];
  for (const hard of [false, true]) { console.log(hard ? '— 严苛 —' : '— 标准 —'); for (const [name, o] of ROW) { const b = batch({ ...o, hard }, N); console.log(name.padEnd(12, '　'), '过', b.pass.padStart(4), ' 剩', String(b.left).padStart(3), ' 最差5%', String(b.p5).padStart(3), ' 用时', b.t, '95%', b.t95, '最长', b.tmax, ' 关火', b.fall, ' 换', b.flips, ' 没过飞到', b.v, b.why); } }
  const b = batch({}, N), T = {}, C = {}; for (const r of b.W) { for (const k in r.tool) T[k] = (T[k] || 0) + r.tool[k] / b.W.length; for (const k in r.kinds) C[k] = (C[k] || 0) + r.kinds[k] / b.W.length; } console.log('一局几步', Object.values(T).reduce((a, x) => a + x, 0).toFixed(1), Object.fromEntries(Object.entries(T).map(([k, v]) => [NAME[k], +v.toFixed(1)]))); console.log('一局各坏几次', Object.fromEntries(Object.entries(C).map(([k, v]) => [k, +v.toFixed(1)])), '最多', Object.fromEntries(Object.keys(C).map(k => [k, Math.max(...b.W.map(r => r.kinds[k] || 0))]))); console.log('吸白汽', av(b.W, r => r.wipes).toFixed(1), '压壁', av(b.W, r => r.ln).toFixed(1), '打针', av(b.W, r => r.shots).toFixed(1), '有坏处', av(b.W, r => r.busy).toFixed(2), '两处以上', av(b.W, r => r.two).toFixed(2), '掉回', av(b.W, r => r.fell).toFixed(3), '起头相同', av(b.W, r => r.same).toFixed(2));
}
