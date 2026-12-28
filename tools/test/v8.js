import * as p1 from './v81.js';
import * as p2 from './v82.js';
import * as p3 from './v83.js';
import * as p4 from './v84.js';
const pilots=[null,p1,p2,p3,p4];
// 第三章的模拟玩家。拇指发真实的触摸事件，自己决定何时收油，照画面上的圈和提示修车。它不是真人。
// 在页面里：const { drive } = await import('/tools/test/v8.js'); await drive(new Player(window), { kind:'normal' })
// kind  normal 正常  slow 慢手  wrong 先拿错工具、点空处、乱按  idle 完全不动  shift 只换档不修
//       straight 水箱一裂就收油，整条直道焊  fast 熟手
export async function drive(p,opts={}){
  const driver=pilots[p.w.JH.G.raceId]?.drive;
  return driver?driver(p,opts,base):base(p,opts);
}
async function base(p, { kind='normal', pit='1', shot=null, every=0 }={}) {
  const {G,UI}=p.w.JH, h=p.hud, s=()=>G.sim;
  const pedal=kind!=='idle', repair=!['idle','shift'].includes(kind);
  const log=[], wrong=new Set(); let gap=0,gaps=[],lazy=0,mark=0,watch=0,still=0,longest=0,run=0,from=0,where='',said='',cue='',next=0,start=0;
  const core=()=>G.open_().find(f=>f.pressureWeld);
  // 该不该换档：看小图上的弯和水温。直道焊的玩家一见水箱裂就收油，焊完才放。
  const shift=()=>{
    if(!pedal || G.state!=='play' || G.over || h.calling || h.stuck || h.palBusy || h.one || G.grid>0 || s().stopped || s().cut>0)return false;
    const q=s(), bend=q.phase==='corner', c=core();
    const stones=q.race.id===1 && q.distance>4200 && q.distance<4318 && kind!=='fast';
    const look=oilTurn()&&!shift.q; const lock=G.open_().find(f=>f.constructor.name==='Governor');
    // 拆锁：进弯收着油拔销，出弯给油敲；直道上不为它减速
    if(lock && !p.waitLock?.() && repair && q.T<.86){ if(lock.st===1)return !!q.slow!==false; if(!lock.st && (bend||q.phase==='approach'))return !q.slow; }
    const want=q.hook ? true : look&&kind==='fast' ? q.T>.84 : stones ? true : c && kind==='straight' ? true : bend && (q.T>.48 || c) ? true : q.slow ? bend || q.T>.74 : q.T>.86;
    return want!==q.slow;
  };
  // 找挡片：只在左弯里拿探针。熟手全油门看一眼，正常人先减速再看，慢手看得更久。
  // 进站：pit 写哪几圈进，'1' '2' '12' '0'；'x' 是只在接驳区减速、从不点拖钩
  const want=()=>repair && s().zone && !s().hook && pit.includes(String(s().lap+1));
  const baseHunt=p.hunt.bind(p);
  const oilTurn=()=>{const f=G.scan;return !!f?.x && !f.x.found && s().race.id===2 && s().corner.left && (s().phase==='approach'||s().phase==='corner');};
  p.hunt=async()=>{
    if(s().race.id!==2)return baseHunt();
    const T=p.thumb, q=()=>p.look.d.hunt; let way=1,x=null;
    if(!oilTurn()){ if(h.tool===4)await p.blank(); return; }
    await p.sec(.2*p.slow);
    while(q() && oilTurn() && !shift()){
      const l=q(), want=l.see?l.see.x-l.ox:null, y=(l.a.y+l.b.y)/2-l.oy+6;
      if(x==null){x=(l.a.x+l.b.x)/2-l.ox;T.down(x,y);}
      if(want!=null)x+=Math.max(-5,Math.min(5,want-x))/p.slow;
      else {x+=way*3/p.slow; if(x>Math.max(l.a.x,l.b.x)-l.ox)way=-1; if(x<Math.min(l.a.x,l.b.x)-l.ox)way=1;}
      T.move(x,y);await p.step();
    }
    if(T.on)T.up();await p.step(2);
  };
  p.singleShift=()=>shift();
  const near=p.near.bind(p); p.near=()=>near()||shift(); // 该换档了就先停手

  // 换档只由上面的判断决定。公用的 story 也会按这个键，教学以外不让它插手。
  const flip=p.flip.bind(p), story=p.story.bind(p);
  p.flip=()=>h.les?flip():p.step(1);
  // 走线：后面够凉就贴上去借风，快顶到车尾就换线；领先时被借风就换开
  const {lineKey,hookKey}=await p.w.eval("import('/js/v8/dash.js')");
  const lane=()=>{ if(kind==='idle'||kind==='noline')return null; const k=lineKey(G), q=s(); if(!k||!k.ready||!p.clear(k))return null;
    if(q.dive) return q.T<.74&&k; // 冒烟重刹，切内线
    if(kind==='outside'||kind==='safe'&&q.d< -20)return k.same&&q.d<0&&k;
    if(q.d<0) return k.same ? (q.d>-10||q.T>.8)&&k : q.d<-13&&q.T<.62&&q.bend<.2&&k; return k.same&&q.d>8&&k; };
  let chip=0, mark375=0; const cur=[]; // 每 375 米记一次车距
  const step=p.step.bind(p);
  p.step=async(n=1)=>{ for(let i=0;i<n;i++){
    await step(1); if(s().distance>=mark375&&G.state==='play'){cur.push([mark375,Math.round(s().d)]);mark375+=375;}
    if(G.state==='play' && !G.over && !h.calling && !(G.grid>0)){
      const idle=!G.open_().length && !h.one && !G.scan;
      // 没事做：场上没有坏处也没有隐患，也没按过键。按一下键或来一件活就断开重算。
      const n=s().flips+s().lines, busy=!idle || n!==mark || h.grip.touch; mark=n; if(lineKey(G))chip+=1/60;
      if(busy){ if(gap>1)gaps.push([+gap.toFixed(1),+(s().t-gap).toFixed(0)]); gap=0; } else { gap+=1/60; lazy+=1/60; }
      if(idle && ['straight','exit'].includes(s().phase))still+=1/60;
      if(idle){ if(!run)from=s().t; run+=1/60;watch+=1/60; if(run>longest){longest=run;where=from.toFixed(0)+'–'+s().t.toFixed(0)+'秒';} }
      else run=0;
      const line=h.sayT>0?h.e.say.textContent:''; if(line&&line!==said){said=line;log.push([s().t.toFixed(1),'说',line]);}
      const c=(h.e.condition?.textContent||'')+'|'+(h.e.instruction?.textContent||''); if(c!==cue){cue=c;if(c!=='|')log.push([s().t.toFixed(1),'提示',c,s().slow?'收油中':'给油中',s().phase]);}
      if(shot && every && s().t>=next){next=s().t+every;await shot(Math.round(s().t));}
    }
  } };
  h.host.again && G.state!=='play' && UI.go(G.hard,G.raceId);
  let q0=s(); let limit=60*400, last='';
  while(G.state==='play' && !G.over && p.k<limit){
    const n=G.open_().map(f=>f.label).join('、'); if(n!==last){last=n;log.push([s().t.toFixed(1),'坏处',n||'全修好了',Math.round(s().distance)+'米','差'+s().d.toFixed(0)]);}
    if(h.calling){log.push(['开场',h.box2?.innerText?.replace(/\n+/g,' ')]);if(shot)await shot('call'+log.length);await p.sec(.9*p.slow);if(h.calling)await p.tap(h.W*.5,h.H*.5);continue;}
    if(shift()){await p.sec((kind==='fast'?.2:.4)*p.slow);if(shift()){await flip();log.push([s().t.toFixed(1),'换档',s().slow?'减速':'加速',s().phase,'水温'+s().T.toFixed(2)]);}continue;}
    if(kind==='wrong' && !wrong.has('mash') && s().t>8){wrong.add('mash');for(let i=0;i<4;i++)await flip();continue;}
    { const k=lane(); if(k && !p.look.t){await p.sec((kind==='fast'?.15:.4)*p.slow);const q=lane();if(q){await p.tap(q.x,q.y);log.push([s().t.toFixed(1),'换线',q.text,'差'+s().d.toFixed(1)]);}continue;} }
    if(want() && p.look.t && !s().hook){await p.blank();continue;} // 先松手去约拖车
    if(want() && !p.look.t){const k=hookKey(G);if(k&&p.clear(k)){await p.sec(.5*p.slow);const q=hookKey(G);if(q&&!s().hook){await p.tap(q.x,q.y);log.push([s().t.toFixed(1),'约拖车',s().hook,'差'+s().d.toFixed(0)]);}continue;} if(G.view!=='all'&&!G.cur)await p.blank();}
    // hurt：末圈起不修；hurt4：4500 米后只拆限速锁
    if(!repair||(kind==='hurt'&&s().distance>=6000)||(kind==='hurt4'&&s().distance>=4500&&!G.open_().some(f=>f.constructor.name==='Governor'))){if(p.look.t)await p.blank();await p.sec(.2);continue;}
    if(G.grid>0){await p.step(6);continue;}
    if(G.scan?.constructor.name==='Duct'&&!p.look.t){
      if(h.tool!==4||G.view==='all'){await p.sec(.4*p.slow);await p.tool(4);await p.sec(.54);}
      if(p.look.d.hunt)await p.hunt();else await p.step(5);
      continue;
    }
    if(oilTurn() && !p.look.t){ if(h.tool!==4){await p.sec(.3*p.slow);await p.tool(4);await p.sec(.3);} if(p.look.d.hunt)await p.hunt(); else await p.step(3); continue; }
    if(G.scan && h.tool===4 && !p.look.t && !p.spot() && G.view!=='all'){await p.blank();continue;}
    if(s().race.id===3 && G.scan && !p.look.t && !s().hook){ // 找弯气门：熟手路上就找，别人进了站再找；手上有别的坏处先修
      if(s().stopped || (kind!=='slow' && !p.spot() && s().phase==='straight' && s().next>3)){ if(h.tool!==4){await p.sec(.4*p.slow);await p.tool(4);await p.sec(.4);} if(p.look.d.hunt)await baseHunt(); else await p.step(6); continue; }
      if(h.tool===4&&G.view!=='all'){await p.blank();continue;}
    }
    if((h.one&&h.one.text!=='点火走'||h.les||p.look.d.fog&&!G.scan) && await story())continue;
    const t=p.look.t;
    if(t){
      // 弯里焊的玩家：水还在喷就先去等弯，不在喷水时硬拖
      if(t.surge && kind!=='wrong'){await p.step(6);continue;}
      await p.fix({t});continue;
    }
    const q=p.spot();
    if(q){
      if(q.t.constructor.name==='Governor' && q.t.needsPedal && !G.cur){await p.sec(.15);continue;}
      if(q.t.pressureWeld && kind!=='straight' && kind!=='wrong' && s().phase==='straight' && s().next>2.2 && !G.cur){await p.sec(.2);continue;}
      if(kind==='wrong' && !wrong.has(q.t.label)){
        wrong.add(q.t.label);await p.tool((p.need(q.t)+2)%h.tools.length);const c=p.spot();if(c)await p.tap(c.x,c.y);await p.sec(.5);await p.blank();continue;
      }
      await p.sec((kind==='fast'?.15:.5)*p.slow);await p.fix(p.spot()||q);continue;
    }
    await p.sec(.1);
  }
  q0=s();
  const race={won:G.res?.won,delta:G.res?.delta,rank:G.res?.rank,t:+q0.t.toFixed(1),boils:q0.boils,broken:q0.broken,coolant:+q0.coolant.toFixed(2),slows:q0.slows,pits:q0.visits,dives:q0.gaps,tow:+q0.pitTime.toFixed(1),feat:!!G.res?.feat,ripe:G.ripe,coast:+q0.coastTime.toFixed(1),found:Math.round(G.foundAt||0),lock:Math.round(G.lockOff||0),fixed:(q0.valve?'气门':'')+(q0.chain?'链条':''),wear:+q0.wear.toFixed(2),why:G.res?.highlight||G.res?.reason,
    lost:q0.losses.why?q0.losses.why+' '+Math.round(q0.losses.lost)+'米':'',gaps:(gap>1&&gaps.push([+gap.toFixed(1),+(q0.t-gap).toFixed(0)]),gaps.sort((a,b)=>b[0]-a[0]).slice(0,5).map(g=>g[0]+'@'+g[1]).join(' ')),lazy:+lazy.toFixed(1),chip:+chip.toFixed(1),lines:q0.lines,still:+still.toFixed(1),longest:+longest.toFixed(1),where,taps:p.taps};
  race.cur=cur;race.open=G.open_().map(f=>f.label).join('、');
  if(shot)await shot('finish');
  for(let i=0;i<900 && UI.screen!=='result';i++){ { const pad=p.w.document.getElementById('peel'); if(pad){ await p.sec(1); if(shot)await shot('peel'); const x=h.W*.7,y=h.H*.5; p.thumb.down(x,y); for(let j=0;j<60&&pad.isConnected;j++){p.thumb.move(x-j*6,y);await p.step();if(shot&&j===22)await shot('peeling');} p.thumb.up(); race.peel=!pad.isConnected; continue; } } if(shot && i===70)await shot('line'); if(h.calling){await p.sec(1.2);if(shot)await shot('proof'+i);await p.tap(h.W*.5,h.H*.5);}else await p.step(); }
  race.result=UI.screen==='result';
  if(shot){await p.sec(1);await shot('result');}
  return {race,log,bad:Object.entries(p.look.bad).map(([k,o])=>k+(o.where?'('+o.where+')':'')+' '+o.n+'次')};
}
