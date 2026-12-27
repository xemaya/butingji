/* 仅供本地测试。打开 fan.html?phone#full-0，运行
   await import('/tools/bot-fan.js')
   await bot({skill:1,think:1.2,throttle:'watch',eye:true,hard:false})
   await bots([{throttle:'watch'},{throttle:'fast'},{throttle:'slow'}],20)
   通过 HUD 上的按钮、指针和可见的手势标记游玩。只统计游戏变量，不改表值。 */
window.JH_BOT=true;
window.bot=async function(o={}){
  const {Player}=await import('./test/play.js'),{shots}=await import('../js/chain.js');
  const {G,UI}=window.JH,h=G.hud,sk=o.skill??1,think=o.think??1.2;
  const side=o.side||1,throttle=o.throttle||'watch',eye=o.eye??true;
  const seed=o.seed||1,random=Math.random,told=UI.told;let z=seed;
  const rand=()=>((z=z*16807%2147483647)/2147483647);
  const round=n=>+n.toFixed(2),out=[],checked=new Set();
  let peak=0,next=0,early=0,maxCool=0,lag=0,blows=0;
  window.JH_HOLD=true;Math.random=rand;
  const p=new Player(window,{side,slow:1/sk});
  try{
    UI.told=o.cold?{}:{call:1,flip:1,end:1};
    G.start(!!o.hard);
    const s=G.sim,go=s.enter.bind(s);
    s.enter=n=>{out.push([n,round(G.time),round(s.v),s.surges]);go(n);};
    const step=p.step.bind(p),fix=p.fix.bind(p),story=p.story.bind(p),hunt=p.hunt.bind(p);
    const decide=async t=>{
      if(!t||t.aid||checked.has(t))return;
      checked.add(t);await p.sec(think*(.85+rand()*.30));
    };
    p.fix=async q=>{if(!p.look.t)await decide(q.t);return h.on&&fix(q);};
    p.hunt=async()=>{await decide(G.scan);if(h.on)return hunt();};
    p.step=async(n=1)=>{
      // 另一只手依据可见的换档要求点击头像，避免模拟手在长按途中永远不换档。
      for(let i=0;i<n;){
        const m=Math.min(n-i,6);i+=m;
        const num=G.faults.filter(f=>!f.done).length;
        peak=Math.max(peak,num);if(G.time<30)early=Math.max(early,num);
        if(h.on&&!h.calling&&!h.les&&!G.reveal&&h.host.live()&&p.time>=next){
          next=p.time+(.19+.23*rand())/sk;
          const act=p.look.d.act;
          const want=throttle==='watch'?act?.want:throttle==='fast'?h.held:!h.held;
          if(act&&!act.stuck&&want&&!h.stuck&&!h.palBusy){
            const r=p.look.rect(h.e.pal.querySelector('.ring')),el=h.e.pal;
            const evt={pointerType:'touch',pointerId:882,clientX:(r.l+r.r)/2,clientY:(r.t+r.b)/2,bubbles:true};
            el.dispatchEvent(new PointerEvent('pointerdown',{...evt,buttons:1}));
            el.dispatchEvent(new PointerEvent('pointerup',{...evt,buttons:0}));
          }
        }
        const before=s.surges;
        await step(m);if(before<s.surges)blows++;
        if(h.held){lag+=m/60;maxCool=Math.max(lag,maxCool);}else lag=0;
      }
    };
    p.story=async()=>{
      if(h.calling||h.les||h.one)return story();
      if(G.scan&&!eye){await p.sec(.21);return true;}
      if(p.look.d.hunt){await p.hunt();return true;}
      if(o.shots&&shots.n&&!shots.still&&!G.cur&&p.look.d.aid&&s.ratio<.87&&G.faults.length>1){
        await p.shoot(p.look.d.aid);return true;
      }
      const fog=p.look.d.fog;
      if(fog&&!p.look.t&&h.host.ready()&&!p.spot()&&fog.at.some(q=>q.v>.6)){
        await p.wipe(fog,fog.at.find(q=>q.v>.6));return true;
      }
      return false;
    };
    const g=await p.game(o.stop||400);
    return {throttle,seed,side,...g, time:round(G.time),stage:s.stage,peak,early,shifts:s.cuts,v:round(s.v),low:round(s.low),
      risk:round(s.risk),offTime:round(s.offTime),maxCool:round(maxCool),progress:round(s.progress),surges:blows,
      fixes:G.qs.length,score:G.score,miss:G.miss,used:G.used,bad:p.look.bad,log:out,left:G.faults.map(f=>f.label),
      cleared:G.fog.pulled,doses:shots.all-shots.n};
  }finally{UI.told=told;Math.random=random;p.free(true);}
};
window.bots=async(sets,n=20)=>{
  const out=[];
  for(const set of sets){
    const r=[];
    for(let i=0;i<n;i++)r.push(await bot({...set,seed:i*1237+17,side:i%2?-1:1}));
    const avg=k=>+(r.reduce((t,q)=>t+q[k],0)/n).toFixed(1);
    out.push({set,n,win:r.filter(q=>q.win).length,time:avg('time'),peak:Math.max(...r.map(q=>q.peak)),early:Math.max(...r.map(q=>q.early)),
      low:Math.min(...r.map(q=>q.low)),meanLow:avg('low'),v:avg('v'),shifts:avg('shifts'),offTime:avg('offTime'),risk:avg('risk'),
      surges:avg('surges'),score:avg('score'),miss:avg('miss'),clears:avg('cleared'),bad:r.filter(q=>Object.keys(q.bad).length).length,results:r});
  }
  return out;
};

