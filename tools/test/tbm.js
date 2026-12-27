// 盾构机四场的试玩手，跑整局的脚本会先 await drive(p) 再 p.game()。
// 第四场的表骗人时，界面不再告诉人该往哪边换。小表盖上「表不准」以后，左手改看地面：
// 读的是征兆模型自己的幅度 G.body.sign（落土、冒泥、地面拱起都照它画，画多少就是多少），不读 want，也不读真土压
// p.policy 有值时换成一种固定打法，用来量规则有没有分量：
//   signs 全程只看征兆      gauge 全程只照表针（楼脚那场看天平）换挡      redline 同 gauge，第一场的「停推」也不理
//   （默认那档还会看故障牌：写着修不了就先等。）
//   trust / anti 第一场只看图纸：写空就停、写实不停 / 反着来。都要等塌了、抱死了才改口
//   endidle / endmash / endrand 第四场收尾守金格时不按 / 一秒点四五下 / 不看表隔半秒到一秒多点一下
//   endlate 收尾先傻站六秒，掉出去了再照正常打法救
//   still 来电和教学以外什么都不碰
//   push / vent 一直推进 / 一直排土      idle 只换挡不修      deaf 左下角冒出来的词拖 14 秒才点
export async function drive(p) {
  const how = p.policy || '', G = p.w.JH.G, step = p.step, flip = p.flip, story = p.story, own = ['signs', 'gauge', 'redline', 'push', 'vent'].includes(how);
  let wait = 0, finger = null, slowed = null;
  // 另一只拇指真的点在键上，盖住了就点不到
  const press = () => {
    const h = p.hud, r = p.look.rect(h.e.pal.querySelector('.ring')), x = (r.l + r.r) / 2, y = (r.t + r.b) / 2, to = p.w.document.elementFromPoint(x, y);
    if (!h.e.pal.contains(to)) { p.look.worst('左下换挡被遮住'); return; }
    const e = { pointerId: 8, pointerType: 'touch', isPrimary: !p.thumb.on, button: 0, buttons: 1, bubbles: true, cancelable: true, clientX: x, clientY: y };
    to.dispatchEvent(new p.w.PointerEvent('pointerdown', e)); finger = { to, e, n: 4 }; p.dualTaps++;
  };
  const omen = () => { const k = G.body.sign; return k > .3 ? true : k < -.3 ? false : null; };
  const needle = () => { const s = G.sim, v = s.pressure; if (s.legs) { const k = s.w > .6 ? 1 : s.w < -.6 ? -1 : 0; return s.test ? s.test.pos > .3 ? true : s.test.pos < -.3 ? false : null : k && s.str[k > 0 ? 1 : 0] > .72 ? k > 0 : null; } return v > .645 ? true : v < .355 ? false : null; };
  // 固定策略用于反例。比较真假仪表时只在仪表被改的阶段改变观察依据。
  const paired=how==='pairedSigns'||how==='pairedGauge';
  const wish = () => paired && G.sim.lie && G.sim.noticed ? (how==='pairedGauge'?needle():omen()) : how === 'push' ? false : how === 'vent' ? true : how === 'signs' ? omen() : how === 'gauge' || how === 'redline' ? needle() : G.sim.lie && G.sim.noticed ? omen() : null;
  // 第四场收尾：小图上只剩一段金格。看见指针离了正中往外走，反应一下再点
  const fin = () => G.ep === 4 && !!G.sim.aim && p.hud.live(); let due = 0, idle = 0;
  const steer = () => {
    if (how === 'endidle' || how === 'still') return; const h = p.hud, v = G.sim.pressure - .5; if (how === 'endlate' && (idle += 1 / 60) < 6) return;
    if (how === 'endmash' || how === 'endrand') { if ((due -= 1 / 60) <= 0) { due = how === 'endmash' ? .14 + Math.random() * .16 : .5 + Math.random() * .8; press(); } return; }
    if (h.held ? v > -.03 : v < .03) { wait = 0; return; } if ((wait += 1 / 60) > .33 * p.slow) { wait = 0; press(); }
  };
  const shift = () => {
    if (finger) { if (--finger.n <= 0) { finger.to.dispatchEvent(new p.w.PointerEvent('pointerup', { ...finger.e, buttons: 0 })); finger = null; } return; }
    const h = p.hud; if (!h.live() || h.one || h.les || h.calling || h.stuck || h.pid != null) { wait = 0; return; }
    if (fin() && !own) return steer();
    const to = wish(); if (to == null || to === !!h.held) { wait = 0; return; } if ((wait += 1 / 60) > .35 * p.slow) { wait = 0; press(); }
  };
  // look 不认识画布上自己画的图和字，这里补查：互相压着、压到按钮；左下喊话和小图亮的方向打架
  const box = e => { if (!e || e.classList.contains('off') || !e.offsetWidth || getComputedStyle(e).opacity < .1) return null; const r = p.look.rect(e); return [r.l, r.t, r.r, r.b]; };
  const over = (a, b) => a && b && Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 3 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 3;
  let clash = 0; const audit = () => {
    const h = p.hud, E = h.e, M = G.marks; if (!h.live() || h.calling || h.les) return;
    const ui = [['小图', E.mini], ['故障牌', E.cards], ['喊话', E.say], ['工具栏', E.rail], ['头像', E.pal]].map(([n, e]) => [n, box(e)]);
    const own = M.words.map(q => [q[4], q]); if (M.chart) own.push(['地层图', M.chart]);
    own.forEach(([n, q], i) => { if (q[0] < 0 || q[2] > h.W) p.look.worst(n + ' 出屏'); for (const [m, r] of [...ui, ...own.slice(i + 1)]) if (over(q, r)) p.look.worst(n + ' 压着 ' + m); });
    const t = E.say.classList.contains('off') ? '' : E.say.textContent, a = p.look.d.act, to = a && a.want ? !h.held : null;
    clash = to != null && (to ? /点?推进|推高/.test(t) : /排土|放低/.test(t)) ? clash + 1 : 0; if (clash === 4) p.look.worst('喊话和小图打架：' + t);
  };
  p.step = async (n = 1) => { for (let i = 0; i < n; i++) { await step.call(p, 1); shift(); if (p.k % 6 === 0) audit(); } };
  if (own) p.flip = async () => p.hud.les ? flip.call(p) : p.step(6);
  // 牌上写着「要高压」「压着，修不了」就先等，和真人一样；只认红线的打法不看牌
  const shut = t => /要[高低]压|过头了|修不了/.test(t.label);
  if (!how || paired || how === 'signs' || how === 'deaf') { const fix = p.fix; p.fix = async s => { const f = p.look.t || s.t; if (shut(f)) { await p.step(6); return true; } return fix.call(p, s); }; }
  if (how === 'idle') p.fix = async () => { await p.sec(1); return true; };
  // 左下角问「停推」：默认打法看刀盘边上写的、转弧画的，和图纸写什么无关。塌了一块就谁都知道是空的
  const judge = async () => {
    const h = p.hud, say = h.e.say.classList.contains('off') ? '' : h.e.say.textContent, at = G.map?.cells[G.map.at];
    if (!at || G.map.at === 0 || /先停推/.test(say)) return true;
    if (how === 'trust') return at.paper === '空'; if (how === 'anti') return at.paper === '实';
    const seen = () => G.marks.words.map(q => q[4]).join(); if (!/空转|发沉/.test(seen())) return false; await p.sec(.4 * p.slow); return /空转/.test(seen());
  };
  p.story = async () => {
    const h = p.hud;
    if (how === 'still' && !h.calling && !h.les) { await p.step(6); return true; }
    if (fin() && !own && !h.calling && !h.les) { await p.step(6); return true; }
    if (h.one?.text === '停推' && !h.calling && h.live() && !await judge()) { await p.step(6); return true; }
    return story.call(p);
  };
  if (how === 'still') p.fix = async () => { await p.step(6); return true; };
  if (how === 'deaf' || how === 'redline') p.story = async () => {
    const h = p.hud; if (h.one && !h.calling) { if (how === 'deaf' ? slowed !== h.one : G.ep === 1) { slowed = h.one; await p.sec(how === 'deaf' ? 14 : 1); return true; } } return story.call(p);
  };
}
