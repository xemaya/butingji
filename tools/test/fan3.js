// 05-3。normal 看进气口的冰来选，clean 先清理，dive 直接冲，ice 只清碎冰。
// 后缀 Spark 先点火头，Cool 先降温。wrong 故意错过一次转速，hold 一直滑翔，rush 不拉平。
export function drive(p,{policy='normal',think=0}={}){
  const {G}=p.w.JH,r=G.rule,s=G.sim,H=p.hud;
  const mode=policy.toLowerCase(),clean=mode.startsWith('clean')||mode==='both'||
    (!/^(ice|dive|rush|hold)/.test(mode)&&r.thick);
  const spark=mode.includes('spark'),chill=mode.includes('cool');
  const old=p.story.bind(p),fix=p.fix.bind(p);
  let hot=false,last=-9,waited=false;
  const event=(x)=>p.log.events.push([+G.time.toFixed(2),x]);
  p.log={events:[],flips:0};
  const wait=async(n=4)=>{await p.step(n);return true;};
  const blocked=()=>!H.on||H.calling||H.les||G.scene||r.hold||H.paused;
  function want(){
    if(mode==='idle'||mode==='hold')return true;
    if(mode==='rush')return false;
    if(r.phase==='battery'||r.phase==='vent'||r.phase==='level')return true;
    if(r.phase==='inlet')return clean||mode.startsWith('ice')&&!r.cleaned;
    if(r.phase==='dive')return r.ready;
    if(r.fire===1)return true;
    if(s.heat>=s.line-(s.v<30?.004:.024))hot=true;
    else if(s.heat<=(s.v<30?.51:.45))hot=false;
    if(r.wall&&s.heat<s.line+.045)return false;
    return hot;
  }
  const change=()=>!blocked()&&!H.palBusy&&!H.stuck&&want()!==!!H.held&&G.time-last>.36;
  p.near=()=>change();
  p.spot=()=>{
    const list=(p.look.d.spots||[]).filter(q=>p.clear(q)&&!q.t.rest);
    if(r.choice){
      const which=r.fire===1?spark:chill;
      const q=list.find(q=>q.t===r.choice[+which][0]);
      if(q)return q;
    }
    if(r.ready)return list.find(q=>q.t.id==='plug');
    if(r.phase==='inlet'&&!want())return null;
    return list.find(q=>q.top)||list[0]||null;
  };
  let prev,step;
  p.fix=async q=>{
    if(think&&!p.look.t&&(prev!==q.t||step!==q.t.st)){
      prev=q.t;step=q.t.st;await p.sec(think);
    }
    if(q.t.done||q.t.dead||change())return false;
    return fix(q);
  };
  p.story=async()=>{
    if(H.calling||H.les||H.one)return old();
    if(mode==='idle'||blocked())return wait(6);
    if(change()){
      await p.sec(.31*p.slow+think*.38);
      if(change()){last=G.time;await p.flip();p.log.flips++;event(H.held?'收':'放');}
      return true;
    }
    if(mode==='hold'&&r.phase==='dive'||mode==='rush'&&r.ready)return wait(6);
    if(r.phase==='dive'&&!r.ready||mode==='switch')return wait(3);
    if(r.ready&&mode==='wrong'&&!waited){
      waited=true;event('错过一次点火');
      while(r.ready&&H.on)await p.step(5);return true;
    }
    if(p.look.d.hunt){await p.hunt();return true;}
    if(G.scan&&H.tool!==4&&!p.look.t){await p.sec(.4*p.slow+think);await p.tool(4);return wait(13);}
    return false;
  };
  return p;
}
