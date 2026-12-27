/* 仅用于本机测试。tbm.html?phone#full-0 载入后
   await import('/tools/bot-tbm.js')
   await bot({skill:1,think:1.25,gear:'auto',eye:true,hard:false,seed:17})
   await bots([{gear:'auto'},{gear:'push'},{gear:'drain'}],20)
   右手走共用 Player，另一只手每隔一小会儿读一次界面的档位提示，穿插点击小野。
   点击只走 HUD，不改表、不替玩家修。只有自动测的两档，不塞进游戏里。 */
window.JH_BOT=true;
window.bot=async function(o={}){
  const {Player}=await import('./test/play.js'),{shots}=await import('../js/chain.js');
  const {G,UI,A}=window.JH,h=G.hud,sk=o.skill??1,think=o.think??1.25;
  const side=o.side||1,gear=o.gear||'auto',eye=o.eye??true;
  let z=o.seed||1,seed=z,random=Math.random;
  const rand=()=>((z=z*16807%2147483647)/2147483647);
  const log=[],fixes=[],checked=new Set(),num=x=>Number(x.toFixed(2));
  let peak=0,peak30=0,next=0,minPair=Infinity,firstPair=Infinity,st=0,seen=0,blocked=0;
  window.JH_HOLD=true;A.on=false;Math.random=rand;
  const p=new Player(window,{side,slow:1/sk});
  const told=UI.told;
  try{
    UI.told=o.first?{}:{call:1,flip:1,end:1};
    G.start(!!o.hard);
    const oldStep=p.step.bind(p),oldFix=p.fix.bind(p),oldStory=p.story.bind(p);
    const s=G.sim;
    p.step=async(n=1)=>{
      while(n>0){
        const len=Math.min(n,6),L=p.look.d;
        const active=G.faults.filter(f=>!f.done);
        peak=Math.max(peak,active.length);
        if(G.time<30)peak30=Math.max(peak30,active.length);
        if(active.length>1)firstPair=Math.min(firstPair,G.time);
        if(!G.cur&&G.ct===1&&!G.over){
          const q=L.spots||[];
          for(let i=1;i<q.length;i++)for(let j=0;j<i;j++)minPair=Math.min(minPair,Math.hypot(q[i].x-q[j].x,q[i].y-q[j].y));
        }
        if(s.stage!==st){
          st=s.stage;log.push({stage:st,t:num(G.time),support:num(s.support),left:s.left,changes:s.changes});
        }
        if(G.tally.reduce((x,y)=>x+y,0)>seen){
          seen++;fixes.push([seen,num(G.time),num(s.support),num(s.pressure),s.left]);
        }
        if(h.on&&!G.reveal&&!h.calling&&!h.les&&p.time>=next){
          next=p.time+(.19+.19*rand())/sk;
          const desire=gear==='push'?h.held:gear==='drain'?!h.held:L.act?.want;
          if(desire&&!h.stuck&&h.host.live())h.tapPal();
        }
        if(s.speed===0&&h.on&&!h.calling&&!h.les&&!G.reveal&&!s.jam)blocked+=len/60;
        await oldStep(len);n-=len;
      }
    };
    p.fix=async a=>{
      if(a&&!checked.has(a.t)){
        checked.add(a.t);await p.sec(think>=2?think:think*(.8+.4*rand()));
      }
      return h.on?oldFix(a):false;
    };
    p.story=async()=>{
      if(h.calling||h.les||p.look.d.hunt&&eye)return oldStory();
      if(o.shots&&shots.n&&!shots.still&&!G.cur&&p.look.d.aid&&s.ratio<.84&&G.faults.length>1){
        await p.shoot(p.look.d.aid);return true;
      }
      if(G.scan&&!eye){await p.sec(.2);return true;}
      const mist=p.look.d.fog;
      if(mist&&!p.look.t&&h.host.ready()&&!p.spot()&&mist.at.some(q=>q.v>.6)){
        await p.wipe(mist,mist.at.find(q=>q.v>.6));return true;
      }
      return false;
    };
    const g=await p.game(o.stop||420);
    return {...g,seed,side,gear,peak,peak30,firstPair:num(firstPair),minPair:num(minPair),time:num(G.time),progress:num(s.progress),
      low:num(s.low),support:num(s.support),center:num(s.center/s.elapsed),changes:s.changes,shocks:s.shocks,vent:num(s.ventTime),good:s.good,
      blocked:num(blocked),score:G.score,bad:p.look.bad,used:G.used,log,fixes,left:G.faults.map(f=>f.label),rank:G.res?.rank,cleared:G.fog.pulled,doses:shots.all-shots.n};
  }finally{UI.told=told;Math.random=random;p.free(true);}
};
window.bots=async(sets,n=20)=>{
  const out=[];
  for(const set of sets){
    const r=[];
    for(let i=0;i<n;i++)r.push(await bot({...set,seed:i*1237+17,side:i%2?-1:1}));
    const avg=k=>+(r.reduce((t,q)=>t+q[k],0)/n).toFixed(2);
    out.push({set,n,win:r.filter(q=>q.win).length,time:avg('time'),peak:Math.max(...r.map(q=>q.peak)),low:Math.min(...r.map(q=>q.low)),
      support:avg('support'),center:avg('center'),changes:avg('changes'),score:avg('score'),bad:r.filter(q=>Object.keys(q.bad).length).length,results:r});
  }
  return out;
};
