import {scope} from '../inspection.js';
import { THREE, V, TAU, clamp, lerp, sm } from '../kit.js';
import { why } from '../hud.js';
import { episode } from '../episode.js';
import { wire, begin, fits, far, shots, offer, takePart, givePart, lit } from '../chain.js';
import { TO, LN, XR, PU } from './tools.js';
import { S as A } from './audio.js';
import { L, rail } from './layout.js';
import { Sim } from './sim.js';
import { mission, intro, rule } from './mission.js';
import { grip, size, close, flat, PUMP } from './bite.js';
const TN=Math.tan(18*Math.PI/180);
const PORT=V(...L.Aid);

export const G={
  state:'menu',view:'all',hard:false,ep:1,paused:false,sim:new Sim(),faults:[],now:0,turn:0,w:1,h:1,marks:{words:[]},law:null,
  held:null,spray:0,weld:null,vp:{x:0,y:0},cur:null,fl:1,bk:null,ct:1,cd:1,
  // 真正的死因。输了就说这一句
  get why(){
    const s=this.sim;
    if(s.cracks<3)return s.water>=s.goal?'积水淹没了出口':'水已经没过机身，走不动了';
    return {void:'前面是空的还在推，路面塌了',sit:'停在柱子底下太久，楼塌了',tilt:'楼没扶稳，歪倒了',
      wall:'推得太近，舱壁被顶裂了',mud:'积泥没抽掉，舱壁被挤裂了',
      high:'脚下一直冒泥，路面拱裂了',low:'头顶一直掉土，路面塌了',shell:'硬壳没敲开，刀盘顶坏了'}[s.cause]||'地面塌了';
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
  pace(){return this.sim.jam||this.sim.halted?.915:clamp(this.sim.rpm,.82,1.23);},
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
    if(this.state==='win'&&this.law?.winShot)return this.law.winShot(this);
    if(this.state==='win'&&this.ep===2)return {at:V(-1.3,1.7,.13),n:V(.35,.10,1),d:Math.max(15.5,24*this.h/this.w),x:this.w*.5,y:this.h*.5};
    if(this.state==='win'&&this.ep===3)return this.fit({l:this.w*.1,r:this.w*.9,t:this.h*.06,b:this.h*.94},V(4.6,-.1,.2),4.2,2.1,V(.3,.12,1));
    if(this.state==='win'||this.sim.progress>=1&&this.ep===4){
      return {at:V(2.33,.13,0),n:V(1.03,.15,1),d:Math.max(9.21,15.5*this.h/this.w),x:this.w*.47,y:this.h*.46};
    }
    if(this.cur)return this.cur.view3?.()||close(this.cur);
    const q=scope(this,this.inspection)||this.law?.specialShot?.(this);
    if(q)return q;
    const own=!this.scanning&&this.law?.shot();if(own)return own;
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
    this.free();this.hud.cancel();this.hud.once();this.hud.e.pal.classList.remove('ask','listen');this.faults.forEach(f=>f.gone&&f.gone());
    this.body.reset(this.ep);this.fx.a.length=0;this.fog.clear();A.quiet();shots.start(PORT,2,{steps:[{k:PU,m:'pump',dir:-1,oil:'new',h:'向左上推，稳 5 秒'}]});
    Object.assign(this,{hard:!!hard,paused:false,sim:new Sim(hard,this.ep),faults:[],cur:null,reveal:null,found:false,got:null,
      spin:0,kick:0,ang:null,leave:0,fl:1,bk:null,warn:false,miss:0,combo:0,maxC:0,fouls:0,score:0,tally:[0,0,0,0,0],
      end:0,time:0,res:null,wait:null,used:0,lastFix:-100,lastTool:-1,linkCount:0,qs:[],dust:0,fire:false,beat:0,grind:0,shake:0});
    if(this.works){
      this.works.removeFromParent();
      this.works.traverse(o=>{
        o.geometry?.dispose();for(const m of [].concat(o.material||[]))if(!m.userData.keep)m.dispose();
      });
    }
    this.works=new THREE.Group();this.body.root.parent.add(this.works);
    this.inspection={G:this,root:this.works};this.cleanup=[];
    this.law=rule(this.ep,this,this.sim);this.run=mission(this.ep,this.law);this.law.scene(0);
  },
  start(hard){
    this.reset(hard);this.hud.start(hard);this.state='play';this.go(1.2);
    const key='tunnel.open.'+this.ep;
    if(!this.ui.told[key])this.hud.call(intro(this.ep),()=>this.ui.tell(key));
  },
  menu(){this.reset();this.hud.stop();this.state='menu';this.go(.84);},
  later(t,fn){this.cleanup.push({t,fn});},
  add(f){
    f.load??=.6;this.faults.push(f);if(f.born)f.born();
    if(f.x&&this.tool===XR)this.go(.4);
    A.radio();return f;
  },
  yell(text,mood='calm'){this.hud.say(text,mood,'partner');},
  // 事情已经做到，旧话马上收掉
  mute(){if(this.hud.pals)this.hud.sayT=0;},
  say(text,mood){if(!this.hud.les&&!this.hud.calling)this.hud.say(text,mood);},
  win(){
    const s=this.sim;s.left_=s.goal-s.water;this.finish('win');
    const grade=[0,.35,.65,.88,1],weight=this.qs.reduce((a,p)=>a+p[1],0)||1;
    const q=this.qs.reduce((a,[k,w])=>a+grade[k]*w,0)/weight;
    const got=Math.floor(s.left_*10)/10,h=+this.hard,[sA,sS]=[this.law.A[h],this.law.S[h]];
    const miss=this.law.deeds().find(d=>!d[0]);
    let rank,note;
    if(s.shocks>=3)[rank,note]=['C',`裂了 ${s.shocks} 道。少裂到两道以内，就是 B`];
    else if(this.law.cap)[rank,note]=['B',this.law.cap];
    else if(s.shocks===2)[rank,note]=['B','裂了 2 道。只裂一道以内，才有 A'];
    else if(got<sA)[rank,note]=['B',`甩开积水 ${got} 环。拉开到 ${sA} 环能拿 A`];
    else if(q<.45)[rank,note]=['B','手上再稳一点，就能拿 A'];
    else if(miss)[rank,note]=['A',miss[1]+'，就是 S'];
    else if(got<sS)[rank,note]=['A',`甩开积水 ${got} 环。拉开到 ${sS} 环能拿 S`];
    else[rank,note]=['S',`水差留了 ${got} 环，这一场的巧处全做到了`];
    A.win();this.score+=Math.round(s.support)*14+Math.round(clamp(s.left_,0,12)*60);
    this.res={rank,score:this.score,low:s.low,
      support:s.support,lead:s.left_,cracks:s.shocks,time:this.time,maxC:this.maxC,tally:this.tally,links:this.linkCount,miss:this.miss,note};
  },
  finish(how){
    this.free();this.cur=null;this.sim.ended=true;this.go(1);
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
    if(quick)this.linkCount++;
    this.score+=Math.round([0,40,120,240,400][q]*(1+this.combo*.1)*w)+(quick?125:0);
    A.rate(q,this.combo);this.score+=this.hud.pop(()=>this.scr(at),q,this.combo);
  },
  // 无视这一场的规则，记一笔，结算时扣分
  foul(){this.fouls++;},
  note(text,at,q=1){this.hud.note(()=>this.scr(at),text,q);},
  knock(f){
    this.kick=1;this.spin+=1.4;
    this.hud.buzz([12,18,26]);this.fx.spark(f.hole(),7,1.82);
  },
  load(f){return f.load*(1-.49*(f.st+f.p)/f.steps.length);},
  gain(f){return f.top??(f.blind?.2:this.load(f)/f.fix);},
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
    A.loop('leak',this.body.sign>.2?.5:s.vent?.26:this.faults?.some(f=>f.hiss&&!f.done)?.42:this.dust?.21:0,this.body.sign>.2?380:s.vent?570:910);
    A.loop('fire',s.breach?.22:0);
    A.loop('spray',this.spray===LN?1:0);A.loop('weld',this.weld||this.spray===TO?1:0);
  },
  // 征兆也听得见、摸得着：冒泥是闷闷的咕嘟和长震，掉土是碎石噼啪和两下短震
  omen(dt){
    const k=this.body.sign,n=Math.abs(k),s=this.sim,L=s.halted||s.jam?0:s.light;
    // 空转是发飘的高音、轻快的碎震；咬硬土是磨牙的低音、火星和一下一下的重震
    if(L&&(this.grind-=dt)<=0){
      this.grind=L>0?.34:.52;A.bitten(L>0);this.hud.buzz(L>0?[8]:[70]);
      if(L<0)for(let i=0;i<3;i++){const a=Math.random()*TAU;this.fx.spark(V(3.6,1.5*Math.cos(a),1.5*Math.sin(a)*.6+.9),9,2.6);}
    }
    if(n<.3){this.beat=0;return;}
    if((this.beat-=dt)>0)return;
    this.beat=1.05-.45*n;A.omen(k);this.hud.buzz(k>0?[60]:[10,36,10]);
  },
  mist(dt,ds){
    const s=this.sim,F=this.fog;
    const exposed=this.faults.filter(f=>!f.blind&&!f.done&&!f.x);
    if(s.burst>.96)this.dust=2.2;
    this.dust=Math.max(0,this.dust-ds);
    F.step(ds,this.dust>0,exposed);F.pull(dt,!this.scanning);
    if(this.held&&this.tool===PU){const a=this.scr(this.held.a());F.wipe(a.x,a.y,dt);}
    if(!grip.t&&exposed.length&&exposed.every(f=>F.of(f)>=.60))F.thick(this.first());
  },
  step(dt){
    this.cleanup=this.cleanup.filter(c=>{c.t-=dt;if(c.t>0)return true;c.fn();return false;});
    const s=this.sim,m=this.turn;
    this.now+=dt;this.fire=lit();
    this.turn+=dt*this.pace()*(this.state==='lost'?.05:1);
    this.camera(dt);
    if(this.over){
      if(this.end>0&&(this.end-=dt)<=0)this.ui.result();
      return;
    }
    if(this.hud.calling){
      // 来电时先把现场演出来。水和裂纹都不动
      this.law.scene(dt);s.settle(dt);this.body.show(this,dt);
      if(Math.floor(m)!==Math.floor(this.turn))A.stone(Math.floor(this.turn),s);
      this.loops();return;
    }
    this.hud.step(dt);this.bitten(dt);
    if(!s.halted&&!s.jam&&Math.floor(m)!==Math.floor(this.turn))A.stone(Math.floor(this.turn),s);
    const ds=shots.still>0?0:dt;
    this.time+=dt;this.law.t+=ds;
    if(ds>0){this.law.step(ds);s.step(ds);}
    while(!this.wait||this.wait(ds)){
      const r=this.run.next();
      if(r.done||this.over)return;
      if(typeof r.value==='number'){let t=r.value;this.wait=d=>(t-=d)<=0;}
      else this.wait=r.value;
    }
    for(const f of this.faults)f.upd(shots.lag(f,dt));
    const f=this.held;
    if(f&&!f.done&&grip.touch)f.hold(dt,this.vp.x,this.vp.y,dt);
    if(!this.held)this.spray=0;
    this.faults=this.faults.filter(f=>!f.dead);
    for(const e of s.events.splice(0)){
      if(e==='ring'){A.clank();this.hud.buzz(14);}
      else if(e==='crack'){
        A.rock();this.combo=0;this.hud.buzz([42,36,50]);
        this.law.cracked(s.cause,s.cracks);
      }
    }
    this.body.show(this,dt);this.omen(dt);
    shots.step(dt);this.mist(dt,ds);
    if(s.cracks>=3||!s.safe&&(s.water>=s.goal||s.lead<=-1)){this.finish('lost');A.fail();return;}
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
      G.bk={f,t:0};A.wrong();G.combo=0;G.miss++;
    },
    take:takePart,give:givePart,
    loose(stay){G.free();if(!stay)G.host.home();},
    home(){if(G.cur&&!G.leave){G.free();G.cur=null;G.go(.39);}},
    see(f){
      if(f.blind){G.hud.flash(XR,'ask');if(G.tool===XR)G.pick();}
      else if (G.hud.canInspect(f)) G.aim(f);
    },
    // 右上只管看。点它退回全景
    dial(){if(!grip.t)G.host.home();},
    at(x,y){
      if(G.scanning)return true;
      if(G.airy){const f=G.find(x,y);if(f){G.hud.hit(f);return true;}}
      return false;
    },
    act(on){G.sim.handle(on);A.valve(on);G.law?.turned(on);},
    picked:()=>G.pick(),repick:k=>{if(k===XR)G.pick();},
    hold(on){G.paused=on;if(on)A.quiet();},
    sound:m=>A.setMute(m),voice:(s,m,w)=>A.voice(s,m,w),
    again:()=>G.start(G.hard),quit:()=>G.ui.quit(),
  },
};
wire(G,A,{grip,size,flat,pump:PUMP,seams:()=>G.body.seams,knock:f=>G.knock(f),
  shot(){G.hud.buzz(30);},
  stepped(){G.spray=0;},
});
