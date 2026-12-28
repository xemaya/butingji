import { V, TAU, clamp, lerp, sm } from '../kit.js';
import { why } from '../hud.js';
import { IW } from './tools.js';
import { wire, begin, fits, far, shots, offer, takePart, givePart, lit } from '../chain.js';
import { TO, LN, XR, PU } from './tools.js';
import { S as A } from './audio.js';
import { L, phase } from './layout.js';
import { Sim, START, RED } from './sim.js';
import { mission, plan } from './mission.js';
import { episode } from '../episode.js';
import { cue } from './cue.js';
import { grip, size, close, flat, PUMP } from './bite.js';
const TN=Math.tan(18*Math.PI/180);
const PORT=V(...L.port);

export const G={
  state:'menu',view:'all',hard:false,paused:false,sim:new Sim(),faults:[],now:0,turn:0,coreTurn:0,w:1,h:1,
  held:null,spray:0,weld:null,swing:0,vp:{x:0,y:0},cur:null,fl:1,bk:null,ct:1,cd:1,
  get tool(){return this.hud.tool;},
  get scan(){return this.faults.find(f=>f.blind&&!f.done&&f.x);},
  get scanning(){return this.tool===XR&&this.scan&&!this.cur;},
  get over(){return this.state!=='play';},
  get offer(){return offer();},
  get port(){return !this.cur&&!this.scan&&!this.leave&&!this.sim.breakout&&!this.rule?.lure&&!this.rule?.gone&&!this.rule?.dash;},
  get air(){return this.fog.air;},
  get airy(){return !this.scanning&&this.fog.ready();},
  // 界面可选：这三样没有话说时是 undefined，界面照旧。
  get objective(){return this.over?undefined:this.rule?.goal;},
  get progress(){return this.over?undefined:this.rule?.part;},
  get advice(){return this.over?undefined:this.rule?.advice;},
  get why(){return this.state==='lost'?this.rule.why:undefined;},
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
    if(this.state==='menu')return this.fit({l:this.w*.466,r:this.w*.99,t:this.h*.08,b:this.h*.92},
      V(-.94,.15,0),4.83,3.05,V(-1.52,.22,1));
    if(this.cur)return close(this.cur);
    const watch=!this.over&&!this.scanning&&this.rule?.watch?.(this);if(watch)return watch;
    if(this.scanning){
      const top=this.hud.box.solid[1].b+3,bot=this.hud.box.solid[3].t-8;
      if(this.scan.final){
        // 矮屏的探针贴着故障牌右侧滑，给下方工具栏和旁边的手指各留一条通路。
        const mid=this.w*.5+(this.h<315?116:0);
        return this.fit({l:mid-this.w*.33,r:mid+this.w*.33,t:top,b:bot-4},V(L.slotX,0,.768),2.18,1.88,V(-1,.013,.017));
      }
      return this.fit({l:this.w*.19,r:this.w*.81,t:top,b:top+(bot-top)*.68},
        V(.27,L.railY,L.railZ),2.98,.636,V(0,.034,1));
    }
    if(this.sim.index){
      const top=this.hud.box.solid[1].b,bot=this.hud.box.solid[3].t;
      return this.fit({l:this.w*.13,r:this.w*.80,t:top-7,b:bot},V(L.slotX,0,.25),2.96,1.984,V(-1,.03,.22));
    }
    if(this.state==='win'){
      const k=sm(0,2.45,this.finishTime);
      return this.fit({l:this.w*.09,r:this.w*.91,t:this.h*.094,b:this.h*.919},
        V(-.76,.11,.5),5.64,3.22,V(-.93-.72*k,.08-.27*k,1));
    }
    // 上方卡片和下方工具栏之间留出整只进气口。矮屏改从更正侧面看。
    const thin=sm(340,270,this.h);
    const mid=this.h*(.436-.019*thin),half=this.h*(.342-.017*thin);
    return this.fit({l:this.w*.10,r:this.w*.90,t:mid-half,b:mid+half},
      V(-.76,.11,.50),5.40,2.82,V(-.833+.124*thin,.069,1));
  },
  go(sec){this.from=this.now_;this.ct=0;this.cd=sec;},
  camera(dt){
    const c=this.cam,T=this.shot(),a=this.ct<1&&this.from||T;
    this.ct=Math.min(1,this.ct+dt/this.cd);
    const k=sm(0,1,this.ct),s=this.now_={at:a.at.clone().lerp(T.at,k),n:a.n.clone().lerp(T.n,k)};
    for(const q of ['d','x','y'])s[q]=lerp(a[q],T[q],k);
    // 失衡抖动只传到远景，咬住后手上这处始终静止。
    if(!this.cur&&!this.scanning&&!this.leave&&!this.over){
      const a=(this.sim.rattle+this.sim.surge*.57)*Math.sin(this.turn*TAU);
      s.at.y+=a*.025;s.at.z+=.013*a*Math.cos(this.turn*TAU);
    }
    this.dist=s.d;this.near=lerp(this.near||0,this.cur?1:0,1-Math.exp(-dt*11));
    if(Math.abs(this.near-Number(!!this.cur))<.002)this.near=Number(!!this.cur);
    c.aspect=this.w/this.h;c.position.copy(s.at).addScaledVector(s.n.clone().normalize(),s.d);
    c.lookAt(s.at);
    // 机身先歪，风才到。绕着看的那一点转，手上这处不会跑开。
    c.rotateZ(this.over?0:this.rule.roll()*(this.cur||this.scanning?.4:1));c.setViewOffset(this.w,this.h,this.w/2-s.x,this.h/2-s.y,this.w,this.h);c.updateMatrixWorld();
  },

  reset(hard=false){
    this.free();this.hud.cancel();this.faults.forEach(f=>f.gone&&f.gone());
    this.hard=!!hard;
    const sim=new Sim(hard),ep=episode('fan'),what=plan(ep);
    this.bark=null;this.ep=ep;this.count=what.count;this.rule=sim.rule=new what.Rule(this,sim);this.body.guest.reset();cue.reset();
    this.body.reset();this.fx.a.length=0;this.fog.clear();A.quiet();shots.start(PORT,2);
    Object.assign(this,{hard:!!hard,paused:false,sim,faults:[],cur:null,found:false,got:null,order:0,
      near:0,spin:0,kick:0,ang:null,leave:0,fl:1,bk:null,warn:false,swing:0,miss:0,combo:0,maxC:0,score:0,tally:[0,0,0,0,0],
      end:0,time:0,slot:2,finishTime:0,res:null,wait:null,run:mission(ep),used:0,lastFix:-100,linkCount:0,qs:[],mistT:0,fire:false,portT:0});
  },
  start(hard){
    this.reset(hard);this.hud.P.flip=plan(this.ep).flip||['加速','减速'];
    this.hud.start(hard);this.hud.palText();this.state='play';this.go(1.2);
    const say=plan(this.ep).call,key='call'+this.ep;
    if(say&&!this.ui.told[key])this.hud.call(say,()=>this.ui.tell(key));
  },
  menu(){this.reset();this.hud.stop();this.state='menu';this.go(.84);},
  add(f){
    this.faults.push(f);if(f.born)f.born();
    if(f.x&&this.tool===XR)this.go(.4);
    A.radio();return f;
  },
  yell(text,mood='calm',whileTrue=null){
    if(this.hud.les || this.hud.calling)return;
    this.hud.say(text,mood,'partner');
    this.bark=whileTrue?{text,whileTrue}:null;
  },
  say(text,mood){if(!this.hud.les&&!this.hud.calling)this.hud.say(text,mood);},
  win(){
    this.finish('win');const s=this.sim;
    const grade=[0,.35,.65,.88,1],weight=this.qs.reduce((a,p)=>a+p[1],0)||1;
    const q=this.qs.reduce((a,[k,w])=>a+grade[k]*w,0)/weight;
    const v=q*.58+clamp(s.low/(START*(this.hard?.22:.58)))*.22+.12*clamp(1-s.surges/2)+.08*clamp(1-this.miss/4);
    const cuts=[.92,.80,.64];
    const mastery=this.rule.mastery;
    const top=v>=cuts[0] && !mastery?.tip;
    const note=this.rule.grading?.({q,top}) ?? (v>=cuts[0]&&mastery?.tip
      ? '\n'+mastery.tip
      : why(this.qs,v,.58,cuts,`离失速只差 ${Math.ceil(s.low)} 节`,
        s.surges?'红线前减速':this.rule.tip||(this.miss?'等黄叶过圈':'提早加速')));
    A.win();this.score+=Math.round(s.v)*14;
    this.res={rank:top?'S':v>=cuts[1]?'A':v>=cuts[2]?'B':'C',text:mastery?.label,score:this.score,low:s.low,surges:s.surges,
      lead:s.v,offTime:s.offTime,time:this.time,maxC:this.maxC,tally:this.tally,links:this.linkCount,miss:this.miss,note};
  },
  finish(how){
    this.coasting=this.sim.ease;this.free();this.cur=null;this.body.bug.visible=false;this.go(.82);
    this.state=how;this.end=how==='win'?2.53:1.92;this.finishTime=0;A.quiet();this.hud.over();this.fog.clear();
  },
  press(f,x,y){
    if(f.done||!fits(f))return false;
    this.vp={x,y};
    if(f.s.m==='tap'&&this.rule.deny(f))return false;
    if(f.down(x,y)===false||f.done)return false;
    this.held=f;return true;
  },
  drag(f,x,y){
    this.vp={x,y};if(this.held!==f||f.done)return;
    if(f.hd&&this.rule.deny(f)){f.up();this.drop(.35);return;}
    f.move(x,y);
  },
  lift(f){const on=this.held===f;this.held=this.weld=null;this.spray=0;if(on&&f.up&&!f.done)f.up();},
  drop(sec){this.held=this.weld=null;this.spray=0;grip.broke(sec);},
  free(){grip.free();this.held=this.weld=null;this.spray=0;},
  pick(){
    A.sel();
    if(this.scan){
      if(this.tool===XR){
        this.cur=null;
        if(!this.hard)this.say(this.scan.final?'沿风扇下半圈扫，找黑盒。':'扫底下一排，找不转的叶轮。');
      }
      this.go(.39);
    }
  },
  rate(q,at,{w}){
    this.qs.push([q,w]);this.tally[q]++;this.combo=q>=3?this.combo+1:0;this.maxC=Math.max(this.maxC,this.combo);
    const quick=this.time-this.lastFix<6.8&&q>=3&&this.lastTool!==this.tool;
    this.lastFix=this.time;this.lastTool=this.tool;
    if(quick){this.linkCount++;this.sim.boost+=.78;}
    this.score+=Math.round([0,40,120,240,400][q]*(1+this.combo*.1)*w)+(quick?125:0);
    this.sim.repair(q,this.cur?.cooling||0);A.rate(q,this.combo);this.score += this.hud.pop(()=>this.scr(at),q,this.combo);
  },
  note(text,at,q=1){this.hud.note(()=>this.scr(at),text,q);},
  knock(f){
    this.kick=this.swing=1;this.spin+=1.4;
    this.hud.buzz([12,18,26]);this.fx.spark(f.hole(),7,1.82);
  },
  slip(){A.slip();this.hud.buzz(14);},
  load(f){return f.load*(1-.60*(f.st+f.p)/f.steps.length)*(f.fire&&f.t>10?1.64:1);},
  gain(f){return f.blind?10:this.load(f)/f.fix+(f.fire&&this.sim.heat>.63?.47:0)+(f.hot>0&&f.hot<2.3?.8:0)+this.rule.gain(f);},
  first(){
    if(this.cur&&!this.cur.done)return this.cur;
    // 正在扫探针就让它保持主目标。其余时候只从能看见、够得着的工位中选。
    if(this.scanning)return this.scan;
    let first=null,best=-Infinity;
    for(const f of this.faults){
      if(f.done||f.dead||f.blind||this.fog.of(f)>=.6)continue;
      const load=this.gain(f);
      if(load>best){first=f;best=load;}
    }
    return first;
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
    const s=this.sim;
    this.kick=Math.max(0,this.kick-dt*6.2);
    const a=grip.t&&grip.mode==='turn'?grip.ang:null;
    if(a!=null&&this.ang!=null){let d=a-this.ang;this.spin+=d-TAU*Math.round(d/TAU);}
    this.ang=a;
    if(this.fl<1&&grip.t&&(this.fl=Math.min(1,this.fl+dt/.17))>=1){A.bite();this.hud.buzz(18);}
    if(this.bk&&(this.bk.t+=dt)>.42)this.bk=null;
    const f=this.cur;
    if(f&&f.done&&!this.leave){this.free();this.leave=f.aid?.17:.34;if(f.aid)shots.again();}
    if(f&&!f.done&&grip.t&&!fits(f))this.free();
    // 要敲的活：扳手换对、镜头到位就算开始，不用先点一下圈。冻着又收着油时先不咬，手留给换挡。
    if(f&&!grip.t&&!this.leave&&!f.done&&!f.blind&&this.tool===IW&&f.s.m==='tap'&&fits(f)&&this.host.ready()&&!this.airy&&!(s.ease&&this.rule.block(f)))this.hud.hit(f);
    if(this.leave&&(this.leave-=dt)<=0){
      this.leave=0;this.cur=null;this.go(.43);
    }
  },
  loops(){
    const s=this.sim;
    A.motor(s);
    A.loop('leak',this.faults.some(f=>f.id==='lock'||f.wet)?.43:0,2750);
    A.loop('fire',this.faults.some(f=>f.fire&&!f.done)?.55:0);
    A.loop('spray',this.spray===LN?1:0);A.loop('weld',this.weld||this.spray===TO?1:0);
  },
  mist(dt,ds){
    const s=this.sim,F=this.fog;
    const exposed=this.faults.filter(f=>!f.blind&&!f.done);
    if(!this.rule?.dry&&(s.surge>1||exposed.some(f=>f.wet&&f.st===0&&f.t<2.4)))this.mistT=1.51;
    if(this.rule?.dry){
      this.mistT=0;
      if(this.foggy){F.clear();this.foggy=false;}
      return;
    }
    if(this.mistT>0)this.foggy=true;
    this.mistT=Math.max(0,this.mistT-ds);
    F.step(ds,this.mistT>0,exposed);F.pull(dt,!this.scanning);
    if(this.held&&this.tool===PU){const a=this.scr(this.held.a());F.wipe(a.x,a.y,dt);}
    if(!this.rule?.dry&&!this.cur&&!this.scan&&!this.ui.told.fog&&this.hud.sayT<=0&&F.thick(this.first())){
      this.ui.tell('fog');this.say('油雾挡住了，用气压枪往右下拉。','alert');
    }
  },
  step(dt){
    const s=this.sim,m=this.turn,sl=this.state==='lost'?.05:1;
    this.now+=dt;this.swing=Math.max(0,this.swing-dt*6);this.fire=lit();
    this.turn+=dt*this.pace()*sl;this.coreTurn+=dt*s.core*sl;
    this.portT=Math.max(0,this.portT-dt);
    if(this.over)this.finishTime+=dt;
    this.camera(dt);
    if(this.over){
      if(this.end>0&&(this.end-=dt)<=0){this.ui.result();}
      return;
    }
    if(this.hud.calling||this.hud.frozen)return;
    if(this.hud.les){
      this.rule.teach(dt);s.spool(dt);this.rule.spool?.(dt);A.motor(s);
      return;
    }
    this.hud.step(dt);this.bitten(dt);
    const ds=shots.still>0?0:dt;this.time+=dt;
    while(!this.wait||this.wait(this.rule?.still?dt:ds)){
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
    const before=s.surges;
    let drag=0,fire=0,late=0,work=this.qs.length;
    for(const t of this.faults){
      if(t.done)continue;
      // 拖着不修会越坏越快，不会一直僵着。
      late+=Math.max(0,t.t-(t.blind?40:26))*.07;
      drag+=this.load(t);fire+=(t.fire||0)*(1-t.p*.62);
      work+=(t.st+t.p)/t.steps.length;
    }
    this.rule.overdue=Math.min(4,late);
    if(ds>0){this.rule.step(ds);s.step(ds,drag,fire,Math.min(.93,.93*work/this.count));}
    else this.rule.still?.(dt);
    shots.step(dt);
    // 镜头转到进气口时改用左侧的副注油口，续命针也必须点真实可见的工位。
    if(shots.aid&&shots.aid!==this.cur){
      shots.aid.axial=s.index;shots.aid.pos.set(...(s.index?L.inlet:L.port));
    }
    this.mist(dt,ds);
    // 低压盘的第 0 片每次经过当前检修口，只响一次。
    const offset=s.index?phase(this.slot):.25;
    if(Math.floor(m+offset)!==Math.floor(this.turn+offset)&&s.rattle>.1)A.rub(s.rattle);
    if(s.surges!==before){
      A.burst();this.combo=0;this.hud.buzz([42,36,50]);
      this.yell(this.rule.recovering?'又熄火了！咱们得再点一次。':this.rule.burst||'引擎烫得受不住了！','panic');
    }else if(s.heat>=RED&&!this.warn&&!s.ease&&!s.breakout&&this.rule.want){
      A.low();this.warn=true;
      if(!this.rule.lure&&!this.rule.crust&&!this.rule.dash&&!this.rule.dry&&!this.rule.net&&!this.hud.les&&this.hud.sayT<=0)
        this.yell('越来越烫了，得减速！','alert',()=>!s.ease&&this.rule.want&&!this.rule.lure&&!this.rule.dash);
    }
    // 喊话跟着状态走：不用减了，或者已经减了，这句马上收回
    if(this.bark&&(!this.hud.pals||this.hud.e.say.textContent!==this.bark.text||this.hud.sayT<=0))this.bark=null;
    if(this.bark&&!this.bark.whileTrue()){this.hud.sayT=0;this.bark=null;}
    if(s.heat<RED-.08)this.warn=false;

    if(s.v<=0){this.finish('lost');A.fail();return;}
    this.loops();
  },
  host:{
    live:()=>!G.over&&!G.paused&&!G.hud.calling,
    ready:()=>G.ct>=.68&&!G.leave&&!G.hud.calling,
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
    home(){if(G.cur&&!G.leave){G.free();G.cur=null;G.go(.39);}},
    see(f){
      if(f.blind){G.hud.flash(XR,'ask');if(G.tool===XR)G.pick();}
      else if (G.hud.canInspect(f)) G.aim(f);
    },
    dial(){G.host.home();},
    at(x,y){
      if(G.scanning)return true;
      if(G.airy){const f=G.find(x,y);if(f){G.hud.hit(f);return true;}}
      return false;
    },
    act(on){G.sim.handle(on);if(!G.over){G.rule?.shift?.(on);A.throttle(on);}},
    picked:()=>G.pick(),repick:k=>{if(k===XR)G.pick();},
    hold(on){G.paused=on;if(on)A.quiet();},
    sound:m=>A.setMute(m),voice:(s,m,w)=>A.voice(s,m,w),
    again:()=>G.start(G.hard),quit:()=>G.ui.quit(),
  },
};
wire(G,A,{grip,size,flat,pump:PUMP,seams:()=>G.body.seams,knock:f=>G.knock(f),quick:()=>G.rule.quick(grip.t),
  shot(){G.portT=5;G.hud.buzz(30);},
  stepped(f){G.spray=0;if(f.want&&!G.ui.told.fresh){G.ui.tell('fresh');G.say('选抓钳，点右边的新件。');}},
});
