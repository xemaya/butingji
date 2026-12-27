// 四段测试和结果表。每一行：测了什么、过没过、数字。用法写在 index.html 开头
import { MACHINES } from '../../js/machines.js';
import { Player } from './play.js';
const el = id => document.getElementById(id), box = el('box'), Q = new URLSearchParams(location.search), SIZES = ['764x353', '750x270', '650x390', '844x390', '1360x800'], pc = v => Math.round(v * 100) + '%';
let ch; const breathe = () => new Promise(r => { ch ||= new MessageChannel(); ch.port1.onmessage = r; ch.port2.postMessage(0); }), wait = async (f, ms = 40000) => { const t = performance.now(); while (performance.now() - t < ms) { let v; try { v = f(); } catch (e) { } if (v) return v; await breathe(); } return null; };
const rows = []; let group = '', errs = [];
const say = (name, ok, note = '') => { rows.push({ group, name, ok, note }); paint(); }, now = s => { el('now').textContent = s; };
function paint() { const G = [...new Set(rows.map(r => r.group))]; el('out').innerHTML = G.map(g => `<table><tr><th colspan="3">${g}</th></tr>${rows.filter(r => r.group === g).map(r => `<tr><td>${r.name}</td><td class="${r.ok ? 'ok' : 'no'}">${r.ok ? '过' : '不过'}</td><td>${r.note}</td></tr>`).join('')}</table>`).join(''); }

// 开一页，等它准备好。同时只开一页，换页前先把上一页关掉，显存才还得回去
async function open(url, [w, h], ready) {
  box.replaceChildren(); box.style.width = w + 'px'; box.style.height = h + 'px'; const f = document.createElement('iframe'); f.src = url; box.append(f); errs = []; let last = null;
  const v = await wait(() => { const c = f.contentWindow; if (c !== last || c.document !== last.d0) { if (c.location.href !== 'about:blank') { last = c; c.d0 = c.document; watch(c); } } return ready(c); }); return v ? f.contentWindow : null;
}
function watch(c) { if (c.seenErr) return; c.seenErr = 1; c.addEventListener('error', e => errs.push(e.message || '有文件没载入：' + (e.target.src || e.target.href || '')), true); c.addEventListener('unhandledrejection', e => errs.push(String(e.reason))); const f = c.console.error; c.console.error = (...a) => { errs.push(a.join(' ').slice(0, 160)); f.apply(c.console, a); }; }
const page = (id, size, hard = 0) => open(`../../${id}.html?phone#full-${hard}`, size, c => c.JH && c.JH.G && c.JH.G.hud && c.document.getElementById('boot')?.classList.contains('ok')), noErr = () => { say('没有报错', !errs.length, errs.slice(0, 2).join('；')); };

