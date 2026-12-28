// 机甲四场的手：给 play.js 的 Player 补上“什么时候撑住、什么时候放下、踩哪根梁”。全程真手势，不改游戏里的数
//   import { Player } from './play.js'; import { drive } from './mech.js';
//   const p = drive(new Player(window, { slow: 1 }), { style: 'rule' }); await p.game(300); p.free(true);
// style  rule 照画面上的规则打   idle 完全不动   hold 只撑不修   walk 只走不修
//        near 第二场见亮就踩     early / late 第四场早卸、晚卸   never 第四场一直不卸   wrong 硬拔、早迈、拿错工具各犯一次
// think  每次换工具、按键以前多想几秒。眼睛看的都是画面上有的：脚印颜色、横梁颜色、腿上的弧、小图里抬哪只脚
export function drive(p, { style = 'rule', think = 0 } = {}) {
  const G = p.w.JH.G, h = p.hud, L = p.look, tool0 = p.tool.bind(p), flip0 = p.flip.bind(p), story0 = p.story.bind(p), spot0 = p.spot.bind(p), once = new Set(); Object.assign(p, { idle: 0, idleMax: 0, run_: 0, presses: 0 });
  const s = () => G.sim, up = () => s().phase === 'raised', stand = () => s().phase === 'stand', cur = () => L.t && !L.t.done ? L.t : null, first = k => !once.has(k) && !!once.add(k), wait = async n => { const free = !(L.d.spots || []).length && !L.t; await p.step(n); if (free) { p.idle += n / 60; p.run_ += n / 60; p.idleMax = Math.max(p.idleMax, p.run_); } else p.run_ = 0; };
  p.tool = async k => { p.run_ = 0; if (think) await p.sec(think * (.6 + Math.random() * .8)); await tool0(k); };
  const press = async (fast = 0) => { p.run_ = 0; if (!fast) await p.sec((.22 + think * .5) * p.slow); if (!h.on || !(up() || stand())) return; p.presses++; await flip0(); await p.step(4); };
  const others = () => G.faults.filter(f => !f.done && !f.lock && !f.lift && !f.opt && !f.scan && !f.again), lift = () => G.faults.filter(f => !f.done && (f.lock || f.lift));
  const late = () => style === 'late' || style === 'never', shed = () => G.faults.find(f => f.shed && !f.done), limit = () => G.faults.find(f => f.lift && !f.shed && !f.sideways && !f.done);
  // 第四场走哪条路：早卸从头就拆；晚卸先修限位销，桥头裂了再拆
  const plan4 = () => style === 'never' ? limit() : late() ? limit() || (s().nose > s().edge - 5 ? shed() : null) : shed();
  const work = f => f && (f.blocked ? 'lift' : 'do');
  p.near = () => { const q = s(); if (q.k > .5 && L.t && (L.t.lift || L.t.lock) && q.over > (style === 'wrong' ? .93 : .80)) return true; return false; };
  p.spot = () => { const S = (L.d.spots || []).filter(q => p.clear(q)), q = s(), pick = f => f && S.find(a => a.t === f); if (style === 'walk') return null; const z = G.cur; if (z && !z.done && !z.aid && !z.blocked && pick(z)) return pick(z); /* 镜头已经推近在这处，先接着干 */
    if (q.ep === 1) { if (style === 'wrong' && stand() && q.steps < 2 && lift()[0]?.blocked && first('tug' + q.steps)) return pick(lift()[0]); return S.filter(a => !a.t.blocked).sort((a, b) => (up() ? !!b.t.lock - !!a.t.lock : !!a.t.lock - !!b.t.lock) || !!b.t.warm - !!a.t.warm)[0]; }
    const o = others(); if (!up() && o.length) return pick(o[0]); if (q.ep === 2) return pick(G.faults.find(f => !f.done && (f.jam || f.again)) || G.faults.find(f => !f.done && f.scan) || style !== 'near' && !up() && G.faults.find(f => f.opt && !f.done)) || null;
    if (q.ep === 3) { const f = lift()[0]; return f && !f.blocked ? pick(f) : null; } const f = q.gone ? null : plan4(); return f && !f.blocked ? pick(f) : null; };
  const good = () => { const q = s(), m = q.mark; if (!m || !m.ok) return false; if (q.ep !== 2 || style === 'near') return true; const b = q.beam(m.b); return q.lead === 'rr' || !b || b.kind !== 'H' || q.over > .7; };
  p.story = async () => {
    const q = s(); if (G.pre > 0) { await p.step(6); return true; } if (h.calling || h.les || h.one) return story0(); if (!h.on) return false; if (style === 'idle') { await p.step(30); return true; }
    if (q.leaving || !(up() || stand())) { if (cur() && !cur().blocked) return false; if (!L.t && p.spot() && h.host.ready() && q.phase === 'walk' && !p.spot().t.lock) return false; await wait(4); return true; }
    if (style === 'hold') { if (stand()) await press(); else await p.step(20); return true; }
    if (up()) {
      const f = cur(), tired = q.over > (style === 'wrong' ? .93 : .78);
      if (f && (f.lift || f.lock || f.scan) && !f.blocked && !tired) return false; if (f && !tired && !f.blocked) return false;
      if (q.ep === 1 && !G.gate()) { if (tired) { await press(); return true; } if (p.spot()) return false; await wait(4); return true; }
      const s1 = p.spot(); if (s1 && !tired && !(q.ep === 3 && q.lead === 'lf')) return false; if (q.ep === 4 && !q.gone && tired && f) { await press(); return true; }
      if (L.t) { await p.blank(); return true; } if (style === 'wrong' && q.steps > 0 && q.mark && !q.mark.ok && first('early' + q.ep)) { await press(1); return true; }
      if (!G.gate()) { if (tired || q.ep !== 4) await press(); else await wait(4); return true; } if (good()) { await p.sec(.10 * p.slow); await press(1); return true; } if (!q.ready) { await press(); return true; } await wait(3); return true;
    }
    // 站着
    const f = cur(); if (f && !f.blocked) return false; const s1 = p.spot(); if (s1) return false; if (L.t) { if (f?.blocked && f.lift && q.over < .35 && !(f.sideways && q.lead !== 'rf')) { await press(); return true; } await p.blank(); return true; }
    if (style === 'wrong' && first('tool')) { await p.tool(3); }
    if (q.over > .34) { await wait(6); return true; } if (q.ep === 1 && !G.gate() && !lift().some(a => a.blocked || a.warm)) { await wait(6); return true; } if (q.jam || q.home) { await wait(6); return true; } if (q.ep === 4 && q.atEdge && !q.gone && !shed()?.blocked && style !== 'never') { await wait(4); return true; }
    if (q.ep === 2 && q.pt < .5) { await p.step(3); return true; } /* 站稳了先看一眼有没有梁要焊 */
    await press(); return true;
  };
  p.report = () => ({ ep: s().ep, left: s().left, v: Math.round(s().v), cables: s().cables, slip: s().stumbles, buckle: s().buckles, sunk: s().sunk, pod: +(s().worst || 0).toFixed(1), gone: s().gone, why: G.why, idle: +p.idle.toFixed(1), idleMax: +p.idleMax.toFixed(1), presses: p.presses });
  return p;
}
