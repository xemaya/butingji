/* 仅供本地测试。打开 loco.html?phone#full-0
   await import('/tools/bot-loco.js')
   await bot({skill:1,think:1.2,valve:'watch',eye:true,hard:false})
   await bots([{valve:'watch'},{valve:'never'},{valve:'always'}],20)
   复用自动拇指点工具、做手势，另一只手通过 HUD 按住石叔，不改表值、不改难度。 */
window.JH_BOT=true;
window.bot=async function (o={}) {
  const { Player }=await import('./test/play.js');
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
    UI.told={call:1,vent:1,end:1};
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
        if(h.on&&s.stage>=4&&!G.dark&&!h.calling&&!s.empty&&p.time>=next){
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
      if(h.calling||p.look.d.seeing)return oldStory();
      if(G.hid&&!eye){await p.sec(.2);return true;}
      if(p.look.d.look&&!G.cur&&!p.look.t){
        await p.sec(.6/sk);
        const b=p.look.rect(h.e.eye);
        await p.tap((b.l+b.r)/2,(b.t+b.b)/2);
        return true;
      }
      return false;
    };
    const g=await p.game(o.stop||410);
    return {valve,seed, ...g,time:now(), peak,held, v:Math.round(s.v), low:Math.round(s.low), early:+s.early.toFixed(2),
      vent:+s.ventTime.toFixed(2),boils:s.boils,risk:+s.risk.toFixed(2),score:G.score, bad:p.look.bad,used:G.used,log:out,
      left:G.faults.map(f=>f.label),rank:G.res?.rank};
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
