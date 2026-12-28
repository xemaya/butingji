import {Freight} from './freight.js';
import {scope} from '../inspection.js';
import { THREE, V, TAU, clamp, lerp, sm } from '../kit.js';
import { wire, begin, fits, far, shots, offer, takePart, givePart, lit } from '../chain.js';
import { TO, LN, XR, PU } from './tools.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { Sim } from './sim.js';
import { mission, plan } from './mission.js';
import { episode } from '../episode.js';
import { scene } from './scene.js';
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
  get port(){return !this.cur&&!this.scan&&!this.leave&&!this.rule?.gone&&!this.rule?.dash&&!this.rule?.hold&&!this.scene;},
  get air(){return false;},
  get airy(){return false;},
  get scene(){return scene.on;},
  get sceneT(){return scene.t;},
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
    if(this.state==='win'&&this.rule?.winShot)return this.rule.winShot(this);
    if(this.cur)return close(this.cur);
    const inside=this.rule?.viewShot?.(this);if(inside)return inside;
    const lens=scope(this,this.inspection);
    if(lens)return lens;
    const watch=!this.over&&!this.scanning&&this.rule?.watch?.(this);if(watch)return watch;
    if(this.scanning){
      const local=this.scan?.camera?.(this);if(local)return local;
      const top=this.hud.box.solid[1].b+3,bot=this.hud.box.solid[3].t-8;
      // 矮屏的探针给下方工具栏和右上小图各留一条通路。
      const mid=this.w*.5+(this.h<315?28:0);
      return this.fit({l:mid-this.w*.33,r:mid+this.w*.33,t:top,b:bot-4},V(L.slotX,0,.768),2.18,1.88,V(-1,.013,.017));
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
    this.free();this.hud.cancel();scene.stop();this.faults.forEach(f=>{if(!f.done)f.gone?.();});
    this.hard=!!hard;
    if(this.works){
      this.works.removeFromParent();
      this.works.traverse(o=>{
        o.geometry?.dispose();for(const m of [].concat(o.material||[]))if(!m.userData.keep)m.dispose();
      });
    }
    this.cleanup=[];
    this.works=new THREE.Group();this.body.root.parent.add(this.works);
    this.inspection={G:this,root:this.works};
    const sim=new Sim(hard),ep=episode('fan'),what=plan(ep);
    this.freight=[1,3,4].includes(ep)?new Freight(this):null;
    this.bark=null;this.ep=ep;this.rule=sim.rule=new what.Rule(this,sim);this.body.guest.reset();
    this.body.reset();this.fx.a.length=0;this.fog.clear();A.quiet();shots.start(PORT,2);
    Object.assign(this,{hard:!!hard,paused:false,sim,faults:[],cur:null,found:false,got:null,order:0,
      near:0,spin:0,kick:0,ang:null,leave:0,fl:1,bk:null,warn:false,swing:0,miss:0,combo:0,maxC:0,score:0,tally:[0,0,0,0,0],
      end:0,time:0,slot:2,finishTime:0,res:null,wait:null,set:false,run:mission(ep),focus:null,track:[],trackT:0,used:0,lastFix:-100,linkCount:0,qs:[],mistT:0,fire:false,portT:0});
  },
  start(hard){
    this.reset(hard);this.hud.P.flip=['加速','减速'];
    this.hud.start(hard);this.hud.palText();this.state='play';this.go(1.2);
    // 看过一次的话不再重放，征兆照样演
    const key='whiteout'+this.ep,again=!!this.ui.told[key];
    scene.open(plan(this.ep),again);this.ui.told[key]=1;
  },
  menu(){this.reset();this.hud.stop();this.state='menu';this.go(.84);},
  later(t,fn){this.cleanup.push({t,fn});},
  add(f){
    f.load??=.9;
    this.faults.push(f);if(f.born)f.born();
    if(f.x&&this.tool===XR)this.go(.4);
    if(!this.scene)A.radio();return f;
  },
  yell(text,mood='calm',whileTrue=null){
    if(this.hud.les || this.hud.calling)return;
    this.hud.say(text,mood,'partner');
    this.bark=whileTrue?{text,whileTrue}:null;
  },
  say(text,mood){if(!this.hud.les&&!this.hud.calling)this.hud.say(text,mood);},
  win(){
    if(this.over)return;
    this.finish('win');const s=this.sim;
    const grade=[0,.35,.65,.88,1],weight=this.qs.reduce((a,p)=>a+p[1],0)||1;
    const q=this.qs.reduce((a,[k,w])=>a+grade[k]*w,0)/weight;
    // 只看三件事：最低掉到多高、修得准不准、过热断火几次。早几秒晚几秒不算分。
    const high=clamp(s.low/(this.hard?26:[42,42,24,42][this.ep-1]));
    const v=high*.45+q*.40+.15*clamp(1-s.surges/2)-Math.min(.12,.06*(this.rule.errs||0));
    const cuts=[.76,.76,.56],[did,hint]=this.rule.deed(s),top=v>=cuts[0]&&did;
    A.win();this.score+=Math.round(s.low*22+q*900);
    this.res={rank:top?'S':v>=cuts[1]?'A':v>=cuts[2]?'B':'C',score:this.score,low:s.low,surges:s.surges,q,
      offTime:s.offTime,time:this.time,maxC:this.maxC,tally:this.tally,links:this.linkCount,miss:this.miss,note:!top&&v>=cuts[1]?'\n'+hint:this.rule.grading({q,top})};
    scene.close(plan(this.ep));
    if(this.ep===3)for(let i=0;i<34;i++)A.nz(.05,1500+Math.random()*900,1.4,.10,900,'bandpass',A.T(1.1+Math.random()*2.2));
  },
  finish(how){
    this.free();this.cur=null;this.body.bug.visible=false;this.go(.82);
    this.state=how;this.end=how==='win'?(this.ep===4?8:5.8):3.4;this.finishTime=0;A.quiet();this.hud.over();this.fog.clear();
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
      if(this.tool===XR)this.cur=null;
      this.go(.39);
    }
  },
  rate(q,at,{w}){
    this.qs.push([q,w]);this.tally[q]++;this.combo=q>=3?this.combo+1:0;this.maxC=Math.max(this.maxC,this.combo);
    const quick=this.time-this.lastFix<6.8&&q>=3&&this.lastTool!==this.tool;
    this.lastFix=this.time;this.lastTool=this.tool;
    if(quick)this.linkCount++;
    this.score+=Math.round([0,40,120,240,400][q]*(1+this.combo*.1)*w)+(quick?125:0);
    this.sim.repair(q);A.rate(q,this.combo);this.score += this.hud.pop(()=>this.scr(at),q,this.combo);
  },
  note(text,at,q=1){this.hud.note(()=>this.scr(at),text,q);},
  knock(f){
    this.kick=this.swing=1;this.spin+=1.4;
    this.hud.buzz([12,18,26]);this.fx.spark(f.hole(),7,1.82);
  },
  slip(){A.slip();this.hud.buzz(14);},
  gain(f){return f.blind?10:f.load*(1-.6*(f.st+f.p)/f.steps.length)/f.fix+(f.hot>0&&f.hot<2.6?.8:0)+this.rule.gain(f);},
  // 标红的牌子、亮的工具、画的圈都认这一处。选定了就不换，除非它修好、现在动不了，或者玩家去碰了别的。
  first(){
    if(this.cur&&!this.cur.done)return this.cur;
    if(this.scanning)return this.scan;
    const L=this.faults.filter(f=>!f.done&&!f.dead&&!f.blind&&!this.rule.dim(f));
    if(this.focus&&L.includes(this.focus))return this.focus;
    this.focus=null;
    if(this.rule.labels())return null; // 两处都能先修：都亮圈，不替玩家挑
    let first=null,best=-Infinity;
    for(const f of L){const v=this.gain(f);if(v>best){first=f;best=v;}}
    return this.focus=first;
  },
  aim(f){
    if(this.cur===f||!f.hole)return; // “先修哪一处？”那块牌只是问话，点它不推近
    this.free();this.cur=f;if(!f.aid&&!f.rest)this.focus=f;this.go(.31);
  },
  find(x,y){
    if(this.rule?.busyHands)return null;
    let b=null,m=Infinity;
    const group=[...this.faults];if(shots.open(this.tool)&&this.port)group.push(shots.aid);
    if(this.tool===LN&&this.rule.rest)group.push(this.rule.rest);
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
    }
  },
  loops(){
    const s=this.sim;
    A.motor(s);
    A.loop('leak',this.faults.some(f=>f.id==='lock'||f.wet)?.43:0,2750);
    A.loop('fire',this.faults.some(f=>f.fire&&!f.done)?.55:0);
    A.loop('spray',this.spray===LN?1:0);A.loop('weld',this.weld||this.spray===TO?1:0);
  },
  step(dt){
    const s=this.sim,r=this.rule,sl=this.state==='lost'?.05:1;
    this.now+=dt;this.swing=Math.max(0,this.swing-dt*6);this.fire=lit();
    this.turn+=dt*this.pace()*sl;this.coreTurn+=dt*s.core*sl;
    this.cleanup=this.cleanup.filter(c=>{c.t-=dt;if(c.t>0)return true;c.fn();return false;});
    this.portT=Math.max(0,this.portT-dt);
    if(this.over)this.finishTime+=dt;
    this.camera(dt);
    if(this.over){
      if(this.state!=='menu'){scene.step(dt);scene.draw();}
      if(this.end>0&&(this.end-=dt)<=0){scene.stop();this.ui.result();}
      return;
    }
    if(this.hud.calling)return;
    // 开场：高度、温度、路程都不动，演完再交给玩家
    if(scene.on){
      if(!this.set){this.set=true;this.run.next();}
      const on=scene.step(dt);r.scene?.(scene.t,dt);s.spool(dt);A.motor(s);
      for(const f of this.faults)f.tint?.();
      return;
    }
    this.hud.step(dt);this.bitten(dt);this.time+=dt;
    if(r.hold){r.trophy-=dt;s.spool(dt);this.loops();return;}
    const still=shots.still>0;
    while(!this.wait||this.wait(dt)){
      const q=this.run.next();
      if(this.over)return;
      if(q.done){
        // 最终落点也可能触发判负。先让下面的失败流程完整跑完，再收掉这一局。
        if(r.down)break;
        return;
      }
      if(typeof q.value==='number'){let t=q.value;this.wait=d=>(t-=d)<=0;}
      else this.wait=q.value;
    }
    for(const f of this.faults)f.upd(shots.lag(f,dt));
    const f=this.held;
    if(f&&!f.done&&grip.touch)f.hold(dt,this.vp.x,this.vp.y,dt);
    if(!this.held)this.spray=0;
    this.faults=this.faults.filter(f=>!f.dead);
    const before=s.surges;
    r.step(dt);if(this.over)return;
    if(!r.cinematic)s.step(dt,still);shots.step(dt);
    if((this.trackT-=dt)<=0){this.trackT=.2;this.track.push([s.elapsed,s.v]);}
    if(shots.aid&&shots.aid!==this.cur){shots.aid.axial=s.index;shots.aid.pos.set(...(s.index?L.inlet:L.port));}
    s.rattle=clamp(s.over*.45+(s.surge>0?.6:0));
    if(s.thump){
      A.tn(62,.20,.62,'sine',38);A.nz(.12,190,1.2,.5,90,'lowpass');r.shake=Math.max(r.shake,.5);this.hud.buzz([30,30,30]);
      if(!this.warn){this.warn=true;this.yell('发动机在咚咚响，太烫了。','alert',()=>s.over>0);}
    }
    if(s.surges!==before){
      A.burst();A.thunder();this.combo=0;this.hud.buzz([42,36,50]);
      const p=V(-4.6,.1,.6);this.fx.pop(p,4,[7,2.8,.7]);this.fx.fire(p,18,2.6);
      this.yell('呛火了！推力断了！','panic',()=>s.surge>0);
    }
    if(s.heat<s.line-.06)this.warn=false;
    // 喊话跟着状态走：说的事过去了，这句马上收回
    if(this.bark&&(!this.hud.pals||this.hud.e.say.textContent!==this.bark.text||this.hud.sayT<=0))this.bark=null;
    if(this.bark&&!this.bark.whileTrue()){this.hud.sayT=0;this.bark=null;}
    if((this.rule.down||s.v<=0)){this.track.push([s.elapsed,0]);this.finish('lost');scene.replay(this.track,s.log);A.fail();return;}
    this.loops();
  },
  host:{
    live:()=>!G.over&&!G.paused&&!G.hud.calling&&!G.scene,
    ready:()=>!G.rule?.busyHands&&G.ct>=.68&&!G.leave&&!G.hud.calling&&!G.scene&&!G.rule?.hold,
    need:f=>f.need(),near:f=>G.cur===f,close:f=>G.aim(f),
    find:(x,y)=>G.find(x,y),
    bite(f){
      G.aim(f);
      if(f.want&&f.want!==G.got){G.got=null;return;}
      f.bt=G.now;begin(f);G.fl=0;
    },
    wrong(f,k){
      if(k<0)return;
      G.bk={f,t:0};A.wrong();G.combo=0;G.miss++;
    },
    take:takePart,give:givePart,
    loose(stay){G.free();if(!stay)G.host.home();},
    home(){if(G.cur&&!G.leave){G.free();G.cur=null;G.go(.39);}},
    see(f){
      if(G.rule?.busyHands)return;
      if(f.blind){G.hud.flash(XR,'ask');if(G.tool===XR)G.pick();}
      else if (G.hud.canInspect(f)) G.aim(f);
    },
    dial(){G.host.home();},
    at(x,y){
      if(G.scanning)return true;
      return false;
    },
    act(on){G.sim.handle(on);if(!G.over&&!G.scene)A.throttle(on);},
    picked:()=>G.pick(),repick:k=>{if(k===XR)G.pick();},
    hold(on){G.paused=on;if(on)A.quiet();},
    sound:m=>A.setMute(m),voice:(s,m,w)=>A.voice(s,m,w),
    again:()=>G.start(G.hard),quit:()=>G.ui.quit(),
  },
};
wire(G,A,{grip,size,flat,pump:PUMP,seams:()=>G.body.seams,knock:f=>G.knock(f),quick:()=>G.rule.quick(grip.t),
  shot(){G.portT=5;G.hud.buzz(30);},
  stepped(){G.spray=0;},
});
