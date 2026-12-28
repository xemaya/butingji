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
import { effectsLevel } from './mix.js';
import { ignition,openCase } from './ignition.js';
import { Score } from './score.js';
let loading,caseOpen;
let desk;
import { shell } from './shell.js';
const el = id => document.getElementById(id), app = el('app'), deck = el('deck');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), K = 'CBAS', SEG = h => h ? 'h' : 'n', calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const store = { get(k, d) { try { const v = localStorage.getItem('butingji.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('butingji.' + k, JSON.stringify(v)); } catch (e) { } } };

// ---------------- 声音：换机器嗒一下，开始咚一下，助手叫两声，盖章啪一下 ----------------
const S = {
  mute: !!store.get('mute', false), x: null,
  wake() { if (this.x) { this.x.state === 'suspended' && this.x.resume(); return this.x; } const C = window.AudioContext || window.webkitAudioContext; return this.x = C ? new C() : null; },
  tone(f, g, d, vol, at = 0, type = 'sine') { const x = this.mute ? null : this.wake(); if (!x) return; const t = x.currentTime + at, o = x.createOscillator(), a = x.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(g, t + d); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol*effectsLevel(), t + .004); a.gain.exponentialRampToValueAtTime(.0004, t + d); o.connect(a).connect(x.destination); o.start(t); o.stop(t + d + .02); },
  hiss(f, d, vol, at = 0) { const x = this.mute ? null : this.wake(); if (!x) return; const n = x.sampleRate * d | 0, b = x.createBuffer(1, n, x.sampleRate), c = b.getChannelData(0); for (let i = 0; i < n; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; const s = x.createBufferSource(), q = x.createBiquadFilter(), a = x.createGain(); s.buffer = b; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = .8; a.gain.value = vol; s.connect(q).connect(a).connect(x.destination); s.start(x.currentTime + at); },
  tick() { this.hiss(3200, .03, .22); this.tone(420, 250, .05, .10); }, clunk() { this.tone(150, 52, .20, .5); this.hiss(900, .07, .35); }, slide() { this.hiss(520, .34, .16); }, stamp(at) { this.tone(190, 70, .12, .5, at); this.hiss(1500, .05, .4, at); },
  chirp() { const f = 880 * (1 + Math.floor(Math.random() * 4) * .06); this.tone(f, f * 1.5, .08, .10, 0, 'triangle'); this.tone(f * 1.5, f * 1.26, .13, .10, .10, 'triangle'); },
};
loading=ignition(S,store);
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

// 首页、全屏演示、实际游戏共享同一台机器。切章先拆旧页，异步消息按来源过滤。
let cur=storyIndex(), state='title', live=null, timer=0, want=null, swipe=null, suppressUntil=0;
const menu=el('reel-menu');
const cover=document.createElement('img');
cover.draggable=false;
cover.alt='';
deck.append(cover);
const quiet=()=>store.get('motion',calm);
const post=data=>{
  if(live?.f.contentWindow)live.f.contentWindow.postMessage({from:L[live.i].id,...data},location.origin==='null'?'*':location.origin);
};
function scene(s){
  app.dataset.s=state=s;
  if(live)live.f.tabIndex=s==='play'?0:-1;
}
function silence(on){
  const win=live?.f.contentWindow;
  if(!win?.document.documentElement)return;
  win.document.documentElement.toggleAttribute('data-silent-demo',on);
  win.dispatchEvent(new win.Event('mixchange'));
}
function saveOption(k,v){
  store.set(k,v);
  if(k==='music'||k==='musicLevel')score.configure();
  if(k==='sfxLevel')silence(state==='title'||!menu.hidden);
}
function mute(v){
  S.mute=!!v;store.set('mute',S.mute);
  score.configure();
  post({type:'mute',on:S.mute});
}
function cancel(){want=null;desk.sync();}
function drop(){
  if(!live)return;
  clearTimeout(live.dead); clearTimeout(live.loop);
  live.f.remove();live=null;
}
function to(index){
  if(state!=='title'||!L[index]||index===cur)return;
  clearTimeout(timer);drop();cur=index;want=null;
  store.set('machine',L[cur].id);
  desk.resetSelection();
  S.slide();buzz(6);
  if(!quiet())deck.animate([{opacity:.15,transform:'translateX(2%)'},{opacity:1,transform:'none'}],{duration:270});
  arm(210);
}
function arm(delay){
  el('load-alert')?.remove();
  cover.src=L[cur].still;
  clearTimeout(timer);timer=setTimeout(load,delay);
}
function load(){
  if(live)return;
  el('load-alert')?.remove();
  const m=L[cur], f=document.createElement('iframe');
  const me=live={f,i:cur,p:0,ready:false,loop:0,dead:0};
  f.title=m.name;f.tabIndex=-1;f.allow='autoplay; fullscreen';
  f.src=m.page+location.search+'#title';
  me.dead=setTimeout(()=>{
    if(live!==me||me.ready)return;
    drop();cancel();loading.ready(false);
    const alert=document.createElement('button');
    alert.id='load-alert';alert.textContent='载入中断，点此重试';
    alert.onclick=()=>load();el('desk').append(alert);
  },35000);
  deck.append(f);
}
function preview(){
  if(!live?.ready||state!=='title'||want)return;
  clearTimeout(live.loop);
  silence(true);
  if(quiet()){
    live.f.classList.remove('ok');
    post({type:'stop'});
  }else{
    live.f.classList.add('ok');
    post({type:'show'});
  }
}
function fire(){
  if(!want||state!=='title')return;
  if(!live)load();
  if(!live.ready){desk.loading(live.p);return;}
  const {k,hard,episode}=want,m=L[cur]; want=null;
  clearTimeout(live.loop);
  scene(k);live.f.classList.add('ok');
  silence(false);post({type:'mute',on:S.mute});
  if(k==='show'){
    score.change(m.id,'preview');
    post({type:'show'});
    menu.hidden=true;
  }else{
    // 只有真正开局才覆盖继续位置。开始与继续都直入选中的场次。
    store.set('shift.attempt',m.id);
    store.set('story.resume',m.id);store.set('story.hard',hard);
    store.set('story.lastScene.'+m.id+Number(hard),episode);
    score.change(m.id,'brief');
    const slot='opened.'+m.id;
    const begin=()=>{
      caseOpen=null;
      if(state!=='play'||live?.i!==cur)return;
      store.set(slot,true);
      post({type:'stop'});
      post({type:'start',episode,hard,best:rec(m)[SEG(hard)]?.score||0});
      live.f.contentWindow.focus();
    };
    if(!quiet()&&!store.get(slot,false)){
      silence(true);
      caseOpen=openCase(live.f.contentWindow?.JH?.G?.hud?.o?.tools,()=>{silence(false);begin();},S);
    }else begin();
  }
}
function start(hard=desk.state().hard,episode=desk.state().episode){
  if(state!=='title'||desk.overlay)return;
  if(want?.k==='play'&&want.episode===episode&&want.hard===hard)return cancel();
  S.wake();S.clunk();buzz(12);shell.land();
  want={k:'play',hard:!!hard,episode};fire();
}
function film(){
  if(state!=='title'||desk.overlay)return;
  S.wake();S.tick();want={k:'show'};fire();
}
function pauseFilm(paused){
  if(state!=='show')return;
  const win=live.f.contentWindow;
  if(paused&&menu.hidden)live.wasHeld=win.JH_HOLD;
  win.JH_HOLD=paused?true:live.wasHeld;
  silence(paused);menu.hidden=!paused;
  score.change(L[cur].id,paused?'paused':'preview');
  if(paused)menu.querySelector('button').focus({preventScroll:true});
  else window.focus();
}
function back(){
  if(state==='show'&&!menu.hidden)pauseFilm(false);
  scene('title');score.change('','menu');
  S.mute=!!store.get('mute',false);
  window.focus();desk.sync();preview();
}
function stop(){
  if(state!=='show')return;
  if(!menu.hidden)pauseFilm(false);
  back();
}
menu.addEventListener('click',e=>{
  const choice=e.target.closest('[data-reel]')?.dataset.reel;
  if(!choice||state!=='show')return;
  if(choice==='exit')return stop();
  if(choice==='restart'){
    live.restarting=true;
    post({type:'stop'});
    post({type:'show'});
  }
  pauseFilm(false);
});
app.addEventListener('click',e=>{
  if(performance.now()<suppressUntil){e.stopPropagation();e.preventDefault();return;}
  if(state==='show'&&menu.hidden){e.stopPropagation();e.preventDefault();pauseFilm(true);}
},true);
app.addEventListener('pointerdown',e=>{
  if(e.button||!e.isPrimary||state!=='title'||desk.overlay)return;
  swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
});
app.addEventListener('pointerup',e=>{
  if(swipe?.id!==e.pointerId)return;
  const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;
  if(state==='title'&&!desk.overlay&&Math.abs(dx)>38&&Math.abs(dx)>Math.abs(dy)*1.2){
    suppressUntil=performance.now()+160;
    to((cur+(dx<0?1:-1)+L.length)%L.length);
  }
});
app.addEventListener('pointercancel',()=>swipe=null);
let wheelAt=-Infinity;
app.addEventListener('wheel',e=>{
  if(desk.overlay||state!=='title'||performance.now()-wheelAt<420)return;
  const delta=Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX;
  if(Math.abs(delta)>10){wheelAt=performance.now();to((cur+Math.sign(delta)+L.length)%L.length);}
},{passive:true});
addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.repeat)return;
  if(loading.skip?.()){e.preventDefault();return;}
  if(caseOpen){e.preventDefault();caseOpen();return;}
  if(state==='play'){live?.f.contentWindow.focus();return;}
  if(e.key==='Escape'){
    e.preventDefault();
    if(state==='show')return stop();
    if(want)return cancel();
    desk.back();return;
  }
  if(desk.overlay)return;
  if(state==='show'){
    if(menu.hidden){e.preventDefault();pauseFilm(true);}
    else if(e.key==='Tab'){
      const buttons=[...menu.querySelectorAll('button')];
      e.preventDefault();buttons[(buttons.indexOf(document.activeElement)+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus();
    }
    return;
  }
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();to((cur+(e.key==='ArrowRight'?1:-1)+L.length)%L.length);}
  else if(e.key==='Enter'&&document.activeElement===document.body)start();
});
addEventListener('message',e=>{
  const me=live,d=e.data;
  if(!me||e.source!==me.f.contentWindow||!d||d.from!==L[me.i].id)return;
  const m=L[me.i];
  if(d.type==='load'){
    me.p=clamp(+d.p||0,me.p,1);
    loading.load(Math.min(.98,me.p));if(want)desk.loading(me.p);return;
  }
  if(d.type==='ready'){
    if(me.ready)return;me.ready=true;clearTimeout(me.dead);
    if(window.APP&&!score.enabled&&!document.hidden)score.activate();
    loading.ready();
    if(want)fire();else preview();
    return;
  }
  if(d.type==='showend'){
    if(me.restarting){me.restarting=false;return;}
    if(state==='show'){back();return;}
    if(state==='title'&&!quiet()){clearTimeout(me.loop);me.loop=setTimeout(preview,600);}
    return;
  }
  if(state!=='play')return;
  if(d.type==='mix'){
    if(typeof d.muted==='boolean'&&S.mute!==d.muted){S.mute=d.muted;score.configure();}
    score.change(m.id,d.mode);
  }else if(d.type==='progress'){
    store.set('story.resume',m.id);
    store.set('story.hard',!!d.hard);desk.resetSelection();
  }else if(d.type==='done'&&good(d)){
    store.set('story.resume','');save(m,!!d.hard,d);desk.resetSelection();S.stamp(.4);
  }else if(d.type==='exit'){
    back();
  }else if(d.type==='next'){
    const h=!!d.hard,i=nextOf(cur,h);back();
    if(i!==cur){to(i);start(h);}
  }
});
desk=makeDesk({app,get:store.get,save:saveOption,rec,current:()=>cur,choose:to,start,film,preview,tick:()=>S.tick(),volume:mute,logo:mark(),practiceTools:()=>live?.f.contentWindow?.JH?.G?.hud?.o?.tools});
// 让启动转子先出第一帧，再争用 GPU。回访直接热身。
arm(window.APP&&!store.get('intro.tornado',false)&&!quiet()?640:0);
window.HOME={score,to,start,film,stop,cancel,desk,skipIntro:()=>caseOpen?(caseOpen(),true):loading.skip?.(),get s(){return {cur,aim:cur,state,live:live&&{i:live.i,p:live.p,ready:live.ready},want,frames:document.querySelectorAll('iframe').length};}};
