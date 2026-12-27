// 火箭四场的打法，接在 play.js 那双手上：const p = drive(new Player(win)); await p.game(540)
//   way    'rule' 照规则打；'old' 不理这一场的新规则，看见什么修什么；'idle' 什么都不做；'key' 只按左下角的键，一处都不修。后两种必须会输
//   quit   先照规则打这么多秒，再撒手：'idle' 或 'key'，看 then
//   lag    每一步多想几秒。慢手用 1
// 只看画面上有的（圈、故障牌、表、键上的字），只用手指点和划；不改游戏里的任何东西
export function drive(p, { way = 'rule', lag = 0, quit = 0, then = 'idle' } = {}) {
  const h = p.hud, L = p.look, G = () => p.w.JH.G, ep = () => G().ep ? G().ep.id : 0, rule = way !== 'old', er = a => (Math.random() - .5) * a, S = t => p.sec(t * p.slow);
  const cards = () => (L.d.cards || []).map(c => c.text || ''), rings = () => (L.d.spots || []).filter(s => p.clear(s)), free = () => h.on && !h.calling && !h.les && !h.one && !L.t && h.host.ready() && h.host.live(), act = () => L.d.act || {};
  const story = p.story.bind(p), fix = p.fix.bind(p); let on = null, M = {}; // M 是这一局记在心里的，开新的一局就清掉
  // 点一个位置：先换工具，再点
  const at = async (k, x, y) => { if (h.tool !== k) { await S(.4); await p.tool(k); } await S(.35); await p.until(() => h.host.ready(), 2); await p.tap(x + er(18), y + er(18)); await p.sec(.35); return !!L.t; };
  if (lag) p.fix = async s => { await p.sec(lag); return fix(s); };

  // 一、加压看漏，记住，泄压，照记的位置去修；鼓包以后松同一路的接头、补、再拧紧
  const one = async () => {
    const locked = h.palBusy || /锁/.test(h.e.pal.textContent); M.leak ||= [];
    if (locked) { M.leak = []; if (rule) return false; const b = (L.d.cards || []).find(c => /包/.test(c.text)); if (!b) return false; const s = G().scr(b.t.a()); await at(p.need(b.t), s.x, s.y); await S(.8); return true; } // 不理规则的：盯着鼓包点，不去松好接头
    if (rule && /冲掉/.test(L.d.objective || '')) { const v = act().v; if (h.held ? v >= .98 : v < .2) { await S(.25 + lag * .4); await p.flip(); } else await p.step(3); return true; } // 塞住了：看着键外面那一圈，满了就放，空了再憋
    if (h.held) { // 加着压：看清楚有哪几处
      const R = rings(); if (R.length) { M.seen = (M.seen || 0) + .1; for (const s of R) if (!M.leak.some(q => Math.hypot(q.x - s.x, q.y - s.y) < 30)) M.leak.push({ x: s.x, y: s.y, k: p.need(s.t) }); }
      if (!rule) { if (R.length) { const s = R[(M.i = (M.i || 0) + 1) % R.length]; await at(p.need(s.t), s.x, s.y); await S(.5); if ((M.try = (M.try || 0) + 1) % 7 === 0) { await S(1); await p.flip(); } return true; } await p.step(6); return true; }
      if (R.length && M.seen > .3) { await S(.9 + lag); M.seen = 0; await p.flip(); await S(.5); return true; } await p.step(6); return true;
    }
    if (rings().length) return false; // 修到一半的还看得见，先接着修
    const q = M.leak[0]; if (q) { if (lag) await p.sec(lag); const ok = await at(q.k, q.x, q.y); if (ok || (q.n = (q.n || 0) + 1) > 1) M.leak.shift(); return true; }
    if (!rule && (M.idle = (M.idle || 0) + 1) < 30) { await p.step(10); return true; } M.idle = 0; if (!free()) return false; await S(.5 + lag); if (free() && !h.held) await p.flip(); return true;
  };
  // 二、绿方框、蓝方框请去哪就去哪（手本来就先点最亮的圈），红了降温也是手本来就会的。不理规则的只修坏处，不管方框
  if (!rule) { const spot = p.spot.bind(p); p.spot = () => { if (ep() !== 2) return spot(); const S = rings().filter(s => !/夹|冻/.test(s.t.label)); return S.find(s => s.top) || S[0]; }; const card = p.card.bind(p); p.card = async () => { if (ep() === 2) { await p.step(6); return; } return card(); }; }
  // 三、四：键什么时候该换，画面上的条和键旁的字说得清（act.want）。修到一半该换了也先放手去换，回来接着修。不理规则的只在头一回教的时候点一下，以后不碰
  const near = p.near.bind(p); p.near = () => near() || rule && ep() > 2 && !!act().want && !h.stuck;
  // 三：甩主爪。看着白针走进绿格就点「甩爪」，手有早有晚：快手差一成秒，慢手差四成多。不理规则的不碰这个键
  const shove = async () => {
    const b = act().beat; if (!b || !rule) return false; if (b.used || b.k > .5 + b.w) { await p.step(4); return true; } if (lag && b.k > .3) { await p.step(6); return true; } /* 慢手看清楚下一荡再点 */
    const to = .5 + er(lag ? .9 : .24) / b.half; await p.until(() => { const c = act().beat; return !c || c.used || c.k >= to || c.k < b.k - .2; }, 4); const c = act().beat; if (!c || c.used || c.k < b.k - .2) return true;
    const r = L.rect(h.e.pal.querySelector('.ring')); await p.tap((r.l + r.r) / 2, (r.t + r.b) / 2); return true;
  };
  const brain = { 1: one, 3: async () => { if (await shove()) return true; if (!rule || rings().some(s => s.top) || L.t) return false; await p.step(4); return true; } }; // 都淹着的时候等它露出来
  p.story = async () => {
    if (on !== G().ep) { on = G().ep; M = {}; } if (ep() > 2 && act().want && !h.les && !h.calling && !h.one) { if (!rule) return false; if (lag) await p.sec(lag * .6); }
    if (await story()) return true; if (!rule && ep() === 2 && free() && !L.t && rings().length && rings().every(s => /夹|冻/.test(s.t.label))) { await p.step(8); return true; } /* 圈是有的，这只手故意不去夹：等着，别报“找不到地方点” */ const f = brain[ep()]; return f && free() ? await f() : false;
  };
  // 撒手的两种：一局里从头撒手，或者打到一半撒手
  const g = { story: p.story, fix: p.fix, spot: p.spot, card: p.card, blank: p.blank, t: 0 }, lazy = () => way === 'idle' || way === 'key' ? way : quit && G().time > quit ? then : '';
  p.story = async () => { const z = lazy(); if (!z) return g.story(); if (z === 'idle') { p.thumb.up(); await p.step(6); return true; } if (L.t) { await g.blank.call(p); return true; } if (await story()) return true; if (ep() === 1 && free() && G().time - g.t > 4) { g.t = G().time; await p.flip(); return true; } await p.step(6); return true; };
  p.fix = async s => lazy() ? false : g.fix.call(p, s); const near2 = p.near; p.near = () => !!lazy() || near2();
  return p;
}