// 单一故障的回归场：只布置现场。接下来全部通过和整局相同的 PointerEvent 修理。
// 每个窗口、左右手都走一遍。最矮横屏再检查最近两处能否分别点中和续命针的时限。
window.fanGrips=async()=>{
  const {Player}=await import('./test/play.js'),F=await import('../js/fan/faults.js');
  const {shots}=await import('../js/chain.js'),{IW,XR}=await import('../js/gear.js');
  const {G,UI}=window.JH,h=G.hud;
  const told=UI.told,random=Math.random;
  let z=757;Math.random=()=>((z=z*16807%2147483647)/2147483647);
  UI.told={flip:1,call:1,end:1};const stats=[];
  try{
    for(const side of [1,-1]){
      const p=new Player(window,{side}),L=p.look;
      const note=(what,pass,info)=>stats.push({side,what,pass:!!pass,info});
      const setup=async(k,i=2)=>{
        G.start(false);G.wait=()=>false;G.slot=i;
        const r=Math.random;Math.random=()=>.01+i/5;
        const f=k?G.add(new F[k]()):null;
        Math.random=r;
        if(k==='Weight'||k==='Core')G.sim.enter(k==='Weight'?6:5);
        await p.sec(1.41);
        return f;
      };
      try{
        for(const k in F)for(const j of ['Core','Weight','Impeller'].includes(k)?[0,1,2,3,4]:[2]){
          const t=await setup(k,j),start=p.time;
          while(h.on&&!t.done&&p.time-start<35){
            if(await p.story())continue;
            if(t.blind){await p.tool(XR);await p.sec(.51);continue;}
            const a=L.t?{t:L.t}:p.spot();
            if(a)await p.fix(a);else await p.step(6);
          }
          note(k+'-'+j,t.done&&(!t.x||G.used===1),{sec:+(p.time-start).toFixed(2),miss:G.miss,st:t.st});
        }
        for(const k of ['Duct','Burn']){
          await setup(null);G.add(new F.Duct());G.add(new F.Burn());await p.sec(.4);
          const a=L.d.spots.find(q=>q.t.constructor.name===k),b=L.d.spots.find(q=>q!==a);
          const dist=Math.hypot(a.x-b.x,a.y-b.y);
          await p.tool(p.need(a.t));await p.tap(a.x+(b.x-a.x)*.24,a.y+(b.y-a.y)*.24);
          note('邻近点 '+k,dist>=56&&L.t===a.t,{distance:+dist.toFixed(2)});
        }
        for(const k of ['Gate','Jam','Duct']){
          const t=await setup(k);
          await p.fix(p.spot());await p.sec(10.5);
          note('错过窗口 '+k,t.st===0&&!t.done,{st:t.st});
          const start=p.time;
          while(!t.done&&p.time-start<35){
            if(await p.story())continue;
            if(L.t||p.spot())await p.fix(L.t?{t:L.t}:p.spot());else await p.step(8);
          }
          note('重新处理 '+k,t.done);
        }
        const w=await setup('Weight');
        await p.flip();await p.sec(.73);
        await p.fix(p.spot());await p.tool(IW);await p.sec(.44);
        const snap=()=>L.d.spots.find(x=>x.t===w),centre=()=>p.home();
        const knock=async q=>p.tap(q.x,q.y);
        await p.until(()=>w.phase()>.375&&w.phase()<.44,3);
        if(snap())await knock(snap());
        note('第一次点中只咬住',L.t===w&&!w.hit&&!G.miss);
        await knock(centre());
        note('错过这一拍',!w.hit&&G.miss===1);
        await p.until(()=>w.phase()<.013,3);
        await knock(centre());await knock(centre());
        note('一圈只算一次',w.hit===1&&G.miss===2,{hit:w.hit,miss:G.miss});
        await p.fix({t:w});note('等下一圈修好',w.done&&w.hit===3);
        await setup('Line');await p.sec(.72);
        const fog=L.d.fog,point=fog?.at.find(q=>q.v>.6);
        if(point)await p.wipe(fog,point);
        note('吸雾',!!point&&G.fog.pulled===1,{before:point?.v,after:L.d.fog?.at?.[0].v||0});
        await setup('Lock');
        for(let n=2;n>0;n--){
          if(n===1){G.faults=[];G.sim.enter(6);G.go(.4);await p.sec(.62);}
          const a=L.d.aid;
          if(a)await p.shoot(a);
          if(L.t?.aid)await p.fix({t:L.t});
          const before=G.sim.v,temp=G.sim.heat;
          await p.sec(2.5);
          const still=G.sim.v===before&&G.sim.heat===temp;
          await p.sec(2.86);
          note('续命针 '+n,shots.n===n-1&&still&&G.sim.heat!==temp&&shots.still===0,
            {point:a&&[a.x,a.y].map(Math.round),left:shots.n,still});
        }
        note('没有交叠',!Object.keys(L.bad).length,L.bad);
      }finally{p.free(true);}
    }
  }finally{Math.random=random;UI.told=told;}
  return {total:stats.length,failed:stats.filter(t=>!t.pass),stats};
};

