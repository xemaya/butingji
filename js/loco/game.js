import { V, TAU, clamp, lerp, sm } from '../kit.js';
import { why } from '../hud.js';
import { wire, begin, fits, far, shots, offer, takePart, givePart, lit } from '../chain.js';
import { TO, LN, XR, PU } from './tools.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { Sim, START, RED } from './sim.js';
import { mission } from './mission.js';
import { grip, size, close, flat, PUMP } from './bite.js';
const TN=Math.tan(18*Math.PI/180);
const PORT=V(0,.85,1.39);

export const G={
  state:'menu',view:'all',hard:false,paused:false,sim:new Sim(),faults:[],now:0,turn:0,w:1,h:1,
  held:null,spray:0,weld:null,swing:0,vp:{x:0,y:0},cur:null,fl:1,bk:null,ct:1,cd:1,
  get tool(){return this.hud.tool;},
  get scan(){return this.faults.find(f=>f.blind&&!f.done&&f.x);},
  get scanning(){return this.tool===XR&&this.scan&&!this.cur;},
  get over(){return this.state!=='play';},
  get offer(){return offer();},
  get port(){return !this.cur&&!this.scan&&!this.reveal&&!this.leave;},
  get air(){return this.fog.air;},
  get airy(){return !this.scanning&&this.fog.ready();},
  get fz(){return this.hud.touch?1.3:1;},
  pace(){return this.sim.rpm;},
  scr(v){
    const p=v.clone().project(this.cam),d=-v.clone().applyMatrix4(this.cam.matrixWorldInverse).z;
    return {x:(p.x+1)/2*this.w,y:(1-p.y)/2*this.h,d,k:this.h/2/TN/Math.max(.12,d)};
  },
  wld(x,y,d){
    const q=V(x/this.w*2-1,1-y/this.h*2,.5).unproject(this.cam).sub(this.cam.position).normalize();
    const f=V(0,0,-1).applyQuaternion(this.cam.quaternion);
    return q.multiplyScalar(d/q.dot(f)).add(this.cam.position);
  },
  fit(B,at,w,h,n=V(0,.08,1)){
    const k=Math.min((B.r-B.l)/2/w,(B.b-B.t)/2/h);
    return {at,n,d:this.h/2/TN/k,x:(B.l+B.r)/2,y:(B.t+B.b)/2};
  },
  shot(){
    if(this.show?.active)return this.show.shot();
    if(this.state==='menu')return this.fit({l:this.w*.49,r:this.w*.97,t:this.h*.12,b:this.h*.90},
      V(1.89,.36,0),4.52,3.19,V(1.36+.032*Math.sin(this.now*.3),.215,1));
    if(this.cur)return close(this.cur);
    if(this.scanning){
      // 探针窗在手指上方。最矮的横屏也要给下方的手指留出一条滑道。
      const top=this.hud.box.solid[1].b+3,bot=this.hud.box.solid[3].t-9;
      const h=(bot-top)*.45;
      return this.fit({l:this.w*.16,r:this.w*.84,t:top,b:top+h*1.52},
        V(0,L.boreY,L.boreZ),3.21,.66,V(0,.036,1));
    }
    const floor=this.hud.box.solid[3].t;
    const rect={l:this.w*.096,r:this.w*.935,t:this.h*.178,b:Math.min(this.h*.766,floor-3)};
    return this.fit(rect,V(.235,.14,.49),...L.half,V(.116,.122,1));
  },
  go(sec){this.from=this.now_;this.ct=0;this.cd=sec;},
  camera(dt){
    const c=this.cam,T=this.shot(),a=this.ct<1&&this.from||T;
    this.ct=Math.min(1,this.ct+dt/this.cd);
    const k=sm(0,1,this.ct),s=this.now_={at:a.at.clone().lerp(T.at,k),n:a.n.clone().lerp(T.n,k)};
    for(const q of ['d','x','y'])s[q]=lerp(a[q],T[q],k);
    this.dist=s.d;this.near=lerp(this.near||0,this.cur?1:0,1-Math.exp(-dt*11));
    c.aspect=this.w/this.h;c.position.copy(s.at).addScaledVector(s.n.clone().normalize(),s.d);
    c.lookAt(s.at);c.setViewOffset(this.w,this.h,this.w/2-s.x,this.h/2-s.y,this.w,this.h);c.updateMatrixWorld();
  },

  reset(hard=false){
    this.free();this.hud.cancel();this.faults.forEach(f=>f.gone&&f.gone());
    this.body.reset();this.fx.a.length=0;this.fog.clear();A.quiet();shots.start(PORT,2);
    Object.assign(this,{hard:!!hard,paused:false,sim:new Sim(hard),faults:[],cur:null,reveal:null,found:false,got:null,
      spin:0,kick:0,ang:null,leave:0,fl:1,bk:null,warn:false,swing:0,miss:0,combo:0,maxC:0,score:0,tally:[0,0,0,0,0],
      end:0,time:0,res:null,wait:null,run:mission(),used:0,lastFix:-100,linkCount:0,qs:[],steamT:0,fire:false,portT:0});
  },
  start(hard){
    this.reset(hard);this.hud.start(hard);this.state='play';this.go(1.2);
    if(!this.ui.told.call)this.hud.call([
      {text:'飞机落地了，林姐上车了。'},
      {name:'林姐',text:'鸦牌的人碰过锅炉。',face:'assets/crew/lin-calm.webp',img:'assets/loco/sighting.webp'},
      {text:'山火咬住末节车厢了！',mood:'panic'},
      {text:'过了桥，阿岚在港口接应。',mood:'alert'},
    ],()=>this.ui.tell('call'));
  },
  menu(){this.reset();this.hud.stop();this.state='menu';this.go(.84);},
  add(f){
    this.faults.push(f);if(f.born)f.born();
    if(f.x&&this.tool===XR)this.go(.4);
    A.radio();return f;
  },
  yell(text,mood='calm'){this.hud.say(text,mood,'partner');},
  say(text,mood){if(!this.hud.les&&!this.hud.calling)this.hud.say(text,mood);},
  win(){
    this.finish('win');const s=this.sim;
    const grade=[0,.35,.65,.88,1],weight=this.qs.reduce((a,p)=>a+p[1],0)||1;
    const q=this.qs.reduce((a,[k,w])=>a+grade[k]*w,0)/weight;
    const v=q*.58+clamp(s.low/(START*(this.hard?.26:.55)))*.22+.12*clamp(1-s.boils/2)+.08*clamp(1-s.early/3.5);
    const cuts=[.92,.80,.64];
    const note=why(this.qs,v,.58,cuts,`最险离火线 ${Math.round(s.low)} 米`,s.boils?'少爆一次管':'离火线再远些');
    A.win();this.score+=Math.round(s.v)*6;
    this.res={rank:v>=cuts[0]?'S':v>=cuts[1]?'A':v>=cuts[2]?'B':'C',score:this.score,low:s.low,boils:s.boils,
      lead:s.v,vent:s.ventTime,time:this.time,maxC:this.maxC,tally:this.tally,links:this.linkCount,miss:this.miss,note};
  },
  finish(how){
    this.free();this.cur=this.reveal=null;this.body.ring.visible=false;this.go(1);
    this.state=how;this.end=how==='win'?1.3:1.9;A.quiet();this.hud.over();this.fog.clear();
  },
  stopVent(){this.hud.hold(false);this.sim.handle(false);},
  press(f,x,y){
    if(f.done||!fits(f))return false;
    this.vp={x,y};
    if(f.down(x,y)===false||f.done)return false;
    this.held=f;return true;
  },
  drag(f,x,y){
    this.vp={x,y};if(this.held===f&&!f.done)f.move(x,y);
  },
  lift(f){const on=this.held===f;this.held=this.weld=null;this.spray=0;if(on&&f.up&&!f.done)f.up();},
  drop(sec){this.held=this.weld=null;this.spray=0;grip.broke(sec);},
  free(){grip.free();this.held=this.weld=null;this.spray=0;},
  pick(){
    A.sel();
    if(this.scan){
      if(this.tool===XR)this.cur=null;
      this.go(.39);
    }
  },
  rate(q,at,{w}){
    this.qs.push([q,w]);this.tally[q]++;this.combo=q>=3?this.combo+1:0;this.maxC=Math.max(this.maxC,this.combo);
    const quick=this.time-this.lastFix<6.8&&q>=3&&this.lastTool!==this.tool;
    this.lastFix=this.time;this.lastTool=this.tool;
    if(quick){this.linkCount++;this.sim.boost+=1.36;}
    this.score+=Math.round([0,40,120,240,400][q]*(1+this.combo*.1)*w)+(quick?125:0);
    this.sim.repair(q,this.cur?.jet||0);A.rate(q,this.combo);this.score += this.hud.pop(()=>this.scr(at),q,this.combo);
  },
  note(text,at,q=1){this.hud.note(()=>this.scr(at),text,q);},
  knock(f){
    this.kick=this.swing=1;this.spin+=1.4;
    this.hud.buzz([12,18,26]);this.fx.spark(f.hole(),7,1.82);
  },
  load(f){return f.load*(1-.61*(f.st+f.p)/f.steps.length)*(f.fire&&f.t>10?1.8:1);},
  gain(f){return f.blind?10:this.load(f)/f.fix+(f.jet&&this.sim.press>.81?-.044:0);},
  first(){
    if(this.cur&&!this.cur.done)return this.cur;
    return this.faults.reduce((a,f)=>!f.blind&&!f.done&&(!a||this.gain(f)>this.gain(a))?f:a,null);
  },
  expose(){
    this.found=true;this.reveal={t:0};this.hud.pops=[];A.quiet();A.clink();
    this.hud.call([{who:'mate',text:'铜圈刻着船名。'},{text:'远辰号？阿岚就在船上！',mood:'alert'}],
      ()=>{if(this.reveal)this.reveal.finish=this.reveal.t;});
  },
  aim(f){
    if(this.cur===f)return;
    this.free();this.cur=f;this.go(.31);
  },
  find(x,y){
    let b=null,m=Infinity;
    const group=shots.open(this.tool)&&this.port?[...this.faults,shots.aid]:this.faults;
    for(const f of group){
      if(f.blind||f.done||this.cur&&f!==this.cur)continue;
      const s=this.scr(f.a()),d=far(f,x,y);
      if(d>Math.max(grip.t?40:this.hud.REACH,size(f)*s.k+22))continue;
      const z=d-(fits(f)?11:0);if(z<m){m=z;b=f;}
    }
    return b;
  },
  bitten(dt){
    this.kick=Math.max(0,this.kick-dt*6.2);
    const a=grip.t&&grip.mode==='turn'?grip.ang:null;
    if(a!=null&&this.ang!=null){let d=a-this.ang;this.spin+=d-TAU*Math.round(d/TAU);}
    this.ang=a;
    if(this.fl<1&&grip.t&&(this.fl=Math.min(1,this.fl+dt/.17))>=1){A.bite();this.hud.buzz(18);}
    if(this.bk&&(this.bk.t+=dt)>.42)this.bk=null;
    const f=this.cur;
    if(f&&f.done&&!this.leave){this.free();this.leave=f.aid?.17:.34;if(f.aid)shots.again();}
    if(f&&!f.done&&grip.t&&!fits(f))this.free();
    if(this.leave&&(this.leave-=dt)<=0){
      this.leave=0;this.cur=null;this.go(.43);
      if(f&&f.final)this.expose();
    }
  },
  loops(){
    const s=this.sim,F=this.faults;
    A.loop('wind',.23+s.rpm*.27);A.loop('hum',.31+s.rpm*.27,79+s.rpm*52);
    A.loop('leak',s.release?.96:F.some(f=>f.jet&&!f.blind)?.39:0,s.release?1380:3270);
    A.loop('fire',F.some(f=>f.fire)?.46:.31*clamp(1.02-s.ratio));
    A.loop('spray',this.spray===LN?1:0);A.loop('weld',this.weld||this.spray===TO?1:0);
  },
  mist(dt,ds){
    const s=this.sim,F=this.fog;
    const exposed=this.faults.filter(f=>!f.blind&&!f.done);
    if(s.release&&s.press>.4||s.burst>.5)this.steamT=2.9;
    this.steamT=Math.max(0,this.steamT-ds);
    F.step(ds,this.steamT>0,exposed);
    F.pull(dt,!this.scanning);
    if(this.held&&this.tool===PU){const a=this.scr(this.held.a());F.wipe(a.x,a.y,dt);}
    if(F.thick(this.first())&&!this.ui.told.fog){this.ui.tell('fog');this.say('气压枪往回拉，吸汽。','alert');}
  },
  step(dt){
    if(this.reveal){
      this.reveal.t+=dt;
      if(this.reveal.finish!=null&&this.reveal.t-this.reveal.finish>.31){this.reveal=null;this.body.ring.visible=false;}
    }
    const s=this.sim,m=this.turn,sl=this.reveal?.22:1;
    this.now+=dt;this.swing=Math.max(0,this.swing-dt*6);this.fire=lit();
    this.turn+=dt*this.pace()*(this.state==='lost'?.05:sl);
    this.camera(dt);
    if(this.over){
      if(this.end>0&&(this.end-=dt)<=0)this.ui.result();
      return;
    }
    if(this.hud.calling||this.reveal||this.hud.frozen)return;
    if(this.hud.les){
      s.press=Math.max(.35,s.press-dt*.22);
      s.rpm+=(.45-s.rpm)*(1-Math.exp(-dt*2.1));A.loop('leak',.66);
      return;
    }
    this.hud.step(dt);this.bitten(dt);if(this.reveal)return;
    if(Math.floor(m*4)!==Math.floor(this.turn*4)){
      A.exhaust(Math.floor(this.turn*4)%4,s.rpm,s.press,this.faults.some(f=>f.jet),s.press>RED);
    }
    const ds=shots.still>0?0:dt;
    this.time+=dt;
    while(!this.wait||this.wait(ds)){
      const r=this.run.next();
      if(r.done||this.over)return;
      if(typeof r.value==='number'){let t=r.value;this.wait=d=>(t-=d)<=0;}
      else this.wait=r.value;
      if(this.hud.frozen)return;
    }
    for(const f of this.faults)f.upd(shots.lag(f,dt));
    const f=this.held;
    if(f&&!f.done&&grip.touch)f.hold(dt,this.vp.x,this.vp.y,dt);
    if(!this.held)this.spray=0;
    this.faults=this.faults.filter(f=>!f.dead);
    const before=s.boils;
    let drag=0,leak=0;
    for(const t of this.faults){
      if(t.done)continue;
      drag+=this.load(t);leak+=(t.jet||0)*(1-t.p*.62);
    }
    if(ds>0)s.step(ds,drag,leak*.18);
    shots.step(dt);this.mist(dt,ds);
    if(s.boils!==before){
      A.burst();this.combo=0;this.hud.buzz([42,36,50]);
      this.yell('爆管！红线前放汽。','panic');
    }else if(s.press>=RED&&!this.warn&&!s.dump&&!s.release){
      A.low();this.warn=true;
      if(!this.hud.les&&this.hud.sayT<=0)this.yell('点放汽！','panic');
    }
    if(s.press<RED-.07)this.warn=false;
    if(!this.ui.told.boost&&s.ratio<.53&&shots.n===2&&this.port){
      this.ui.tell('boost');this.say('气压枪能打续命针。');this.hud.flash(PU,'ask');
    }
    if(s.v<=0){this.finish('lost');A.fail();return;}
    this.loops();
  },
  host:{
    live:()=>!G.over&&!G.paused&&!G.hud.calling&&!G.reveal,
    ready:()=>G.ct>=.68&&!G.leave&&!G.reveal&&!G.hud.calling,
    need:f=>f.need(),near:f=>G.cur===f,close:f=>G.aim(f),
    find:(x,y)=>G.airy?null:G.find(x,y),
    bite(f){
      G.aim(f);
      if(f.want&&f.want!==G.got){G.got=null;return;}
      f.bt=G.now;begin(f);G.fl=0;
    },
    wrong(f,k){
      if(k<0)return;
      G.bk={f,t:0};A.wrong();G.combo=0;if(G.hard)G.sim.hurt(5);
    },
    take:takePart,give:givePart,
    loose(stay){G.free();if(!stay)G.host.home();},
    home(){if(G.cur&&!G.leave&&!G.reveal){G.free();G.cur=null;G.go(.39);}},
    see(f){
      if(f.blind){G.hud.flash(XR,'ask');if(G.tool===XR)G.pick();}
      else if(!grip.t&&G.host.ready())G.aim(f);
    },
    dial(){G.host.home();},
    at(x,y){
      if(G.scanning)return true;
      if(G.airy){const f=G.find(x,y);if(f){G.hud.hit(f);return true;}}
      return false;
    },
    act(on){
      G.sim.handle(on);A.valve(on);
      if(G.sim.dump && G.sim.crest<=0 && on && !G.sim.empty) G.yell('等表归零，别切回！','alert');
    },
    picked:()=>G.pick(),repick:k=>{if(k===XR)G.pick();},
    hold(on){G.paused=on;if(on)A.quiet();},
    sound:m=>A.setMute(m),voice:(s,m,w)=>A.voice(s,m,w),
    again:()=>G.start(G.hard),quit:()=>G.ui.quit(),
  },
};
wire(G,A,{grip,size,flat,pump:PUMP,seams:()=>G.body.seams,knock:f=>G.knock(f),
  shot(){G.portT=5;G.hud.buzz(30);},
  stepped(f){G.spray=0;if(f.want&&!G.ui.told.fresh){G.ui.tell('fresh');G.say('用抓钳点助手递来的新件。');}},
});