function sight(p) { // 整局里量到的界面问题
  const B = Object.entries(p.look.bad); say('没有重叠、裁字、出屏，坏处不被压', !B.length, B.map(([k, o]) => `${k}${o.where ? `（${o.where}）` : ''} ${o.n} 次`).join('；') || `量了 ${p.look.n} 次`); const K = Object.entries(p.look.kinds), top = k => K.reduce((a, [n, r]) => r[k] > a[1] ? [n, r[k]] : a, ['', 0]);
  for (const [k, t] of [['hand', '零件没被手挡住'], ['tip', '提示没被手挡住'], ['ui', '零件没被界面挡住']]) { if (k !== 'ui' && p.hud.H >= 600) continue; const [n, v] = top(k); say(t, v < .005, v < .005 ? '0%' : `${n} ${pc(v)}${k === 'ui' ? '，' + p.look.kinds[n].at : ''}`); }
  if (p.look.eyes && p.hud.H < 600) { const E = Object.entries(p.look.eyes).map(([k, e]) => [k + '（' + e.how + '）', e.z / e.n, e.w / e.n]), bad = E.filter(e => e[1] > .1 || e[2] > .2); say('X光屏没被手挡住', !bad.length, (bad.length ? bad : E).map(e => `${e[0]} 坏处 ${pc(e[1])}、整屏 ${pc(e[2])}`).join('；')); }
}
async function game(id, size, o) {
  const w = await page(id, size); if (!w) { say('打得开', false, errs[0] || '四十秒没准备好'); return []; } const K = [];
  for (const side of [1, -1]) { group = `${id} ${size.join('×')} 整局 ${side > 0 ? '右手' : '左手'}`; now(group); const p = new Player(w, { ...o, side }); if (Q.get('want')) w.JH.G.want = Q.get('want'); p.hud.host.again(); const r = await p.game(); say('打完并修好', r.win, `${r.win ? '评级 ' + r.rank : r.end ? r.note : '没打完'}，${r.time} 秒，点了 ${r.taps} 下`); sight(p); noErr(); K.push(p.look.kinds); p.free(true); } return K;
}
async function faults(id, size, o, K = []) {
  if (!K.length) K = await game(id, size, o); const w = await page(id, size, 1); if (w) for (const side of [1, -1]) { now(`${id} ${size.join('×')} 严苛 ${side > 0 ? '右手' : '左手'}`); const p = new Player(w, { ...o, side }); p.hud.host.again(); await p.game(200); K.push(p.look.kinds); p.free(true); }
  group = `${id} ${size.join('×')} 每种故障（标准和严苛、左右手合在一起）`; const A = {}; for (const k of K) for (const n in k) { const a = A[n] ||= { n: 0, m: 0, hand: 0, tip: 0, ui: 0, stuck: 0, how: [] }, b = k[n]; for (const q of ['n', 'm', 'stuck']) a[q] += b[q]; a.how = [...new Set([...a.how, ...b.how])]; if (b.ui > a.ui) a.at = b.at; for (const q of ['hand', 'tip', 'ui']) a[q] = Math.max(a[q], b[q]); }
  for (const n in A) { const a = A[n]; say(`${n}　${a.how.join('、')}`, a.n > 0 && !a.stuck && a.hand < .005 && a.tip < .005 && a.ui < .005, `修好 ${a.n} 次${a.stuck ? `，${a.stuck} 次四十秒没修好` : ''}；${a.m ? `零件被手挡 ${pc(a.hand)}，提示被手挡 ${pc(a.tip)}，` : size[1] < 600 ? '一下就修好，没量手；' : ''}零件被界面挡 ${pc(a.ui)}${a.ui >= .005 ? `（${a.at}）` : ''}`); }
}

