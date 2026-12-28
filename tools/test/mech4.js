export function drive(p,{style='rule',think=0}={}){
  const G=p.w.JH.G,h=p.hud,l=p.look;
  const story=p.story.bind(p),fix=p.fix.bind(p),spot=p.spot.bind(p);
  const wait=async (n=6)=>{await p.step(n);return true;};
  const tap=async (rush=false)=>{
    if(!rush)await p.sec(.24*p.slow+think*.4);
    if(!h.stuck&&h.host.live()&&['stand','raised'].includes(G.sim.phase))await p.flip();
    return true;
  };
  let slipped=false,bad=false;
  const later=()=>G.episode.snared ? style.includes('foot') : style.startsWith('late')||style==='never'||style==='rule'&&G.episode.cracked;
  p.spot=()=>{
    if(style==='walk'||style==='idle'||style==='hold')return;
    const e=G.episode;
    const t=e.options?.[+later()]||G.cur;
    return t?(l.d.spots||[]).find(q=>q.t===t&&p.clear(q))||spot():spot();
  };
  p.fix=async s=>{
    if(think&&!l.t)await p.sec(think);
    if(!s.t.done&&!s.t.dead)return fix(s);
  };
  p.near=()=>G.sim.raised&&G.sim.over>.82;
  p.story=async()=>{
    const s=G.sim,e=G.episode;
    if(h.calling||h.les||h.one)return story();
    if(G.pre||G.cutscene||!h.host.live()||style==='idle')return wait();
    if(style==='hold')return s.phase==='stand'?tap():wait();
    if(s.moving||s.leaving||['lift','lower','stuck','sunk'].includes(s.phase))return wait();
    if(s.raised&&s.over>.82)return tap(true);
    if(!e.test&&s.phase==='stand')return tap();
    if(e.channel){
      if(h.tool!==4){await p.sec(.43+think);await p.tool(4);return wait(39);}
      if(l.d.hunt){await p.hunt();return true;}
      return wait(4);
    }
    if(e.removing&&style==='never')return wait();
    if(style!=='walk'){
      const f=l.t&&!l.t.done?l.t:G.cur&&!G.cur.done?G.cur:p.spot()?.t;
      if(f){
        if(f.blocked){
          if(s.phase==='stand'){
            if(s.over>.36)return wait();
            return tap();
          }
          return wait();
        }
        if(style==='wrong'&&!bad&&!l.t&&p.spot()){bad=true;await p.tool(4);const v=p.spot();if(v)await p.tap(v.x,v.y);return true;}
        return false;
      }
      if(G.cur||G.leave)return wait(2);
      if(G.faults.some(q=>!q.dead&&!q.done))return false;
    }
    if(s.raised){
      if(!s.ready)return tap();
      if(s.cross&&style==='miss'&&!slipped&&!s.solid){slipped=true;return tap(true);}
      return s.solid?tap(true):wait(3);
    }
    if(style==='walk'||s.ready&&s.over<.35)return tap();
    return wait(3);
  };
  return p;
}

