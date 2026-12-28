// 涡扇四场的模拟玩家。真触摸走手势，另一只拇指按左下。什么时候换档只看画面上有的东西：
// 外圈温度和红线、右上的山脊风墙影子和灯、亮着的圈。它不是真人，只能证明路走得通、数值没有漏洞。
// policy  normal 正常   idle 完全不动   switch 只切档不修   wrong 误操作
//   heat 只看温度   shadow 见影子就减速、不借顺风   fire 先灭每一处火
//   early 一盏灯亮就减速   late 灯亮了不减速   both 两处都修再俯冲   ice 只清冰就冲   dive 一处不修直接冲
import { Player } from './play.js';
const SLIP=new Set(['turn','tap','pull','fit']);
export function drive(p,{policy='normal'}={}){
  const {G}=p.w.JH,L=p.look,h=p.hud,S=()=>G.sim,R=()=>G.rule,open=()=>G.faults.filter(f=>!f.done&&!f.dead);
  const log=p.log={watch:0,longest:0,run:0,empty:0,emptyMax:0,erun:0,flips:0,events:[],aims:0,bad:[]};
  const note=(...a)=>log.events.push([+G.time.toFixed(1),...a].join(' '));
  let hot=false,last=null,wrongs=new Set(),errAt=9;
  const cool=(lo,hi=S().line-.02)=>{if(S().heat>=hi)hot=true;else if(S().heat<=lo)hot=false;return hot;};
  // 要不要减速
  const want=()=>{
    const s=S(),r=R(),ep=G.ep,F=open(),need=k=>F.some(f=>f.id===k);
    if(policy==='idle')return s.ease;
    if(policy==='heat'||policy==='switch')return ep===3&&!r.fire?r.ready:cool(.42);
    if(ep===3&&!r.fire){
      if(r.ready)return true;
      const lip=need('lip'),gate=need('gate'),n=policy==='dive'?false:policy==='ice'?lip:lip||gate;
      // 拉平的时候修，修够了才冲
      return n;
    }
    if(ep===2&&policy==='shadow')return r.state!=='calm'||cool(.42);
    if(ep===2){
      if(r.state==='hit'||r.state==='warn'&&r.t<.75)return true;
      if(r.state==='tail')return r.q.length>0;
    }
    if(ep===4){
      if(r.net||G.scan||s.index)return true;
      if(r.lure==='wind')return policy!=='late';
      if(r.lure==='lamps')return policy==='early'&&r.lamps>0&&r.take>1;
      if(r.lure==='near')return s.heat>s.line+.07;
      if(r.near>.7)return true;
    }
    if(r.wall)return cool(.5,s.line+.09);
    if(ep===1){
      if(r.crust)return r.crack>=1?cool(.5):cool(.565,s.line+.08);
      if(r.frozen.length)return cool(.57);
      if(F.some(f=>f.chill&&!f.st))return true;
    }
    return cool(s.v<35?.52:.44);
  };
  const crew=Player.prototype.crewStep;
  p.raceCrew=true;
  p.crewStep=function(release){
    if(this.look.d.act&&!release){
      let w=want();
      if(policy==='wrong'&&G.time>errAt){errAt=G.time+13;this.slipT=1.2;note('按错一次档');}
      if((this.slipT=(this.slipT||0)-1/60)>0)w=!w;
      this.look.d.act.command=w;
      if(h.held!==last){if(last!=null){log.flips++;}last=h.held;}
    }
    return crew.call(this,release);
  };
  const step=p.step.bind(p);
  p.step=async(n=1)=>{for(let i=0;i<n;i++){
    await step(1);await p.tick?.();
    if(!h.on)continue;
    // 只能看：开场、特写，手上和拇指都做不了事
    const see=G.scene||R().hold||!!R().gone;
    log.run=see?log.run+1/60:0;log.watch+=see?1/60:0;log.longest=Math.max(log.longest,log.run);
    const e=!see&&!open().some(f=>!R().dim(f))&&!R().lure&&!(R().on&&R().state!=='calm');log.erun=e?log.erun+1/60:0;log.empty+=e?1/60:0;log.emptyMax=Math.max(log.emptyMax,log.erun);
    // 标红的牌子、亮的工具、画的圈必须是同一处
    if(p.k%6===0&&!see){
      const top=(L.d.spots||[]).find(s=>s.top)?.t||L.d.tip?.target,card=[...h.e.cards.children].find(b=>b.classList.contains('top'))?.t;log.aims++;
      if(top&&!top.rest&&!top.aid&&card&&card!==top&&card.done===false)log.bad.push(G.time.toFixed(1)+' 牌 '+card.label+' 圈 '+top.label);
      const w=h.tools.findIndex(b=>b.classList.contains('want'));
      if(w>=0&&top&&![].concat(top.need()).includes(w))log.bad.push(G.time.toFixed(1)+' 工具 '+w+' 圈 '+top.label);
    }
  }};
  const spot0=p.spot.bind(p);
  p.spot=()=>{
    const A=(L.d.spots||[]).filter(s=>p.clear(s)&&!s.t.rest),r=R();if(!A.length)return null;
    if(G.ep===3&&!r.fire&&policy!=='normal'){const id=policy==='dive'?'plug':policy==='ice'?(open().some(f=>f.id==='lip')?'lip':'plug'):null;if(id)return A.find(s=>s.t.id===id)||null;}
    if(G.ep===3&&r.ready)return A.find(s=>s.t.id==='plug')||null;
    if(G.ep===2){
      const near=r.state==='hit'||r.state==='warn'&&r.t<2.2*p.slow;
      if(near){const q=A.find(s=>!SLIP.has(s.t.s.m));return q||(r.state==='hit'?null:A[0]);}
    }
    if(policy==='fire'){const q=A.find(s=>s.t.id==='jet');if(q)return q;}
    if(G.ep===1&&A.some(s=>s.t.id==='gate')){const g=A.find(s=>s.t.id==='gate');if(g)return g;}
    return A.find(s=>s.top)||A[0];
  };
  p.story=async()=>{
    if(h.calling){await p.sec(.5);await p.tap(h.W*.5,h.H*.5);return true;}
    if(G.scene||R().hold){await p.sec(.2);return true;}
    if(policy==='idle'||policy==='switch'){await p.sec(.3);return true;}
    if(L.d.hunt){await p.hunt();return true;}
    const t=L.t;
    // 手上这处现在动不了，就先等一等，别硬来
    if(t&&!t.done&&R().block(t)&&policy!=='wrong'){await p.sec(.15);
      if(R().state==='hit'||G.ep===3&&R().ready&&t.id!=='plug')await p.blank();return true;}
    if(G.ep===3&&R().ready&&t&&t.id!=='plug'){await p.blank();return true;}
    if(G.scan&&!t){await p.sec(.4*p.slow);await p.tool(4);await p.sec(.7);return true;}
    const s=!t&&h.host.ready()?p.spot():null;
    if(policy==='wrong'&&s&&!wrongs.has(s.t)){
      wrongs.add(s.t);const k=(p.need(s.t)+2)%6;note('拿错工具点',s.t.label);await p.tool(k);await p.sec(.3);
      const q=(L.d.spots||[]).find(a=>a.t===s.t);if(q)await p.tap(q.x,q.y);await p.sec(.6);await p.tool(p.need(s.t));await p.sec(.2);
      const b=(L.d.spots||[]).find(a=>a.t===s.t);if(b)await p.tap(b.x,b.y);await p.sec(.4);return true;
    }
    // 手空着，给轴承喷冷
    const r=R().rest;
    if(!t&&!s&&r&&!r.done&&S().heat>.5&&h.host.ready()&&policy!=='heat'){
      if(h.tool!==3){await p.sec(.4*p.slow);await p.tool(3);await p.sec(.2);return true;}
      const q=(L.d.spots||[]).find(a=>a.t===r);if(q&&p.clear(q)){await p.fix(q);return true;}
    }
    return false;
  };
  return p;
}
