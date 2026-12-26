/* 仅供本地测试。打开 loco.html?phone#full-0
   await import('/tools/bot-loco.js')
   await bot({skill:1,think:1.2,valve:'watch',eye:true,hard:false})
   await bots([{valve:'watch'},{valve:'never'},{valve:'always'}],20)
   复用自动拇指点工具、做手势，另一只手经过 HUD 切换石叔的档位，不改表值、不改难度。 */
window.JH_BOT=true;
window.bot=async function (o={}) {
  const { Player }=await import('./test/play.js'), {shots}=await import('../js/chain.js');
  const {G,UI,A}=window.JH, h=G.hud, sk=o.skill??1, reaction=o.think??1.2;
  const side=o.side||1, valve=o.valve||'watch', eye=o.eye??true;
  // 两组策略用同一随机数序列。每一根手指的抖动仍由测试器生成。
  let z=o.seed||1, seed=z, random=Math.random;
  const rand=()=>((z=z*16807%2147483647)/2147483647);
  const out=[],checked=new Set(), now=()=>Number(G.time.toFixed(1));
  let peak=0, held=0,next=0;
  window.JH_HOLD=true; A.on=false; Math.random=rand;
  const p=new Player(window,{side,slow:1/sk});
  const told=UI.told;
  try{
    UI.told={call:1,flip:1,end:1};
    h.host.again(); if(!!o.hard!==G.hard)G.start(!!o.hard);
    const oldStep=p.step.bind(p), oldFix=p.fix.bind(p), oldStory=p.story.bind(p);
    const s=G.sim,go=s.enter.bind(s);
    s.enter=n=>{
      out.push([n,now(),Math.round(s.v),s.boils]);go(n);
    };
    p.step=async(n=1)=>{
      // 每次判断需要 0.19 至 0.32s 反应，第二只手可在修理过程中操作。
      while(n>0){
        const len=Math.min(n,6);
        peak=Math.max(peak,G.faults.length);
        if(h.on&&!G.reveal&&!h.calling&&!s.empty&&p.time>=next){
          next=p.time+.19+.13*rand();
          let on=false;
          if(valve==='always')on=true;
          else if(valve==='watch')on=s.dump?s.crest<=0:s.press>(h.held?.61:.794);
          else if(valve==='early')on=s.dump||s.press>(h.held?.61:.794);
          else if(valve==='red')on=s.press>(h.held?.61:.80);
          if(!!h.held!==on){h.hold(on);held+=Number(on);}
        }
        await oldStep(len);n-=len;
      }
    };
    p.fix=async a=>{
      if(a&&!checked.has(a.t)){
        checked.add(a.t); await p.sec(reaction*(.77+.46*rand()));
      }
      if(!h.on)return false;
      return oldFix(a);
    };
    p.story=async()=>{
      if(h.calling||p.look.d.hunt)return oldStory();
      if(o.shots&&shots.n&&!shots.still&&!G.cur&&p.look.d.aid&&s.ratio<.8&&G.faults.length>1){await p.shoot(p.look.d.aid);return true;}
      if(G.scan&&!eye){await p.sec(.2);return true;}
      const mist=p.look.d.fog;
      if(mist&&!p.look.t&&h.host.ready()&&!p.spot()&&mist.at.some(q=>q.v>.60)){
        await p.wipe(mist,mist.at.find(q=>q.v>.60));return true;
      }
      return false;
    };
    const g=await p.game(o.stop||410);
    return {valve,seed, ...g,time:now(), peak,held, v:Math.round(s.v), low:Math.round(s.low), early:+s.early.toFixed(2),
      vent:+s.ventTime.toFixed(2),boils:s.boils,risk:+s.risk.toFixed(2),score:G.score, bad:p.look.bad,used:G.used,log:out,
      left:G.faults.map(f=>f.label),rank:G.res?.rank,cleared:G.fog.pulled,doses:shots.all-shots.n};
  }finally{UI.told=told;Math.random=random;p.free(true);}
};
window.bots=async(sets,n=20)=>{
  const out=[];
  for(const set of sets){
    const r=[];
    for(let i=0;i<n;i++)r.push(await bot({...set,seed:i*1237+17,side:i%2?-1:1}));
    const avg=k=>+(r.reduce((t,q)=>t+q[k],0)/n).toFixed(1);
    out.push({set,n,win:r.filter(q=>q.win).length, time:avg('time'), peak:Math.max(...r.map(q=>q.peak)),low:Math.min(...r.map(q=>q.low)),v:avg('v'),held:avg('held'),vent:avg('vent'),risk:avg('risk'),boils:avg('boils'),score:avg('score'),bad:r.filter(q=>Object.keys(q.bad).length).length,results:r});
  }
  return out;
};

// 一圈 1440 个相位检查十字头，再在同样的 55 个坡道局面比较固定打法和看表放汽。
window.locoCases=async()=>{
  const {L,crankXY}=await import('../js/loco/layout.js');
  const {Sim}=await import('../js/loco/sim.js');
  let rodError=0,lo=Infinity,hi=-Infinity;
  for(let j=0;j<1440;j++){
    const [dx,dy]=crankXY(j/1440),x=L.wheels[1]+dx,X=x+Math.sqrt(L.rod**2-dy**2);
    rodError=Math.max(rodError,Math.abs(Math.hypot(X-x,dy)-L.rod));
    lo=Math.min(lo,X);hi=Math.max(hi,X);
  }
  if(rodError>1e-12||lo<2.25||hi>3.90)throw Error('十字头越过滑道，或连杆长度不守恒');
  const wins=[0,0,0];let scenes=0,rescued=0;
  for(const p of [.448,.54,.62,.70,.75,.793,.845,.884,.904,.955,.98]){
    for(const time of [.6,1,2,2.5,3]){
      const gap=[];
      for(let k=0;k<4;k++){
        const s=new Sim();s.enter(4);s.v=350;s.press=p;
        for(let j=0;j<360;j++){
          const t=j/60;
          const vent=k===1&&t<.76||k===2&&t>time+.32&&t<time+.98;
          s.handle(k===3?s.press>(s.release?.60:.79):vent);
          if(j===Math.round(time*60))s.repair(3,.17);
          s.step(1/60,t<time?1.2:0,t<time?.023:0);
        }
        if(k<3)gap.push(s.v);
        else if(!s.boils&&s.v>300)rescued++;
      }
      ++scenes;++wins[gap.indexOf(Math.max(...gap))];
    }
  }
  if(rescued<scenes||Math.max(...wins)>scenes/2)throw Error('固定打法支配，或有无法用放汽救回的局面');
  return {rodError,lo,hi,scenes,wins,rescued};
};