async function slips(id, size, o) {
  const w = await page(id, size); group = `${id} ${size.join('×')} 误操作`; now(group); if (!w) { say('打得开', false, errs[0] || ''); return; } const p = new Player(w, { ...o, side: 1 }), h = p.hud, L = p.look, T = p.thumb, n = h.tools.length, bit = () => !!L.t; h.host.again(); await p.sec(.5); while (h.calling) await p.story();
  // 工具栏
  const R = L.rect(h.e.rail), B = h.tools.map(b => L.rect(b)), W = h.W; say(`工具栏 ${n} 件，居中`, Math.abs((R.l + R.r) / 2 - W / 2) < 2, `偏 ${Math.abs((R.l + R.r) / 2 - W / 2).toFixed(1)} 像素`); const s = Math.min(...B.map(b => Math.min(b.r - b.l, Math.min(b.b, h.H) - b.t))); say('每件都够大，手指点得准', s >= 44, `最窄的一边 ${Math.round(s)} 像素`);
  await p.tool(n - 1); say('点工具：拿起来', h.tool === n - 1); const key = k => w.dispatchEvent(new w.KeyboardEvent('keydown', { key: String(k), code: 'Digit' + k })); key(1); const a = h.tool === 0; key(n + 1); say(`数字键 1 到 ${n} 换工具`, a && h.tool === 0 && (key(n), h.tool === n - 1));
  // 等第一处故障
  h.host.again(); await p.step(2); const find = async () => { for (let i = 0; i < 60 && !(h.host.ready() && p.spot()); i++) if (!await p.story()) await p.sec(.5); return p.spot(); }; let q = await find(); if (!q) { say('等到一处故障', false); return; } const tapIt = async (x = 0, y = 0) => { q = await find(); q && await p.tap(q.x + x, q.y + y); await p.sec(.5); }, need = () => p.need(q.t), other = () => { const N = [].concat(h.host.need(q.t)); return h.tools.findIndex((_, i) => !N.includes(i)); };
  const right = async (x, y) => { for (let i = 0; i < 3 && !bit(); i++) { q = await find(); if (!q) return; if (h.tool !== need()) await p.tool(need()); await tapIt(x, y); } }; // 拿对工具再点。坏处可能刚好变了样、要换工具，所以最多三次
  await tapIt(); say('空手点坏处：不咬', !bit()); await p.tool(other()); say('点工具：不会自己咬上去', !bit()); await tapIt(); say('工具不对：不咬', !bit()); await right(); say('工具对了：咬住', bit());
  { T.down(p.home().x, p.home().y); for (let i = 0; i < 8; i++) { T.move(T.x + 3, T.y + 3); await p.step(); } T.up(); await p.sec(.4); say('修到一半抬手：还咬着', bit()); }
  await p.tool(other()); await p.sec(.3); say('咬着时换工具：松开，也不咬', !bit()); await right(); say('换回来再点：又咬住', bit());
  { const e = p.empty(); e && await p.tap(e.x, e.y); await p.sec(.6); say('点空白处：松开', !!e && !bit()); }
  for (const [x, y] of [[24, 12], [-20, 18]]) { await p.until(() => h.host.ready(), 2); if (bit()) await p.blank(); await right(x, y); say(`点偏 ${Math.round(Math.hypot(x, y))} 像素：也咬得住`, bit()); await p.blank(); }
  { const c = h.pz.classList, b = L.rect(h.e.pz); await p.tap((b.l + b.r) / 2, (b.t + b.b) / 2); const on = c.contains('on'), v = L.d.main; await p.sec(1); say('暂停：时间不走', on && L.d.main === v); const g = L.rect(h.pz.querySelector('button')); await p.tap((g.l + g.r) / 2, (g.t + g.b) / 2); say('继续', !c.contains('on')); }
  // 两处挨着：重开一局，每次先等一会儿再修，让坏处攒起来。量最近的两处隔多远；往另一处那边点偏 12 像素，也要认对（两处用同一件工具就无所谓）
  { let m = 1e9, who = '', wrong = 0, bad = ''; h.host.again(); await p.sec(.5); while (h.on) { if (await p.story()) continue;
    if (bit()) { await p.fix({ t: L.t }); continue; } await p.until(() => h.host.ready() && !bit() && (L.d.spots || []).length, 12); h.host.home(); await p.sec(2); const S = (h.host.ready() && !bit() && L.d.spots) || []; for (const a of S) for (const b of S) { if (a === b) continue; const d = Math.hypot(a.x - b.x, a.y - b.y); if (d < m) { m = d; who = `${L.kind(a.t)}和${L.kind(b.t)}`; } if (d > 40 && p.need(a.t) !== p.need(b.t) && h.host.find(a.x + (b.x - a.x) / d * 12, a.y + (b.y - a.y) / d * 12) === b.t) { wrong++; bad = `，点${L.kind(a.t)}认成${L.kind(b.t)}（隔 ${Math.round(d)}）`; } }
    const s = p.spot(); if (s) await p.fix(s); else if (!bit()) await p.card(); }
    say('两处挨着：点哪处认哪处', !wrong, m < 1e9 ? `最近的两处隔 ${Math.round(m)} 像素（${who}）${m < 40 ? '，手指分不开，点中哪处都要能接着修' : ''}${wrong ? `，认错 ${wrong} 次${bad}` : ''}` : '没碰到同时坏两处'); }
  p.free(true); const v = await page(id, size, 1); if (v) { const p2 = new Player(v, o); p2.hud.host.again(); for (let i = 0; i < 60 && !(p2.hud.host.ready() && p2.spot()); i++) if (!await p2.story()) await p2.sec(.5); const s = p2.spot(); if (s) { const want = !!v.document.querySelector('.h-tool.want'); await p2.tool(p2.need(s.t)); const c = p2.spot(); await p2.tap(c.x, c.y); await p2.sec(.6); say('严苛：没有提示，也能修', !want && !!p2.look.t && !p2.look.seen(p2.hud.e.tip)); } p2.free(true); } noErr();
}

