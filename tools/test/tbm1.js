// 04-1。只看图纸上的重笔、实际露出的泥和石头。信图、只查重笔、全查三种打法不读地下的值。
// stone / cut 先夹石块、先割钢管。soft 在硬土头一次停错。push / stop / dial 分别一直推、一直停、只换挡。
export function drive(p){
  const {G}=p.w.JH,h=G.hud,L=p.look,r=G.law,s=G.sim;
  const how=p.policy||'normal',think=p.think||0,fix=p.fix.bind(p),story=p.story.bind(p);
  let finger=null,react=0,wrong=false,seized=false;
  const log=p.log={flips:0,events:[]};
  function choice(){
    if(how==='push'||how==='idle')return false;
    if(how==='stop')return true;
    if(r.ask){
      if(how==='trust'||how==='blind')return false;
      if(how==='anti')return !r.ask.doubled;
      if(how==='ace'&&s.light>0)return true;
      return how==='scan'||how==='survey'||r.ask.doubled;
    }
    if(r.park)return true;
    if(s.jam)seized=true;
    if(how==='soft'&&!seized&&s.light<0)return true;
    if(how==='blind'&&r.z?.i!=null)return r.z.paper==='空';
    return s.light>0;
  }
  p.raceCrew=true;
  p.crewStep=release=>{
    if(finger){
      if(!release&&(finger.t-=1/60)>0)return;
      finger.el.dispatchEvent(new p.w.PointerEvent('pointerup',{...finger.e,buttons:0}));
      finger=null;return;
    }
    if(release||!h.live()||h.calling||h.les||h.palBusy||h.stuck||h.pid!=null)return;
    const want=choice();
    if(want===!!h.held){react=0;return;}
    if((react+=1/60)<.442*p.slow+.2*think)return;
    react=0;
    const q=h.e.pal.querySelector('.ring').getBoundingClientRect(),x=q.x+q.width/2,y=q.y+q.height/2;
    const el=p.w.document.elementFromPoint(x,y);if(!h.e.pal.contains(el))return;
    const e={pointerId:8,pointerType:'touch',isPrimary:false,clientX:x,clientY:y,bubbles:true,cancelable:true,button:0,buttons:1};
    finger={el,t:.068,e};el.dispatchEvent(new p.w.PointerEvent('pointerdown',e));p.dualTaps++;log.flips++;
    log.events.push([+G.time.toFixed(1),want?'停':'推',+s.pos.toFixed(2)]);
  };
  p.spot=()=>{
    const a=(L.d.spots||[]).filter(q=>p.clear(q)&&!q.t.barred);
    const first=how==='stone'||how==='cut'?/输送带卡石头|割断旧钢管/:/刀盘跳了|机头往下偏/;
    return a.find(q=>q.t===G.cur)||a.find(q=>first.test(q.t.label))||a.find(q=>q.top)||a[0];
  };
  p.fix=async q=>{
    if(q.t.barred){await p.step(5);return true;}
    if(think)await p.sec(think);
    return fix(q);
  };
  p.story=async()=>{
    if(h.calling||h.les||h.one)return story();
    if(['idle','dial'].includes(how)){await p.step(6);return true;}
    if(L.d.hunt){await p.hunt();return true;}
    if(G.scan&&!L.t){
      await p.sec(.46*p.slow+think);await p.tool(4);await p.sec(.56);return true;
    }
    if(how==='wrong'&&!wrong&&!G.cur&&h.host.ready()&&p.spot()){
      const q=p.spot();wrong=true;
      await p.tool((p.need(q.t)+2)%6);await p.tap(q.x,q.y);await p.sec(.6);return true;
    }
    if(G.faults.some(f=>!f.done&&f.barred)&&!p.spot()){await p.step(6);return true;}
    return story();
  };
  return p;
}
