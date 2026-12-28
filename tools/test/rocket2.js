// 08-2 真实触点策略。burn-single、burn-double、coast-single、coast-double。
// rescue 等泵盖开始跳再关火，early 关早后再补一脚，late 关火稍晚一次，overpressure 试泵超压一次。
// both 两个环节各错一次；late2 或 overpressure2 连续犯同一种错，应失败。
// 左下角的键、探针与工具均由 Player 触摸。这里只读画面对应的距离、泵壳状态和进圈预报。
export function drive(p,{way='rule',lag=0,log}={}){
  const G=p.w.JH.G,h=p.hud,L=p.look,base=p.story.bind(p),spot=p.spot.bind(p),fix=p.fix.bind(p);
  let early=false,last='',elapsed=0,now=G.ep;
  const wait=async(d=.1)=>{await p.sec(d);return true;};
  const flip=async(delay=.31)=>{
    await p.sec((delay+lag*.68)*p.slow);
    if(!h.stuck&&h.live()&&!h.palBusy&&!h.calling)await p.flip();
    return true;
  };
  const aim=f=>f&&!f.done&&(L.d.spots||[]).find(s=>s.t===f&&p.clear(s));
  if(lag)p.fix=async s=>{await p.sec((.63+Math.random()*.56)*lag);return fix(s);};
  p.spot=()=>{
    const e=G.ep;
    if(e.choose&&!e.catchSide){
      const d=way.endsWith('double');
      return aim(e.choices[+d]);
    }
    return spot();
  };
  p.near=()=>{
    const e=G.ep;
    return !!(e.on&&e.jam&&e.q>=4.55&&way!=='rescue'&&way!=='push'&&way!=='mash');
  };
  p.story=async()=>{
    const e=G.ep;
    if(e!==now){now=e;early=false;last='';elapsed=0;}
    if(log&&e.goal!==last){last=e.goal;log(e.t.toFixed(1)+' '+e.log()+' '+last);}
    if(h.calling||h.les||h.one)return base();
    if(!h.live()||!e.live||e.end||e.safe)return wait();
    if(way==='idle')return wait();
    if(!h.host.ready()&&!L.t)return wait(.05);
    if(e.choose&&!e.catchSide&&G.ct<.985)return wait(.04);
    if(way==='push')return !h.held&&!h.stuck?flip(.1):wait();
    if(way==='keep'&&h.held)return flip(.14);
    if(way==='mash'&&e.life>=elapsed&&!h.stuck){
      elapsed=e.life+.64+Math.random()*1.2;
      return flip(.12);
    }
    if(e.recovery)return false;
    if(e.closing){
      if(way==='keep')return wait();
      const late=way==='late2'||(way==='late'||way==='both')&&!e.brakeTrips;
      if(late&&e.on)return e.forecast<-3?flip(.11):wait(.05);
      if(e.catching)return wait(.06);
      if(!e.on)return e.velocity>0?wait():flip(.24);
      if(way==='early'&&!early&&e.forecast<e.clearance+88){early=true;return flip(.18);}
      if(e.green)return flip(.25);
      return wait(.05);
    }
    if(!['keep','mash'].includes(way)){
      if(!e.route&&way.startsWith('coast')&&e.on)return flip(.54);
      if(way==='rescue'&&!e.rescues&&e.jam&&e.on&&e.q>4.05)return e.shock?flip(.22):wait(.05);
      if(e.on&&e.jam&&e.route&&e.flameT>6.55&&way!=='rescue')return flip(.32);
      if(e.on&&(e.urgentOff||e.trapped&&e.heat>.56||e.rescues&&e.q>4.03))return flip(.27);
      if(e.phase==='trial'){
        if(!e.on)return flip(.36);
        const late=way==='overpressure2'||(way==='overpressure'||way==='both')&&!e.pressureTrips;
        if(e.testPressure>=.56&&!late)return flip(.31);
        return wait(.06);
      }
      if(e.phase==='trim'){
        if(!e.trimRod&&!e.on)return flip(.29);
        if(e.on&&e.gap<147)return flip(.25);
        return false;
      }
      if(e.preOpen&&e.accessible){
        if(e.on&&e.gap<243)return flip(.21);
        if(!e.on&&e.gap>=284)return flip(.21);
        if(!e.cover||e.on)return wait(.09);
      }
      if(!e.on&&e.accessible&&e.gap>271&&e.danger<.67&&!e.freeBlade)return flip(.26);
      if(e.on&&e.flameT>=5&&e.trapped&&!e.preOpen&&!e.freeBlade)return flip(.24);
      if(way==='key')return wait(.13);
    }
    if(e.silent>0)return wait(.09);
    if(L.d.hunt)return base();
    const hidden=(L.d.cards||[]).some(c=>c.t?.blind&&c.t.x);
    if(hidden&&!L.t){
      if(h.tool!==4){await p.sec(.43+lag);await p.tool(4);return true;}
      return wait(.04);
    }
    if(!p.spot()&&!L.t&&!(L.d.cards||[]).length)return wait(.06);
    return false;
  };
  p.play=v=>{way=v;early=false;};
  return p;
}