// 窗口在后面时浏览器不走动画，换成自己推
const later = f => { const m = new MessageChannel(); m.port1.onmessage = f; m.port2.postMessage(0); }, pump = c => { let t = 0; c.requestAnimationFrame = f => { const go = () => { if(c.closed || !c.frameElement?.isConnected)return; performance.now() - t < 16 ? later(go) : f(t = performance.now()); }; later(go); return 1; }; };
async function flow(id, size, o) { // 从外壳页一路点进去
  group = `${id} ${size.join('×')} 从主界面进出`; now(group); const keep = { ...localStorage }; try {
    const w = await open('../../index.html?phone', size, c => c.frames[0] && c.frames[0].HOME); if (!w) { say('主界面打得开', false, errs[0] || ''); return; } say('主界面打得开', true); const home = w.frames[0], H = home.HOME, el = q => home.document.querySelector(q); let seen = null; pump(home); watch(home);
    const till = (f, ms) => wait(() => { const c = el('iframe')?.contentWindow; if (c && c.document !== seen && c.location.href !== 'about:blank') { seen = c.document; pump(c); watch(c); } return f(c); }, ms); // 机器页一开始载入就接上
    say('开场走完，出主界面', !!(await till(() => !el('#boot-desk'), 12000)) && H.desk.mode === 'home');
    el('.desk-grid').click();
    const i = MACHINES.findIndex(m => m.id === id);
    el('[data-action="pick-'+i+'"]').click();
    say('点选关，看得到机器', H.s.state==='title' && H.desk.mode==='machine');
    say('滑得到这一台', !!(await till(() => H.s.cur === i && H.s.aim === i, 8000)), MACHINES[i].name);
    for (const again of [0, 1]) {
      await till(() => false, 500); el('#go').click();
      if (id==='v8'){
        const board=await till(c=>H.s.state==='play' && c?.document?.querySelector('.pk-choose[data-ready="1"]'),18000);
        say('看得见五场比赛',board?.querySelectorAll('[data-race]').length===5);
        board?.querySelector('[data-act=go]').click();
      }
      const m = await till(c => H.s.state === 'play' && c && c.JH && c.JH.G.hud.on && c); say(again ? '退出以后再进来' : '点开始进得去', !!m); if (!m) return; const p = new Player(m, o);
      if (!again && id==='v8') {
        // 弹层延迟接收触摸，防止最后一敲穿透结算。
        for(let n=1;n<=5;n++){
          const race=m.JH.G.raceId, r=await p.game();
          say('第'+race+'场冲线',r.win,r.delta+' 米');
          const result=await till(c=>c?.document.querySelector('.pk-finish[data-ready="1"]'),6000);
          if (!r.win || !result){p.free();return;}
          result.querySelector('[data-act='+(n===5?'exit':'next')+']').click();
        }
      } else if (!again) { const r = await p.game(); say('打完，出结算', r.win, `评级 ${r.rank}，${r.time} 秒`); const E = p.hud.end.querySelectorAll('button'), last = E[0].classList.contains('gone'); say(last ? '有“再来、退出”，没有下一台' : '有“下一台、再来、退出”', [...E].every(b => last && b === E[0] || p.look.seen(b))); E[2].click(); } else { p.hud.pause(true); await p.step(2); p.hud.pz.querySelectorAll('button')[2].click(); } p.free();
      say(again ? '修到一半退出，回主界面' : '退出，回主界面', !!(await till(() => H.s.state === 'title', 5000))); if (!again) say('评级盖在名字旁边', !!el('.po.on .bd')); await till(() => false, 1200);
    } noErr();
  } finally { for (const k of Object.keys(localStorage)) if(k.startsWith('butingji.') && !(k in keep))localStorage.removeItem(k); for (const k in keep) if(k.startsWith('butingji.'))localStorage.setItem(k, keep[k]); } // 测试打出来的成绩不留下
}

async function run(q) {
  rows.length = 0; const S = (q.size === 'all' ? SIZES : (q.size || SIZES[0]).split(',')).map(s => s.split('x').map(Number)), D = !q.do || q.do === 'all' ? ['game', 'faults', 'slips', 'flow'] : q.do.split(','), o = { slow: +q.slow || 1, watch: !!q.watch }; document.title = '在测'; window.DONE = false; const t0 = performance.now();
  for (const z of S) { let K; try { if (D.includes('game')) K = await game(q.id, z, o); if (D.includes('faults')) await faults(q.id, z, o, K); if (D.includes('slips')) await slips(q.id, z, o); if (D.includes('flow') && z === S[0]) await flow(q.id, z, o); } catch (e) { say('测试跑完', false, String(e.stack || e).slice(0, 400)); } }
  box.replaceChildren(); box.style.width = box.style.height = 0; const n = rows.filter(r => !r.ok).length; document.title = n ? `${n} 处不过` : '全部通过'; now(`${document.title}，用了 ${Math.round((performance.now() - t0) / 1000)} 秒`); window.DONE = true; return report();
}
const report = window.report = () => rows.map((r, i) => `${!i || rows[i - 1].group !== r.group ? `\n## ${r.group}\n` : ''}${r.ok ? '过　' : '不过'} ${r.name}${r.note ? '：' + r.note : ''}`).join('\n') + `\n\n${document.title}`; // 给控制台看的同一张表

const F = el('f'); F.id.innerHTML = MACHINES.map(m => `<option value="${m.id}">${m.name}</option>`).join(''); for (const [k, v] of Q) if (F[k]) F[k].type === 'checkbox' ? F[k].checked = !!v : F[k].value = v;
F.addEventListener('submit', e => { e.preventDefault(); run(Object.fromEntries(new FormData(F))); }); window.run = run; if (Q.has('do')) run(Object.fromEntries(Q));
