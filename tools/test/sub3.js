// 只看航道、仪表、当前工具和亮圈。驾驶员仍用 sub.js 里的另一根指头换挡。
// mix 夹住、先放桶；fix 夹住、留桶；rush 铆紧、先放桶；bold 铆紧、留桶。
export function pilot(E,s,on,plan){
  if(E.dead)return !E.cine;
  if(E.cine||E.snag)return false;
  const near=E.eta<(on?1.31:2.05);
  if(E.lit||E.over_us||E.listen>0||near)return false;
  if(E.docked)return false;
  if(E.gap<6)return s.danger<.76;
  if(s.danger>(on?.65:.36))return false;
  if(plan==='fix'&&s.danger>.30)return false;
  return true;
}
export function setup(p,{plan}){
  if(['idle','push','hover','mash','bare'].includes(plan))return;
  const {G}=p.w.JH,E=G.E,h=p.hud;
  const rivet=plan==='rush'||plan==='bold',early=plan==='mix'||plan==='rush';
  const spot=p.spot.bind(p),need=p.need.bind(p),story=p.story.bind(p),near=p.near.bind(p);
  p.need=f=>{
    if(f===E.rattle&&f.st===1&&!f.hit)return rivet?0:1;
    if(f.constructor.name==='Net'&&f.st===1&&!f.p)return rivet?0:2;
    if(f.constructor.name==='Shavings'&&!f.st&&!f.p)return rivet?0:5;
    return need(f);
  };
  p.spot=()=>{
    if(E.choice){
      const pick=p.look.d.spots.find(q=>(early?q.t.beacon:q.t.saveBeacon)&&p.clear(q));
      if(pick)return pick;
    }
    return spot();
  };
  const hush=f=>f&&!f.done&&!E.snag&&E.danger&&E.noisy(f,p.need(f));
  p.near=()=>near()||hush(p.look.t);
  p.story=async()=>{
    if(!h.calling&&!h.les&&!h.one&&!p.look.d.hunt&&h.on){
      const f=p.look.t||p.spot()?.t;
      if(hush(f)){await p.step(5);return true;}
    }
    return story();
  };
}
