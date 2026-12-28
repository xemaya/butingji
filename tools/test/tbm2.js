// 另一根拇指只管推进。稳修是默认，carry 三根都扶，mix 只在最后停修，one 每次先救一边。
// reverse 一直扶反，recover 扶反一次后改正。under 专挑柱子底下停推。
import {Player} from './play.js';
export function drive(p){
  const G=p.w.JH.G,r=G.law,h=p.hud,L=p.look,s=G.sim;
  const how=p.policy||'normal',step=p.step.bind(p),fix=p.fix.bind(p);
  p.log=[];p.raceCrew=true;p.idleMax=p.idleSum=0;
  let seen,waited=false,idle=0,failed=false,last='';
  const note=text=>p.log.push([+G.time.toFixed(1),+s.pos.toFixed(2),text]);
  const wish=()=>{
    if(how==='push')return false;
    if(how==='stop')return true;
    if(r.under)return how==='under';
    if(r.stopJob)return true;
    if(r.bal)return false;
    if(['carry','rush','reverse','recover','under','letGo'].includes(how))return false;
    if(how==='mix'&&r.passed<2)return false;
    if(how==='one')return r.hurts.length>1;
    return r.hurts.length>0;
  };
  p.crewStep=function(release){
    const a=L.d.act;if(release||!a)return Player.prototype.crewStep.call(this,true);
    const command=a.command;a.command=wish();
    try{return Player.prototype.crewStep.call(this,false);}
    finally{a.command=command;}
  };
  p.step=async(n=1)=>{
    for(let i=0;i<n;i++){
      await step();
      if(!h.live())continue;
      const line=[r.passed,s.halted,r.under,G.cur?.label,h.e.say.textContent].join('/');
      if(line!==last){last=line;note(line);}
      const busy=L.t||r.bal||G.faults.some(f=>!f.done&&!f.barred)||wish()!==s.halted;
      idle=busy?0:idle+1/60;
      if(idle){p.idleSum+=1/60;p.idleMax=Math.max(idle,p.idleMax);}
    }
  };
  p.spot=()=>{
    const list=(L.d.spots||[]).filter(q=>p.clear(q)&&!q.t.barred);
    if(how==='left'||how==='right'){
      const want=list.find(q=>q.t.side===(how==='left'?-1:1));
      if(want)return want;
    }
    return list.find(q=>q.top)||list[0];
  };
  const balance=async f=>{
    const T=p.thumb;
    if(L.t!==f){
      if(h.tool!==p.need(f)){await p.sec(.43*p.slow);await p.tool(p.need(f));}
      await p.until(()=>h.host.ready(),1);
      const hit=p.spot();if(hit?.t!==f)return true;
      await p.tap(hit.x,hit.y);await p.sec(.32);
      if(L.t!==f)return false;
    }
    const x=h.W*(p.thumb.side>0?.73:.24),y=h.H*.53;
    let at=0,target=0,next=0;
    T.down(x,y);
    while(h.live()&&L.t===f&&!f.done){
      if((next-=1/60)<=0){
        next=.22*p.slow;
        // 楼板低的方向和泵的左右标记。往低处托，捏得太猛会把另一头压低。
        const lean=f.lean;
        const bad=how==='reverse'||how==='recover'&&!failed;
        if(bad&&s.shocks)failed=true;
        target=Math.max(-1,Math.min(1,lean*2.65))*62*(bad?-1:1);
      }
      at+=Math.max(-6,Math.min(6,target-at));
      T.move(x+at,y);await p.step();
    }
    T.up();await p.step(3);return true;
  };
  p.fix=async q=>{
    const f=L.t||q.t;
    if(f.barred){await p.sec(.12);return true;}
    if(seen!==f&&p.think){seen=f;await p.sec(p.think);}
    if(f.done||f.dead)return true;
    if(f.special)return balance(f);
    if(how==='wrong'&&!waited&&G.time>4&& !L.t){
      waited=true;await p.tool((p.need(f)+1)%6);
      const active=p.spot();if(active)await p.tap(active.x,active.y);
      await p.sec(.53);return true;
    }
    return fix(q);
  };
  p.story=async()=>{
    if(h.calling){await p.sec(1);if(h.calling)await p.tap(h.W*.5,h.H*.5);return true;}
    if(how==='dial'||how==='stop'||r.bal&&['letGo','push','under'].includes(how)){await p.sec(.14);return true;}
    if(L.d.hunt){await p.hunt();return true;}
    if(G.scan&&!L.t&&!G.cur){
      if(!G.scan.barred&&h.tool!==4){await p.sec(.46*p.slow);await p.tool(4);}
      await p.sec(.23);return true;
    }
    if(L.d.fog&&!L.t&&h.host.ready()&&!p.spot()){
      const at=L.d.fog.at?.find(a=>a.v>.5);if(at){await p.wipe(L.d.fog,at);return true;}
    }
    if(!L.t&&!p.spot()){await p.sec(.1);return true;}
    return false;
  };
  return p;
}
