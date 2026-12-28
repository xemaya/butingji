// V8 四场赛事：选场和赛后。两张界面都是一块车队计时牌，挂在 document.body 上，后面的 3D 照常画
// 只管画和收手指，不读写存档、不碰游戏。样式在 css/paddock.css，类名都以 pk- 开头
import { SHORT, PIT, CORNERS, course } from './sim.js';
import { trackPosition } from './dash.js';
const NS = 'http://www.w3.org/2000/svg';
const h = (tag, cls, attrs = {}, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; if (tag === 'button') e.type = 'button'; for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]); e.append(...kids.filter(k => k != null && k !== false)); return e; };
const s = (tag, attrs, ...kids) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.append(...kids); return e; };
const num = v => v != null && Number.isFinite(+v), m0 = v => Math.abs(+v).toFixed(1), sign = v => (+v < 0 ? '−' : +v>0?'+':'') + m0(v);
const side = v => (+v < 0 ? '落后' : '领先') + m0(v) + '米';
const clock = t => { const d = Math.max(0, Math.round(t * 10)), q = Math.floor(d / 600); return `${q}:${((d - q * 600) / 10).toFixed(1).padStart(4, '0')}`; };

// 屏幕上还按着一根手指时，第二根手指点按钮没有 click，所以和 hud.js 一样自己认抬手；键盘和脚本的 click 照收
const press = (e, f) => {
  let id = null;
  e.addEventListener('pointerdown', v => { if (e.closest('.pk')?.dataset.ready !== '1') return; id = v.pointerId; });
  e.addEventListener('pointercancel', () => { id = null; });
  e.addEventListener('pointerup', v => { if (v.pointerId !== id) return; id = null; const r = e.getBoundingClientRect(); if (v.clientX > r.left - 8 && v.clientX < r.right + 8 && v.clientY > r.top - 8 && v.clientY < r.bottom + 8) f(); });
  e.addEventListener('click', v => { if (!v.detail && e.closest('.pk')?.dataset.ready==='1') f(); });
  return e;
};
const button = (cls, act, label, f, ...kids) => press(h('button', cls, { 'data-act': act, 'aria-label': label }, ...(kids.length ? kids : [label])), f);

// 赛道图：和局内右上角的小图同一条线。每场点亮自己那一段
const ZONE = {
  1: [[0,560],[1050,1590]], 2: CORNERS.filter(c=>c.left).map(c=>[c.a,c.b]),
  3: [[PIT-160,PIT+80]], 4: [[0,SHORT]],
};
const point = (m,id)=>trackPosition(m,id).map(v=>v.toFixed(1)).join(' ');
function path(start,end,id) {
  const p=[];
  for(let d=start;d<end;d+=15) p.push(point(d,id));
  p.push(point(end,id));
  return 'M'+p.join('L');
}
function track(id){
  const [x,y]=trackPosition(0,id);
  return s('svg',{viewBox:'0 0 112 54',class:'pk-track','aria-hidden':'true'},
    s('path',{d:path(0,course(id).lap,id),class:'road'}),
    ...(ZONE[id]||[]).map(q=>s('path',{d:path(...q,id),class:'zone'})),
    s('path',{d:'M'+(x-1)+' '+(y-5)+'l2 10',class:'flag'}));
}
function graph(series) {
  if(!series || series.length<2)return null;
  const peak=Math.max(4,...series.map(Math.abs));
  const path=series.map((v,i)=>(i?'L':'M')+(i*340/(series.length-1)).toFixed(1)+' '+(19-15*v/peak).toFixed(1)).join('');
  return s('svg',{class:'pk-history', viewBox:'0 0 345 38', preserveAspectRatio:'none',
    role:'img','aria-label':'领先变化，最低 '+side(Math.min(...series))+'，最高 '+side(Math.max(...series))},
    s('path',{d:'M0 19H345',stroke:'#d3ddd580','stroke-dasharray':'4 4'}),
    s('path',{d:path+'V19H0Z',fill:'currentColor',opacity:'.13',stroke:'none'}),
    s('path',{d:path,'stroke-width':'2.5'}),
    s('circle',{cx:340,cy:19-15*series.at(-1)/peak,r:3.2,fill:'#fff1bf',stroke:'none'}));
}

