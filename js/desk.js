// 值班台复用当前机器的标题画面。存档仍由每台机器与主界面共享，不另设账号。
import { CHAPTERS, achievements, portrait, relic, pad, clock } from './shift.js';
import { openPractice, closePractice } from './practice.js';
import { MACHINES } from './machines.js';
import { TITLE } from './words.js';
import {readEpisodes} from './episode.js';
import {entries,latestEntry,notebook} from './field-notes.js';
import {recordsFor} from './v8/races.js';

const path = {
  go: 'M7 4l13 8-13 8z',
  gear: 'M5.5 8.5l-1.6-3L6 3.6l3.1 1.6L11 4l.6-2h2.6l.7 2 2.1 1 2.6-1.1 1.8 2.5-1.6 2.8.7 2 2.1.7v2.4l-2.3.7-.9 1.8 1 2.3-2.4 2-2.5-1.6-2 .6-.5 2h-3l-.5-2.2-2-.8-2.3 1.2-2.1-2.2 1.3-2.3-.9-2.1L1 13v-2.5l2.8-.6z M15.8 12.2a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 1 1 7.6 0',
  cases: 'M2 5h8l2 2h10v13H2z M3 10h18M6 14h6',
  medal:'M5 3l5 8m0-8 3 5m6-5-5 8m0-8-3 5 M18 15a6 6 0 1 1-12 0 6 6 0 1 1 12 0m-8 0 1.5 1.5L15 13',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  back: 'M20 12H3m8-8-8 8 8 8',
  sound:'M11 4 6 9H2v6h4l5 5z M15 8q4 4 0 8m3-11q7 7 0 14',
  mute:'M11 4 6 9H2v6h4l5 5zM15 9l6 6m0-6-6 6',
  check:'M4 12l5 5 11-11',
  book:'M12 6Q8 2 2 4v15q6-2 10 1 4-3 10-1V4q-6-2-10 2v14',
  arrow:'M9 4l8 8-8 8',
};
const svg = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path[k]}"/></svg>`;
const b = (cmd, text, cls='') => `<button class="${cls}" type="button" data-action="${cmd}">${text}</button>`;
const onoff = v => v ? '开' : '关';
const grade = value => value ? value.rank : '—';
const options = [
  ['sound','总声音','一键开关所有声音'],
  ['music','背景音乐','保留工具声，单独开关配乐'],
  ['buzz','震动','拿起、咬合和工具落点'],
  ['assist','工具提示','关闭后减少重复提示，首次操作保留示范'],
  ['motion','精简动效','减少切页与连修闪光'],
];
export function makeDesk({app, get, save, rec, storyIndex, current, choose, start, film, tick, volume, logo, practiceTools}) {
  const scene = document.createElement('div'), panel = document.createElement('section');
  scene.id = 'desk'; panel.id = 'drawer'; panel.hidden = true; panel.setAttribute('role','dialog'); panel.setAttribute('aria-modal','true');
  app.append(scene, panel);
  const gradeLine=(m,r,hard)=>{
    if (m.id==='v8') {
      const record=recordsFor({get},hard);
      const n=Object.values(record).filter(x=>x.rank).length;
      if (n===5) return record[5].legacy?'旧赛制通关':'+'+record[5].delta.toFixed(1)+' 米';
      if (n) return n+' / 5 场';
    }
    const n=Object.keys(readEpisodes({get},m.id,hard)).length;
    if(n>0 && n<4)return n+' / 4 场';
    const old=rec(m).legacy?.[hard?'h':'n'];
    if(!r && old)return '旧版　'+old.rank;
    return r?Number(r.score).toLocaleString():'未完成';
  };
  const read = id => get('shift.'+id,null);
  const rows = () => MACHINES.map(m=>({...rec(m),stats:read(m.id)}));
  const won = row => !!(row.n||row.h);
  let mode='home', sheet='', opener=null, chapter=0;
  const back = text=>b('close',svg('back') + text, 'desk-back');
  const heading = (a,suffix,extra='') => `<header>${back('返回')}<h2>${a}</h2><span>${suffix}</span>${extra}</header>`;
  scene.innerHTML = `<div class="desk-copy">
    <div class="desk-logo">${logo}</div>
    <div class="desk-keys">${b('start',svg('go')+'<span></span>','desk-play')}${b('grid',svg('grid')+'<span>选关</span><small></small>','desk-grid')}</div>
    <div class="desk-foot">${b('practice',svg('book')+'练手')}${b('case',svg('cases')+'档案')}${b('badges',svg('medal')+'成就')}${b('options',svg('gear')+'设置')}</div>
    </div>
    <div class="desk-corner">${b('volume',svg('sound'))}</div>
    ${b('home',svg('back')+'<span>主界面</span>','desk-return')}
    `;
  const ui = q => scene.querySelector(q);
  const settings = {
    sound: () => !get('mute',false),
    music: () => get('music',true),
    buzz: () => get('buzz',true),
    assist: () => get('assist',true),
    motion: () => get('motion',matchMedia('(prefers-reduced-motion:reduce)').matches),
  };
  function sync() {
    const k = current(), m=MACHINES[k], list=rows(), done=list.filter(won).length;
    const volumeBtn=ui('[data-action="volume"]');
    volumeBtn.innerHTML=svg(settings.sound()?'sound':'mute'); volumeBtn.setAttribute('aria-label','声音'); volumeBtn.setAttribute('aria-pressed',settings.sound());
    document.documentElement.classList.toggle('quiet',settings.motion());
    const resume=get('story.resume','')===m.id;
    ui('.desk-play span').textContent = resume ? get('story.hard',false)?'继续严苛':'继续游戏' :
      won(list[k]) ? '再次挑战' : done || get('shift.attempt','')===m.id ? '继续游戏' : '开始游戏';
    ui('.desk-grid small').textContent=pad(MACHINES.length);
    const fresh=latestEntry(get), archive=ui('[data-action=case]');
    archive.classList.toggle('fresh',!!fresh);
    archive.setAttribute('aria-label',fresh?'档案，有新手记':'档案');
    ui('.desk-play').setAttribute('aria-description',MACHINES[k].name);
    scene.dataset.current=m.id;
  }
  function show(what,selected) {
    if (!sheet) opener=document.activeElement;
    sheet=what; panel.hidden=false;
    const R=rows(), completed=R.filter(won).length;
    panel.className='d-'+what;
    let html='';
    if(what==='grid') {
      html=heading('选择关卡',`已完成　${completed} / ${MACHINES.length}`)+
       '<div class="desk-map">'+MACHINES.map((m,i)=>{
         const r=R[i], active=i===current(), c=CHAPTERS[m.id], v=m.id==='v8';
         const count=h=>Object.values(v?recordsFor({get},h):readEpisodes({get},m.id,h)).filter(x=>x.rank).length;
         const n=Math.max(count(false),count(true));
         return b('pick-'+i,`<img src="${m.still}" alt=""><span class="map-num">${pad(i+1)}</span><span class="map-name">${m.name}</span><span class="map-person">${c.name}　${n}/${v?5:4}</span>${won(r)?`<em>${grade(r.h||r.n)}</em>`:''}`,'desk-card'+(active?' focus':'')); }).join('')+'</div>';
    } else if(what==='notes') {
      const m=MACHINES[chapter], c=CHAPTERS[m.id];
      const fresh=latestEntry(get);
      if(selected==null && fresh?.id===m.id){
        selected=fresh.n-1;
        save('notes.new',null);
        sync();
      }
      html=heading(c.name+'的手记',c.title)+notebook(get,m.id,selected);
    } else if(what==='case') {
      const m=MACHINES[chapter], c=CHAPTERS[m.id], r=R[chapter], stats=r.stats, last=stats?.last;
      const notes=entries(get,m.id);
      html=heading('修理档案',`纪念章　${completed} / ${MACHINES.length}`,
        b('notes',svg('book')+'现场手记 '+notes.filter(x=>x.open).length+'/'+notes.length,'field-open'))+
        '<div class="rings">'+MACHINES.map((x,i)=>b('ring-'+i,won(R[i])?`<img src="${relic(x.id)}" alt="第${i+1}章纪念章">`:`<i>${pad(i+1)}</i>`,chapter===i?'active':'')).join('')+'</div>'+
        `<article class="case-paper"><img class="case-portrait" src="${portrait(c)}" alt=""><div><small>${c.name}　/　${c.role}</small><h3>${pad(chapter+1)}　${c.title}</h3><p>${won(r)?c.proof:c.hook}</p></div>
        <aside><div>标准　<b>${grade(r.n)}</b><span>${gradeLine(m,r.n,false)}</span></div>
        <div>严苛　<b>${grade(r.h)}</b><span>${gradeLine(m,r.h,true)}</span></div>
        ${b('pick-'+chapter, m.name + svg('arrow'))}</aside></article>
        <footer>${completed===8?'八章全部完成。选择一枚纪念章，回看这场胜利。':last?`上次用时 ${clock(last.time)}　　　精准 ${last.perfect} 次　　　换手连修 ${last.links} 次`:'每场结束自动保存，八章可以自由选择。'}</footer>`;
    } else if(what==='badges') {
      const badges=achievements(R);
      html=heading('个人成就',`已获得　${badges.filter(x=>x.done).length} / ${badges.length}`)+
       '<div class="badge-board">'+badges.map(x=>`<article class="${x.done?'awarded':''}">${svg(x.done?'medal':'check')}<div><h3>${x.name}</h3><p>${x.detail}</p></div><b>${x.value} / ${x.goal}</b><i style="--value:${100*x.value/x.goal}%"></i></article>`).join('')+'</div>';
    } else if(what==='hard'){
      html=heading('严苛模式','挑战规则')+
         '<article class="hard-copy"><h3>机器不会等你。</h3><p>工具和故障不再高亮，多个故障会接连发生。<br>修理动作相同，留给你的时间更短。</p>'+
         b('confirmHard','进入严苛'+svg('arrow'))+'</article>';
    } else {
      html=heading('设置','本机自动保存')+'<div class="desk-options">'+options.map(([key,name,info])=>
        `<button data-action="toggle-${key}" role="switch" aria-checked="${settings[key]()}"><span><b>${name}</b><small>${info}</small></span><i>${onoff(settings[key]())}</i></button>`
      ).join('')+'</div>';
    }
    panel.innerHTML=html;
    panel.setAttribute('aria-label',panel.querySelector('h2').textContent);
    panel.querySelector('button').focus({preventScroll:true});
  }
  function close(){
    panel.hidden=true; sheet=''; panel.replaceChildren();
    if (opener?.isConnected) opener.focus({preventScroll:true});
    opener=null;
  }
  function home(){ if(sheet) close(); app.dataset.view=mode='home'; choose(storyIndex()); sync(); }
  function machine(i){ if(sheet) close(); app.dataset.view=mode='machine'; choose(i); sync(); }
  function backKey(){ if(closePractice())return true; if(sheet==='notes'){show('case');panel.querySelector('.field-open').focus();return true;} if(sheet){ close(); return true; } if(mode==='machine'){home();return true;}return false; }
  function exec(e){
    // 标题右侧直接点机器也能看镜头，保留原有选关海报上的入口。
    if (mode==='home' && !sheet && e.target===scene && e.clientX>scene.clientWidth*.54 &&
        e.clientY>scene.clientHeight*.13 && e.clientY<scene.clientHeight*.88) return film();
    const target=e.target.closest('[data-action]'); if(!target) return;
    e.stopPropagation();
    const [action,v]=target.dataset.action.split('-');
    if(action==='confirmHard'){ save('hard.read',true);close();start(true);return; }
    if(action==='start'){start(get('story.resume','')===MACHINES[current()].id && get('story.hard',false)===true);return;}
    if(action==='volume'){volume(settings.sound());sync();tick();return;}
    tick();
    if(action==='practice'){
      sheet='practice';
      openPractice(app,{tools:practiceTools,feedback:()=>tick(),restore:()=>{sheet='';}});
    }
    else if(action==='home')home();
    else if(action==='close')backKey();
    else if(action==='case'){
      const id=latestEntry(get)?.id || get('story.resume','') || get('shift.last','');
      const index=MACHINES.findIndex(m=>m.id===id);
      chapter=index>=0?index:current();
      show('case');
    }
    else if(action==='notes')show('notes');
    else if(action==='note'){show('notes',Number(v));panel.querySelector('[aria-pressed=true]').focus({preventScroll:true});}
    else if(action==='toggle'){
      const enabled = !settings[v]();
      if(v==='sound')volume(!enabled);
      else save(v,enabled);
      target.setAttribute('aria-checked',enabled);target.querySelector('i').textContent=onoff(enabled);
      sync();
    } else if(action==='pick')machine(Number(v));
    else if(action==='ring'){chapter=Number(v);show('case');panel.querySelector(`[data-action="ring-${v}"]`).focus({preventScroll:true});}
    else {chapter=current();show(action);}
  }
  for (const node of [scene,panel]) {
    node.addEventListener('pointerdown', e=>e.stopPropagation());
    node.addEventListener('click', exec);
    node.addEventListener('wheel',e=>e.stopPropagation());
  }
  panel.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const buttons=panel.querySelectorAll('button');
    if(e.target===buttons[e.shiftKey?0:buttons.length-1]){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();}
  });
  home();
  return {home,machine,sync,show,back:backKey,get overlay(){return !!sheet;},get mode(){return mode;},
    loading(p) {ui('.desk-play span').textContent=p==null?'开始游戏':`载入 ${Math.min(99,Math.round(p*100))}%`; if(p==null)sync();},
  };
}
