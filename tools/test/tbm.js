// 盾构机四场的试玩手。每台机器的通用手法在 play.js，这里只管左手什么时候推、什么时候停，和本章独有的几个动作。
// 判断只用屏幕上看得见的东西：刀盘边上的字、右上小图画出来的柱子和黄影、地面冒泥还是掉土。
//   p.policy  不写是正常打法。固定打法用来量规则有没有分量：
//     idle 什么都不碰      push 一直推，右手照修      stop 一开局就停，不再推      dial 只切档不修
//     trust 第一场只信图    anti 第一场跟图反着来（都是塌了、抱死了才改口）    blind 第一场只信图，永不改口       soft 第一场听见发沉也停
//     one 第二场总留一处伤，扶着过柱子
//     under 第二场专挑柱子底下停     rush 第二场不修，扶着冲过去
//     never 第三场一次也不问        spam 第三场走一环问一次    bold 第三场只在近处问一次
//     gauge 第四场只看表    wait 第四场敲开硬壳后放手不动            ace 每场做到巧处的老手    wrong 每种活先拿错一次工具
export async function drive(p) {
  const how = p.policy || '', G = p.w.JH.G, step = p.step, story = p.story;
  let finger = null, wait = 0, idle = 0; const wrong = new Set(); p.log = [];
  const note = s => { p.log.push(G.time.toFixed(1) + ' ' + s); };
  // 另一只拇指真的点在键上，盖住了就点不到
  const press = () => {
    const h = p.hud, r = p.look.rect(h.e.pal.querySelector('.ring')), x = (r.l + r.r) / 2, y = (r.t + r.b) / 2, to = p.w.document.elementFromPoint(x, y), was = h.held;
    if (!h.e.pal.contains(to)) { p.look.worst('左下换挡被遮住'); return; }
    const e = { pointerId: 8, pointerType: 'touch', isPrimary: !p.thumb.on, button: 0, buttons: 1, bubbles: true, cancelable: true, clientX: x, clientY: y };
    to.dispatchEvent(new p.w.PointerEvent('pointerdown', e)); finger = { to, e, n: 4 }; p.dualTaps++;
    if (h.held === was) p.look.worst('按下左下角没有马上换档'); note((h.held ? '停推' : '推进') + ' @' + G.sim.pos.toFixed(2));
  };
  const words = () => G.marks.words.map(q => q[4]).join();
  // ---- 每一场左手想要哪一档：真是停，假是推，空是不动 ----
  const one = () => {
    const s = G.sim, L = G.law, z = L.z, w = words();
    if (how === 'trust' || how === 'anti') {
      if (z && s.shocks === (z.k0 ??= s.shocks) && !s.jam && !z.jam) { const say = (z.paper === '空') === (how === 'trust'); if (say && s.halted && !L.fault && G.time - (z.t0 ??= G.time) < 1) return true; if (!L.fault) return say; }
      if (s.jam && z) z.jam = 1;
    }
    if (how === 'soft' && z && !z.empty && !z.jam) { if (s.jam) z.jam = 1; else if (s.halted || /发沉/.test(w)) return true; }
    if (how === 'blind') { if (L.fault) return true; if (s.jam) return null; return z ? z.paper === '空' : false; }
    if (L.fault) return true; if (/空转/.test(w)) return true; if (s.halted && !s.jam) return z?.empty ? null : false; return null;
  };
  // 右上画着柱子和空当：空当里停下修，柱子底下不停。快顶上柱子了就不再停
  const two = () => {
    const s = G.sim, L = G.law, H = L.hurts, near = L.pillars.some(q => s.pos > q.a - .18 && s.pos < q.b);
    if (how === 'ace') { if (L.carried || near) return near ? false : H.length > 0; return H.length > 1; } if (how === 'under') return L.under ? true : false; if (how === 'rush') return false;
    if (near) return false; return H.length > (how === 'one' ? 1 : 0);
  };
  // 右上的黄影是人可能在的地方。还宽就停下问，问过了换个地方再问；听准了就推到门口停下
  const three = () => {
    const s = G.sim, L = G.law; if (L.done) return null; if (L.latch >= 0) return true;
    if (L.mud && s.pos > 7) return true; if (s.ram > .4) return true; if (s.halted && L.touch) return L.sure || how !== 'never' ? true : null;
    if (how === 'never') return s.shocks > 0;
    if (L.sure) return false; if (L.leak && s.halted) return s.pos < 9 ? false : true;
    if (L.asks !== s.a0) { s.a0 = L.asks; s.p0 = s.pos; } if (L.echo || L.echoT != null) return true;
    const stops = how === 'spam' ? null : how === 'bold' || how === 'ace' ? [9.8] : [.2, 6.4, 9.4], next = stops ? stops[Math.min(L.asks, stops.length - 1)] : 0;
    if (how === "ace" && L.asks) return s.pos >= Math.max(L.lo - 2, s.p0 + 1.1); if (how === 'spam') return L.leak ? false : s.pos - (L.asks ? s.p0 : -2) > 1; if (L.asks >= stops.length) return s.pos - s.p0 > 1.1;
    return s.pos >= next;
  };
  // 只看地面：sign 就是屏幕上冒泥掉土的多少。gauge 只看表针
  const four = () => {
    const s = G.sim, L = G.law, g = how === 'gauge' ? (s.gauge > .72 ? 1 : s.gauge < .28 ? -1 : 0) : G.body.sign, f = G.faults.find(f => !f.done);
    if (s.hold) { if (how === 'wait') return L.open ? null : true; return !L.open; }
    if (how === 'ace' && (L.lie === 'early' || L.early && L.mode === 'high')) return true; if (g > .3) return true; if (g < -.3) return false; if (f?.parked || f && 'barred' in f) return s.halted || g > .1 ? true : how === 'gauge' ? null : null; return false;
  };
  const wish = () => {
    if (how === 'push') return false; if (how === 'stop') return true; if (how === 'idle') return null;
    return [one, two, three, four][G.ep - 1]();
  };
  const shift = () => {
    if (finger) { if (--finger.n <= 0) { finger.to.dispatchEvent(new p.w.PointerEvent('pointerup', { ...finger.e, buttons: 0 })); finger = null; } return; }
    const h = p.hud; if (!h.live() || h.calling || h.pid != null) { wait = 0; return; }
    const to = wish(); if (to == null || to === !!h.held) { wait = 0; return; } if ((wait += 1 / 60) > .45 * p.slow) { wait = 0; press(); }
  };
  // 只能看的时间：没有活可干，左手也不用动，也没在选
  p.idleSum = 0; p.idleMax = 0;
  const watch = () => { const h = p.hud; if (!h.live() || h.calling) { idle = 0; return; } const can = h.host.ready() && G.faults.some(f => !f.done && !f.barred && (!G.cur || G.cur === f)), busy = can || wait > 0; if (busy) { idle = 0; return; } idle += 1 / 60; p.idleSum += 1 / 60; if (idle > p.idleMax) { p.idleMax = idle; p.idleAt = G.sim.pos; } };
  const box = e => { if (!e || e.classList.contains('off') || !e.offsetWidth || p.w.getComputedStyle(e).opacity < .1) return null; const r = p.look.rect(e); return [r.l, r.t, r.r, r.b]; };
  const over = (a, b) => a && b && Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 3 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 3;
  const audit = () => {
    const h = p.hud, E = h.e, M = G.marks; if (!h.live() || h.calling) return;
    const ui = [['小图', E.mini], ['故障牌', E.cards], ['喊话', E.say], ['工具栏', E.rail], ['头像', E.pal]].map(([n, e]) => [n, box(e)]);
    for (const q of M.words) { if (q[0] < 0 || q[2] > h.W) p.look.worst(q[4] + ' 出屏'); for (const [m, r] of ui) if (over(q, r)) p.look.worst(q[4] + ' 压着 ' + m); }
    if ((p.look.d.cards || []).length > 2) p.look.worst('故障牌超过两块');
  };
  p.step = async (n = 1) => { for (let i = 0; i < n; i++) { await step.call(p, 1); shift(); watch(); if (p.k % 6 === 0) audit(); if (p.onframe) await p.onframe(); } };
  const fix = p.fix;
  p.fix = async s => {
    const f = p.look.t || s.t;
    if (how === 'idle' || how === 'dial' || how === 'rush' && !f.special || how === 'stop' && f.barred) { await p.step(12); return true; }
    // 门栓要先搭上手，等里面数到三
    if (f.barred && f.i != null && G.sim.halted) { if (p.look.t !== f) return fix.call(p, s); await p.step(2); return true; }
    if (f.barred) { await p.step(6); return true; }
    const k = f.constructor.name + f.st;
    if (how === 'wrong' && !wrong.has(k) && !p.look.t) { wrong.add(k); const bad = (p.need(f) + 2) % 6; note('拿错工具点 ' + f.label); await p.tool(bad); const q = (p.look.d.spots || []).find(q => q.t === f); if (q) await p.tap(q.x, q.y); await p.sec(.5); return true; }
    if (f.special) return p.special(f);
    const st = f.st, r = await fix.call(p, s); if (f.done || f.st !== st) note('修 ' + (f.label || '') + (f.done ? ' 好' : ' ' + f.st)); return r;
  };
  // 扶楼：看哪边窗框低，手往哪头去。按住不放，歪过去了再往回带
  p.special = async f => {
    const h = p.hud, T = p.thumb; if (!p.look.t) { const k = p.need(f); if (h.tool !== k) { await p.sec(.4 * p.slow); await p.tool(k); } await p.until(() => h.host.ready(), 1); const q = (p.look.d.spots || []).find(q => q.t === f); if (!q) { await p.step(6); return true; } await p.tap(q.x, q.y); await p.sec(.3); if (p.look.t !== f) return false; note('扶楼'); }
    const c = { x: h.W * .72, y: h.H * .5 }; T.down(c.x, c.y); let k = 0, see = 0, due = 0;
    while (h.live() && p.look.t === f && !f.done && G.law.hurts.length && (G.law.under || G.law.next && G.law.next.a - G.sim.pos < .7 && !G.sim.halted)) {
      if ((due -= 1 / 60) <= 0) { due = .16 * p.slow; see = G.sim.tilt; } // 眼睛隔一会儿才看准一回
      const to = Math.max(-1, Math.min(1, see * 1.7)) * 70; k += Math.max(-7, Math.min(7, to - k)); T.move(c.x + k * .91, c.y + k * .41); await p.step();
    }
    T.up(); await p.step(3); if (p.look.t === f && !f.done && !G.law.under) await p.blank(); return true;
  };
  p.story = async () => {
    if (how === 'idle' && !p.hud.calling) { await p.step(6); return true; }
    return story.call(p);
  };
}
