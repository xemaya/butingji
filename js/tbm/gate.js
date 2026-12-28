// 第三场：图上只圈了一片。停下敲一声，听里面回三下，拿探针认准是哪块板在抖。问得越近，越听得准。
import { V, clamp } from '../kit.js';
import { Fault } from '../chain.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { L, rail } from './layout.js';
import { IW, GR, PU } from './tools.js';
import { Hidden, Ram, Oil, Seam, Gate, parked } from './faults.js';
import { put, man, crew, tick, Rule } from './beats.js';
import { strip, tag, W, H } from './dial.js';

// 停推以后，拿扳手敲隔板
class Rap extends Fault{
  constructor(n){super({label:n>1?'回他们三下':'敲一声问问',load:.4,pos:V(...L.Rap),top:.3,steps:[{k:IW,m:'tap',n,h:n>1?'点三下，回敲':'点一下，敲隔板'}]});this.quiet=1;}
  on(){A.rap(1);G.hud.buzz(24);G.fx.smoke(this.hole(),1,.1,{life:.5,s1:.4,a:.3});}
  gone(){if(!this.quit)G.law.asked();}
  leave(){this.quit=1;this.done=true;}
}
// 四块板都落灰，抖得最厉害的那块最靠近人
class Echo extends Hidden{
  constructor(){
    super({low:true,inside:'knock',label:'哪块板在回声',load:.4,top:.5,hint:'拿探针扫隔板，找抖得最凶的那块。',hint2:'对准一直在抖的板，别松手。',beat:v=>A.rap(.12+v*.8),steps:[]});
  }
  gone(){super.gone();if(!this.quit)G.law.heard();}
  leave(){this.quit=1;this.x.found=true;this.done=true;G.body.section.clear();}
}
const drag={k:GR,m:'pull',d:86,way:Math.PI,h:'数到三，往左拉'},spin={k:IW,m:'turn',n:1.15,dir:-1,h:'数到三，逆时针拧'};
class Latch extends Fault{
  constructor(i){super({i,steps:[i===1?spin:drag],pos:G.body.props.latch(i),name:['上栓','中栓','下栓'][i],label:['上栓','中栓','下栓'][i]+'卡着',load:1});}
  get barred(){return !G.sim.halted?'先停推':G.law.open?null:'还卡着，数到三';}
  refuse(){
    if(!this.barred)return false;
    if(!(this.no2>0)&&!G.law.open){this.no2=1.6;G.note(this.barred,this.hole(),1);A.slip();G.hud.buzz([14,40,14]);}
    return true;
  }
  part(){return G.body.props.bars[this.i];}
  put(p){G.body.props.slide(this.i,p);}
  // 先搭上手等着，松的那一下再使劲
  move(x,y){if(!this.refuse())super.move(x,y);}
  upd(dt){
    if(this.no2>0)this.no2-=dt;super.upd(dt);if(this.done)return;
    const open=G.law.open,o=this.part(),e=o.material.emissive;
    this.label=this.name+(open?this.i===1?'松了，拧！':'松了，拉！':'卡着');
    if(open){e.setRGB(.05,.62+.3*Math.sin(G.now*14),.25);if(!this.jaw)o.position.copy(o.userData.at).y+=.018*Math.sin(G.now*37);}
    else{e.setRGB(.5+.2*Math.sin(G.now*5),.07,.01);if(!this.jaw)o.position.copy(o.userData.at);}
  }
  gone(){const o=this.part();o.material.emissive.setRGB(0,0,0);o.visible=false;G.fx.spark(this.hole(),16,3,[3,5,4]);A.clang(1);}
}

