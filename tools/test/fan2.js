// 第 2 场。按左下油门并操作右手工具。normal 看第一架高低，ride 总借，fix 先修。
// shadow 只躲乱流，switch 只切油门，heat 只按温度切，late 错过第一道影子，wrong 拿错一次工具。
import {Player} from './play.js';
export function drive(p,{policy='normal',think=0}={}){
  const {G}=p.w.JH,L=p.look,h=p.hud,r=G.rule,s=G.sim;
  const log=p.log={events:[],flips:0,watch:0,empty:0,emptyMax:0,bad:[]};
  const report=text=>log.events.push([+G.time.toFixed(2),text]);
  let hot=false,weak=false,last='',seen=false,switches,miss=false,empty=0;
  const cool=()=>{
    if(s.heat>=s.line-.027)hot=true;
    if(s.heat<=.5)hot=false;
    return hot;
  };
  const want=()=>{
    if(policy==='switch'||policy==='heat')return cool();
    if(r.state==='warn'){
      if(r.wave===1)weak=r.words()[0].includes('高飞');
      if(policy==='late'&&r.wave===1)return false;
      if(r.t<1.33||r.trio)return true;
      return cool();
    }
    if(r.state==='hit'||r.state==='lull')return !(policy==='late'&&r.wave===1);
    if(r.state==='tail'){
      if(r.trio&&!r.sealed)return true;
      if(policy==='shadow'||policy==='noLast'&&r.trio)return true;
      if(r.wave===1&&(policy==='fix'||weak&&policy!=='ride'))return true;
      if(!s.ease&&!r.tail)return true;
      return s.heat>s.line+.076;
    }
    if(r.wall&&s.heat<s.line+.072)return false;
    return cool();
  };
  p.raceCrew=true;
  p.crewStep=function(release){
    const a=this.look.d.act;
    if(a&&!release&&!G.scene){
      const w=want(),before=a.command;
      a.command=w;
      try{return Player.prototype.crewStep.call(this,release);}
      finally{a.command=before;}
    }
    return Player.prototype.crewStep.call(this,true);
  };
  const step=p.step.bind(p);
  p.step=async(n=1)=>{
    for(let i=0;i<n;i++){
      await step();
      if(!h.on)continue;
      if(G.scene){log.watch+=1/60;continue;}
      if(switches!==s.ease){if(switches!=null)log.flips++;switches=s.ease;}
      const phase=[r.wave,r.state,r.tail,h.held,G.cur?.label].join('/');
      if(phase!==last){report(phase);last=phase;}
      empty=!r.on&&!L.d.hunt&&!L.d.cards?.length&&!L.d.spots?.length?empty+1/60:0;
      log.emptyMax=Math.max(empty,log.emptyMax);if(empty>0)log.empty+=1/60;
    }
  };
  p.spot=()=>{
    if(r.busyHands)return null;
    const all=(L.d.spots||[]).filter(q=>p.clear(q)&&!q.t.rest);
    if(!all.length)return null;
    if(policy==='skipBolt')return all.find(q=>q.t.task!=='last');
    if(policy==='vent'||policy==='fan'){
      const q=all.find(q=>q.t.task===(policy==='vent'?'vent':'foil'));if(q)return q;
    }
    return all.find(q=>q.top)||all[0];
  };
  const fix=p.fix.bind(p);
  p.fix=async q=>{
    const f=q.t;
    if(think>0&&seen!==f&&!L.t){seen=f;await p.sec(think);}
    if(r.busyHands||f.done)return true;
    return fix(q);
  };
  p.story=async()=>{
    if(h.calling){await p.sec(.6);if(h.calling)await p.tap(h.W*.5,h.H*.5);return true;}
    if(G.scene||r.busyHands||policy==='switch'){await p.sec(.15);return true;}
    if(L.d.hunt){await p.hunt();return true;}
    if(G.scan&&!L.t&&!G.cur){await p.sec(.32*p.slow);if(!r.busyHands){await p.tool(4);await p.sec(.45);}return true;}
    if(!L.t){
      const q=p.spot();
      if(q&&r.block(q.t)&&q.t.task!=='last'){await p.sec(.12);return true;}
      if(!q&&policy==='skipBolt'){await p.sec(.18);return true;}
      if(policy==='wrong'&&!miss&&q&&G.time>8){
        miss=true;await p.tool((p.need(q.t)+1)%6);
        const v=p.spot();if(v)await p.tap(v.x,v.y);
        await p.sec(.6);return true;
      }
    }
    return false;
  };
  return p;
}
