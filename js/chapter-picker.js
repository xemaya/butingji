// 每章保留自己的实时机器镜头。这里只切换任务说明和开局编号。
import { CHAPTERS, portrait, pad } from './shift.js';
import { MACHINES } from './machines.js';
import { readEpisodes, setEpisode, suggested } from './episode.js';
import { sceneOf, scripts } from './stories.js';

function add(parent, tag, cls, value) {
  const el=document.createElement(tag);
  el.className=cls;
  if(value!=null) el.textContent=value;
  if(tag==='button')el.type='button';
  parent.append(el);return el;
}
export function chapterPicker(id, store, start, post) {
  if(!scripts[id])return null;
  const c=CHAPTERS[id], m=MACHINES.find(x=>x.id===id);
  let panel=null, busy=false, hard=false, selected=1;
  function remove(){
    if(!panel)return;
    panel.remove();panel=null;
    removeEventListener('keydown',key,true);
  }
  function exit(){remove();post('exit');}
  function run(n, mode=hard) {
    hard=!!mode;
    remove();
    setEpisode(id,n);
    const old=readEpisodes(store,id,hard)[n];
    start(hard,old?.score||0);
  }
  function key(e) {
    if(!panel||e.repeat)return;
    if(e.code==='Escape') {e.preventDefault();e.stopImmediatePropagation();exit();return;}
    const d=({ArrowDown:1,ArrowRight:1,ArrowLeft:-1,ArrowUp:-1})[e.code];
    if(d){
      e.preventDefault();
      const button=panel.querySelector('[data-episode="'+((selected+3+d)%4+1)+'"]');
      button.click();button.focus({preventScroll:true});
    }else if(e.code==='Enter' && (e.target===panel || e.target.dataset.episode)) {
      e.preventDefault();panel.querySelector('[data-act=go]').click();
    }
  }
  function open(h, number) {
    remove();hard=!!h;
    const records=readEpisodes(store,id,hard);
    selected=number||suggested(records);busy=false;
    const root=panel=add(document.body,'section','episodes');
    root.dataset.machine=id; root.dataset.ready='0';root.tabIndex=-1;
    root.style.setProperty('--unit-color',m.color);
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
    root.setAttribute('aria-label',c.title+'　选择场次');
    const ticket=add(root,'section','ep-ticket');
    const title=add(ticket,'header','ep-heading');
    const mark=add(title,'b','ep-chapter',c.code);
    mark.setAttribute('aria-label','第'+Number(c.code)+'章');
    add(title,'h1','',c.title);
    add(title,'small','',hard?'严苛':'标准');
    const nav=add(ticket,'nav','ep-rows'), rail=[];
    const actor=add(root,'div','ep-hero');
    const img=add(actor,'img','');img.src=portrait(c);img.alt='';
    const radio=add(actor,'div','ep-radio');
    add(radio,'strong','',c.name);
    add(radio,'span','',c.role);
    const back=add(root,'button','ep-back','返回');back.dataset.act='exit';
    back.addEventListener('click',()=>{if(panel===root&&!busy)exit()});
    const foot=add(root,'div','ep-brief');
    const text=add(foot,'p',''),goal=add(foot,'div','ep-goal');
    const depart=add(foot,'button','ep-play','出发');depart.dataset.act='go';
    const num=add(foot,'span','ep-wins',Object.keys(records).length+' / 4 已完成');
    num.setAttribute('aria-live','polite');
    const change=n=>{
      const q=sceneOf(id,n);if(!q)return;
      selected=n;root.dataset.selected=n;
      rail.forEach((b,i)=>b.setAttribute('aria-pressed',String(i+1===n)));
      text.textContent=q.brief;goal.textContent=q.goal;
      depart.setAttribute('aria-label','开始第'+n+'场 '+q.title);
      num.textContent=records[n]?'最佳　'+records[n].rank+'　'+records[n].score+' 分':Object.keys(records).length+' / 4 已完成';
    };
    for(let n=1;n<=4;n++){
      const q=sceneOf(id,n), r=records[n];
      const b=add(nav,'button','ep-row');
      b.dataset.episode=String(n);b.dataset.won=r?'1':'0';
      b.setAttribute('aria-label','第'+n+'场 '+q.title+(r?'，最高评级'+r.rank:''));
      add(b,'i','',pad(n));
      add(b,'strong','',q.title);
      add(b,'em','',r?.rank||'');
      b.addEventListener('click',()=>{if(panel===root&&!busy)change(n);});
      rail.push(b);
    }
    change(selected);
    depart.addEventListener('click',()=>{
      if(panel!==root || busy || root.dataset.ready!=='1')return;
      busy=true;run(selected);
    });
    root.focus({preventScroll:true});addEventListener('keydown',key,true);
    requestAnimationFrame(()=>{if(panel===root)root.dataset.ready='1';});
    post('mix',{mode:'brief'});
  }
  return {open,run,remove,get visible(){return !!panel;},get hard(){return hard;}};
}