let cur = null; // 正开着的那一层
export function closeRace() {
  const c = cur; if (!c) return; cur = null; clearTimeout(c.t);
  c.el.dataset.ready = '0'; c.el.inert = true; c.el.classList.remove('on'); setTimeout(() => c.el.remove(), 220);
  if (c.back?.isConnected) c.back.focus?.({ preventScroll: true });
}
// 先关再回调，队长那边不用另外收；一层只回调一次
const leave = (el, f, ...a) => { if (cur?.el !== el) return; closeRace(); f?.(...a); };
function open(kind, label, wait, ...kids) {
  closeRace();
  const el = h('section', 'pk pk-' + kind, { role: 'dialog', 'aria-modal': 'true', 'aria-label': label, tabindex: '-1', 'data-pk': kind, 'data-ready': '0' }, ...kids), back = document.activeElement;
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'wheel', 'keydown', 'keyup']) el.addEventListener(t, e => e.stopPropagation(), { passive: true }); // 不漏给后面的游戏
  document.body.append(el); el.getBoundingClientRect(); el.classList.add('on'); el.focus({ preventScroll: true });
  cur = { el, back, t: setTimeout(() => { el.dataset.ready = '1'; }, wait) };
  return el;
}
const ICON = () => s('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, s('path', { d: 'M14.5 5.5 8 12l6.5 6.5' }));
const hardTag = hard => hard ? h('b', 'pk-hard', {}, '严苛') : null;

export function chooseRace({ races = [], selected, hard = false, records, onRace, onExit } = {}) {
  const rec = id => records?.[id] || null, won = id => !!rec(id)?.rank, todo = races.find(r => !won(r.id));
  let now = races.find(r => r.id === +selected) || todo || races[0], el;
  const rows = races.map(r => {
    const q = rec(r.id), has = q && num(q.delta), next = r === todo;
    const said = [`第${r.id}场 ${r.title}`, has ? `最好${side(q.delta)}` : q?.legacy ? '旧赛制已赢' : '还没跑过', q?.rank ? `评级${q.rank}` : '', next ? '建议先跑' : ''].filter(Boolean).join('，');
    const b = h('button', 'pk-row' + (next ? ' next' : ''), { 'data-race': r.id, 'data-won': won(r.id) ? '1' : '0', 'aria-label': said },
      h('i', 'pk-no', {}, String(r.id)), h('span', 'pk-name', {}, r.title), has ? h('span', 'pk-gap'+(won(r.id)?'':' behind'), {}, sign(q.delta), h('small', '', {}, '米')) : q?.legacy ? h('span','pk-todo',{},'旧赛制') : next ? h('span', 'pk-todo', {}, '先跑这场') : null, h('b', 'pk-rk', {}, q?.rank || ''));
    return press(b, () => { now = r; show(); });
  });
  const map = h('div', 'pk-map'), brief = h('p', 'pk-brief'), goal = h('p', 'pk-goal'), go = button('pk-go', 'go', '出发', () => now && leave(el, onRace, now.id));
  const show = () => {
    rows.forEach((b, i) => b.setAttribute('aria-pressed', String(races[i] === now))); if (!now) { go.disabled = true; return; }
    map.replaceChildren(h('div','pk-threshold',{},h('strong','',{},(course(now.id).lap*now.laps/1000).toFixed(1)+' km'),
      h('span','',{},'S 车距 +'+now.medals[2]+' m')),track(now.id)); brief.textContent = now.brief || '';
    goal.replaceChildren(...[now.laps ? h('b', '', {}, `${now.laps} 圈`) : null, now.goal || ''].filter(Boolean)); go.setAttribute('aria-label', `出发，第${now.id}场 ${now.title}`);
  };
  show();
  el = open('choose', '选择场次', 120,
    h('div', 'pk-board', {}, h('header', '', {}, h('strong', '', {}, '小野 · 八号车'), hardTag(hard), h('span', '', {}, `赢下 ${races.filter(r => won(r.id)).length}/${races.length}`)), h('div', 'pk-rows', { role: 'group', 'aria-label': '四场赛事' }, ...rows)),
    h('div', 'pk-top', {}, map, button('pk-x', 'exit', '返回选关', () => leave(el, onExit), ICON())),
    h('div', 'pk-foot', {}, h('div', 'pk-text', { 'aria-live': 'polite' }, brief, goal), go));
  el.addEventListener('keydown',e=>{
    const step=({ArrowUp:-1,ArrowDown:1})[e.code];
    if (step) {
      e.preventDefault(); now=races[(races.indexOf(now)+step+races.length)%races.length];
      show();rows[races.indexOf(now)].focus({preventScroll:true});
    } else if(e.code==='Enter' && (e.target===el||rows.includes(e.target))) {
      e.preventDefault();go.click();
    }
  });
}

export function finishRace({ race = {}, hard = false, won = false, delta = 0, rank = '', series, chapterFinish=false, broken=false, best = false, previous = null, reason = '', highlight = '', time, maxSpeed, onRetry, onRaces, onNext, onExit } = {}) {
  let el; const act = (cls, name, label, f) => button(cls, name, label, () => leave(el, f));
  const lead = +delta || 0, where = broken ? (lead>=0?'退赛时领先':'退赛时落后') :
    won ? '领先渡鸦' : lead===0 ? '同时冲线' : '落后渡鸦', last = chapterFinish;
  // 一个数字一张插片，像站在维修墙边举出去的那块牌
  const cards = h('div', 'pk-cards' + (sign(lead).length > 5 ? ' long' : ''), { 'aria-hidden': 'true' }, ...[...sign(lead)].map((c, i) => h('i', c==='.'?'dot':/\d/.test(c) ? '' : 'sg', { style: `--i:${i}` }, c)), h('small', '', {}, '米'));
  const cell = (k, v, u) => h('div', '', {}, h('dt', '', {}, k), h('dd', '', {}, v, u ? h('small', '', {}, u) : null));
  const facts = h('dl', 'pk-facts', {}, num(time) ? cell('用时', clock(+time)) : null, num(maxSpeed) ? cell('最高时速', String(Math.round(maxSpeed)), '公里') : null, num(previous) ? cell(best ? '原纪录' : '最佳', sign(previous), '米') : null);
  const threshold=race.medals.find(v=>v>delta);
  const nextRank=threshold ? 'BAS'[race.medals.indexOf(threshold)] : '';
  const caption=won ? threshold ? '再多 '+Math.max(.1,threshold-delta).toFixed(1)+(nextRank==='S'?' 米到 S 线':' 米升 '+nextRank) : rank==='S' ? '最高评级' : '车距已达 S 线' : !broken && best && previous!=null ? '追回 '+(delta-previous).toFixed(1)+' 米' : '本场差距';
  const nextUp = won && onNext, main = nextUp ? act('pk-go', 'next', last ? '下一章' : '下一场', onNext) : won ? act('pk-go', 'races', '选场', onRaces) : act('pk-go', 'retry', '再来一次', onRetry);
  const rest = [won ? act('pk-alt', 'retry', '再跑一次', onRetry) : null, nextUp || !won ? act('pk-alt', 'races', '选场', onRaces) : null, !won && onNext ? act('pk-alt', 'next', last ? '下一章' : '下一场', onNext) : null];
  // 修车时手指还在连点，牌子刚出来的半秒不收，免得误点
  el = open('finish', `${won ? '赢了' : '没赢'}，第${race.id}场 ${race.title || ''}，${where}${m0(lead)}米${won && rank ? `，评级${rank}` : ''}`, 500,
    h('div', 'pk-board', {}, h('header', '', {}, h('i', 'pk-no', {}, String(race.id ?? '')), h('strong', '', {}, race.title || ''), hardTag(hard), best && previous!=null ? h('span', 'pk-best', {}, won?'新纪录':'有进步') : null),
      h('div', 'pk-gapbox', {}, h('p', 'pk-margin', {}, where,h('small','',{},caption)), h('div','pk-split',{},cards,won && rank ? h('b', 'pk-stamp', { 'data-rank': rank, 'aria-hidden': 'true' }, rank) : null), graph(series)), facts),
    h('div', 'pk-top', {}, button('pk-x', 'exit', '返回选关', () => leave(el, onExit), ICON())),
    h('div', 'pk-foot', {}, h('div', 'pk-text', {}, h('h2', '', {}, won ? '率先冲线' : reason || '没追上渡鸦'), won && race.ending ? h('p','pk-brief pk-conclusion',{},race.ending) : null, highlight ? h('p', 'pk-brief', {}, highlight) : null), h('div', 'pk-acts', {}, ...rest, main)));
  el.dataset.won = won ? '1' : '0';
}