// 同一初始余速下比较局部取舍。三种固定操作和按表操作都用同一损耗模型。
window.fanCases=async()=>{
  const {Sim}=await import('../js/fan/sim.js');
  const {slot,phase,L}=await import('../js/fan/layout.js');
  const forecasts=[];
  for(const duration of [15,25]){
    let scenes=0,rescued=0;const wins=[0,0,0,0];
    for(const heat of [.36,.44,.52,.58,.63,.69,.76,.82,.88,.93,.965])
    for(const load of [.8,1.4,2.6,3.6])
    for(const delay of [2.2,4.6,8.7]){
      const final=[];
      for(let mode=0;mode<4;mode++){
        const s=new Sim();s.v=55;s.heat=heat;
        for(let j=0;j<60*duration;j++){
          const t=j/60;
          const on=mode===1||mode===2&&t>delay&&t<delay+2.3||mode===3&&(s.want?!s.ease:s.ease);
          s.handle(on);
          if(j===Math.round(delay*60))s.repair(3,.07);
          s.step(1/60,t<delay?load:1.16,load>2?1:0);
          if(s.v<=0)break;
        }
        final.push(s.v);
      }
      wins[final.indexOf(Math.max(...final))]++;scenes++;
      if(final[0]+8<final[3])rescued++;
    }
    forecasts.push({duration,scenes,wins,rescued});
  }
  // 从低压盘第 0 片的世界位置，反推它离五个检修窗的距离，与判定的相位核对。
  let maxError=0;
  for(let i=0;i<5;i++)for(let j=0;j<1440;j++){
    const q=slot(i),t=j/1440,a=-2*Math.PI*t;
    const d=Math.hypot(q.y-L.slotR*Math.cos(a),q.z-L.slotR*Math.sin(a));
    const pred=2*L.slotR*Math.abs(Math.sin(Math.PI*(t+phase(i))));
    maxError=Math.max(maxError,Math.abs(d-pred));
  }
  return {forecasts,checks:7200,maxError};
};