export class Law extends Rule{
  constructor(G,s){
    super(G,s);s.goal=16;s.span=s.hard?110:126;
    this.lo=11;this.hi=16;this.c=11.9+Math.random()*3.6; // 舱门口在第几环，每局不同
    s.limit=this.c-.15;this.A=[4,2];this.S=[7,5.5];this.asks=0;this.last=-9;this.echoT=null;this.pulse=0;this.latch=-1;this.open=false;
  }
  get seek(){return '拿探针扫隔板，听哪块在响。';}
  get found(){return '找抖得最凶的板，对准别松手。';}
  get left(){return Math.max(0,Math.ceil(this.hi-this.s.pos));}
  get measure(){return '最多还差';}
  get sure(){return this.hi-this.lo<=1.01;}
  get touch(){return this.s.pos>=this.c-1.2;}
  // 门离机头多远，只有问清楚了或者顶上了才给画面
  get gap(){return this.sure||this.touch?Math.max(0,this.c-1.05-this.s.pos):9;}
  scene(dt){this.s.light=0;this.knockT=(this.knockT??1.6)-dt;if(dt&&this.knockT<=0){this.knockN=(this.knockN||0)+1;this.knockT=this.knockN%3?.42:1.9;A.rap(.45);this.pulse=1;}}
  shot(){
    const d=Math.max(12.15,19.1*G.h/G.w);
    if(this.gap<1.4)return {at:V(2.1,-.05,.13),n:V(.52,.13,1),d:d*.96,x:G.w*.5,y:G.h*.447};
    return {at:V(.1,-.05,.13),n:V(.7,.14,1),d:d,x:G.w*.56,y:G.h*.447};
  }
  get leak(){return G.faults.find(f=>f.hiss&&!f.done);}
  get mud(){return G.faults.find(f=>f instanceof Gate&&!f.done);}
  drop(){for(const k of ['rap','echo'])if(this[k]){if(!this[k].done)this[k].leave();this[k]=null;}this.echoT=null;}
  asked(){this.clean=this.spend();this.rap=null;this.echoT=0;this.echoN=0;G.mute();}
  heard(){
    const s=this.s,d=this.c-s.pos,cur=this.hi-this.lo;this.echo=null;this.asks++;
    if(Math.abs(s.pos-this.last)<.9){G.yell('跟刚才一个声。换个地方再问。');return;}
    this.last=s.pos;
    const w=d>7.5?3:d>4?2:1;
    if(w>=cur-.01){G.yell('还是听不细，再靠近点问。');return;}
    const a=Math.max(this.lo,this.c-w+.05),b=Math.min(this.hi-w,this.c-.05);
    this.lo=a+Math.random()*Math.max(0,b-a);this.hi=this.lo+w;A.clink();G.score+=300;
    G.yell(w===1?'听准了！人就在这一环！':w===2?'范围小了，就剩两环。':'有人！在这三环里头！','joy');
  }
  step(dt){
    const s=this.s,push=!s.halted&&s.gear>.05;
    this.pulse=Math.max(0,this.pulse-dt*2.4);
    this.spare(dt,[{key:'a',at:L.Rap,label:'擦净隔板',why:'边走边把隔板上的泥擦掉，回声听得更清。',steps:[{k:PU,m:'pump',dir:1,oil:'mud',h:'向右下拉，吸掉浮泥'}]}],push&&!this.sure&&s.pos<this.lo-2);
    s.feed=G.faults.some(f=>f.slow&&!f.done)?.74:1;
    if(this.done)return;
    // 顶上舱壁：里面急着敲，灯乱晃。没问清楚就一头撞上去，先裂一道
    const touch=this.touch;
    if(touch&&!this.met){
      this.met=true;
      if(!this.sure){s.crack('wall');this.cap='没问准就撞上舱壁。先问准再靠近，才有 A';if(!this.mud)put(Gate);}
      else this.once('met','到舱门口了，停！','alert');
    }
    s.ram=touch&&push?1:Math.max(0,s.ram-dt*2);
    if(touch&&push){
      if((this.fast=(this.fast||0)-dt)<=0){this.fast=.27;A.rap(.9);this.pulse=1;G.hud.buzz(20);}
      s.press(dt,s.hard?2.3:3,'wall');if(this.sure&&s.strain>.3)this.once('stop','里面急着敲！别再顶了！','panic');
    }else if(this.mud&&push&&s.pos>this.c-4.5)s.press(dt,s.hard?5:6.5,'mud');
    else s.ease(dt);
    // 停稳了才问得成。机器一响，或者漏浆在嘶嘶叫，就什么也听不见
    const calm=s.halted&&s.gear<=0;
    if(!calm||this.leak){if(this.rap||this.echo||this.echoT!=null){this.drop();}
      if(calm&&this.leak)this.once('hiss','漏浆嘶嘶响，听不见他们。先焊上！');}
    else if(!this.sure&&!this.rap&&!this.echo&&this.echoT==null)this.rap=put(new Rap(this.asks?1:3));
    if(this.echoT!=null){
      this.echoT+=dt;const at=this.clean?[.2,.45,.7]:[.5,.92,1.34];
      if(this.echoN<3&&this.echoT>=at[this.echoN]){this.echoN++;this.puff(1);}
      if(this.echoT>(this.clean?.9:1.6)){this.echoT=null;this.echo=put(new Echo());this.again=1.5;}
    }
    if(this.echo&&(this.again-=dt)<=0){this.again=2.2;this.beat3=0;this.b3=0;}
    if(this.b3!=null&&this.echo){this.b3+=dt;const k=Math.floor(this.b3/.34);if(k>=this.beat3&&this.beat3<3){this.beat3++;this.puff(.7);}if(this.beat3>=3)this.b3=null;}
    if(this.sure&&touch&&calm&&!this.mud&&this.latch<0)this.start();
    if(this.latch>=0)this.count(dt,calm);
  }
  // 灰尘跟着回声跳，靠近人的那块跳得最高
  puff(v){
    const d=clamp(1.15-(this.c-this.s.pos)/16,.35,1);A.rap(v*d);this.pulse=1;G.hud.buzz(18);
    const near=this.echo?.inner??-1;
    for(let i=0;i<4;i++){const [x,y,z]=rail(true,i),k=i===near?1:.35;G.fx.smoke(V(x,y-.1,z+.25),k>.5?3:1,.12*k+.04,{vy:.5*k,life:.6,s1:.3+.4*k,a:.4*k+.1});}
  }
  start(){this.latch=0;this.ct=-1.4;this.drop();put(new Latch(0));G.yell('听，里面在敲。第三下，咱们一块使劲！','alert');}
  count(dt,calm){
    if(!calm){this.open=false;this.ct=-.6;this.n3=0;return;}
    const f=G.faults.find(f=>f instanceof Latch);
    if(!f){
      this.open=false;if(++this.latch>2){this.done=true;this.s.safe=true;return;}
      put(new Latch(this.latch));this.ct=-.7;return;
    }
    const was=this.ct,win=this.s.hard?1:1.4;this.ct+=dt;
    for(let i=0;i<3;i++)if(was<i*.62&&this.ct>=i*.62){A.rap(i===2?1:.7);this.pulse=1;G.hud.buzz(i===2?[40]:16);}
    this.n3=this.ct<0?0:Math.min(3,Math.floor(this.ct/.62)+1);
    this.open=this.ct>=1.24&&this.ct<1.24+win;
    if(this.ct>1.24+win+.5)this.ct=-.35;
  }
  cracked(why,n){if(n<3)G.yell(why==='mud'?'积泥把舱壁挤裂了！停下抽泥！':this.met&&!this.sure?'撞上舱壁了！里面有人！停！':'舱壁顶裂了！快停！','panic');}
  balked(f){if(f instanceof Gate)this.once('gate','积泥堵着出土口，停下来才抽得动。');}
  deeds(){return [[!G.sim.shocks,'舱壁一道不裂'],[this.asks<=2,`问了 ${this.asks} 回。挑准地方，两回以内问准`]];}
  get objective(){
    const s=this.s;
    if(this.done)return '接他们出来';if(this.latch>=0)return `一起开门 ${this.latch+1}/3`;
    if(this.mud)return '抽走积泥';if(this.echo||this.echoT!=null)return '听哪块板在响';
    if(this.sure)return this.touch?'停在舱门口':'推到舱门口';
    if(s.halted)return this.leak?'焊住漏浆':'敲一声问问';
    return s.pos>this.lo-1.2?'再近就要撞上':'找两个工友';
  }
  mini(g){
    const s=this.s,X=strip(g,s,{behind:2.1,span:this.latch>=0?6:s.pos<4?15.5-s.pos*.6:Math.max(8.3,Math.min(13,this.hi-s.pos+3.4))});
    if(this.done){tag(g,'门开了',W/2,H/2,20,'#7dffb0');return;}
    if(this.latch>=0){
      for(let i=0;i<3;i++){const on=this.n3>i,x=27+i*32,last=i===2;g.beginPath();g.arc(x,23,on?13:10,0,7);g.fillStyle=on?last&&this.open?'#7dffb0':'#ffd36b':'#33484a';g.fill();tag(g,'一二三'[i],x,24,14,on?'#13200f':'#a9bab2','#fff0');}
      tag(g,this.open?'使劲！':'等第三下',W/2,49,14,this.open?'#7dffb0':'#e9e2c8');return;
    }
    g.fillStyle='#4a3a2c';g.fillRect(0,8,W,44);g.fillStyle='#5d4a37';for(let i=0;i<22;i++){const r=Math.floor(X.from)+i*.75,x=X(r);g.fillRect(x,12+(i*17)%34,5,3);}
    g.fillStyle='#142326';g.fillRect(0,19,Math.max(0,X(s.pos)),24);
    // 黄影是人可能在的地方
    const a=X(this.lo),b=X(this.hi),k=.5+.5*this.pulse;
    if(this.sure){
      const m=X(clamp(this.c,this.lo,this.hi))-3,bulge=s.ram*3*Math.sin(G.now*30);
      g.fillStyle='#ffcf5a';g.fillRect(m+bulge*.4,12,Math.max(16,b-a),36);g.fillStyle='#233c3b';g.fillRect(m+3+bulge*.4,16,Math.max(10,b-a-6),28);tag(g,'门',m+Math.max(16,b-a)/2+bulge*.4,30,13,'#ffe7a4','#fff0');
    }else{
      const q=g.createLinearGradient(a,0,b,0);q.addColorStop(0,'rgba(255,205,90,0)');q.addColorStop(.16,`rgba(255,205,90,${.55+.35*k})`);q.addColorStop(.84,`rgba(255,205,90,${.55+.35*k})`);q.addColorStop(1,'rgba(255,205,90,0)');
      g.fillStyle=q;g.fillRect(a,11,b-a,38);if(b-a>14)tag(g,'人？',Math.min((a+b)/2,W-16),30,14,'#2c1f08','#fff0');
    }
    if(this.pulse>.05){g.strokeStyle=`rgba(255,240,190,${this.pulse})`;g.lineWidth=2.5;const x=this.sure?a:Math.min(W-8,(a+b)/2),r=(1-this.pulse)*24+5;for(const j of [0,9]){g.beginPath();g.arc(x,30,r+j,Math.PI*.7,Math.PI*1.3);g.stroke();}}
    X.head(17,45);
  }
  over(g,w,h,wide){
    // 漏浆的水汽、灰尘都在三维里。舱壁鼓起来时，边上补一圈红，推近了也看得见
    const v=this.s.ram;if(v<.05)return;
    g.save();g.strokeStyle=`rgba(255,96,54,${.55*v*(.6+.4*Math.sin(G.now*16))})`;g.lineWidth=7;g.beginPath();g.moveTo(w-4,h*.2);g.quadraticCurveTo(w-22-8*Math.sin(G.now*24),h*.5,w-4,h*.8);g.stroke();g.restore();
  }
  stat(){return {asks:this.asks,c:+this.c.toFixed(1),width:+(this.hi-this.lo).toFixed(1)};}
}
export const intro=[
  man('渡鸦说底下没人。可我刚才，好像听见有人敲。'),
  man('陆姐，你那边能安静一下吗？','alert'),
];
export const ending=[
  crew('两个，都在。这图你收好，他们说丢了的那张。','joy'),
  {text:'坐稳了，带你们回家。',mood:'joy'},
];
export function* mission(law){
  const s=G.sim;
  if(!G.hard)G.yell('有人在敲。停下来，回他们三下？','alert');
  const job=F=>{if(G.faults.length<2&&!law.sure0)put(F).slow=1;};
  const plan=[[2.3,()=>job(Ram)],[4.6,()=>{put(Seam);G.yell('隔板漏浆了，嘶嘶的，盖住里面的声。','alert');}],[7.4,()=>{put(Gate);law.once('mud','排土口积泥了，停下抽掉。');}],[9.6,()=>job(Oil)]];
  while(!law.done){
    if(plan.length&&s.pos>=plan[0][0]&&(plan[0][0]!==7.4||law.rested||s.pos>8.4))plan.shift()[1]();
    yield tick();
  }
  G.go(.8);G.yell('门开了！先滚出来一卷图！','joy');A.rock();yield 3.4;G.win();
}
