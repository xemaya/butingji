import {legacyEntries} from './retired.js';
// 值班台复用当前机器的标题画面。存档仍由每台机器与主界面共享，不另设账号。
import { CHAPTERS, achievements, portrait, relic, pad, clock } from './shift.js';
import { openPractice, closePractice } from './practice.js';
import { MACHINES } from './machines.js';
import {sceneOf} from './stories.js';
import {readEpisodes} from './episode.js';
import {entries,latestEntry,notebook} from './field-notes.js';
import {RACES,recordsFor} from './v8/races.js';

const path = {
  go: 'M3 4l8 8-8 8M12 4l8 8-8 8',
  gear: 'M5.5 8.5l-1.6-3L6 3.6l3.1 1.6L11 4l.6-2h2.6l.7 2 2.1 1 2.6-1.1 1.8 2.5-1.6 2.8.7 2 2.1.7v2.4l-2.3.7-.9 1.8 1 2.3-2.4 2-2.5-1.6-2 .6-.5 2h-3l-.5-2.2-2-.8-2.3 1.2-2.1-2.2 1.3-2.3-.9-2.1L1 13v-2.5l2.8-.6z M15.8 12.2a3.8 3.8 0 1 1-7.6 0 3.8 3.8 0 1 1 7.6 0',
  cases: 'M2 5h8l2 2h10v13H2z M3 10h18M6 14h6',
  medal:'M5 3l5 8m0-8 3 5m6-5-5 8m0-8-3 5 M18 15a6 6 0 1 1-12 0 6 6 0 1 1 12 0m-8 0 1.5 1.5L15 13',
  expand: 'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',
  back: 'M20 12H3m8-8-8 8 8 8',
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
  ['buzz','震动','拿起、咬合和工具落点'],
  ['assist','工具提示','关闭后减少重复提示，首次操作保留示范'],
  ['motion','精简动效','减少切页与连修闪光'],
];
export function makeDesk({app, get, save, rec, current, choose, start, film, tick, volume, logo, practiceTools, preview, cancelPending}) {
  const scene = document.createElement('div'), panel = document.createElement('section');
  scene.id = 'desk'; panel.id = 'drawer'; panel.hidden = true; panel.setAttribute('role','dialog'); panel.setAttribute('aria-modal','true');
  app.append(scene, panel);
  const gradeLine=(m,r,hard)=>{
    if (m.id==='v8') {
      const record=recordsFor({get},hard);
      const n=Object.values(record).filter(x=>x.rank).length;
      if (n===RACES.length) return record[RACES.length].legacy?'旧赛制通关':'+'+record[RACES.length].delta.toFixed(1)+' 米';
      if (n) return n+' / 4 场';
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
  let hard=get('story.hard',false)===true, selected=1, selectedKey='', explicit=false;
  const state=()=>({episode:selected,hard});
  scene.innerHTML=`
    <section class="desk-copy" aria-label="主菜单">
      <div class="desk-logo">${logo}</div>
      <div class="desk-keys">
        ${b('start','<span>开始游戏</span>'+svg('go'),'desk-play')}
        <button class="desk-level" data-action="level" type="button" role="switch" aria-label="严苛难度" aria-checked="false">
          <span>标准</span><i></i><span>严苛</span>
        </button>
      </div>
      <nav class="desk-foot">${b('practice',svg('book')+'练手')}${b('case',svg('cases')+'档案')}${b('badges',svg('medal')+'成就')}</nav>
    </section>
    <button type="button" class="desk-preview" data-action="film" aria-label="全屏观看本章演示">
      <span class="live-tag">${svg('expand')}</span>
    </button>
    <section class="mission-rail" aria-label="选择章节">
      <div class="desk-switch">
        ${b('prev',svg('arrow'))}
        <div class="desk-name" aria-live="polite"><small></small><strong></strong></div>
        ${b('next',svg('arrow'))}
      </div>
      <div class="desk-stages" role="group" aria-label="选择场次">${[1,2,3,4].map(i=>b('stage-'+i,'<b>'+pad(i)+'</b><span></span><small></small>')).join('')}</div>
    </section>
    <div class="desk-corner">${b('options',svg('gear'))}</div>`;
  const ui = q => scene.querySelector(q);
  const settings = {
    sound: () => !get('mute',false),
    music: () => get('music',true),
    buzz: () => get('buzz',true),
    assist: () => get('assist',true),
    motion: () => get('motion',matchMedia('(prefers-reduced-motion:reduce)').matches),
  };
  function sync() {
    const k=current(),m=MACHINES[k];
    ui('.desk-preview').removeAttribute('aria-busy');
    ui('[data-action="options"]').setAttribute('aria-label', '设置');
    document.documentElement.classList.toggle('quiet',settings.motion());
    const key=m.id+Number(hard);
    const scores=m.id==='v8'?recordsFor({get},hard):readEpisodes({get},m.id,hard);
    const tasks=m.id==='v8'?RACES:[1,2,3,4].map(n=>sceneOf(m.id,n));
    if(key!==selectedKey || !explicit){
      selectedKey=key;explicit=false;
      const last=get('story.lastScene.'+key,0);
      selected=tasks.some(t=>t.id===last&&!scores[last]?.rank)?last:tasks.find(t=>!scores[t.id]?.rank)?.id||1;
    }
    const task=tasks[selected-1],cleared=scores[selected]?.rank;
    const started=get('story.lastScene.'+key,0)||Object.keys(scores).length;
    ui('.desk-play span').textContent=cleared?'再次挑战':started?'继续游戏':'开始游戏';
    const level=ui('.desk-level');
    level.setAttribute('aria-checked',String(hard));
    level.setAttribute('aria-label','严苛难度');
    level.title=hard?'切换到标准难度':'切换到严苛难度';
    ui('.desk-name small').textContent='第'+(k+1)+'章';
    ui('.desk-name strong').textContent=CHAPTERS[m.id].title;
    ui('.desk-name').setAttribute('aria-label','第'+(k+1)+'章 '+CHAPTERS[m.id].title);
    ui('.desk-preview').setAttribute('aria-label','全屏观看'+m.name+'演示');
    ui('[data-action="prev"]').setAttribute('aria-label','上一章');
    ui('[data-action="next"]').setAttribute('aria-label','下一章');
    tasks.forEach((t,i)=>{
      const x=ui('[data-action="stage-'+t.id+'"]'),grade=scores[t.id]?.rank;
      x.setAttribute('aria-pressed',selected===t.id);
      x.setAttribute('aria-label','第'+t.id+'场 '+t.title+(grade?'　'+grade:''));
      x.dataset.won=grade?'1':'0';
      x.querySelector('span').textContent=t.title;
      x.querySelector('small').textContent=grade||'';
    });
    const fresh=latestEntry(get), archive=ui('[data-action=case]');
    archive.classList.toggle('fresh',!!fresh);
    archive.setAttribute('aria-label',fresh?'档案，有新手记':'档案');
    ui('.desk-play').setAttribute('aria-description',CHAPTERS[m.id].title+'，'+task.title+'，'+(hard?'严苛':'标准'));
    scene.dataset.current=m.id;
  }
  function show(what,selected) {
    if (!sheet) opener=document.activeElement;
    sheet=what; panel.hidden=false; scene.inert=true;
    const R=rows(), completed=R.filter(won).length;
    panel.className='d-'+what;
    let html='';
    if(what==='notes') {
      const m=MACHINES[chapter], c=CHAPTERS[m.id];
      const fresh=latestEntry(get);
      if(selected==null && fresh?.id===m.id){
        selected=fresh.n-1;
        save('notes.new',null);
        sync();
      }
      html=heading(c.name+'的手记',c.title)+notebook(get,m.id,selected);
    } else if(what==='previous'){
      const legacy=legacyEntries(get);
      html=heading('往期手记','旧版成绩单独保留')+
        '<div class="old-pages" tabindex="0">'+legacy.map(e=>`<article>
          <small>${e.label}　/　${pad(e.n)}</small><h3>${e.title}</h3>
          <p>${e.text}</p><div>${e.standard?'标准　'+e.standard:''}　${e.hard?'严苛　'+e.hard:''}</div>
        </article>`).join('')+'</div>';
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
        <footer>${legacyEntries(get).length?b('previous','往期手记','old-open'):''}${completed===8?'八章全部完成。选择一枚纪念章，回看这场胜利。':last?`上次用时 ${clock(last.time)}　　　精准 ${last.perfect} 次　　　换手连修 ${last.links} 次`:'每场结束自动保存，八章可以自由选择。'}</footer>`;
    } else if(what==='badges') {
      const badges=achievements(R);
      html=heading('个人成就',`已获得　${badges.filter(x=>x.done).length} / ${badges.length}`)+
       '<div class="badge-board">'+badges.map(x=>`<article class="${x.done?'awarded':''}">${svg(x.done?'medal':'check')}<div><h3>${x.name}</h3><p>${x.detail}</p></div><b>${x.value} / ${x.goal}</b><i style="--value:${100*x.value/x.goal}%"></i></article>`).join('')+'</div>';
    } else {
      html=heading('设置','本机自动保存')+'<div class="desk-options">'+options.map(([key,name,info])=>
        `<button data-action="toggle-${key}" role="switch" aria-checked="${settings[key]()}"><span><b>${name}</b><small>${info}</small></span><i>${onoff(settings[key]())}</i></button>`
      ).join('')+[['music','音乐音量',90],['sfx','音效音量',75]].map(([k,label,v])=>
        `<label class="desk-gain"><span>${label}<output>${get(k+'Level',k==='music'&&!settings.music()?0:v)}%</output></span>
          <input type="range" min="0" max="100" step="5" value="${get(k+'Level',k==='music'&&!settings.music()?0:v)}" aria-label="${label}" data-mix="${k}"></label>`
      ).join('')+'</div>';
    }
    panel.innerHTML=html;
    panel.setAttribute('aria-label',panel.querySelector('h2').textContent);
    panel.querySelector('button').focus({preventScroll:true});
  }
  function close(){
    panel.hidden=true; sheet=''; scene.inert=false; panel.replaceChildren();
    if (opener?.isConnected) opener.focus({preventScroll:true});
    opener=null;
  }
  function resetSelection(){explicit=false;sync();}
  function backKey(){if(closePractice())return true; if(sheet==='notes'||sheet==='previous'){const past=sheet==='previous';show('case');panel.querySelector(past?'.old-open':'.field-open')?.focus();return true;} if(sheet){close();return true;}return false;}
  function exec(e){
    const target=e.target.closest('[data-action]'); if(!target) return;
    e.stopPropagation();
    const [action,v]=target.dataset.action.split('-');
    if(action==='start'){start(hard,selected);return;}
    if(action==='film'){film();return;}
    cancelPending();
    if(action==='level'){
      hard=!hard;
      save('story.hard',hard);
      // 切难度仍留在玩家选中的那一场，成绩改读相应的档位。
      selectedKey=MACHINES[current()].id+Number(hard);
      explicit=true;sync();tick();return;
    }
    if(action==='stage'){selected=Number(v);explicit=true;sync();tick();return;}
    if(action==='prev'||action==='next'){choose((current()+(action==='prev'?-1:1)+MACHINES.length)%MACHINES.length);return;}
    tick();
    if(action==='practice'){
      sheet='practice';
      openPractice(app,{tools:practiceTools,feedback:()=>tick(),restore:()=>{sheet='';}});
    }
    else if(action==='close')backKey();
    else if(action==='case'){
      const id=latestEntry(get)?.id || get('story.resume','') || get('shift.last','');
      const index=MACHINES.findIndex(m=>m.id===id);
      chapter=index>=0?index:current();
      show('case');
    }
    else if(action==='previous')show('previous');
    else if(action==='notes')show('notes');
    else if(action==='note'){show('notes',Number(v));panel.querySelector('[aria-pressed=true]').focus({preventScroll:true});}
    else if(action==='toggle'){
      const enabled = !settings[v]();
      if(v==='sound')volume(!enabled);
      else save(v,enabled);
      target.setAttribute('aria-checked',enabled);target.querySelector('i').textContent=onoff(enabled);
      sync();
      if(v==='motion')preview();
    } else if(action==='pick'){close();choose(Number(v));}
    else if(action==='ring'){chapter=Number(v);show('case');panel.querySelector(`[data-action="ring-${v}"]`).focus({preventScroll:true});}
    else {chapter=current();show(action);}
  }
  for (const node of [scene,panel]) {
    node.addEventListener('pointerdown', e=>{if(node===panel||e.target.closest('button:not(.desk-preview)'))e.stopPropagation();});
    node.addEventListener('click', exec);
    if(node===panel)node.addEventListener('wheel',e=>e.stopPropagation());
  }
  panel.addEventListener('input',e=>{
    const {mix}=e.target.dataset;if(!mix)return;
    const v=Number(e.target.value);
    e.target.parentElement.querySelector('output').textContent=v+'%';
    if(mix==='music')save('music',v>0);
    save(mix+'Level',v);
  });
  panel.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const buttons=panel.querySelectorAll('button,input');
    if(e.target===buttons[e.shiftKey?0:buttons.length-1]){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus();}
  });
  sync();
  return {state,resetSelection,sync,show,back:backKey,get overlay(){return !!sheet;},get mode(){return mode;},
    loading(p,kind) {
      if(kind==='show')ui('.desk-preview').setAttribute('aria-busy','true');
      else ui('.desk-play span').textContent=`载入 ${Math.min(99,Math.round(p*100))}%`;
    },
  };
}
