// 只在浏览器测试里挂载。按玩家实际完成的步骤计数，探测、重复和计分事件分列。
// 同一故障同一阶段重做不算第二步；不能从操作次数推断独立故障的个数。
import { Fault } from '../../js/chain.js';
import { Xray } from '../../js/xray.js';

export function observeService(G) {
  const h=G.hud, log=h.log, ids=new WeakMap(), seen=new Set(), events=[], idle=[], tools=new Set();
  const previous=[], faults=new Set();
  let id=0, active=0, blank=0, since=null, repair=null, toolSeconds=0;
  const sec=v=>Math.round(v*10)/10;
  function hook(obj,key,wrap) {
    const old=obj[key]; previous.push(()=>{obj[key]=old;}); obj[key]=wrap(old);
  }
  function item(f){
    if(!f || typeof f!=='object')return 0;
    if(!ids.has(f))ids.set(f,++id);
    return ids.get(f);
  }
  function record(f,index,tool,kind,label){
    if(f?.aid)return;
    const object=item(f), k=object+':'+index;
    if(!object || seen.has(k))return;
    seen.add(k);
    if(Number.isInteger(tool))tools.add(tool);
    if(kind!=='probe')faults.add(object);
    events.push({t:sec(active),object,index,tool,kind,label:label||f.label||f.constructor.name});
  }
  hook(Fault.prototype,'next',old=>function(...args){
    const i=this.st, label=this.label, before=this.done, s=this.s;
    const prev=repair; repair=this;
    try {
      const result=old.apply(this,args);
      if(!before && (this.done || this.st>i))record(this,i,s?.k??h.tool,'work',label);
      return result;
    } finally {repair=prev;}
  });
  hook(log,'moveToNext',old=>function(f,i,tool,q){
    if(!repair)record(f,i,tool,'work');
    return old.call(this,f,i,tool,q);
  });
  hook(log,'rate',old=>function(...args){
    const t=h.grip.t||G.cur;
    if(!repair && t && !t.aid)record(t,t.st??0,h.tool,'rated');
    return old.apply(this,args);
  });
  hook(Xray.prototype,'hit',old=>function(...args){
    const first=!this.found, r=old.apply(this,args);
    if(first&&this.found){
      const f=this.f,scan=f?.steps?.findIndex(s=>s.m==='scan');
      record(f,scan>=0?scan:'x',h.tool,'probe');
    }
    return r;
  });
  function closeGap(){
    if(since===null)return;
    if(active-since>=5)idle.push([sec(since),sec(active)]);
    since=null;
  }
  hook(log,'tick',old=>function(dt,d){
    const start=this.run.time, result=old.call(this,dt,d), elapsed=this.run.time-start;
    if(elapsed>0 && !(G.grid>0) && h.host.live() && !h.calling && !G.E?.cine && !G.ep?.film && !G.ep?.cine && G.scene!==true && !G.cutscene && !G.rule?.hold && !G.rule?.cinematic){
      const busy=h.grip.t||h.grip.touch;
      if(busy)toolSeconds+=elapsed;
      if(!busy && !d.hunt && !d.spots?.length && !d.cards?.length){
        if(since===null)since=active;
        blank+=elapsed;
      }else closeGap();
      active+=elapsed;
    }else closeGap();
    return result;
  });
  return {
    finish(){
      closeGap();
      return {control:sec(active),toolSeconds:sec(toolSeconds),unmarked:sec(blank),gaps:idle,
        steps:events.length,probes:events.filter(e=>e.kind==='probe').length,
        objects:faults.size,tools:tools.size,ratings:log.run.total,transitions:log.run.steps,events};
    },
    restore(){while(previous.length)previous.pop()();}
  };
}
