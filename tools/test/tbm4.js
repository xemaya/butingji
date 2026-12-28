// 照路面判断；gauge 只信表，brace / clip 强选一路，wait 破壳后不动。
export function drive(p){
  const {G}=p.w.JH,s=G.sim,r=G.law,h=p.hud,L=p.look;
  const how=p.policy||'rule',think=p.think||0,fix=p.fix.bind(p),story=p.story.bind(p);
  const choose=()=>how==='clip'||(how!=='brace'&&
    (how==='gauge'?s.gauge>.5:G.body.sign>0));
  let clipFirst;
  function want(){
    if(how==='push')return false;
    if(how==='stop')return true;
    if(r.open)return false;
    if(r.mode==='gold')return how==='wait'||(s.halted?s.gauge>.38:s.gauge>.63);
    if(r.lie==='red'){
      clipFirst??=choose();
      if(how==='gauge')return s.gauge>.68;
      return r.first?r.first==='brace':clipFirst;
    }
    if(G.faults.some(f=>!f.done&&('barred' in f)&&!(f.blind&&r.mode==='low')))return true;
    if(r.mode==='high')return s.gauge>.51||s.halted;
    return false;
  }
  p.log=[];p.raceCrew=true;
  const crew=p.crewStep.bind(p);
  p.crewStep=release=>{
    if(L.d.act&&!release)L.d.act.command=want();
    const prev=h.held;
    crew(release);
    if(prev!==h.held)p.log.push([+G.time.toFixed(1),h.held?'停':'推',+s.pos.toFixed(2)]);
  };
  p.fix=async q=>{
    if(q.t.barred){await p.step(6);return true;}
    if(think)await p.sec(think);
    return fix(q);
  };
  p.story=async()=>{
    if(h.calling||h.les||h.one)return story();
    if(how==='dial'||how==='idle'||how==='wait'&&r.shellCracked){await p.step(6);return true;}
    if(L.d.hunt){await p.hunt();return true;}
    const probe=r.lie!=='red'||clipFirst||!G.faults.some(f=>!f.done&&f.label==='顶梁松脱');
    if(probe&&G.scan&&!L.t&&!G.leave){
      if(h.tool!==4){await p.sec(.42*p.slow+think);await p.tool(4);}
      await p.step(6);return true;
    }
    return story();
  };
}
