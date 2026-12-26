// 手感：把手势接到每件工具的声音和震动上。
// 故障代码照旧调 A.click、A.zap、A.seat 这些老名字，不用改；这里在修东西的时候接过来，按手里那件用哪种手势换成 A.toolXxx。
// 菜单里、别的场合照原样响。
//
//   feel(G, A, { table: TOOLS, way, nth, hot })     G、A 都备好以后接一次
//   table   工具表，每件写明用哪种手势（by），见 js/grip.js。不给就按排第几算：画圈、拖、描线、按住到完、按到刻度线、踩点敲
//           哪一件写了 fire: 'ask'（焊割枪），平常算电焊，机器把 G.fire 设成真的时候算烧
//           哪一件写了 fire: true（热割枪），它描线、按住都算烧，编号是 6：声音是压低的焊接声，震动也另有一套，不会响喷冷气的声音
//   way(f)  画圈往哪边，1 或 -1    nth()  敲到第几下    hot()  喷到的地方多烫，0 到 1。都可以不给
//
// A.toolXxx(k, …) 的 k 是手势编号，不是第几件：0 画圈 1 拖 2 描线 3 按住到完 4 按到刻度线 5 踩点敲 6 烧 7 拉推活塞 8 滑着找，声音在 js/audio.js。
// 换了工具、要换声音时，在自己的 audio.js 里盖掉对应的 toolXxx；要按第几件分，看 G.tool。
// 按住的声音从 A.loop 接：'weld' 描线，'spray' 按住到完，'oil' 按到刻度线。手里是会烧的那件时，前两个都变成烧。
import { clamp } from './kit.js';
import { ways } from './grip.js';
const WR = 0, PL = 1, WD = 2, CO = 3, OI = 4, HM = 5, FI = 6, HOLD = { weld: WD, spray: CO, oil: OI };
// 震动，单位毫秒：震、停、震。按手势编号排。画圈每格轻轻一下，敲重一下，失手两下
const PAT = { pick: 8, tick: [7, 0, 0, 0, 5, 0, 0, 6, 0], touch: [10, 14, [7, 26, 9], 6, 8, 42, [5, 18, 18], 9, 6], done: [24, 26, 20, 18, 18, 60, [16, 36, 10], [12, 22, 28], 24], miss: [24, 60, 24] }, PRI = { tick: 0, pick: 1, touch: 1, done: 2, miss: 3 };
export function feel(G, A, o = {}) {
  // 震动跟着这台机器当前的开关走，暂停里改动后下一次手势立即生效。
  const Buzz = {
    can: 'vibrate' in navigator && matchMedia('(hover:none) and (pointer:coarse)').matches,
    till: 0, pri: 0,
    play(p, pri = 1) {
      if (!G.hud?.buz || !this.can || !p) return;
      const t = performance.now(), a = navigator.userActivation;
      if (t < this.till && pri < this.pri || a && !a.hasBeenActive) return;
      try { navigator.vibrate(p); } catch { return; }
      this.pri = pri;
      this.till = t + (Array.isArray(p) ? p.reduce((x,y) => x+y, 0) : p) + 40;
    },
    tool(ph, k = 0) {
      const p = PAT[ph];
      this.play(ph === 'miss' || ph === 'pick' ? p : p[k], PRI[ph]);
    }
  };
  const by = o.table && ways(o.table).map((k, i) => o.table[i].fire === true ? FI : k), ask = o.table && o.table.map(t => t.fire === 'ask'), cur = () => by ? ask[G.tool] && G.fire ? FI : by[G.tool] ?? -1 : G.tool, live = () => G.state === 'play', was = {}, turn = f => { const w = o.way ? o.way(f) : 1; return w < 0 ? 1 - f.p : f.p; };
  let act = '', h0 = null, end = null, got = false, last = G.tool, far = 0, run = 0, dev = 0, dn = 0, hot = 0, lit = '';
  // 接过来的函数返回真，表示这一声已经换掉，原来的不用再响
  const take = (n, f) => { const old = was[n] = A[n]; A[n] = (...a) => { if (!(live() && f(...a))) return old.apply(A, a); }; };
  const touch = (v, n) => { got = true; far = run = 0; A.toolTouch(cur(), v, n); if (cur() === HM && v < .95) Buzz.play(28, 1); else Buzz.tool('touch', cur()); return true; };
  const done = w => { end = { k: cur(), w: end && end.w || w, q: end ? end.q : undefined }; return true; }; // 评分紧接着才出来，等这一步走完再响
  const mine = () => act !== '' && (act !== 'step' || !!h0 || !!G.spray); // 走一步的时候，只有手上正有活才算工具的声音，剧情里的不算
  const miss = () => { end = null; A.toolMiss(cur()); Buzz.tool('miss'); return true; };
  const flush = () => { if (!end) return; const e = end; end = null; A.toolDone(e.k, e.q == null ? 3 : e.q, e.w); Buzz.tool('done', e.k); };
  take('click', () => { if (cur() !== WR) return false; if (act === 'down') return touch(); const f = G.held; A.toolTick(WR, f ? clamp(turn(f)) : .5); Buzz.tool('tick', WR); return true; });
  take('grab', () => touch()); take('suck', v => { const k = cur(); if (k !== 7) return false; if (!got) touch(); A.toolTick(7, v); Buzz.tool('tick', 7); return true; });
  take('zap', () => act === 'down' && (cur() === WD || cur() === FI) && touch());
  take('clang', (v = 1) => { if (cur() === HM) return touch(v >= 1 ? 1 : v, o.nth ? o.nth() : 1); if (mine()) done(); return false; });
  take('creak', () => { if (act === 'down' && cur() === PL) touch(); return false; });
  take('pull', () => mine() && done());
  take('clink', () => mine() && done(cur() === WR ? 'out' : undefined));
  take('seat', () => mine() && done(cur() === PL ? 'in' : undefined));
  take('slip', () => mine() && miss());
  take('wrong', () => { Buzz.tool('miss'); return false; });
  take('rate', q => { if (mine()) { if (!end) end = { k: cur() }; end.q = q; } return false; });
  take('sel', () => { if (act !== 'pick') return false; A.toolPick(cur()); return true; });
  const loop = was.loop = A.loop; A.loop = (n, v, ...a) => {
    let k = HOLD[n]; const f = G.held; if (k == null) return loop.call(A, n, v, ...a); if (!A.on) return;
    if (lit === n) { k = FI; if (!(v > 0)) lit = ''; } else if (v > 0 && k !== OI && cur() === FI) { k = FI; lit = n; } // 火是哪一路点的，就等哪一路来关
    if (end && end.k === k) { A.toolRest(); return; } // 刚做完，收尾的声音马上就来，不用再响松手那一声
    if (k === OI) { if (f && cur() === OI) A.toolHold(OI, 1, { ok: v > 0, p: f.p }); else A.toolHold(OI, 0); return; }
    if (!(v > 0)) { if (k === CO) hot = 0; A.toolHold(k, 0); return; }
    if (k === FI && !got) touch();
    if (k === WD || k === FI) { const w = G.weld || {}, a = (w.dn || 0) - dn, b = (w.dev || 0) - dev; dn = w.dn || 0; dev = w.dev || 0; A.toolHold(k, v, { off: a > 0 && b >= 0 ? clamp((b / a / (G.fz || 1) - 7) / 16) : 0 }); return; } // 这一步离焊缝多远
    if (!got) touch(); const h = o.hot ? clamp(o.hot()) : 0; A.toolHold(CO, v, { hot: h }); if (hot > .4 && h < .08) { A.toolDone(CO, 3); hot = 0; } else hot = Math.max(hot, h); // 烫的地方喷凉了，叮叮两声
  };
  const quiet = A.quiet; A.quiet = (...a) => { A.toolRest(); return quiet.apply(A, a); };
  // act 记着现在是谁在动：使上劲、动、松劲、走一步、换工具（press、drag、lift 是 G 把手指换算到零件上以后的动作）
  const wrap = (n, tag, post) => { const f = G[n]; if (!f) return; G[n] = function (...a) { const p = act; act = tag; if (!p) h0 = G.held; let r; try { r = f.apply(this, a); } finally { act = p; } if (post) post(...a); if (!p) flush(); return r; }; };
  let px = 0, py = 0;
  wrap('press', 'down', (f, x, y) => { px = x; py = y; if (G.held && !got) touch(); });
  wrap('drag', 'move', (f, x, y) => { if (live() && cur() === PL && G.held) { const d = Math.hypot(x - px, y - py); far += d; run += d; if (run > 24) { run = 0; A.toolTick(PL, clamp(far / 150)); } } px = x; py = y; });
  wrap('lift', 'up', () => { got = false; if (cur() < 2 && A.on) A.toolRest(); });
  wrap('step', 'step', () => { if (!G.held && !G.spray) got = false; });
  wrap('pick', 'pick', () => { if (live() && last !== G.tool) Buzz.tool('pick'); last = G.tool; });
  return { was };
}
