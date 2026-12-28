// 只通过工具盘、故障圈和左下按键操作。用法 --strategy rule / right / line / rightLine。
// hit 用第一次碰撞试补救，miss 只漏最后一次，never 不躲，key 只管左手。
// early8 / early60 大约在第 8 / 60 秒多按两次；earlyHold 开场按 4.4 秒。
// leakLine 故意让检修臂漏掉一格再选绞盘，lateCut 正常拉绳时忘了关火。
export function drive(p,{way='rule',lag=0,log}={}){
  const h=p.hud,G=p.w.JH.G,E=G.ep;
  const story=p.story.bind(p),spot=p.spot.bind(p),fix=p.fix.bind(p),near=p.near.bind(p);
  p.near=()=>near()||!!(E.pin&&p.look.t===E.pin&&!E.aligned&&!E.pin.hd);
  const right=way==='right'||way==='rightLine',line=['line','rightLine','leakLine','early60','earlyHold'].includes(way);
  const wait=async(n=4)=>{await p.step(n);return true;};
  const change=async(f,delay)=>{
    await p.sec(delay);
    if(f()&&h.live()&&!h.stuck&&!h.palBusy)await p.flip();
    return true;
  };
  p.spot=()=>{
    if(E.choice&&!G.cur){
      const i=E.stage===2?+right:+line;
      const found=p.look.d.spots?.find(s=>s.t===E.choice[i]&&p.clear(s));
      if(found)return found;
    }
    return spot();
  };
  if(lag){
    let last=null;
    p.fix=async s=>{
      const f=s.t,key=f.st;
      if(last?.f!==f||last.i!==key){last={f,i:key};await p.sec(lag);}
      if(h.on&&!f.dead&&!f.done)return fix(s);
      return false;
    };
  }
  let last='',next=0,checked=false;
  const early={early8:8,early60:60,earlyHold:0}[way];
  p.story=async()=>{
    if(h.calling||h.les||h.one)return story();
    if(!h.on||!h.live())return wait();
    if(last!==E.goal){last=E.goal;if(log)log(p.time.toFixed(2)+' '+last);}
    if(!checked&&early!=null&&E.t>=early&&!E.request&&!E.incoming&&!E.on){
      checked=true;
      const b=p.look.rect(h.e.pal.querySelector('.ring')),x=(b.l+b.r)/2,y=(b.t+b.b)/2;
      if(way==='earlyHold'){
        p.thumb.down(x,y);await p.sec(4.4);p.thumb.up();await p.step(6);
      }else{
        for(let i=0;i<2;i++){await p.tap(x,y);await p.step(7);}
      }
      return true;
    }
    if(way==='leakLine'&&E.bleedArm&&E.oilTime>0)return wait();
    if(way==='push')return !h.held?change(()=>!h.held,.3):wait();
    if(way==='mash'&&p.time>next){next=p.time+.94;return change(()=>true,.13);}
    if(way==='idle')return wait();
    if(E.incoming){
      if(way==='keep'||way==='never'||way==='hit'&&!E.contacts&&!E.lastSwing||
         way==='miss'&&!E.contacts&&E.lastSwing||way==='skipFinal'&&E.lastSwing)return wait();
      return change(()=>E.incoming&&!h.held,.38*p.slow+lag);
    }
    if(E.on){
      if(way==='mash'||way==='lateCut'&&E.request)return wait();
      if(E.burn<(E.request?1.02:.87))return wait(3);
      return change(()=>!!h.held,.17+lag*.18);
    }
    if(E.request)return way==='keep'?wait():change(()=>!!E.request&&!h.held,.47+lag);
    if(way==='key')return p.time>next?(next=p.time+3,change(()=>true,.21)):wait();
    if(!h.host.ready())return wait();
    if(G.scan){
      if(p.look.d.hunt){await p.hunt();return true;}
      if(h.tool!==4){await p.sec(.4+lag);await p.tool(4);return true;}
      return wait();
    }
    if(E.pin&&p.look.t===E.pin&&!E.aligned)return wait(2);
    return false;
  };
  return p;
}
