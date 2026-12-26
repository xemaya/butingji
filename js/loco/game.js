import { V, TAU, clamp, lerp, sm } from '../kit.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { Sim, START, RED } from './sim.js';
import { mission } from './mission.js';
import { grip, spec, size, close } from './bite.js';

const TN=Math.tan(18*Math.PI/180);
const bore=i=>V(L.bores[i],L.boreY,L.boreZ);

export const G={
  state:'menu',hard:false,paused:false,sim:new Sim(),faults:[],now:0,turn:0,w:1,h:1,
  held:null,spray:false,weld:null,swing:0,vp:{x:0,y:0},cur:null,fl:1,bk:null,ct:1,cd:1,
  get tool(){return this.hud.tool;},
  get hid(){return this.faults.find(f=>f.hid&&!f.done);},
  get dark(){return !!(this.see||this.reveal);},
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
      V(1.89,.36,0),4.52,2.66,V(1.36+.032*Math.sin(this.now*.3),.215,1));
    if(this.see)return this.fit({l:this.w*.123,r:this.w*.877,t:this.h*.20,b:this.h*.72},bore(2),3,.8,V(0,.044,1));
    if(this.cur)return close(this.cur);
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
    c.aspect=this.w/this.h;c.position.copy(s.at).addScaledVector(s.n.clone().normalize(),s.d);
    c.lookAt(s.at);c.setViewOffset(this.w,this.h,this.w/2-s.x,this.h/2-s.y,this.w,this.h);c.updateMatrixWorld();
  },

  reset(hard=false){
    this.free();this.hud.cancel();this.body.reset();A.quiet();
    Object.assign(this,{hard:!!hard,paused:false,sim:new Sim(hard),faults:[],cur:null,see:null,reveal:null,found:false,
      leave:0,fl:1,bk:null,warn:false,swing:0,miss:0,combo:0,maxC:0,score:0,tally:[0,0,0,0,0],end:0,time:0,
      res:null,wait:null,run:mission(),used:0,linkTime:0,lastFix:-100,linkCount:0,lastRisk:0});
  },
  start(hard){
    this.reset(hard); this.hud.start(hard); this.state='play'; this.go(1.2);
    if(!this.ui.told.call)this.hud.call([
      {text:'林姐上车了。账也在。'},
      {text:'山火咬住车尾了！',mood:'panic'},
      {text:'我管汽，你撑到过桥。',mood:'alert'},
    ],()=>this.ui.tell('call'));
  },
  menu(){this.reset();this.hud.stop();this.state='menu';this.go(.84);},
  add(f){if(f.start)f.start();this.faults.push(f);A.radio();return f;},
  yell(text,mood='calm'){this.hud.say(text,mood,'partner');},
  win(){
    this.over('win'); const n=this.tally,s=this.sim;
    const q=(n[4]+n[3]*.85+n[2]*.6+n[1]*.3)/Math.max(1,n.reduce((a,b)=>a+b));
    const v=q*.58+clamp(s.v/(START*.55))*.22+.12*clamp(1-s.boils/2)+.08*clamp(1-s.early/3.5);
    A.win();this.score+=Math.round(s.v)*6;
    this.res={rank:v>=.92?'S':v>=.80?'A':v>=.64?'B':'C',score:this.score,low:s.low,boils:s.boils,
      lead:s.v,vent:s.ventTime,time:this.time,maxC:this.maxC,tally:n,links:this.linkCount,miss:this.miss};
  },
  over(how){
    this.free();this.cur=this.see=this.reveal=null;this.body.ring.visible=false;this.go(1);
    this.state=how;this.end=how==='win'?1.3:1.9;A.quiet();this.hud.over();
  },
  stopVent(){this.hud.hold(false);this.sim.handle(false);},

  press(f,x,y){
    if(f.done||this.tool!==f.need()){if(!this.hard)this.hud.flash(f.need(),'ask');return false;}
    this.vp={x,y};if(f.down&&f.down(x,y)===false)return false;
    this.held=f;this.spray=f.by==='hold';
  },
  drag(f,x,y){
    this.vp={x,y};if(this.held!==f||f.done)return;
    const st=f.st;if(f.move)f.move(x,y);
    if(f.st!==st&&!f.done){grip.take(f,spec(f));grip.cool=.23;}
  },
  lift(f){this.held=null;this.spray=false;if(f.up)f.up();},
  drop(sec){this.held=this.weld=null;this.spray=false;grip.broke(sec);},
  free(){
    const f=grip.t;grip.free();this.held=this.weld=null;this.spray=false;
    if(f&&f.gone)f.gone();
  },
  pick(){A.sel();},
  rate(q,at,f){
    this.tally[q]++;this.combo=q>=3?this.combo+1:0;this.maxC=Math.max(this.maxC,this.combo);
    const quick=this.time-this.lastFix<6.8&&q>=3&&this.lastTool!==this.tool;
    this.lastFix=this.time;this.lastTool=this.tool;
    if(quick){this.linkCount++;this.sim.boost+=1.36;}
    this.score+=Math.round([0,40,120,240,400][q]*(1+this.combo*.1))+(quick?125:0);
    this.sim.repair(q,f.jet);A.rate(q,this.combo);this.hud.pop(()=>this.scr(at),q,this.combo);
  },
  note(text,at){this.hud.note(()=>this.scr(at),text);},
  gain(f){return f.hid?10:f.dragCost/f.secs+(f.jet&&this.sim.press>.81?-.094:0);},
  first(){
    if(this.cur&&!this.cur.done)return this.cur;
    return this.faults.reduce((a,f)=>!f.hid&&(!a||this.gain(f)>this.gain(a))?f:a,null);
  },
  // 两次看穿共用五个阀，问题一个是喷白汽，一个是顶住主阀。只给视觉线索。
  look(){
    const f=this.hid;
    if(!f||this.dark||this.hud.calling)return;
    this.free();this.hud.cancel();this.stopVent();this.cur=null;this.see=f;this.used++;
    this.go(.52);A.quiet();A.focus();
  },
  probe(x,y){
    if(!this.see||this.ct<.78)return;
    const f=this.see;let which=-1,near=Infinity;
    L.bores.forEach((_,i)=>{
      const a=this.scr(bore(i)),d=Math.hypot(x-a.x,y-a.y);
      if(d<Math.max(35,.37*a.k+8)&&d<near){near=d;which=i;}
    });
    if(which<0)return;
    if(which!==f.inner){
      this.miss++;this.combo=0;this.sim.hurt(this.hard?15:5);A.wrong();
      this.note('这只还在转',bore(which));return;
    }
    A.unfocus();A.seat();this.hud.buzz(22);this.see=null;f.open();this.go(.48);
    this.yell(f.final?'谁塞的铜圈？':'换阀芯！','alert');
  },
  expose(){
    this.found=true;this.reveal={t:0};this.hud.pops=[];A.quiet();A.clink();
    this.hud.call([{who:'mate',text:'铜圈上刻着船名。'},{text:'阿岚在那条船上！',mood:'alert'}],
      ()=>{if(this.reveal)this.reveal.finish=this.reveal.t;});
  },
  // 修到手时立刻恢复一口牵引力；镜头留半拍让玩家看清回报。
  bitten(dt){
    if(this.fl<1&&grip.t&&(this.fl=Math.min(1,this.fl+dt/.17))>=1){A.bite();this.hud.buzz(18);}
    if(this.bk&&(this.bk.t+=dt)>.42)this.bk=null;
    const f=this.cur;
    if(f&&f.put&&grip.t===f&&!f.done)f.put();
    if(f&&f.done&&!this.leave){this.free();this.leave=.335;}
    if(this.leave&&(this.leave-=dt)<=0){
      this.leave=0;this.cur=null;this.go(.43);
      if(f&&f.final)this.expose();
    }
  },
  loops(){
    const s=this.sim, F=this.faults;
    A.loop('wind',.23+s.rpm*.27);A.loop('hum',.31+s.rpm*.27,79+s.rpm*52);
    A.loop('leak',s.release?.96:F.some(f=>f.jet&&!f.hid)?.39:0,s.release?1380:3270);
    A.loop('fire',F.some(f=>f.fire)?.46:.31*clamp(1.02-s.ratio));
    A.loop('spray',this.spray?1:0);A.loop('weld',this.weld?1:0);
    A.loop('oil',this.held&&this.held.by==='fill'?1:0);
  },
  step(dt){
    if(this.reveal){
      this.reveal.t+=dt;
      if(this.reveal.finish!=null&&this.reveal.t-this.reveal.finish>.31){this.reveal=null;this.body.ring.visible=false;}
    }
    const s=this.sim,m=this.turn,playing=this.state==='play',slow=this.see?.3:1;
    this.now+=dt;this.swing=Math.max(0,this.swing-dt*6);
    this.turn+=dt*this.pace()*(this.state==='lost'?.05:this.reveal?.21:slow);
    this.camera(dt);
    if(!playing){
      if(this.end>0&&(this.end-=dt)<=0)this.ui.result();
      return;
    }
    if(this.hud.calling||this.reveal||this.hud.frozen)return;
    this.hud.step(dt);this.bitten(dt);
    if(this.reveal)return;
    if(Math.floor(m*4)!==Math.floor(this.turn*4)&&!this.see){
      A.exhaust(Math.floor(this.turn*4)%4,s.rpm,s.press,this.faults.some(f=>f.jet),s.press>RED);
    }
    const ds=dt*slow;this.time+=ds;
    while(!this.wait||this.wait(ds)){
      const r=this.run.next();
      if(r.done||this.state!=='play')return;
      if(typeof r.value==='number'){let t=r.value;this.wait=d=>(t-=d)<=0;}
      else this.wait=r.value;
      if(this.hud.frozen)return;
    }
    for(const f of this.faults)f.upd(ds);
    const f=this.held;
    if(f&&!f.done&&f.hold)f.hold(dt,this.vp.x,this.vp.y);
    this.faults=this.faults.filter(f=>!f.done);
    const before=s.boils;
    const drag=this.faults.reduce((a,f)=>a+f.dragCost,0), leak=this.faults.reduce((a,f)=>a+f.jet*(1-f.p*.62),0);
    s.step(ds,drag,leak*.18);
    if(s.boils!==before){
      A.burst();this.combo=0;this.hud.buzz([42,36,50]);
      this.yell('爆管！红线前放汽。','panic');
    }else if(s.press>=RED&&!this.warn&&!this.see&&!s.dump&&!s.release){
      A.low();this.warn=true;
      if(!this.hud.les&&this.hud.sayT<=0)this.yell('放汽！','panic');
    }
    if(s.press<RED-.07)this.warn=false;
    if(s.v<=0){this.over('lost');A.fail();return;}
    if(!this.see)this.loops();
  },

  host:{
    live:()=>G.state==='play'&&!G.paused&&!G.hud.calling&&!G.reveal,
    ready:()=>G.ct>=.68&&!G.leave&&!G.dark&&!G.hud.calling,
    need:f=>f.need(),
    find(x,y){
      let b=null,m=G.hud.REACH;
      for(const f of G.faults){
        if(f.hid||f.done||(G.cur&&G.cur!==f))continue;
        const s=G.scr(f.mid?f.mid():f.a()),d=Math.hypot(s.x-x,s.y-y)-size(f)*s.k;
        if(d<m){m=d;b=f;}
      }
      return b;
    },
    bite(f){G.cur=f;G.go(.315);grip.take(f,spec(f));G.fl=0;},
    wrong(f,k){
      if(k<0)return;
      G.bk={f,t:0};A.wrong();G.combo=0;if(G.hard)G.sim.hurt(5);
    },
    loose(stay){G.free();if(!stay)G.host.home();},
    home(){if(G.cur&&!G.leave&&!G.dark){G.free();G.cur=null;G.go(.39);}},
    see(f){if(f.hid)G.look();else G.host.home();},dial(){G.host.home();},
    sight:()=>G.look(),looking:()=>G.dark,probe:(x,y)=>G.probe(x,y),
    odd:()=>G.see&&G.scr(bore(G.see.inner)), // 自动拇指只在看穿时点这一处
    act(on){G.sim.handle(on);A.valve(on);},
    picked:()=>G.pick(),hold(on){G.paused=on;if(on)A.quiet();},
    sound:m=>A.setMute(m),voice:(s,m,w)=>A.voice(s,m,w),again:()=>G.start(G.hard),quit:()=>G.ui.quit(),
  },
};
