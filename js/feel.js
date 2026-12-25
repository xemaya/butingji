// 手感：把手势接到六件工具各自的声音和震动上。
// 故障代码照旧调 A.click、A.zap、A.seat 这些老名字，不用改；这里在修东西的时候接过来，按手里拿的工具换成 A.toolXxx。
// 菜单里、别的场合照原样响。另一台机器有自己的 G 和 A，也可以接：feel(G, A, { way, hot, wrong })
import { clamp } from './kit.js';
const WR = 0, PL = 1, WD = 2, CO = 3, OI = 4, HM = 5, HOLD = { weld: WD, spray: CO, oil: OI };
// 震动，单位毫秒：震、停、震。扳手每格轻轻一下，铁锤重一下，失手两下
const PAT = { pick: 8, tick: [7, 0, 0, 0, 5, 0], touch: [10, 14, [7, 26, 9], 6, 8, 42], done: [24, 26, 20, 18, 18, 60], miss: [24, 60, 24] }, PRI = { tick: 0, pick: 1, touch: 1, done: 2, miss: 3 };
export const Buzz = {
  can: 'vibrate' in navigator && matchMedia('(hover:none) and (pointer:coarse)').matches, on: true, till: 0, pri: 0,
  // 同一时间只留最要紧的一个：失手的两下不会被后面掉高度的一下冲掉
  play(p, pri = 1) { if (!this.on || !this.can || !p) return; const t = performance.now(), a = navigator.userActivation; if (t < this.till && pri < this.pri || a && !a.hasBeenActive) return; try { navigator.vibrate(p); } catch (e) { return; } this.pri = pri; this.till = t + (Array.isArray(p) ? p.reduce((x, y) => x + y, 0) : p) + 40; },
  tool(ph, k = 0) { const p = PAT[ph]; this.play(ph === 'miss' || ph === 'pick' ? p : p[k], PRI[ph]); },
};
export function feel(G, A, o = {}) {
  const live = () => G.state === 'play', was = {}, turn = f => { const w = o.way ? o.way(f) : 1; return w < 0 ? 1 - f.p : f.p; };
  let act = '', h0 = null, end = null, got = false, last = G.tool, far = 0, run = 0, dev = 0, dn = 0, hot = 0;
  // 接过来的函数返回真，表示这一声已经换掉，原来的不用再响
  const take = (n, f) => { const old = was[n] = A[n]; A[n] = (...a) => { if (!(live() && f(...a))) return old.apply(A, a); }; };
  const touch = (v, n) => { got = true; far = run = 0; A.toolTouch(G.tool, v, n); if (G.tool === HM && v < .95) Buzz.play(28, 1); else Buzz.tool('touch', G.tool); return true; };
  const done = w => { end = { k: G.tool, w: end && end.w || w, q: end ? end.q : undefined }; return true; }; // 评分紧接着才出来，等这一步走完再响
  const mine = () => act !== '' && (act !== 'step' || !!h0 || !!G.spray); // 走一步的时候，只有手上正有活才算工具的声音，剧情里的不算
  const miss = () => { end = null; A.toolMiss(G.tool); Buzz.tool('miss'); return true; };
  const flush = () => { if (!end) return; const e = end; end = null; A.toolDone(e.k, e.q == null ? 3 : e.q, e.w); Buzz.tool('done', e.k); };
  take('click', () => { if (G.tool !== WR) return false; if (act === 'down') return touch(); const f = G.held; A.toolTick(WR, f ? clamp(turn(f)) : .5); Buzz.tool('tick', WR); return true; });
  take('grab', () => touch());
  take('zap', () => act === 'down' && G.tool === WD && touch());
  take('clang', (v = 1) => { if (G.tool === HM) return touch(v >= 1 ? 1 : v, o.nth ? o.nth() : 1); if (mine()) done(); return false; });
  take('creak', () => { if (act === 'down' && G.tool === PL) touch(); return false; });
  take('pull', () => mine() && done());
  take('clink', () => mine() && done(G.tool === WR ? 'out' : undefined));
  take('seat', () => mine() && done(G.tool === PL ? 'in' : undefined));
  take('slip', () => mine() && miss());
  take('wrong', () => { if (act === 'down') { Buzz.tool('miss'); o.wrong && o.wrong(G.tool); } return false; });
  take('rate', q => { if (mine()) { if (!end) end = { k: G.tool }; end.q = q; } return false; });
  take('sel', () => { if (act !== 'pick') return false; A.toolPick(G.tool); return true; });
  const loop = was.loop = A.loop; A.loop = (n, v, ...a) => {
    const k = HOLD[n], f = G.held; if (k == null) return loop.call(A, n, v, ...a); if (!A.on) return;
    if (end && end.k === k) { A.toolRest(); return; } // 刚做完，收尾的声音马上就来，不用再响松手那一声
    if (k === OI) { if (f && G.tool === OI) A.toolHold(OI, 1, { ok: v > 0, p: f.p }); else A.toolHold(OI, 0); return; }
    if (!(v > 0)) { if (k === CO) hot = 0; A.toolHold(k, 0); return; }
    if (k === WD) { const w = G.weld || {}, a = (w.dn || 0) - dn, b = (w.dev || 0) - dev; dn = w.dn || 0; dev = w.dev || 0; A.toolHold(WD, v, { off: a > 0 && b >= 0 ? clamp((b / a / (G.fz || 1) - 7) / 16) : 0 }); return; } // 这一步离焊缝多远
    if (!got) touch(); const h = o.hot ? clamp(o.hot()) : 0; A.toolHold(CO, v, { hot: h }); if (hot > .4 && h < .08) { A.toolDone(CO, 3); hot = 0; } else hot = Math.max(hot, h); // 烫的地方喷凉了，叮叮两声
  };
  const quiet = A.quiet; A.quiet = (...a) => { A.toolRest(); return quiet.apply(A, a); };
  // act 记着现在是谁在动：点下、移动、松手、走一步、换工具
  const wrap = (n, tag, post) => { const f = G[n]; if (!f) return; G[n] = function (...a) { const p = act; act = tag; if (!p) h0 = G.held; let r; try { r = f.apply(this, a); } finally { act = p; } if (post) post(...a); if (!p) flush(); return r; }; };
  let px = 0, py = 0;
  wrap('down', 'down', (x, y) => { px = x; py = y; if (G.held && !got) touch(); });
  wrap('move', 'move', (x, y) => { if (live() && G.tool === PL && G.held) { const d = Math.hypot(x - px, y - py); far += d; run += d; if (run > 24) { run = 0; A.toolTick(PL, clamp(far / 150)); } } px = x; py = y; });
  wrap('up', 'up', () => { got = false; if (G.tool < 2 && A.on) A.toolRest(); });
  wrap('step', 'step', () => { if (!G.held && !G.spray) got = false; });
  wrap('pick', 'pick', () => { if (live() && last !== G.tool) Buzz.tool('pick'); last = G.tool; });
  return { was };
}
