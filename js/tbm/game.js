import { V, TAU, clamp, lerp, sm } from '../kit.js';
import { why } from '../hud.js';
import { episode } from '../episode.js';
import { wire, begin, fits, far, shots, offer, takePart, givePart, lit } from '../chain.js';
import { TO, LN, XR, PU } from './tools.js';
import { S as A } from './audio.js';
import { L, rail } from './layout.js';
import { Sim } from './sim.js';
import { mission, intro } from './mission.js';
import { words } from './dial.js';
import { grip, size, close, flat, PUMP } from './bite.js';
const TN=Math.tan(18*Math.PI/180);
const PORT=V(...L.Aid);

export const G={
  state:'menu',view:'all',hard:false,ep:1,paused:false,sim:new Sim(),faults:[],now:0,turn:0,w:1,h:1,marks:{chart:null,words:[]},
  held:null,spray:0,weld:null,vp:{x:0,y:0},cur:null,fl:1,bk:null,ct:1,cd:1,
  // 给 ui.js 的三个可选钩子，没接也能玩。没有话说时是 undefined
  get progress(){
    // 左上只报整场进度，合力与守金格的局部进度留在小表里。
    const s=this.sim;
    if(s.hold)return s.hold.start+(s.limit-s.hold.start)*s.hold.held/s.hold.need;
    return s.progress;
  },
  get objective(){
    const s=this.sim,f=this.scan||this.cur||this.first();
    if(this.over)return;
    if(s.dash)return ['','穿过岩层','托住了','打开舱门','钻出隧道'][this.ep];
    if(s.legs){
      if(s.test)return '扶稳楼脚';
      if(this.hud.one)return '两边一起托';
      if(f?.locked)return f.side<0?'把重量移右':'把重量移左';
      return f?.side?f.side<0?'修左缸':'修右缸':f?.blind?'找放油阀':'托住楼脚';
    }
    if(this.hud.one?.text==='停刀')return '停刀听一听';
    if(s.doubt)return '看刀盘转速';
    if(s.light>0&&!s.park)return '点停推';
    if(s.light<0)return '加力推进';
    if(s.park)return this.scan?'探出空洞':s.swell?'排掉余浆':s.real>.82?'先降土压':'灌浆填洞';
    if(s.hush)return this.scan?'找敲门声':f?'给个回应':'听敲门声';
    if(s.lie)return s.noticed?'看地面':'检查土压';
    if(s.jam)return f?.blind?'查刀盘':'重启刀盘';
    if(s.hold)return '再稳'+Math.max(1,Math.ceil(s.hold.need-s.hold.held))+'秒';
    if(s.aim)return s.open?(f?.s?.m==='turn'?'拧开门栓':'拉开门栓'):s.real<s.aim[0]?'升到金格':'降到金格';
    return ['核对地层图','托住楼脚','救出工友','打通隧道'][this.ep-1];
  },
  get instruction(){
    const s=this.sim;
    if(s.hold)return s.want?s.vent?'点推进，往右调':'点排土，往左调':s.open?'稳在金格里':'往金格调';
    if(s.swell&&!s.vent)return '把指针降回绿格';
    if(s.doubt)return '空转才停，发沉别停';
    if(s.hush&&!s.rap)return '听，谁在敲？';
    if(s.test)return '把白块扶回中间';
    if(s.inspect)return '指针回到中间，打开检修窗';
  },
  // 真正的死因。ui.js 接上以后，输了就说这一句
  get why(){
    const s=this.sim;
    return {high:'土压太高，路面拱了',low:'土压太低，路面塌了',void:'前面是空的，没停推，塌了',rock:'硬土没加力推进，刀啃不动了',halt:'前面是实的，停推抱死了刀',
      liehigh:'信了假表，路面拱了',lielow:'信了假表，顶上塌了',jack:'坏油缸一直压着，楼塌了',tilt:'两边没扶稳，楼歪倒了',
      idle:'拖得太久，地面塌了',load:s.legs?'楼脚没修好，楼塌了':'坏处没修好，地面塌了'}[s.cause];
  },
  get advice(){
    const s=this.sim;
    if(this.over||this.hard)return;
    if(s.legs)return s.call>s.edge?s.vent?'压在左边':'压在右边':undefined;
    if(s.want!==true)return;
    if(s.hold||s.aim)return s.vent?'往右调':'往左调';
    return s.real>.5?'脚下冒泥':'头顶掉土';
  },
  get tool(){return this.hud.tool;},
  get scan(){return this.faults.find(f=>f.blind&&!f.done&&f.x);},
  get scanning(){return this.tool===XR&&this.scan&&!this.cur;},
  get over(){return this.state!=='play';},
  get offer(){return offer();},
  get port(){return !this.cur&&!this.scan&&!this.leave&&!this.hud.one&&this.faults.some(f=>!f.done);},
  get air(){return this.fog.air;},
  get airy(){return !this.scanning&&this.fog.ready();},
  get fz(){return this.hud.touch?1.3:1;},
  pace(){return this.sim.jam||this.sim.hush?.915:clamp(this.sim.rpm,.82,1.23);},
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
    if(this.state==='menu'){
      const title=location.hash.startsWith('#title'),x=title?.5:.66;
      return {at:V(-.58,-.13,.19),n:V(1.08+.038*Math.sin(this.now*.3),.18,1),
        d:Math.max(11.87,17.4*this.h/this.w),x:this.w*x,y:this.h*.478};
    }
    if(this.state==='win'&&this.ep===2)return {at:V(-1.3,1.7,.13),n:V(.35,.10,1),d:Math.max(15.5,24*this.h/this.w),x:this.w*.5,y:this.h*.5};
    if(this.state==='win'||this.sim.progress>=1){
      return {at:V(2.33,.13,0),n:V(1.03,.15,1),d:Math.max(9.21,15.5*this.h/this.w),x:this.w*.47,y:this.h*.46};
    }
    if(this.cur)return close(this.cur);
    if(this.ep===4&&(this.sim.hold||this.sim.dash)){
      return {at:V(1.04,.04,.12),n:V(1,.15,1),d:Math.max(12.32,18.5*this.h/this.w),x:this.w*.453,y:this.h*.443};
    }
    if(this.scanning){
      const top=this.hud.box.solid[1].b+4,bot=this.hud.box.solid[3].t-9;
      const core=this.scan.low,h=(bot-top)*.45;
      const at=V(...rail(core,1.5));
      const shot=this.fit({l:this.w*.185,r:this.w*.815,t:top,b:top+h*1.52},
        at,core?1.68:2.37,core?.51:.604,V(0,.032,1));
      // 连镜框一起给左上方读数和右侧递件留空，扫到最外一只轮时仍能看见停留刻线。
      const side=Math.min(this.w*.31,this.hud.box.solid[6].r+24);
      const k=(this.w*.5-side)/(core?1.45:2.10);
      shot.d=Math.max(shot.d,this.h/(2*TN*k));
      return shot;
    }
    const d=Math.max(12.15,19.1*this.h/this.w);
    if(this.ep===2)return {at:V(-1.0,1.12,.13),n:V(.5,.13,1),d:d*1.14,x:this.w*.5,y:this.h*.447};
    if(this.ep===3)return {at:V(.72,-.05,.13),n:V(.66,.13,1),d:d*1.02,x:this.w*.5,y:this.h*.447};
    return {at:V(-.67,-.09,.13),n:V(.855,.148,1),d,x:this.w*.5,y:this.h*.447};
  },
  go(sec){this.from=this.now_;this.ct=0;this.cd=sec;},
  camera(dt){
    const c=this.cam,T=this.shot(),a=this.ct<1&&this.from||T;
    this.ct=Math.min(1,this.ct+dt/this.cd);
    const k=sm(0,1,this.ct),s=this.now_={at:a.at.clone().lerp(T.at,k),n:a.n.clone().lerp(T.n,k)};
    for(const q of ['d','x','y'])s[q]=lerp(a[q],T[q],k);
    // 土压偏高时地面顶着机器抖。照距离算，远近看着一样大
    const quake=this.over||this.paused?0:Math.max(0,this.body.sign||0)*s.d*.0016;
    if(quake)s.at.y+=quake*Math.sin(this.now*43);
    this.dist=s.d;this.near=lerp(this.near||0,this.cur?1:0,1-Math.exp(-dt*11));
    c.aspect=this.w/this.h;c.position.copy(s.at).addScaledVector(s.n.clone().normalize(),s.d);
    c.lookAt(s.at);c.setViewOffset(this.w,this.h,this.w/2-s.x,this.h/2-s.y,this.w,this.h);c.updateMatrixWorld();
  },

  reset(hard=false){
    this.ep=clamp(episode('tbm')|0||1,1,4);
    this.free();this.hud.cancel();this.hud.once();this.hud.e.pal.classList.remove('ask','listen');words(this.hud,this.ep);this.faults.forEach(f=>f.gone&&f.gone());
    this.body.reset(this.ep);this.fx.a.length=0;this.fog.clear();A.quiet();shots.start(PORT,2,{steps:[{k:PU,m:'pump',dir:-1,oil:'new',h:'向左上推，地面稳 5 秒'}]});
    Object.assign(this,{hard:!!hard,paused:false,sim:new Sim(hard,this.ep),faults:[],cur:null,reveal:null,found:false,got:null,
      spin:0,kick:0,ang:null,leave:0,fl:1,bk:null,warn:false,miss:0,combo:0,maxC:0,fouls:0,mark:0,nag:0,cue:null,score:0,tally:[0,0,0,0,0],
      end:0,time:0,res:null,wait:null,run:mission(this.ep),map:null,used:0,lastFix:-100,linkCount:0,qs:[],dust:0,fire:false});
  },
  start(hard){
    this.reset(hard);this.hud.start(hard);this.state='play';this.go(1.2);
    const key='call'+this.ep;
    if(!this.ui.told[key])this.hud.call(intro(this.ep),()=>this.ui.tell(key));
  },
  menu(){this.reset();this.hud.stop();this.state='menu';this.go(.84);},
  add(f){
    this.faults.push(f);if(f.born)f.born();
    if(f.x&&this.tool===XR)this.go(.4);
    A.radio();return f;
  },
  yell(text,mood='calm'){this.cue={text,t:0,limit:this.sim.limit};this.hud.say(text,mood,'partner');},
  // 喊的事已经做到了，或者已经进了下一段，旧话就收掉，免得和小表、目标打架
  hush(dt){
    const c=this.cue,s=this.sim,x=c?.text;if(!c)return;
    if((c.t+=dt)>3.7){this.cue=null;return;}
    const old=c.t>1&&c.limit!==s.limit||
      /停推/.test(x)&&(s.park||s.light<=0)||/停刀/.test(x)&&s.hush||/加力/.test(x)&&s.light>=0||
      /空转才停/.test(x)&&!s.doubt||
      /点排土/.test(x)&&(s.vent||!s.want)||/点推进/.test(x)&&(!s.vent||!s.want)||
      /移左/.test(x)&&s.w<-.6||/找洞|拿探针|用探针/.test(x)&&!this.scan&&c.t>.4||
      /土压一高/.test(x)&&s.real<.6&&c.t>.4||/土压低了/.test(x)&&s.real>.4&&c.t>.4;
    if(!old)return;
    this.cue=null;if(this.hud.pals&&this.hud.e.say.textContent===x)this.hud.sayT=0;
  },
  say(text,mood){if(!this.hud.les&&!this.hud.calling)this.hud.say(text,mood);},
  win(){
    this.finish('win');const s=this.sim;
    const grade=[0,.35,.65,.88,1],weight=this.qs.reduce((a,p)=>a+p[1],0)||1;
    const q=this.qs.reduce((a,[k,w])=>a+grade[k]*w,0)/weight;
    const clean=clamp(s.center/(s.elapsed||1));
    const v=q*.57+clamp(s.low/(this.hard?26:64))*.2+clean*.16+.07*clamp(1-s.shocks/2)-Math.min(.3,.055*this.fouls);
    const cuts=[.92,.8,.64];
    const note=why(this.qs,v,.57,cuts,`地面稳定度最低 ${Math.round(s.low)}%`,s.shocks?'地面摇晃时快些调压':this.fouls&&s.ep===3?'等门栓松了再动手':'让指针多留在安全区');
    A.win();this.score+=Math.round(s.support)*14+s.good*60;
    this.res={rank:v>=cuts[0]?'S':v>=cuts[1]?'A':v>=cuts[2]?'B':'C',score:this.score,low:s.low,
      support:s.support,center:clean,vent:s.ventTime,time:this.time,maxC:this.maxC,tally:this.tally,links:this.linkCount,miss:this.miss,note};
  },
  finish(how){
    this.free();this.cur=null;this.sim.lie=null;this.sim.ended=true;this.go(1);
    this.state=how;this.end=how==='win'?1.3:1.9;A.quiet();this.hud.over();this.fog.clear();
  },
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
    if(quick){this.linkCount++;this.sim.boost=Math.max(2.25,this.sim.boost);}
    this.score+=Math.round([0,40,120,240,400][q]*(1+this.combo*.1)*w)+(quick?125:0);
    this.sim.repair(q,this.cur?.bias||0);
    if(this.cur?.inside!=='knock'){
      A.rate(q,this.combo);this.score+=this.hud.pop(()=>this.scr(at),q,this.combo);
    }
  },
  // 无视这一场的规则，记一笔，结算时扣分
  foul(){this.fouls++;},
  note(text,at,q=1){this.hud.note(()=>this.scr(at),text,q);},
  knock(f){
    this.kick=1;this.spin+=1.4;
    this.hud.buzz([12,18,26]);this.fx.spark(f.hole(),7,1.82);
  },
  load(f){return f.load*(1-.49*(f.st+f.p)/f.steps.length);},
  gain(f){
    // 表在骗人时，故障牌的先后也不许透出真土压
    const high=this.sim.lie?0:this.sim.real-.50;
    // 扛着重量的那处修不动，往后排
    if(f.locked)return .01;
    return f.blind?10:this.load(f)/f.fix+clamp((f.bias||0)*high*34,-.2,.2);
  },
  first(){
    if(this.cur&&!this.cur.done)return this.cur;
    return this.faults.reduce((a,f)=>!f.blind&&!f.done&&(!a||this.gain(f)>this.gain(a))?f:a,null);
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
    }
  },
  loops(){
    const s=this.sim;
    A.loop('wind',.061+s.rpm*.11);A.loop('hum',.23+s.rpm*.29,61+s.rpm*51);
    A.loop('leak',this.body.sign>.2?.5:s.vent?.26:this.dust?.21:0,this.body.sign>.2?380:s.vent?570:910);
    A.loop('fire',s.breach?.22:0);
    A.loop('spray',this.spray===LN?1:0);A.loop('weld',this.weld||this.spray===TO?1:0);
  },
  // 征兆也听得见、摸得着：冒泥是闷闷的咕嘟和长震，掉土是碎石噼啪和两下短震
  omen(dt){
    const k=this.body.sign,n=Math.abs(k),L=this.sim.park?0:this.sim.light;
    // 空转是发飘的高音、轻快的碎震；咬硬土是磨牙的低音、火星和一下一下的重震
    if(L&&(this.grind=(this.grind||0)-dt)<=0){
      this.grind=L>0?.34:.52;A.bitten(L>0);this.hud.buzz(L>0?[8]:[70]);
      if(L<0)for(let i=0;i<3;i++){const a=Math.random()*TAU;this.fx.spark(V(3.6,1.5*Math.cos(a),1.5*Math.sin(a)*.6+.9),9,2.6);}
    }
    if(n<.3||this.sim.light>0){this.beat=0;return;}
    if((this.beat=(this.beat||0)-dt)>0)return;
    this.beat=1.05-.45*n;A.omen(k);this.hud.buzz(k>0?[60]:[10,36,10]);
  },
  mist(dt,ds){
    const s=this.sim,F=this.fog;
    const exposed=this.faults.filter(f=>!f.blind&&!f.done&&!f.x);
    if(s.burst>.56||s.real>.8&&exposed.some(f=>f.bias<0))this.dust=3.04;
    this.dust=Math.max(0,this.dust-ds*(s.vent?1.25:1));
    F.step(ds,this.dust>0,exposed);F.pull(dt,!this.scanning);
    if(this.held&&this.tool===PU){const a=this.scr(this.held.a());F.wipe(a.x,a.y,dt);}
    if(!grip.t&&exposed.length&&exposed.every(f=>F.of(f)>=.60))F.thick(this.first());
  },
  step(dt){
    const s=this.sim,m=this.turn;
    this.now+=dt;this.fire=lit();
    this.turn+=dt*this.pace()*(this.state==='lost'?.05:1);
    this.camera(dt);
    if(this.over){
      if(this.end>0&&(this.end-=dt)<=0)this.ui.result();
      return;
    }
    if(this.hud.calling||this.hud.frozen)return;
    if(this.hud.les&&s.legs){s.slide(dt);return;}
    if(this.hud.les){
      s.real=Math.max(.342,s.real-dt*.234);
      s.rpm+=(.45-s.rpm)*(1-Math.exp(-dt*2.1));A.loop('leak',.66);
      return;
    }
    this.hud.step(dt);this.bitten(dt);this.hush(dt);
    if(!s.hush&&Math.floor(m)!==Math.floor(this.turn))A.stone(Math.floor(this.turn),s);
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
    const before=s.shocks;
    let load=0,bias=0;
    for(const t of this.faults){
      if(t.done)continue;
      load+=this.load(t);bias+=(t.bias||0)*(1-t.p*.47);
    }
    if(s.legs){
      s.sick[0]=s.sick[1]=0;
      for(const t of this.faults){
        if(t.done)continue;
        if(t.side)s.sick[t.side>0?1:0]+=1-.6*(t.st+t.p)/t.steps.length;
        else if(t.bleed){s.sick[0]+=.4;s.sick[1]+=.4;}
      }
    }
    if(ds>0)s.step(ds,load,bias);
    // 表和门栓牌都要读本帧的指针。让入格那一帧即可动手。
    if(s.aim&&!s.hold)for(const t of this.faults)if(!t.done)t.updateLabel?.();
    // 有没有进展：修的活在往前走、路在往前走、试压在累积，都算
    let mark=s.progress*60+(s.test?.held||0)+(s.hold?.held||0)+this.qs.length*3;for(const t of this.faults)mark+=t.st+t.p;
    if(Math.abs(mark-(this.mark||0))>.04){this.mark=mark;s.stall=0;}
    if(ds>0)s.weary(ds);
    if(s.stall>(this.hard?16:22)&&(this.nag=(this.nag||0)-dt)<=0){this.nag=7;this.yell('地面撑不住了，快动手！','panic');}
    this.body.show(this,dt);this.omen(dt);
    shots.step(dt);this.mist(dt,ds);
    if(s.shocks!==before){
      A.rock();this.combo=0;if(s.lie||s.legs||s.light>0)this.foul();this.hud.buzz([42,36,50]);
      // 续命针停住时不会走到这里，所以每次都是真塌了一下
      if(s.light>=0)this.yell(s.legs?s.test?'晃过头了！往回扶！':'撑不住了！换另一边扛！':
        s.light>0?s.park?'还在塌！快灌浆！':'塌了一块！先停推！':s.lie?'撑不住了，看地面！':
        s.real>.5?'路面拱了！点排土！':'顶上塌了！点推进！','panic');
    }else if(s.want&&!this.warn){
      this.warn=true;A.low();
    }else if(!s.want)this.warn=false;
    if(s.support<=0){this.finish('lost');A.fail();return;}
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
    dial(x,y){
      // 表下的两项和头像是同一套指令。点已选的档位不反转，也不中断另一只手的维修。
      const h=G.hud;
      if(!h.live()||h.calling||G.over||h.one)return;
      // 楼脚天平两端是实际左右方位。普通土压表下方则是推进、排土。
      const balance=G.sim.legs;
      if(!balance&&y<27&&!h.les){if(!grip.t)G.host.home();return;}
      const vent=balance?x<59:x>=59;
      if(h.les && (h.les.st===0)!==vent)return;
      h.hold(vent);
    },
    at(x,y){
      if(G.scanning)return true;
      if(G.airy){const f=G.find(x,y);if(f){G.hud.hit(f);return true;}}
      return false;
    },
    act(on){
      const count=G.sim.good;
      G.sim.handle(on);G.hush(0);A.valve(on);
      if(G.sim.good>count){G.hud.buzz([9,23,13]);A.click(1);}
    },
    picked:()=>G.pick(),repick:k=>{if(k===XR)G.pick();},
    hold(on){G.paused=on;if(on)A.quiet();},
    sound:m=>A.setMute(m),voice:(s,m,w)=>A.voice(s,m,w),
    again:()=>G.start(G.hard),quit:()=>G.ui.quit(),
  },
};
wire(G,A,{grip,size,flat,pump:PUMP,seams:()=>G.body.seams,knock:f=>G.knock(f),
  shot(){G.hud.buzz(30);},
  stepped(f){G.spray=0;if(f.want&&!G.ui.told.fresh){G.ui.tell('fresh');G.say('拿抓钳，点新卡扣。');}},
});
