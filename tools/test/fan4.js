import { Player } from './play.js';
// 正常看白点落地，quick 早点放第二台，loop 复飞。off/late/early 不配合灯，miss 两台全丢在远处。
export function drive(p,{policy='normal',think=0}={}){
  const {G}=p.w.JH,h=p.hud,L=p.look,s=G.sim,r=G.rule;
  const fix=p.fix.bind(p),spot=p.spot.bind(p),crew=Player.prototype.crewStep;
  p.raceCrew=true;
  let high=false;
  const cool=()=>{
    if(s.heat>s.line-.057)high=true;
    if(s.heat<.455)high=false;
    return high;
  };
  const command=()=>{
    if(policy==='idle'||policy==='push')return false;
    if(policy==='keep')return true;
    if(policy==='switch')return cool();
    if(r.drop){
      if(r.cinematic)return s.ease;
      if(r.drop.gate&&r.drop.predict()>-74&&s.heat<s.line+.04)return false;
      return cool();
    }
    if(r.net||G.scan||s.index)return true;
    if(r.lure==='wind')return policy!=='late';
    if(r.lure==='lamps')return (policy==='early'||policy==='once'&&!r.errs)&&r.take>1&&r.lamps>0;
    if(r.lure==='near')return s.heat>s.line+.072;
    if(r.near>.72)return true;
    return cool();
  };
  p.crewStep=function(release){
    if(L.d.act&&!release)L.d.act.command=command();
    return crew.call(this,release);
  };
  p.spot=()=>{
    if(policy==='idle'||policy==='switch')return;
    const d=r.drop;
    if(d?.gate){
      if(policy==='loop'&&d.index===1&&!d.pass||policy==='never')return;
      const dx=d.predict();
      if(policy!=='miss'&&!(policy==='quick'&&d.index===1)&&dx<-(think>0?38:24))return;
    }
    return spot();
  };
  p.fix=async q=>{
    if(think&&!L.t)await p.sec(think*p.slow);
    if(!q.t.done&&!q.t.dead)return fix(q);
  };
  const wait=async (k=5)=>{await p.step(k);return true;};
  p.story=async()=>{
    if(h.calling){await p.sec(.57);await p.tap(h.W*.5,h.H*.52);return true;}
    if(G.scene||r.hold||r.busyHands||policy==='idle'||policy==='switch')return wait();
    if(L.d.hunt){await p.hunt();return true;}
    if(G.scan&&!L.t){
      if(h.tool!==4){await p.sec(.44*p.slow+think);await p.tool(4);return wait(38);}
      return wait(4);
    }
    if(r.drop?.gate&&!p.spot()&&!L.t)return wait();
    if(L.t&&!L.t.done&&r.block(L.t))return wait(5);
    return false;
  };
  return p;
}

