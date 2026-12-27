async function observe(opts) {
  const { Player } = await import('/tools/test/play.js');
  const { id, hand, think, slow }=opts;
  const {G}=JH,h=G.hud;
  const p=new Player(window,{side:hand==='R'?1:-1,slow});
  if(p.helm){
    p.helm.single=!opts.dual;
    if(opts.policy==='fixed0')p.helm.fixed=-1;
    if(opts.policy==='fixed1')p.helm.fixed=1;
    if(opts.policy==='straight')p.helm.off=true;
  }
  const s=G.sim, N=n=>Number.isFinite(n)?Math.round(n*100)/100:null;
  const read=({engine:()=>s.alt,sub:()=>s.d,v8:()=>s.d,tbm:()=>s.support,fan:()=>s.v,loco:()=>s.v,clock:()=>s.v,rocket:()=>s.fuel})[id];
  const start=read(), traces=[],changes=[],events=[],sideEvents=[];
  const fogOps=[],winds=[], blink=[],fade=[];
  const oldWipe=p.wipe.bind(p);
  p.wipe=async function(d,spot){
    const before=[N(t),N(read()),G.fog?.pulled??0,G.cur?.constructor?.name||'-',G.tool,N(spot.v)];
    await oldWipe(d,spot);
    const m=Math.max(0,...(p.look.d.fog?.at??[]).map(q=>q.v));
    fogOps.push([...before,N(t),G.fog?.pulled??0,N(m),G.tool]);
  };
  const viewed=new WeakSet(), normalFix=p.fix.bind(p), normalHunt=p.hunt.bind(p);
  let rubs=0,lastRed=null,decisions=0,thought=0,t=0,frame=0,raw=0,old="", peak=0,multi=0,
      high=0,low=0,drop=0,lowS=0,maxRed=0,idle=0,breath=0,min=Infinity,minAt=0,minLate=0,max=-Infinity,
      scans=0,idleDur=0,gripped=0,vs=0,firstTask=null,lastTask=null,maxGap=0,softGap=0,oldShot=2,aid=0;
  const blocks=[],ex={}; let noWork=0,calm=0,activeStart=null,nextEnd=null,prevToggle=false, minOff=Infinity,offTime=0, timer=0,jamTime=0;
  let navRisk=0,maxSecondary=-Infinity,minSecondary=Infinity,stageAux=0,firstLow=-1, relief=0,since=0,clusters=0;
  const dec=async f=>{
    if(!f||viewed.has(f)||f.aid||f.done)return;
    viewed.add(f);decisions++;thought+=think;
    if(think) {
      if(opts.interrupt && id==='loco'){
        // Same time spent deciding. A second thumb is allowed to answer a rudder cue during the pause.
        let react=0;
        for(let k=0;k<Math.round(think*60)&&h.on;k++){
          if(p.look.d?.act?.want&&!h.les&&!h.calling&&!h.stuck&&!G.rv){
            if(++react>=24){await p.flip();react=0;}
          } else react=0;
          await p.step();
        }
      } else await p.sec(think);
    }
  };
  p.fix=async function(q){if(!this.look.t)await dec(q.t);return normalFix(q)};
  p.hunt=async function(){scans++;await dec(G.scan);return normalHunt()};
  // Counterfactual operator policy: use real button taps only. Mandatory tutorial,
  // one-off story prompts, handoffs, probe, fog clearing and needle stay available.
  if(!p.helm&&opts.policy?.startsWith('fixed')){
    const toggle=opts.policy==='fixed1';
    const normal=p.story.bind(p);
    p.near=()=>false; // Do not stop a repair because a crew warning would prompt a switch.
    p.story=async function(){
      const d=this.look.d;
      if(h.les||h.calling||h.one)return normal();
      if(h.host.live()&&h.P?.flip&&d.act&&!d.act.stuck&&!h.stuck&&!!h.held!==toggle&&!G.rv){
        await this.sec(.32);
        if(h.host.live()&&!h.stuck&&!!h.held!==toggle)await this.flip();
        return true;
      }
      if(d.hunt){await this.hunt();return true;}
      const fog=d.fog,smog=fog?.at.find(q=>q.v>.6);
      if(fog&&smog&&!this.look.t&&h.host.ready()&&!this.spot()){await this.wipe(fog,smog);return true;}
      const aid=d.aid,hot=d.act;
      if(aid&&aid.n&&!this.look.t&&h.host.ready()&&!this.aided&&(d.cards||[]).length>1&&hot&&hot.v>(hot.rise?hot.line*.5:.82)&&this.clear(aid)){
        this.aided=1;await this.shoot(aid);return true;
      }
      return false;
    }
  }
  if(id==='clock'&&['rush','blind'].includes(opts.tapping)){
    // Keep the same pointer path. Change only the player's listening policy.
    p.beat=async function(same,c){
      await this.sec(opts.tapping==='rush'?.07:.43+(Math.random()-.5)*.16);
      if(!same())return;
      this.thumb.down(c.x,c.y);await this.step(4);
    }
  }
  const rawFlip=p.flip.bind(p);
  let requests=0,shiftsByHand=0;
  p.flip=async function(){
    if(opts.dual && !h.les && !h.one && (opts.visible || !p.look.d.act?.want)) return;
    const before=!!h.held, legitimate=live()&&!h.les&&!h.one&&!h.stuck;
    if(legitimate)requests++;
    const result=await rawFlip();
    if(legitimate&&!!h.held!==before)shiftsByHand++;
    return result;
  };
  // The other thumb can heed a crew warning during a drag or while deciding.
  // It uses the visible ring's hit box and an independent pointer. No direct calls to the simulation.
  let reaction=0,overlaps=0,dualTaps=0,finger=null;
  function crew(dt){
    const act=p.look.d.act;
    if(finger) {
      if((finger.wait-=dt)>0)return;
      finger.node.dispatchEvent(new PointerEvent('pointerup',{...finger.event,buttons:0}));
      finger=null;
      return;
    }
    const clues=h.e.pal.classList;
    const sign=opts.visible ? clues.contains('hot') || clues.contains('return-now') : act?.want;
    if(!live()||h.one||h.stuck||h.palBusy||!sign||act?.stuck||h.pid!=null){
      reaction=0;
      return;
    }
    // Use the same 400 ms (800 ms for half speed) reaction as Player.story().
    if((reaction+=dt)<.4*slow)return;
    reaction=0;
    const rect=h.e.pal.querySelector('.ring').getBoundingClientRect();
    const clientX=rect.x+rect.width/2,clientY=rect.y+rect.height/2;
    const node=document.elementFromPoint(clientX,clientY);
    if(!node||!h.e.pal.contains(node)){p.look.worst('搭档按钮被遮住');return;}
    const event={pointerId:8,pointerType:'touch',isPrimary:!p.thumb.on,button:0,buttons:1,
      bubbles:true,cancelable:true,clientX,clientY};
    const before=!!h.held,held=h.grip.t;
    node.dispatchEvent(new PointerEvent('pointerdown',event));
    finger={node,event,wait:.065};dualTaps++;requests++;
    if(before!==!!h.held)shiftsByHand++;
    if(p.thumb.on) {
      overlaps++;
      if(held&&h.grip.t!==held)p.look.worst('指挥搭档时工具脱手');
    }
  }
  const rate=G.rate,operator=p.helm?'steer':'act',act=h.host[operator];
  G.rate=function(q,...args){const f=this.cur;const evt={at:N(t),q,part:f?.constructor?.name||'?',meter:N(read()),power:N(metric()),tick:frame};
    const r=rate.call(this,q,...args);evt.after=N(read());events.push(evt);return r;};
  h.host[operator]=function(on,...args){
    if(live()&&(!p.helm||on&&on!==s.dir))sideEvents.push([N(t),+on,N(read()),N(metric())]);
    return act.call(this,on,...args)
  };
  function live(){
    const objects=G.faults?.some(f=>!f.done&&!f.dead&&!(f.mute>0));
    if(G.state!=='play'||!h.on||G.paused||G.over===true||h.calling||h.les||G.rv||s.lesson||G.still_===true||G.demo===true||id==='loco'&&G.reveal)return false;
    if(!objects&&(G.shy||G.calm===true||id==='tbm'&&G.reveal || id==='fan'&&G.reveal))return false;
    return true;
  }
  function metric(){
    switch(id){
      case 'engine':return Math.max(...s.T);
      case 'sub':return s.air;
      case 'v8':return s.T;
      case 'tbm':return s.pressure;
      case 'fan':return s.heat;
      case 'loco':return s.press;
      case 'clock':return s.err;
      case 'rocket':return s.hot;
    }
  }
  function aux(){
    switch(id){
      case 'engine':return +G.gearsIn;
      case 'sub':return s.lv[4];
      case 'v8':return s.lap;
      case 'tbm':return s.progress;
      case 'fan':return s.progress;
      case 'loco':return s.boils;
      case 'clock':return s.scuffs;
      case 'rocket':return s.off?s.left:-1;
    }
  }
  const observe=dt=>{
    raw+=dt;
    if(!live()){since=0;return;}
    const d=p.look.d, main=read();
    if(!Number.isFinite(main))throw Error('invalid main '+id);
    if(activeStart==null)activeStart=main;nextEnd=main;
    t+=dt;frame++;since+=dt;
    const F=(G.faults||[]).filter(f=>!f.done&&!f.dead&&!(f.mute>0)&&!f.aid);
    const n=F.length, m=metric(), a=aux(), hot=d.act, sideRed=!!hot&&hot.v>=hot.line;
    if(id==='clock'){
      if(s.scuffs!==rubs){rubs=s.scuffs;winds.push([N(t),N(s.v),N(s.delta),N(s.lock),s.dir,G.cur?.constructor?.name??'-',+!!p.look.t]);}
      if(sideRed!==lastRed){blink.push([N(t),+sideRed,s.dir,N(s.err),N(s.lock),N(s.v)]);lastRed=sideRed;}
    }
    const task=n>0||!!h.one||!!d.hunt||!!d.part||!!p.look.t;
    const warn=!!d.low, signal=warn||sideRed||!!hot?.want||!!d.drop||!!s.off&&id==='rocket'||id==='loco'&&s.dump||id==='fan'&&s.index||id==='engine'&&!G.gearsIn;
    const names=F.map(f=>f.constructor.name+'-'+(f.st??0)).join('+');
    if(names!==old) {changes.push([N(t),names,N(main),N(m)]);old=names;}
    if(main<min){min=main;minAt=t;}if(main>max)max=main;
    if(m>maxSecondary)maxSecondary=m;
    if(a<minSecondary)minSecondary=a;
    if(a>stageAux)stageAux=a;
    if(d.shots?.n<oldShot){aid+=oldShot-d.shots.n;oldShot=d.shots.n;}
    if(n>peak)peak=n;if(n>1)multi+=dt;
    if(warn){low+=dt;if(firstLow<0)firstLow=t;}
    if(sideRed)high+=dt;
    if(d.drop)drop+=dt;
    if(signal){relief+=dt;if(!vs)clusters++;}vs=signal;
    if(p.look.t)gripped+=dt;
    if(!task){idle+=dt;noWork+=dt;if(!signal){breath+=dt;calm+=dt;}else{if(firstTask!=null)softGap=Math.max(softGap,calm);calm=0;}}
    else{
      if(firstTask==null)firstTask=t;
      lastTask=t;
      if(noWork>.01&&firstTask<t){blocks.push([N(t-noWork),N(noWork),N(main)]);maxGap=Math.max(maxGap,noWork);}
      if(firstTask<t)softGap=Math.max(softGap,calm);noWork=calm=0;
    }
    if(id==='rocket'&&s.off){offTime+=dt;minOff=Math.min(minOff,s.left);}
    if(id==='tbm'&&s.jam)jamTime+=dt;
    if(id==='fan'&&s.index)timer+=dt;
    if(id==='sub'&&s.lv[4]>=.62)navRisk+=dt;
    if(id==='engine'&&!G.gearsIn)navRisk+=dt;
    if(id==='loco'&&s.empty)navRisk+=dt;
    if(id==='fan'&&s.heat>=.77)navRisk+=dt;
    if(id==='clock'&&s.err>.68)navRisk+=dt;
    if(id==='tbm'&&!s.safe)navRisk+=dt;
    if(id==='v8'&&s.cut>0)navRisk+=dt;
    if(frame%12===1){
      traces.push([N(t),N(main),N(m),N(a),n,+warn,+sideRed,+!!d.drop,+!!hot?.on,N(d.rate),+!!p.look.t,+!!task,+!!signal,N(raw),+!!hot?.want,N(s.bank??s.rebound),N(s.use),N(s.got),N(s.lit),N(s.pace),N(s.lock),N(s.delta),N(s.rub),N(s.crest),N(s.T?.[0]),N(s.T?.[1]),N(d.main),G.fog?.pulled||0,N(s.drive),N(s.surgeTime)]);
    }
    for(let i=events.length-1;i>=0;i--){
      const e=events[i];if(e.tick>frame-60)continue;if(e.tick<frame-60)break;
      if(since>=.995){e.after1=N(main);e.power1=N(m);}
    }
  };
  const orig=JH.frame;
  JH.frame=(dt,draw)=>{const v=orig(dt,draw);observe(dt);if(opts.dual&&!p.helm)crew(dt);return v};
  const res=await p.game(530);
  JH.frame=orig;G.rate=rate;h.host[operator]=act;p.free(true);
  if(p.helm){
    dualTaps=shiftsByHand=requests=p.helm.presses;
    overlaps=p.helm.overlaps;
  }
  if(!traces.length)throw Error('empty trace '+JSON.stringify([{G:G.state,h:h.on},res]));
  const usable=events.filter(e=>e.after1!=null);
  const delta=usable.map(e=>e.after1-e.meter);
  const quarter=[0,.25,.5,.75,1].map(q=>traces[Math.round((traces.length-1)*q)][1]);
  const final=read(), extra={
    engine:{red:N(s.redT),flips:s.flips,stallDrop:N(G.deep)},
    sub:{air:N(s.air),switches:s.flips,faint:s.faint,maxCrew:N(stageAux),act:G.act},
    v8:{boils:s.boils,heatSec:N(s.red),eased:N(s.eased),laps:s.lap},
    tbm:{progress:N(s.progress),jamSeconds:N(jamTime),press:N(s.pressure),vent:!!s.vent},
    fan:{progress:N(s.progress),alignSeconds:N(timer),surges:s.surges,cuts:s.cuts},
    loco:{boils:s.boils,release:N(s.ventTime),coast:N(s.coast)},
    clock:{scuffs:s.scuffs,correct:s.correct,miss:s.misses,saved:N(s.rescued),left:p.helm?.left,right:p.helm?.right,overlaps:p.helm?.overlaps},
    rocket:{offTime:N(offTime),minOff:N(minOff),burns:s.burns,flips:s.flips,progress:N(s.v),surge:N(s.surgeTime),firstPush:!!s.firstPush}
  }[id];
  return {...(opts.dual?{dualTaps,overlaps}:{}),rank:res.win?res.rank:'-',win:res.win,end:res.end,why:res.win?'':res.note,raw:N(raw),active:N(t),first:N(firstTask),last:N(lastTask),reportedTime:N(G.time),
    start:N(start),firstLive:N(activeStart),min:N(min),minAt:N(minAt),max:N(max),lastLive:N(nextEnd),postResult:N(final),curve:quarter,peak,multi:N(multi),low:N(low),firstLow:N(firstLow),drop:N(drop),high:N(high),redOrCue:N(relief),aux:N(navRisk),peakSide:N(maxSecondary),
    wipes:fogOps.length,suction:fogOps.filter(x=>x[7]>x[2]).length,grip:N(gripped),empty:N(idle),longestGap:N(maxGap),longestClear:N(softGap),gaps:blocks.filter(b=>b[1]>3.5), repairs:events.length,positive:delta.filter(x=>x>.05).length,window:delta.length,net1:N(delta.reduce((a,b)=>a+b,0)/Math.max(1,delta.length)),
    partPowerDown:usable.filter(e=>e.power1<e.power-.02).length,
    shifts:sideEvents.length,shiftsByHand,requests,shots:aid,scan:scans,combo:G.maxC,decisions,decisionTime:N(thought),taps:res.taps,extra,issues:p.look.bad,
    columns:['active','meter','secondary','aux','n','low','red','drop','act','velocity','grip','task','signal','raw','asked','bank','fuelUse','got','lit','pace','lock','delta','rub','crest','T0','T1','display','wipes','drive','surge'],trace:traces,changes:{jobs:changes,repairs:events,toggles:sideEvents,wipes:fogOps,scuffs:winds,red:blink}};
}
