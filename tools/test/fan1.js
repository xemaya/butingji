// 第一场。normal 按火舌朝向选，keep 留火、fire 先灭，ice 先敲。switch 只换油门，idle 不碰。
// 油门是独立拇指，维修沿用屏幕上的圈、探针和虚线。不写任何游戏状态。
export function drive(p,{policy='normal',think=0}={}){
  const {G}=p.w.JH,h=G.hud,r=G.rule,s=G.sim,L=p.look;
  const fix=p.fix.bind(p),story=p.story.bind(p),baseNear=p.near.bind(p);
  let cool=false,react=0,finger=null,wrong=false;
  const log=p.log={flips:0,events:[]};
  const keep=policy==='keep'||policy==='ice-keep'||policy!=='fire'&&policy!=='ice-fire'&&!r.oilSide;
  const ice=policy.startsWith('ice');
  const choice=()=>{
    if(policy==='idle'||policy==='rush')return false;
    if(policy==='coast')return true;
    if(r.balance?.beat&&!r.balance.done)return true;
    if(r.shell&&!r.shell.st&&!r.shell.done&&r.crack>=1)return true;
    if(G.faults.some(f=>f.chill&&!f.st&&!f.done))return true;
    const heating=r.crust&&r.crack<1||r.frozen.some(f=>f.ice>.3&&f.id!=='lip'&&!r.roast(f));
    if(s.heat>(heating||r.wall?s.line+.036:s.line-.04))cool=true;
    else if(s.heat<(heating?.584:r.wall?.53:.438))cool=false;
    return cool;
  };
  p.raceCrew=true;
  p.crewStep=release=>{
    if(finger){
      if(!release&&(finger.t-=1/60)>0)return;
      finger.el.dispatchEvent(new p.w.PointerEvent('pointerup',{...finger.e,buttons:0}));
      finger=null;return;
    }
    if(release||!h.live()||G.scene||h.calling||h.les||h.palBusy||h.stuck||h.pid!=null)return;
    const want=choice();
    if(want===!!h.held){react=0;return;}
    if((react+=1/60)<.383*p.slow+think*.23)return;
    react=0;
    const q=h.e.pal.querySelector('.ring').getBoundingClientRect(),x=q.x+q.width/2,y=q.y+q.height/2;
    const el=p.w.document.elementFromPoint(x,y);if(!h.e.pal.contains(el))return;
    const e={pointerId:8,pointerType:'touch',isPrimary:false,clientX:x,clientY:y,bubbles:true,cancelable:true,button:0,buttons:1};
    finger={el,t:.068,e};el.dispatchEvent(new p.w.PointerEvent('pointerdown',e));log.flips++;p.taps++;
    log.events.push([+G.time.toFixed(1),want?'减速':'加速']);
  };
  p.near=()=>baseNear()||!!(L.t&&!L.t.done&&r.block(L.t));
  p.spot=()=>{
    const A=(L.d.spots||[]).filter(q=>p.clear(q)&&!q.t.rest);
    const pick=f=>A.find(q=>q.t===f);
    return pick(G.cur)||pick(ice?r.lip:r.inlet)||pick(keep?r.valve:r.jet)||A.find(q=>q.top)||A[0];
  };
  p.fix=async q=>{if(think)await p.sec(think);return fix(q);};
  p.story=async()=>{
    if(h.calling||h.les||h.one)return story();
    if(G.scene||r.hold||policy==='idle'||policy==='switch'){await p.step(5);return true;}
    if(L.d.hunt){await p.hunt();return true;}
    if(G.scan&&!L.t){
      await p.sec(.46*p.slow+think);await p.tool(4);await p.sec(.56);return true;
    }
    const t=L.t;
    if(t&&!t.done&&r.block(t)){await p.step(4);return true;}
    if(policy==='wrong'&&!wrong&&!G.cur&&h.host.ready()&&p.spot()){
      const q=p.spot();wrong=true;
      await p.tool((p.need(q.t)+2)%6);await p.tap(q.x,q.y);await p.sec(.6);return true;
    }
    return false;
  };
  return p;
}
