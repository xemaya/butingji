// 紧急发射。short / long 是看见第一股汽就关、等第二股汽再关；fuel / arm 看圈选先后。
// burst 和 tug 各犯一次错误再补救。用的都是普通玩家的点按和拖动，不代替玩家改数。
export function drive(p,{way='rule',lag=0,log}={}){
  const G=p.w.JH.G, h=p.hud, E=G.ep, L=p.look;
  const story=p.story.bind(p),spot=p.spot.bind(p),fix=p.fix.bind(p);
  const both=way.startsWith('long')||way==='both',arm=way.endsWith('arm');
  let burst=false,tug=false,cooled=false,pause=0;
  const pass=async(n=5)=>{await p.step(n);return true;};
  const flip=async(t=.32)=>{
    await p.sec(t*p.slow);
    if(h.host.live()&&!h.palBusy&&!h.calling&&!h.stuck)await p.flip();
    return true;
  };
  p.spot=()=>{
    if(!E.fork)return spot();
    const f=E.fork[+arm];
    return (L.d.spots||[]).find(x=>x.t===f&&p.clear(x))||spot();
  };
  if(lag)p.fix=async s=>{await p.sec(lag);return fix(s);};
  p.story=async()=>{
    if(h.calling||h.les||h.one)return story();
    if(!h.host.live()||h.palBusy||G.over)return pass();
    if(way==='idle')return pass();
    if(way==='mash'){
      if(p.time<pause)return E.on||E.test?pass():story();
      pause=p.time+.59+.88*Math.random();return flip(.14);
    }
    if(way==='push'&&E.igniter?.done)return h.held?pass():flip(.18);
    if(way==='key')return E.on?pass():flip(.86);
    if(way==='cool'&&!cooled&&E.axle?.st===1){cooled=true;return pass(510);}
    if(E.on){
      if(E.phase==='ready')return pass();
      if(way.startsWith('burst')&&E.bulge&&!E.broken)return pass(4);
      if(way.startsWith('tug')&&E.strain&&(way==='tugloss'||E.pulling<1.05))return pass(3);
      if(E.test&&(!E.tested || both&&E.test==='first'&&!E.rearSeen))return pass(3);
      return flip(.38+lag*.56);
    }
    if(way.startsWith('burst') && E.bulge && !E.broken && (!burst || way==='burstloss')){burst=true;return flip();}
    if(way.startsWith('tug') && E.stage===6 && !tug){tug=true;return flip();}
    if(E.test || E.phase==='ready'){
      if(way==='keep')return pass();
      return flip(.55+lag);
    }
    return story();
  };
  return p;
}
