import { V, TAU, clamp, lerp, sm } from '../kit.js';
import { why } from '../hud.js';
import { wire, begin, fits, far, shots, offer, takePart, givePart, lit } from '../chain.js';
import { TO, LN, XR, PU } from './tools.js';
import { S as A } from './audio.js';
import { L, rail } from './layout.js';
import { Sim } from './sim.js';
import { mission } from './mission.js';
import { grip, size, close, flat, PUMP } from './bite.js';
const TN=Math.tan(18*Math.PI/180);
const PORT=V(...L.Aid);

export const G={
  state:'menu',view:'all',hard:false,paused:false,sim:new Sim(),faults:[],now:0,turn:0,w:1,h:1,
  held:null,spray:0,weld:null,vp:{x:0,y:0},cur:null,fl:1,bk:null,ct:1,cd:1,
  get tool(){return this.hud.tool;},
  get scan(){return this.faults.find(f=>f.blind&&!f.done&&f.x);},
  get scanning(){return this.tool===XR&&this.scan&&!this.cur;},
  get over(){return this.state!=='play';},
  get offer(){return offer();},
  get port(){return !this.cur&&!this.scan&&!this.reveal&&!this.leave;},
  get air(){return this.fog.air;},
  get airy(){return !this.scanning&&this.fog.ready();},
  get fz(){return this.hud.touch?1.3:1;},
  pace(){return this.sim.jam?.915:clamp(this.sim.rpm,.82,1.23);},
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
    if(this.state==='win'||this.sim.progress>=1){
      return {at:V(2.33,.13,0),n:V(1.03,.15,1),d:Math.max(9.21,15.5*this.h/this.w),x:this.w*.47,y:this.h*.46};
    }
    if(this.cur)return close(this.cur);
    if(this.scanning){
      const top=this.hud.box.solid[1].b+4,bot=this.hud.box.solid[3].t-9;
      const core=this.scan.final,h=(bot-top)*.45;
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
    return {at:V(-.67,-.09,.13),n:V(.855,.148,1),d,x:this.w*.5,y:this.h*.447};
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
      spin:0,kick:0,ang:null,leave:0,fl:1,bk:null,warn:false,miss:0,combo:0,maxC:0,score:0,tally:[0,0,0,0,0],
      end:0,time:0,res:null,wait:null,run:mission(),used:0,lastFix:-100,linkCount:0,qs:[],dust:0,fire:false});
  },
  start(hard){
    this.reset(hard);this.hud.start(hard);this.state='play';this.go(1.2);
    if(!this.ui.told.call)this.hud.call([
      {text:'隧道塌了！林姐，听得见吗？',mood:'panic'},
      {name:'林姐',text:'我们在避难舱。头顶就是厂房！',face:'assets/crew/lin-calm.webp',img:'assets/tbm/call.webp'},
      {text:'我们钻过去，别让地面塌了！',mood:'alert'},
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
    const clean=clamp(s.center/(s.elapsed||1));
    const v=q*.57+clamp(s.low/(this.hard?19:50))*.2+clean*.16+.07*clamp(1-s.shocks/2);
    const cuts=[.92,.8,.64];
    const note=why(this.qs,v,.57,cuts,`地面稳定度最低 ${Math.round(s.low)}%`,s.shocks?'早点换挡':'指针留在中间');
    A.win();this.score+=Math.round(s.support)*14+s.good*60;
    this.res={rank:v>=cuts[0]?'S':v>=cuts[1]?'A':v>=cuts[2]?'B':'C',score:this.score,low:s.low,
      support:s.support,center:clean,vent:s.ventTime,time:this.time,maxC:this.maxC,tally:this.tally,links:this.linkCount,miss:this.miss,note};
  },
  finish(how){
    this.free();this.cur=this.reveal=null;this.body.ring.visible=false;this.go(1);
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
    this.sim.repair(q,this.cur?.bias||0);A.rate(q,this.combo);this.score += this.hud.pop(()=>this.scr(at),q,this.combo);
  },
  note(text,at,q=1){this.hud.note(()=>this.scr(at),text,q);},
  knock(f){
    this.kick=1;this.spin+=1.4;
    this.hud.buzz([12,18,26]);this.fx.spark(f.hole(),7,1.82);
  },
  load(f){return f.load*(1-.49*(f.st+f.p)/f.steps.length);},
  gain(f){
    const high=this.sim.pressure-.50;
    return f.blind?10:this.load(f)/f.fix+clamp((f.bias||0)*high*34,-.2,.2);
  },
  first(){
    if(this.cur&&!this.cur.done)return this.cur;
    return this.faults.reduce((a,f)=>!f.blind&&!f.done&&(!a||this.gain(f)>this.gain(a))?f:a,null);
  },
  expose(){
    this.found=true;this.reveal={t:0};this.hud.pops=[];A.quiet();A.clink();
    this.hud.call([{who:'mate',text:'第四个铜圈，刻着 E。'},{text:'又是鸦牌。快把刀盘敲醒！',mood:'alert'}],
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
    const s=this.sim;
    A.loop('wind',.061+s.rpm*.11);A.loop('hum',.23+s.rpm*.29,61+s.rpm*51);
    A.loop('leak',s.vent?.26:this.dust?.21:0,s.vent?570:910);
    A.loop('fire',s.breach?.22:0);
    A.loop('spray',this.spray===LN?1:0);A.loop('weld',this.weld||this.spray===TO?1:0);
  },
  mist(dt,ds){
    const s=this.sim,F=this.fog;
    const exposed=this.faults.filter(f=>!f.blind&&!f.done&&!f.x);
    if(s.burst>.56||s.pressure>.8&&exposed.some(f=>f.bias<0))this.dust=3.04;
    this.dust=Math.max(0,this.dust-ds*(s.vent?1.25:1));
    F.step(ds,this.dust>0,exposed);F.pull(dt,!this.scanning);
    if(this.held&&this.tool===PU){const a=this.scr(this.held.a());F.wipe(a.x,a.y,dt);}
    if(F.thick(this.first())&&!this.ui.told.fog){
      this.ui.tell('fog');this.say('气压枪往回拉，吸雾。','alert');
    }
  },
  step(dt){
    if(this.reveal){
      this.reveal.t+=dt;
      if(this.reveal.finish!=null&&this.reveal.t-this.reveal.finish>.31){this.reveal=null;this.body.ring.visible=false;}
    }
    const s=this.sim,m=this.turn,sl=this.reveal?.22:1;
    this.now+=dt;this.fire=lit();
    this.turn+=dt*this.pace()*(this.state==='lost'?.05:sl);
    this.camera(dt);
    if(this.over){
      if(this.end>0&&(this.end-=dt)<=0)this.ui.result();
      return;
    }
    if(this.hud.calling||this.reveal||this.hud.frozen)return;
    if(this.hud.les){
      s.pressure=Math.max(.342,s.pressure-dt*.234);
      s.rpm+=(.45-s.rpm)*(1-Math.exp(-dt*2.1));A.loop('leak',.66);
      return;
    }
    this.hud.step(dt);this.bitten(dt);if(this.reveal)return;
    if(Math.floor(m)!==Math.floor(this.turn))A.stone(Math.floor(this.turn),s);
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
    if(ds>0)s.step(ds,load,bias);
    shots.step(dt);this.mist(dt,ds);
    if(s.shocks!==before){
      A.rock();this.combo=0;this.hud.buzz([42,36,50]);
      this.yell(s.pressure>.5?'路面拱了！点排土！':'顶上塌了！点推进！','panic');
    }else if(s.want&&!this.warn){
      this.warn=true;A.low();
    }else if(!s.want)this.warn=false;
    if(!this.hard&&!this.ui.told.boost&&s.ratio<.5&&shots.n===2&&this.port){
      this.ui.tell('boost');this.yell('气压枪能打缓冲针。');this.hud.flash(PU,'ask');
    }
    if(s.support<=0){this.finish('lost');A.fail();return;}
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
    dial(x,y){
      // 表下的两项和头像是同一套指令。点已选的档位不反转，也不中断另一只手的维修。
      const h=G.hud;
      if(!h.live()||h.calling||G.reveal||G.over||h.one)return;
      if(y<27&&!h.les){if(!grip.t)G.host.home();return;}
      const vent=x>=59;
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
      G.sim.handle(on);A.valve(on);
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
  stepped(f){G.spray=0;if(f.want&&!G.ui.told.fresh){G.ui.tell('fresh');G.say('用抓钳点助手递来的新件。');}},
});
