// 标题、选关和机器画面始终复用同一台渲染器。
// 机器页放在同源的 iframe 里，同时只开一台，两边的消息都带 from: 机器 id：
//   机器页发来  load{p 0–1}  ready  showend  done{hard, rank, score}  exit  next
//   这里发过去  start{hard, best 这一档以前的最高分}  show  stop  mute{on}
import { MACHINES as L } from './machines.js';
import { makeDesk } from './desk.js';
import { storyTarget } from './shift.js';
import { episodeScore } from './episode.js';
import { chapterScore } from './v8/races.js';
import { mark } from './title.js';
import { ignition } from './ignition.js';
import { Score } from './score.js';
const loading = ignition();
let desk;
import { TITLE } from './words.js';
import { shell } from './shell.js';
const el = id => document.getElementById(id), app = el('app'), deck = el('deck'), blade = el('blade'), go = el('go'), hardB = el('hard');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAN = .1361, K = 'CBAS', SEG = h => h ? 'h' : 'n', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get(k, d) { try { const v = localStorage.getItem('butingji.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('butingji.' + k, JSON.stringify(v)); } catch (e) { } } };

// ---------------- 声音：换机器嗒一下，开始咚一下，助手叫两声，盖章啪一下 ----------------
const S = {
  mute: !!store.get('mute', false), x: null,
  wake() { if (this.x) { this.x.state === 'suspended' && this.x.resume(); return this.x; } const C = window.AudioContext || window.webkitAudioContext; return this.x = C ? new C() : null; },
  tone(f, g, d, vol, at = 0, type = 'sine') { const x = this.mute ? null : this.wake(); if (!x) return; const t = x.currentTime + at, o = x.createOscillator(), a = x.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(g, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + .004); a.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(a).connect(x.destination); o.start(t); o.stop(t + d + .02); },
  hiss(f, d, vol, at = 0) { const x = this.mute ? null : this.wake(); if (!x) return; const n = x.sampleRate * d | 0, b = x.createBuffer(1, n, x.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; const s = x.createBufferSource(), q = x.createBiquadFilter(), a = x.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = .8; a.gain.value = vol; s.connect(q).connect(a).connect(x.destination); s.start(x.currentTime + at); },
  tick() { this.hiss(3200, .03, .22); this.tone(420, 250, .05, .10); }, clunk() { this.tone(150, 52, .20, .5); this.hiss(900, .07, .35); }, slide() { this.hiss(520, .34, .16); }, stamp(at) { this.tone(190, 70, .12, .5, at); this.hiss(1500, .05, .4, at); },
  chirp() { const f = 880 * (1 + Math.floor(Math.random() * 4) * .06); this.tone(f, f * 1.5, .08, .10, 0, 'triangle'); this.tone(f * 1.5, f * 1.26, .13, .10, .10, 'triangle'); },
};
const score=new Score(()=>S.wake(),store.get);
// 浏览器首触解锁。独立安卓壳已允许媒体播放，在标题真正就绪后再起奏。
for (const evt of ['pointerdown','keydown'])addEventListener(evt,()=>{
  if(!score.enabled || score.ctx?.state==='suspended')score.activate();
},{capture:true});
addEventListener('visibilitychange',()=>score.hide(document.hidden));
addEventListener('pagehide',()=>score.dispose());
addEventListener('pageshow',e=>{if(e.persisted)score.hide(false);});
const buzz = ms => { if (store.get('buzz', true) && (!navigator.userActivation || navigator.userActivation.hasBeenActive)) shell.buzz(ms); };

// ---------------- 成绩 ----------------
const keys = m => m.best || ['best.' + m.id], recs = {}, good = r => r && typeof r.rank === 'string' && r.rank.length === 1 && K.includes(r.rank) && Number.isFinite(r.score);
function rec(m) {
  if (recs[m.id]) return recs[m.id];
  const r = {legacy:{}};
  for (const k of keys(m)) {
    const o = store.get(k, null) || {};
    for (const s of ['n','h']) if (good(o[s])) r.legacy[s] = top(r.legacy[s], o[s]);
  }
  for (const s of ['n','h']) {
    const best=m.id==='v8' ? chapterScore(store,s==='h',null) : episodeScore(store,m.id,s==='h');
    if(best) r[s]=best;
  }
  return recs[m.id]=r;
}
const top = (a, b) => a ? { score: Math.max(a.score, b.score), rank: K.indexOf(a.rank) > K.indexOf(b.rank) ? a.rank : b.rank } : { score: b.score, rank: b.rank };
function save(m, hard, r) {
  const q=rec(m), s=SEG(hard), was=q[s];
  if(m.id==='v8') q[s]=chapterScore(store,hard,was);
  else q[s]=episodeScore(store,m.id,hard) || r;
  return q[s] && (!was || was.rank!==q[s].rank) ? s : '';
}
const seals = (m, fresh) => { const r = rec(m); return r.n || r.h ? `<div class="bd" role="img" aria-label="${[r.n && '标准 ' + r.n.rank, r.h && '严苛 ' + r.h.rank].filter(Boolean).join('，')}">${['n', 'h'].map(s => r[s] ? `<b class="${s}${fresh === s ? ' new' : ''}">${r[s].rank}</b>` : '').join('')}</div>` : ''; };
// 进度从有效成绩还原。选关、试看、失手不替玩家跳过未过的关。
function storyIndex(){
  const resume=store.get('story.resume','');
  const index=L.findIndex(m=>m.id===resume);
  if(index>=0)return index;
  return storyTarget(L.map(m => ({id:m.id,...rec(m)})), store.get('shift.last',''));
}
// 下一台按故事顺序优先选没过的，打完八台后再补成绩。
function nextOf(i, h) {
  const s = SEG(h), n = L.length, R = L.map((m, k) => k).filter(k => k !== i).sort((a, b) => (a - i + n) % n - (b - i + n) % n), v = k => { const r = rec(L[k])[s]; return r ? K.indexOf(r.rank) * 1e7 + r.score : -1; };
  return R.length ? R.reduce((a, k) => v(k) < v(a) ? k : a) : i;
}

// ---------------- 海报 ----------------
const split = (s, two) => { const c = [...s], h = Math.ceil(c.length / 2); return (two ? [c.slice(0, h), c.slice(h)] : [c]).map(a => `<span>${a.map(q => `<i>${q}</i>`).join('')}</span>`).join(''); };
const P = L.map(m => {
  const e = document.createElement('section'); e.className = 'po'; e.style.setProperty('--c', m.color); e.innerHTML = `<div class="st"><img alt="" draggable="false"></div><div class="pn"><i class="sl"></i><div class="tx"><small>${TITLE}</small><h1 aria-label="${m.name}"></h1><p>${m.line}</p></div></div>`; deck.append(e);
  const q = { m, e, st: e.querySelector('.st'), img: e.querySelector('img'), tx: e.querySelector('.tx'), h: e.querySelector('h1'), two: null }; q.img.addEventListener('load', () => q.img.classList.add('ok')); q.img.addEventListener('error', () => { q.img.removeAttribute('src'); }); return q;
});
let W = 1, H = 1, U = 1, SL = 1, cur = storyIndex(), aim = cur, pr = null, state = 'title', live = null, want = null, fresh = '', mate = null, timer = 0;
// 名字撑满色板：一行放得下就一行，六个字起排两行
function fit() {
  const w = app.clientWidth, h = app.clientHeight; if (!w || !h) return; W = w; H = h; U = Math.min(W / 764, H / 353); SL = H * TAN; const ex = H - 353 * U, y = ex / 2 + 174 * U, room = rim(y) - P[0].tx.offsetLeft - 9 * U;
  for (const q of P) { const n = [...q.m.name].length, one = Math.min(92 * U + ex * .3, room / (n * .957)), pair = Math.min(53 * U + ex * .15, room / (Math.ceil(n / 2) * .957)), two = n > 5 && pair > one; if (two !== q.two) { q.two = two; q.h.innerHTML = split(q.m.name, two); } q.h.style.setProperty('--fs', (two ? pair : one).toFixed(2) + 'px'); seal(q); }
  if (pr) paint();
}
const rim = y => W * .518 - y * TAN - 10 * U; // 色板在这个高度能写到哪
// 评级小章：名字右边放得下就放右边，放不下就盖在名字右上角
function seal(q, f) {
  const o = q.h.querySelector('.bd'); o && o.remove(); q.h.insertAdjacentHTML('beforeend', seals(q.m, f)); const b = q.h.querySelector('.bd'); if (!b) return; const n = b.children.length, h = q.h, x0 = q.tx.offsetLeft + h.offsetLeft, y0 = q.tx.offsetTop + h.offsetTop, R = h.offsetWidth, cw = (n > 1 ? 53 : 44) * U, ch = (n > 1 ? 85 : 44) * U, side = x0 + R + 7 * U + cw < rim(y0 + h.offsetHeight / 2 + ch / 2) + 4 * U;
  b.classList.toggle('col', side); const rw = (n > 1 ? 81 : 44) * U; Object.assign(b.style, side ? { left: `${R + 7 * U}px`, top: `${(h.offsetHeight - ch) / 2}px` } : { left: `${rim(y0) - rw - x0 - 2 * U}px`, top: `${-43 * U}px` });
}
const near = i => { for (const k of [i, i + 1, i - 1]) if (P[k] && !P[k].img.getAttribute('src')) P[k].img.src = L[k].still; };

// ---------------- 换机器：hi 这张从右边斜着推过来盖住 lo，t 是盖住了多少 ----------------
function pair(lo, hi, t) { if (!pr || pr.lo !== lo || pr.hi !== hi) { P.forEach((q, i) => { const on = i === lo || i === hi; q.e.classList.toggle('on', on); q.e.style.zIndex = i === hi ? 2 : 1; if (!on) wipe(q); }); wipe(P[lo]); wipe(P[hi]); blade.style.setProperty('--c', L[hi].color); near(lo); near(hi); pr = { lo, hi, t, v: 0, to: t }; app.classList.add('mv'); } pr.t = t; paint(); }
const wipe = q => { q.e.style.clipPath = q.st.style.transform = q.tx.style.transform = q.e.style.opacity = ''; };
function paint() {
  const { lo, hi, t } = pr, a = P[lo], b = P[hi], x = (1 - t) * (W + SL); if (calm) { b.e.style.opacity = t; blade.style.visibility = 'hidden'; return; }
  b.e.style.clipPath = `polygon(${x.toFixed(1)}px 0,${W + SL}px 0,${W + SL}px 100%,${(x - SL).toFixed(1)}px 100%)`; a.st.style.transform = `translateX(${(-.08 * W * t).toFixed(1)}px)`; b.st.style.transform = `translateX(${(.18 * W * (1 - t)).toFixed(1)}px)`; b.tx.style.transform = `translateX(${(.10 * W * (1 - t)).toFixed(1)}px)`; blade.style.transform = `translateX(${(x - 6 * U).toFixed(1)}px) skewX(-7.75deg)`;
  if (mate) mate.look(clamp((x - SL * .8 - W * .43) / (W * .22), -1, 1), .1, .3); // 助手的眼睛跟着那道斜边走
}
let raf = 0, was = 0; const spin = () => { if (!raf) { was = performance.now(); raf = requestAnimationFrame(run); } };
function run(now) { raf = 0; if (!pr || drag && drag.on) return; let dt = Math.min(.05, Math.max(0, (now - was) / 1000)); was = now; for (; dt > 0; dt -= .008) { const h = Math.min(.008, dt); pr.v += ((pr.to - pr.t) * 190 - pr.v * 26) * h; pr.t += pr.v * h; } if (Math.abs(pr.to - pr.t) < .0015 && Math.abs(pr.v) < .03 || pr.to && pr.t >= 1 || !pr.to && pr.t <= 0) return settle(); paint(); raf = requestAnimationFrame(run); }
function settle() {
  if (!pr) return; const { lo, hi, to } = pr, k = to ? hi : lo, moved = k !== cur; pr = null; cur = aim = k; app.classList.remove('mv'); blade.style.visibility = ''; P.forEach((q, i) => { wipe(q); q.e.classList.toggle('on', i === k); if (i !== k) q.e.classList.remove('out'); }); store.set('machine', L[k].id); near(k); dots(); desk?.sync(); arm(); if (mate && moved) mate.look(1, .12, 1.7);
}
function to(i, v = 0) { // 换到第 i 台，隔几台也只推一张
  i = clamp(i, 0, L.length - 1); if (pr) { if (aim === i) return; pr.t = pr.to; settle(); } if (i === cur) return nudge(); cancel(); const f = i > cur; pair(f ? cur : i, f ? i : cur, f ? 0 : 1); pr.to = f ? 1 : 0; pr.v = v; aim = i; dots(); S.slide(); buzz(6); spin();
}
function nudge() { const s = P[cur].st; if (!calm && s.animate) s.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.022)' }, { transform: 'scale(1)' }], { duration: 260, easing: 'ease-out' }); }

// ---------------- 手指和鼠标 ----------------
let drag = null, sup = 0; const SPAN = () => W * .62;
app.addEventListener('pointerdown', e => { if (e.button || drag || !el('all').hidden) return; if (state === 'show') { drag = { id: e.pointerId, dead: 1 }; return stop(); } if (state !== 'title' || desk?.overlay || desk?.mode==='home' || e.target.closest('#snd,#dots,#desk,#drawer')) return; drag = { id: e.pointerId, x: e.clientX, lx: e.clientX, t: performance.now(), v: 0, on: 0, tap: !e.target.closest('button'), t0: pr ? pr.t : null }; drag.t1 = drag.t; });
app.addEventListener('pointermove', e => {
  const d = drag; if (!d || d.dead || e.pointerId !== d.id) return; const dx = e.clientX - d.x, now = performance.now(); if (!d.on) { if (Math.abs(dx) < 9) return; d.on = 1; d.x = e.clientX - Math.sign(dx) * 2; try { app.setPointerCapture(d.id); } catch (e) { } app.classList.add('drag'); cancel(); }
  if (now > d.t1) { d.v = d.v * .6 + (e.clientX - d.lx) / (now - d.t1) * .4; d.t1 = now; d.lx = e.clientX; } const q = -(e.clientX - d.x) / SPAN(); if (d.t0 != null) return pair(pr.lo, pr.hi, clamp(d.t0 + q)); // 还在动的时候按住，接着拖这一对
  if (q >= 0 && P[cur + 1]) pair(cur, cur + 1, clamp(q)); else if (q < 0 && P[cur - 1]) pair(cur - 1, cur, clamp(1 + q)); else { if (pr) { pr = null; app.classList.remove('mv'); P.forEach((p, i) => { wipe(p); p.e.classList.toggle('on', i === cur); }); } P[cur].st.style.transform = `scale(${(1 + .05 * (1 - Math.exp(-Math.abs(q) * 3))).toFixed(4)})`; } // 到头了，只撑一下
});
function up(e) {
  const d = drag; if (!d || e.pointerId !== d.id) return; drag = null; if (d.dead) return; app.classList.remove('drag'); const tap = !d.on && d.tap && e.type === 'pointerup' && performance.now() - d.t < 500; if (!d.on) { if (pr) spin(); else if (tap && e.clientX > W * .518 - e.clientY * TAN) film(); return; }
  sup = performance.now(); if (!pr) { const s = P[cur].st, m = s.style.transform; s.style.transform = ''; if (s.animate) s.animate([{ transform: m }, { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' }); return; }
  const v = performance.now() - d.t1 < 90 ? -d.v : 0, home = d.t0 != null ? Math.round(pr.t) : pr.lo === cur ? 0 : 1, flick = Math.abs(v) > .32; let g = home; if (e.type !== 'pointercancel') { if (flick) g = +(v > 0); else if (Math.abs(pr.t - home) > .2 && d.t0 == null) g = 1 - home; } pr.to = g; pr.v = clamp(v * 1000 / SPAN(), -7, 7); aim = g ? pr.hi : pr.lo; if (aim !== cur) { S.tick(); buzz(6); } dots(); spin();
}
app.addEventListener('pointerup', up); app.addEventListener('pointercancel', up);
app.addEventListener('click', e => { if (performance.now() - sup < 60) { e.preventDefault(); e.stopPropagation(); } }, true); // 拖完松手不算点
let wt = 0; app.addEventListener('wheel', e => { if (state !== 'title' || desk?.overlay || desk?.mode==='home' || !el('all').hidden) return; const d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY, t = performance.now(); if (Math.abs(d) < 8 || t - wt < 480) { if (Math.abs(d) > 3 && t - wt < 480) wt = Math.max(wt, t - 330); return; } wt = t; to(aim + Math.sign(d)); }, { passive: true });
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return; if (state === 'show') { e.preventDefault(); return stop(); } if (state === 'play') { live && live.f.contentWindow.focus(); return; }
  if (e.key === 'Escape') {e.preventDefault(); if(desk.overlay) desk.back(); else if(want) cancel(); else desk.back(); return;}
  if (desk.overlay) return;
  if (desk.mode==='home' && ['ArrowRight','ArrowLeft'].includes(e.key)) {e.preventDefault();desk.show('grid');return;} if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); to(aim + (e.key === 'ArrowRight' ? 1 : -1)); } else if (e.key === 'Enter' && document.activeElement === document.body) start(false);
});

// ---------------- 圆点和总览 ----------------
function dots() {
  const D=el('dots');
  if(!D.firstChild) {
    D.innerHTML='<button class="n" type="button" aria-haspopup="dialog"></button>';
    D.firstChild.addEventListener('click',()=>{ S.tick(); desk.show('grid'); });
  }
  D.firstChild.textContent='选关　'+(aim+1)+' / '+L.length;
  D.firstChild.setAttribute('aria-label','全部机器，第'+(aim+1)+'台，共'+L.length+'台');
}

// ---------------- 真画面：停稳 0.6 秒才载入，同时只留一台 ----------------
const post = d => { try { live.f.contentWindow.postMessage({ from: L[live.i].id, ...d }, location.origin === 'null' ? '*' : location.origin); } catch (e) { } };
function drop() { if (!live) return; clearTimeout(live.w); live.f.remove(); live = null; }
function arm(initial=false) { clearTimeout(timer); if (live && live.i !== cur) drop(); if (want) return fire(); if (!live && !P[cur].bad) timer = setTimeout(load, initial ? 0 : 250); }
function load() {
  el('load-alert')?.remove();
  clearTimeout(timer); if (live || pr || drag && drag.on) return; const m = L[cur], f = document.createElement('iframe'), me = live = { i: cur, f, p: 0, ready: false, w: 0 }; f.title = m.name; f.tabIndex = -1; f.allow = 'autoplay; fullscreen'; f.src = m.page + location.search + '#title'; const dead = ms => { clearTimeout(me.w); me.w = setTimeout(() => live === me && !me.ready && fail(), ms); }; f.addEventListener('load', () => dead(24000)); dead(45000); P[cur].st.append(f); // 页面开了八秒还没有一条消息，就是没打开
}
function fail() {
  loading.ready(false);
  const alert=document.createElement('button');
  alert.id='load-alert';alert.className='desk-alert';alert.textContent='载入中断，点此重试';
  alert.onclick=()=>{P[cur].bad=false;load();}; el('desk').append(alert);
  const b = want && want.k === 'start' ? want.hard ? hardB : go : null; P[live.i].bad = true; drop(); cancel(); if (b) { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); } }
function prog() {
  if(desk?.mode === 'home') desk.loading(want ? live?.p || 0 : null); // 等着的时候，进度写在按下去的那个按钮里
  for (const [b, h, t] of [[go, false, '开始'], [hardB, true, '严苛']]) { const w = !!want && want.k === 'start' && want.hard === h, p = w && live && live.i === aim ? live.ready ? 1 : live.p : 0; b.classList.toggle('wait', w); b.style.setProperty('--p', p.toFixed(3)); b.lastChild.textContent = w ? `${Math.min(99, Math.round(p * 100))}%` : t; } el('dots').classList.toggle('wait', !!want && want.k === 'show');
}
const cancel = () => { if (want) { want = null; prog(); } };
function ask(w) { P[cur].bad = false; want = w; if (pr && !(drag && drag.on)) { prog(); return; } fire(); }
function fire() { // 要开始或要演示：没载入就载入，载好了就走
  if (!want || pr) return; if (!live) load(); if (!live || !live.ready) return prog(); const w = want, m = L[cur]; want = null; prog(); P[cur].e.classList.add('out'); state = app.dataset.s = w.k === 'show' ? 'show' : 'play';
  score.change(m.id,w.k==='show'?'preview':'brief');
  if (w.k === 'show') return post({ type: 'show' }); store.set('shift.attempt',m.id); const r = rec(m)[SEG(w.hard)]; post({ type: 'start', hard: w.hard, best: r ? r.score : 0 }); live.f.contentWindow.focus();
}
function start(hard) { if(state!=='title'||desk?.overlay) return; S.wake(); if (want && want.k === 'start' && want.hard === hard) return cancel(); S.clunk(); buzz(12); shell.land(); ask({ k: 'start', hard }); } // 等的时候再点一次就是不等了
function film() { if(state!=='title'||desk?.overlay) return; S.wake(); S.tick(); nudge(); ask({ k: 'show' }); }
let st = 0; function stop() { post({ type: 'stop' }); clearTimeout(st); st = setTimeout(() => state === 'show' && back(), 900); }
function back() { if (state === 'title') return; clearTimeout(st); state = app.dataset.s = 'title'; score.change('','menu'); P[cur].e.classList.remove('out'); mute(!!store.get('mute', false), true); desk.sync(); if (fresh) { seal(P[cur], fresh); fresh = ''; S.stamp(.5); mate && mate.cheer(2.4, 700); } else mate && mate.look(1, .1, 1.6); window.focus(); document.activeElement && document.activeElement.blur(); }
addEventListener('message', e => {
  const d = e.data, me = live; if (!me || e.source !== me.f.contentWindow || !d || d.from !== L[me.i].id) return; me.heard = true; const m = L[me.i];
  if(d.type==='mix'){
    if(state!=='play')return;
    if(typeof d.muted==='boolean' && S.mute!==d.muted){
      S.mute=d.muted;
      score.configure();
    }
    score.change(m.id,d.mode);
    return;
  }
  if (d.type === 'load') { me.p = clamp(+d.p || 0, me.p, 1); loading.load(Math.min(.98, me.p)); if (want) prog(); }
  else if (d.type === 'ready') { if (me.ready) return; me.ready = true; if(window.APP&&!score.enabled&&!document.hidden)score.activate(); clearTimeout(me.w); me.f.classList.add('ok'); requestAnimationFrame(()=>loading.ready()); prog(); if (want) setTimeout(() => live === me && fire(), calm ? 0 : 300); } // 先淡进来，再滑开
  else if (d.type === 'showend') { if (state === 'show') back(); }
  else if (state !== 'play') return;
  else if (d.type==='progress') {
    if(d.episode>0 && d.episode<=5) {
      store.set('story.resume',m.id);
      store.set('story.hard',!!d.hard);
    }
  }
  else if (d.type === 'done') { if (good(d)) { store.set('story.resume',''); fresh = save(m, !!d.hard, { rank: d.rank, score: Math.max(0, Math.round(d.score)) }) || fresh; store.set('shift.active',L[storyIndex()].id); } seal(P[me.i]); }
  else if (d.type === 'exit') {
    back();
    const i=storyIndex();
    if(desk.mode==='home' && i>=0 && i!==cur) to(i);
  }
  else if (d.type === 'next') { const h = !!d.hard, i = nextOf(cur, h); fresh = ''; if (i === cur) return back(); state = app.dataset.s = 'title'; window.focus(); document.activeElement && document.activeElement.blur(); to(i); want = { k: 'start', hard: h }; prog(); }
});

// ---------------- 按钮、助手、开机 ----------------
go.addEventListener('click', () => start(false)); hardB.addEventListener('click', () => {if (!store.get('hard.read',false) && !rec(L[aim]).h) { cancel(); desk.show('hard'); } else start(true);});
function mute(v, quiet) { S.mute = v; if (!quiet) store.set('mute', v); if(!quiet||score.enabled)score.configure(); const b = el('snd'); b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18V6L7.500 9.500z"/><path d="${v ? 'M16 9.500l5 5M21 9.500l-5 5' : 'M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11'}"/></svg>`; b.setAttribute('aria-pressed', !v); if (live && !quiet) post({ type: 'mute', on: v }); }
el('snd').addEventListener('click', () => { mute(!S.mute); S.tick(); }); mute(S.mute, true);
el('mate').addEventListener('click', () => { S.chirp(); buzz(8); mate && mate.cheer(1.7); });
desk=makeDesk({app,get:store.get,save:(k,v)=>{store.set(k,v);if(k==='music')score.configure();},rec,storyIndex,current:()=>aim,choose:i=>{if(i!==aim)to(i);},start,film,tick:()=>S.tick(),volume:v=>mute(v),logo:mark(),practiceTools:()=>live?.f?.contentWindow?.JH?.G?.hud?.o?.tools});
P[cur].e.classList.add('on'); fit(); near(cur); dots(); arm(true); addEventListener('resize', fit); shell.watch(() => fit()); document.fonts && document.fonts.ready.then(fit);
setTimeout(() => import('./mate.js').then(M => { mate = M.mountMate(el('mate')); }).catch(e => console.warn('助手没画出来', e)), 60); // 助手要等 three，先让海报出来
window.HOME = { score,to, start, film, stop, cancel, desk, get s() { return { cur, aim, state, live: live && { i: live.i, p: live.p, ready: live.ready }, want, frames: document.querySelectorAll('iframe').length }; } };
