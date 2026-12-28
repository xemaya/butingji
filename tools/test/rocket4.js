// 只碰屏上实际的油门、探针、维修点。四种路线分别验收，允许主动放过窗口。
export function drive(p,{way='rule',lag=0}={}){
  const h=p.hud,l=p.look,story=p.story.bind(p),fix=p.fix.bind(p),spot=p.spot.bind(p);
  const wait=async (n=5)=>{await p.step(n);return true;};
  let next=0,mistake=false,last;
  const press=async()=>{
    await p.sec((.39+lag)*p.slow);
    if(h.host.live()&&!h.palBusy)await p.flip();
    return true;
  };
  p.play=k=>{way=k;};
  p.story=async()=>{
    const e=p.w.JH.G.ep;
    if(e!==last){last=e;next=0;mistake=false;}
    if(h.calling||h.les||h.one)return story();
    if(!h.host.live()||!h.host.ready()||way==='idle')return wait();
    if(way==='mash'&&!h.stuck){
      if(p.time>=next){next=p.time+1.15;return press();}
      return wait();
    }
    if(way==='push'&&!e.on&&!h.stuck)return press();
    if(way==='keep'&&e.on)return press();
    if(e.mode==='chance'&&['rush','short','push'].includes(way)&&!e.on&&!l.t)return press();
    if(e.urge){
      if(way==='keep'||way==='push')return wait();
      if(way==='slip'&&!e.key&&!mistake&&(e.twin||e.slipped)){
        if(!e.slipped)return wait();
        mistake=true;
      }
      if(way==='skip-off'&&e.lift>=1)return wait();
      return press();
    }
    if(way==='key')return wait();
    if(e.G.scan){
      if(h.tool!==4){await p.sec(.42+lag);await p.tool(4);return wait(36);}
      if(l.d.hunt){await p.hunt();return true;}
      return wait();
    }
    if(e.trim&&!e.trim.done)return false;
    if(e.on||e.night)return wait();
    return false;
  };
  p.spot=()=>{
    const e=p.w.JH.G.ep;
    if(e.selector){
      const idx=+(way==='short'||way==='coast');
      const cand=(l.d.spots||[]).find(s=>s.t===e.selector[idx]&&p.clear(s));
      if(cand)return cand;
    }
    return spot();
  };
  p.fix=async s=>{if(lag)await p.sec(lag);return fix(s);};
  return p;
}

