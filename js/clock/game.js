// 航海钟。时间、判定和摆轮都取自 sim.turn。镜头只负责把工作点送到手指让开的地方。
import { V, clamp, lerp, sm } from '../kit.js';
import { S as A } from './audio.js';
import { L } from './layout.js';
import { Sim, START, WARN } from './sim.js';
import { mission } from './mission.js';
import { grip, spec, size, close } from './bite.js';

const TN=Math.tan(Math.PI/10);
export const G={
  state:'menu',hard:false,paused:false,sim:new Sim(),faults:[],now:0,turn:0,w:1,h:1,
  held:null,spray:false,weld:null,swing:0,vp:{x:0,y:0},cur:null,fl:1,bk:null,ct:1,cd:1,
  get tool(){return this.hud.tool;},
  get hid(){return this.faults.find(f=>f.hid&&!f.done);},
  get exposed(){return this.faults.find(f=>f.slot!=null&&!f.hid&&!f.done);},
  pace(){return this.sim.pace;},
  scr(v){
    const p=v.clone().project(this.cam),d=-v.clone().applyMatrix4(this.cam.matrixWorldInverse).z;
    return {x:(p.x+1)/2*this.w,y:(1-p.y)/2*this.h,d,k:this.h/2/TN/d};
  },
  wld(x,y,d){
    const q=V(x/this.w*2-1,1-y/this.h*2,.5).unproject(this.cam).sub(this.cam.position).normalize();
    return q.multiplyScalar(d/q.dot(V(0,0,-1).applyQuaternion(this.cam.quaternion))).add(this.cam.position);
  },
  fit(B,at,w,h,n=V(0,.08,1)){
    const k=Math.min((B.r-B.l)/2/w,(B.b-B.t)/2/h);
    return {at,n,d:this.h/2/TN/k,x:(B.l+B.r)/2,y:(B.t+B.b)/2};
  },
  shot(){
    const w=this.w,h=this.h;
    if(this.state==='menu')return this.fit({l:w*.49,r:w*.97,t:h*.095,b:h*.90},V(.02,0,.29),3.39,1.49,V(.24+.05*Math.sin(this.now*.3),.24,1));
    if(this.cur)return close(this.cur);
    if(this.see||this.exposed)return this.fit({l:w*.22,r:w*.78,t:h*.235,b:h*.737},V(0,0,.27),1.38,.53,V(0,0,1));
    const top=this.hud.box.solid[1].b,foot=this.hud.box.solid[3].t;
    return this.fit({l:w*.08,r:w*.92,t:top-3,b:foot+1},V(0,0,.37),...L.half,V(.038,.13,1));
  },
  go(seconds){this.from=this.now_;this.ct=0;this.cd=seconds;},
  camera(dt){
    const c=this.cam,T=this.shot(),a=this.ct<1&&this.from||T;
    this.ct=Math.min(1,this.ct+dt/this.cd);
    const k=sm(0,1,this.ct),s=this.now_={at:a.at.clone().lerp(T.at,k),n:a.n.clone().lerp(T.n,k)};
    for(const q of ['d','x','y'])s[q]=lerp(a[q],T[q],k);
    c.aspect=this.w/this.h;c.position.copy(s.at).addScaledVector(s.n.clone().normalize(),s.d);c.lookAt(s.at);
    c.setViewOffset(this.w,this.h,this.w/2-s.x,this.h/2-s.y,this.w,this.h);c.updateMatrixWorld();
  },

  start(hard){
    this.free();this.hud.cancel();this.hud.start(hard);this.body.reset();
    Object.assign(this,{state:'play',hard:!!hard,paused:false,sim:new Sim(hard),faults:[],cur:null,
      combo:0,maxC:0,score:0,tally:[0,0,0,0,0],end:0,time:0,wait:null,run:mission(),
      leave:0,fl:1,bk:null,swing:0,see:false,steer:false,wind:0,silent:false,finale:false,
      made:0,leg:0,turn:0,ring:false,alarm:0,notice:0,closeCall:false});
    this.go(1.05);
  },
  menu(){
    this.free();this.hud.stop();this.body.reset();
    Object.assign(this,{state:'menu',paused:false,faults:[],cur:null,see:false,wind:0,silent:false,sim:new Sim()});
    this.go(1.05);A.quiet();
  },
  add(f){
    this.faults.push(f);
    if(f.by==='trace')this.body.seam(0,f.key);
    if(f.by==='hold')f.part.scale.setScalar(1);
    if(f.by==='fill')this.body.oil(0);
    return f;
  },
  win(){
    this.over('win');
    const n=this.tally,q=(n[4]+n[3]*.83+n[2]*.58+n[1]*.27)/Math.max(1,this.made);
    const v=q*.63+(this.sim.v+this.sim.gate)/START*.43+Math.min(.087,this.sim.correct*.029)-.012*this.sim.misses;
    this.score+=Math.round(this.sim.v)*5;this.res={rank:v>.924?'S':v>.78?'A':v>.60?'B':'C',score:this.score};
    A.win();
  },
  over(how){
    this.free();this.cur=null;this.see=false;this.state=how;this.go(.9);this.end=how==='win'?1.25:1.5;
    A.quiet();this.hud.over();
  },
  press(f,x,y){
    if(f.done)return false;
    this.vp={x,y};if(f.down&&f.down(x,y)===false)return false;
    this.held=f;this.spray=f.by==='hold';
  },
  drag(f,x,y){
    this.vp={x,y};if(this.held!==f||f.done)return;
    const st=f.st;f.move&&f.move(x,y);
    if(f.st!==st&&!f.done){grip.take(f,spec(f));grip.cool=.18;}
  },
  lift(f){this.held=null;this.spray=false;f.up&&f.up();},
  drop(sec){this.held=this.weld=null;this.spray=false;grip.broke(sec);},
  free(){
    const f=grip.t;grip.free();this.held=this.weld=null;this.spray=false;
    if(f&&f.gone)f.gone();
  },
  pick(){A.sel();},
  yell(text,mood='alert'){this.hud.say(text,mood,'partner');},
  rate(q,at){
    this.made++;this.tally[q]++;this.combo=q>=3?this.combo+1:0;this.maxC=Math.max(this.maxC,this.combo);
    this.score+=Math.floor([0,40,120,240,400][q]*(1+this.combo*.1));
    A.rate(q,this.combo);this.hud.pop(()=>this.scr(at),q,this.combo);
  },
  note(text,at){this.hud.note(()=>this.scr(at),text);},
  gain(f){return (f.load*(1-.4*f.p)+Math.max(0,f.drift*this.sim.delta)*14)/f.secs;},
  first(){return this.cur&&!this.cur.done?this.cur:this.faults.reduce((a,f)=>f.done||f.hid?a:!a||this.gain(f)>this.gain(a)?f:a,null);},
  beat(from){
    const n=Math.floor(this.turn*2);
    if(this.silent||Math.floor(from*2)===n)return;
    const high=!(n%2), doubler=this.hid&&this.hid.key==='Ring'&&!high;
    A.tick(high,this.sim.err,doubler);
    if(this.steer&&this.sim.err>=WARN&&this.notice<0&&!this.sim.pressed&&!this.see&&!this.hud.les&&this.hud.sayT<=0){
      this.notice=9;this.yell(this.sim.delta>0?'偏右了！稳舵。':'偏左了！稳舵。','panic');
    }
  },
  step(dt) {
    this.now+=dt;this.swing=Math.max(0,this.swing-dt*6);this.camera(dt);
    if(this.state!=='play'){
      this.turn+=dt*(this.state==='lost'?.04:1);
      if(this.state!=='menu'&&this.end>0&&(this.end-=dt)<=0)this.ui.result();
      return;
    }
    if(this.hud.calling||this.hud.frozen){this.turn+=dt;this.sim.turn=this.turn;return;}
    if(this.hud.les&&this.hud.held) {
      // 教学期间只演示回正，不扣时间或让长按反向转舵。
      const e=this.sim.err;
      this.sim.delta=Math.sign(this.sim.delta)*Math.max(0,e-dt*.52);this.turn+=dt;this.sim.turn=this.turn;
      return;
    }
    this.hud.step(dt);this.bitten(dt);
    const ds=dt*(this.see?.30:1);
    if(!this.see){
      this.time+=ds;this.notice-=ds;
      while(!this.wait||this.wait(ds)){
        const r=this.run.next();if(r.done||this.state!=='play')return;
        if(typeof r.value==='number'){let t=r.value;this.wait=d=>(t-=d)<=0;}else this.wait=r.value;
        if(this.hud.calling||this.hud.les)return;
      }
    }
    for(const f of this.faults)if(!f.done)f.upd(ds);
    const f=this.held;if(f&&!f.done&&f.hold)f.hold(ds,this.vp.x,this.vp.y);
    this.faults=this.faults.filter(f=>!f.done);
    const t=this.turn,scuffs=this.sim.scuffs;
    this.sim.step(ds,this.faults,this.finale?1.13:1);
    this.turn=this.sim.turn;this.beat(t);
    if(this.sim.v<=0){this.over('lost');A.fail();return;}
    if(this.sim.scuffs>scuffs){
      A.rocks();this.combo=0;this.hud.buzz([35,38,35]);this.yell('擦礁了！快回正。','panic');
    }
    if(this.sim.over&&this.sim.lock<2.35+ds)this.yell('过头了，松手！','panic');
    if(!this.closeCall&&this.sim.v<START*.23){this.closeCall=true;A.rocks();this.yell('礁在船头，快！','panic');}
    const hush=this.see?.16:this.silent?.055:1;
    A.loop('wind',(.16+.10*Math.sin(this.time*1.2)+.25*this.sim.err)*hush);
    A.loop('hum',(.39+.13*Math.sin(this.time*.9))*hush);
    A.loop('spray',this.spray?1:0);A.loop('weld',this.weld?1:0);
    A.loop('oil',this.held&&this.held.by==='fill'?1:0);
  },
  bitten(dt) {
    if(this.fl<1&&grip.t&&(this.fl=Math.min(1,this.fl+dt/.155))>=1){A.bite();this.hud.buzz(16);}
    if(this.bk&&(this.bk.t+=dt)>.42)this.bk=null;
    const f=this.cur;
    if(f&&f.put&&grip.t===f)f.put();
    if(f&&f.done&&!this.leave){this.free();this.leave=.30;}
    if(this.leave&&(this.leave-=dt)<=0){this.leave=0;this.cur=null;this.go(.38);}
  },
  host:{
    live:()=>G.state==='play'&&!G.paused&&!G.hud.calling,
    ready:()=>G.ct>=.76&&!G.leave&&!G.hud.les&&!G.hud.calling&&!G.see,
    need:f=>f.need(),
    find(x,y){
      let hit=null,m=G.hud.REACH;
      for(const f of G.faults) {
        if(f.done||f.hid||G.cur&&G.cur!==f)continue;
        const s=G.scr(f.mid&&grip.t!==f?f.mid():f.a()),d=Math.hypot(s.x-x,s.y-y)-size(f)*s.k;
        if(d<m){m=d;hit=f;}
      }
      return hit;
    },
    bite(f){if(grip.t&&grip.t!==f)G.free();G.cur=f;G.go(.30);grip.take(f,spec(f));G.fl=0;G.bk=null;},
    wrong(f,k){if(k<0)return;G.bk={f,t:0};A.wrong();if(G.hard)G.sim.v=Math.max(1,G.sim.v-4);},
    loose(stay){G.free();if(!stay)G.host.home();},
    home(){if(G.cur){G.cur=null;G.go(.38);}},
    see(f){if(!f||G.see||G.hud.les)return;if(f.hid)return G.host.sight();G.free();G.cur=f;G.go(.33);},
    dial(){G.free();G.host.home();},
    sight(){
      if(!G.hid||G.see||G.hud.les)return;
      G.free();G.cur=null;G.see=true;G.go(.46);A.focus();
    },
    looking:()=>G.see,
    odd:()=>G.hid&&G.scr(G.hid.a()),
    probe(x,y){
      if(!G.see||!G.hid||G.ct<.86)return;
      const f=G.hid;
      const dist=(p)=>Math.hypot(p.x-x,p.y-y);
      const nearest=L.clutch.map((c,i)=>({d:dist(G.scr(V(...c))),i})).sort((a,b)=>a.d-b.d)[0];
      if(nearest.d<65&&nearest.i===f.slot){
        f.hid=false;G.see=false;f.label=f.key==='Ring'?'夹出铜圈':'拔出卡齿';
        G.hud.buzz(22);A.unfocus();G.yell(f.key==='Ring'?'是师傅的刻字！':'齿缝里有碎片。');
      } else if(nearest.d<65) {G.hud.say('这个是好的。');A.wrong();G.sim.v=Math.max(1,G.sim.v-4);}
    },
    act(on){
      G.sim.helm(on);
      if(G.hud.les)return;
      if(on)A.helm(true);else A.helm(false);
      if(G.hud.sayT<.3&&G.state==='play'&&!G.see)G.yell(on?'稳住了。':G.sim.trim>0?'回正了。':'放舵。',G.sim.trim>0?'joy':'calm');
    },
    picked:()=>G.pick(),hold(on){G.paused=on;if(on)A.quiet();},
    sound:m=>A.setMute(m),voice:(s,m,who)=>who!=='partner'&&A.voice(s,m),
    again:()=>G.start(G.hard),quit:()=>G.ui.quit(),
  },
};
