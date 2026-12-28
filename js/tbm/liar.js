// 第四场：表先是准的，后来被人动了两回手脚。脚下冒泥是压力高，头顶掉土是压力低，地面从来不骗人。
// real 是地面上的真压力，gauge 是表上的数，中间是 .5。推着会涨，停推会落。
import { V, clamp, damp } from '../kit.js';
import { Fault } from '../chain.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { IW } from './tools.js';
import { Ram, Gate, Oil, Plate, Clay, Clip, Core, parked } from './faults.js';
import {repair,inspect} from './work.js';
import {Breach} from './e4-light.js';
import { put, crew, lu, Rule } from './beats.js';
import { tag, W, H } from './dial.js';

// 最后一环的硬壳。停稳了敲三下，透出三道光
class Shell extends parked(Fault){
  constructor(){super({label:'前头是层硬壳',load:1.2,pos:V(3.55,.35,1.05),steps:[{k:IW,m:'tap',n:3,h:'点三下，把壳敲裂'}]});}
  on(n){G.sim.hold.held=n;G.sim.flash=1;A.clang(.6+n*.15);A.rock();G.fx.spark(this.hole(),14,3);G.hud.buzz([30,30,50]);G.body.kick=1;}
}
export class Law extends Rule{
  constructor(G,s){
    super(G,s);s.goal=44;s.span=s.hard?238:290;s.limit=6;this.A=[7,3.4];this.S=[16,9];
    this.mode='calm'; this.lie='mid'; this.rise=Math.random()<.5;
    this.field=new Breach(G.works);
    this.job='堵住后门';this.heed=true;this.drain=0;
    this.s.real=this.rise?.69:.31;this.s.gauge=.50;
  }
  // 机器往右让一点，喊话别盖住机尾的出土口
  shot(){if(this.s.hold)return;return {at:V(.1,-.05,.13),n:V(.7,.14,1),d:Math.max(12.15,19.1*G.h/G.w),x:G.w*.56,y:G.h*.447};}
  scene(dt){
    const s=this.s;s.real=damp(s.real,this.rise?.77:.23,3,dt);s.gauge=.5;
    this.drain=clamp(this.drain+dt*.25);
  }
  onFrame(dt,g){this.field.frame(this,g,dt);}
  winShot(g){return this.field.eye(this,g);}

  step(dt){
    const s=this.s,push=!s.halted&&s.gear>.1,m=this.mode;
    const busy=G.faults.filter(f=>!f.done&&!f.dead&&!f.prep);
    s.feed=1-Math.min(.52,busy.reduce((v,f)=>v+(f.slow?.32:.105),0));
    this.drain=clamp(this.drain+dt*(this.drained?-.28:this.sealed?-.08:.037));
    this.danger=m==='high'||m==='low';
    let v=s.real;
    if(m==='high'){
      // 泥出不去：越推越高，停下慢慢落，停久了又嫌低
      if(this.wait>0)this.wait-=dt;else v+=push?(.93-v)*(this.firm?.3:.42)*dt+.03*dt:-(this.slowly||.085)*dt;
    }else if(m==='low'){
      // 前头土松：推着顶得住，停下就往下陷
      if(this.drop>0){this.drop-=dt;v+=((this.firm?.2:.17)-v)*Math.min(1,dt*2.4);}
      else v+=push?(.235-v)*Math.min(1,dt*.8):-.075*dt;
    }else if(m==='gold'){
      // 岩壁一开，压力随切削量连续变化。随时能修阀，最后紧固须有稳定的正推力。
      v+=dt*(push?.057:-.076);
    }else v+=(.5-v)*Math.min(1,dt*(push?.75:.4));
    s.real=clamp(v,.03,.97);

    let to=s.real+.012*Math.sin(G.now*9);
    if(this.lie==='red')to=this.rise?.14:.90+.02*Math.sin(G.now*17);
    if(this.lie==='mid')to=.5;
    if(this.lie==='early')to=Math.max(.80,s.real);
    s.gauge=damp(s.gauge,to,this.lie==='mid'?9:5,dt);
    const d=s.real-.5;
    if(s.hold&&!this.shellCracked&&push)s.press(dt,7,'shell');
    else if(m==='low'&&!push&&this.brace&&!this.brace.done){
      // 泥土下沉时，油缸卸了力，松脱的梁只能靠两端的钢筋吊着。
      s.press(dt,s.hard?2.8:3.6,'low');
    }else if(Math.abs(d)>.29)s.press(dt,s.hard?3.6:4.6,d>0?'high':'low');
    else s.ease(dt,3);

    if(s.hold&&this.shellCracked&&!this.open&&m==='gold'){
      this.good=push&&s.real>=.30&&s.real<=.71;
      this.held=this.good?Math.min(2,this.held+dt):Math.max(0,this.held-dt*1.7);
    }
  }
  cracked(why,n){if(n<3)G.yell(why==='shell'?'硬顶顶不动！管片裂了！':why==='high'?'泥都冒到街上了！路裂了！':'路陷下去了！头顶要塌！','panic');}
  balked(f){if(f instanceof Shell)this.once('shell','顶着敲不动，先停下。');}
  get objective(){
    const s=this.s;
    if(this.open)return s.halted?'推进，钻出隧道':'冲出去！';
    if(this.mode==='gold'){
      if(s.real>.71)return '停推，降到绿格';
      if(s.halted||s.real<.30)return '推进，托住刀盘';
      return '稳在绿格，拧紧刀盘';
    }
    return this.job;
  }
  get instruction(){
    if(this.mode==='gold')return this.good&&this.held>.44?'趁压力稳住，顺时针拧':'让表针回到绿格里';
    if(this.lie==='red'&&!this.first)return this.rise?'路灯往上抬，先停推卸压':'路灯下沉，边推边修顶梁';
    if(this.lie==='red'&&this.first==='brace')return '拿探针扫上面那排';
  }
  mini(g){
    const s=this.s,d=clamp((s.real-.5)/.4,-1,1),t=G.now;
    // 左半边是地面：路拱起来、陷下去，都照真的画
    g.save();g.beginPath();g.rect(0,0,60,H);g.clip();
    g.fillStyle='#17323a';g.fillRect(0,0,60,30);
    const y=x=>25-d*13*Math.exp(-(((x-31)/15)**2));
    g.beginPath();g.moveTo(0,H);for(let x=0;x<=60;x+=3)g.lineTo(x,y(x));g.lineTo(60,H);g.fillStyle='#5b4632';g.fill();
    g.beginPath();for(let x=0;x<=60;x+=3)g[x?'lineTo':'moveTo'](x,y(x));g.lineWidth=3.5;g.strokeStyle='#c9c3b2';g.stroke();
    g.save();g.translate(40,y(40));g.rotate(d*.42);g.fillStyle='#e9e2c8';g.fillRect(-1.2,-17,2.4,17);g.fillRect(-7,-18,8,2.4);g.fillStyle='#ffd36b';g.beginPath();g.arc(-6,-14.5,2.8,0,7);g.fill();g.restore();
    g.fillStyle='#132125';g.fillRect(0,41,46,14);g.fillStyle='#ffc93f';g.beginPath();g.roundRect(17,42,26,12,3);g.fill();g.fillStyle='#e9e2c8';g.fillRect(43,40,3,16);
    const wx=46-s.lead*4.4;if(wx>0){g.fillStyle='#2f8fe0';g.globalAlpha=.8;g.fillRect(0,43,Math.min(46,wx),12);g.globalAlpha=1;}
    const n=Math.abs(d);if(n>.32)for(let i=0;i<6;i++){
      const u=(t*.9+i*.37)%1,x=20+(i*17)%25;g.globalAlpha=1-u*.6;
      if(d>0){g.fillStyle='#a9743f';g.beginPath();g.arc(x,y(x)-u*16,2.6,0,7);g.fill();}else{g.fillStyle='#d9b98a';g.fillRect(x,30+u*12,3.6,3.6);}
    }
    g.restore();
    // 右半边是表。它说的不一定对
    const cx=89,cy=37,r=23,a=v=>Math.PI*(1+clamp(v));
    g.fillStyle='#e9e2c8';g.beginPath();g.arc(cx,cy,r+3,Math.PI,0);g.lineTo(cx+r+3,cy+7);g.lineTo(cx-r-3,cy+7);g.fill();
    g.lineWidth=6;for(const [p,q,c] of [[0,.21,'#e8893a'],[.21,.79,'#4b9a78'],[.79,1,'#e04a2c']]){g.beginPath();g.arc(cx,cy,r-3,a(p),a(q));g.strokeStyle=c;g.stroke();}
    if(this.mode==='gold'){
      g.lineWidth=9;g.strokeStyle='#ffc34c';g.beginPath();g.arc(cx,cy,r-3,a(.30),a(.71));g.stroke();
      g.lineWidth=4;g.strokeStyle='#4ca679';g.beginPath();g.arc(cx,cy,r-3,a(.32),a(.69));g.stroke();
    }
    const q=a(s.gauge);g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(q)*(r-1),cy+Math.sin(q)*(r-1));g.lineWidth=3.4;g.lineCap='round';g.strokeStyle='#1c1410';g.stroke();g.beginPath();g.arc(cx,cy,4,0,7);g.fillStyle='#1c1410';g.fill();
    tag(g,'低',cx-17,cy+15,12,'#e9e2c8','#fff0');tag(g,'高',cx+17,cy+15,12,'#e9e2c8','#fff0');
  }
  stat(){return {real:+this.s.real.toFixed(2),mode:this.mode,lie:this.lie};}
  deeds(){return [[!G.sim.shocks,'护好地面，别让路裂开'],[this.heed,'路面拱起先停推拔夹子，下沉先修顶梁']];}
  high(slowly){this.firm=this.spend();this.mode='high';this.slowly=slowly;}
  low(){this.firm=this.spend();this.mode='low';this.drop=1.6;A.rock();}
  calm(){this.mode='calm';}
}
export const intro=[lu('这表坏了！抓紧了，我带你们冲出去！','alert')];
export const ending=[{name:'广播',face:'assets/crew/radio.svg',text:'……地下没有人员被困。'},crew('那我是谁？','joy')];

// 水从车尾灌进来。剩下的路由真实推进决定，手上能干的活沿途出现。
class Clamp extends parked(Clip){}
const done=f=>()=>f.done;
export function* mission(l){
  const s=l.s;
  const ring=n=>()=>s.pos>=n-.001;
  const doAt=(id,label,ops,opts)=>repair(V(...L[id]).add(V(0,0,.24)),label,ops,opts);
  const seal=doAt('Plate','后门胶条脱开','抓拖 扳拧',{art:'hose'});
  const bilge=doAt('Oil','水淹排水泵','气吸 气打',{model:'pump',hints:['拉出泵里的水','推到底，打足气']});
  l.job='堵门，抽干积水';
  yield ()=>seal.done||bilge.done;
  l.sealed=seal.done;l.drained=bilge.done;
  l.job=seal.done?'把水抽出去':'按回胶条，堵住后门';
  yield ()=>seal.done&&bilge.done;
  l.drained=l.sealed=true;
  l.job='让排水泵转起来';
  yield done(doAt('Joint','泵线断了','抓装 焊焊',{art:'coupler'}));
  l.job='看路面，表针卡住了';
  yield ring(6);

  // 夹子夹在感压管上。停下能拔，但若路面在下沉，得先把顶梁撑起来。
  l.lie='red';l.rise?l.high(.045):l.low();
  const brace=l.brace=doAt('Head','顶梁松脱','抓拖 扳拧',{model:'rail',slow:true});
  const clip=put(Clamp);
  l.job='看路灯，找出假读数';
  G.yell(l.rise?'泥往外冒了，别再推了！':'路面往下沉！顶住，别松！','panic');
  yield ()=>clip.done||brace.done;
  l.first=clip.done?'clip':'brace';l.heed=clip.done===l.rise;
  if(!l.rise&&brace.done||l.rise&&clip.done)l.calm();
  G.mute();
  if(clip.done){l.lie='';if(!l.rise)G.yell('撑起来！梁还没固定！','panic');}
  l.job=clip.done&&!l.rise?'推进，撑住顶梁':clip.done?'拧紧顶梁':'停稳，拔掉表管夹子';
  yield ()=>clip.done&&brace.done;
  l.calm();l.lie='';s.limit=13;l.brace=null;
  G.yell('指针动了！咱们还有路走。','joy');
  l.job='排掉顶梁里的空气';
  yield done(doAt('Ram','顶梁泄压','扳松 气吸 扳拧',{model:'pump'}));
  yield ring(9);
  l.job='顶住管片';
  yield done(put(Plate));
  yield done(doAt('Clay','管片在渗水','气打 焊焊',{model:'pipe'}));
  if(s.restore())G.yell('补住了，这段路能撑住。');
  yield ring(13);

  // 真表给出预警，排土口堵塞时再硬推会把路面顶裂。
  l.high(.044);l.job='停推，把泥抽走';
  yield done(put(Gate));l.calm();
  l.job='打碎螺旋机里的泥';
  yield done(put(Clay));s.limit=23;
  l.job='给主轴换油';
  yield done(put(Oil));
  yield ring(16);
  G.yell('泵在转，水怎么还在涨？','alert');l.job='找排水管的漏点';
  const line=inspect(V(-.9,.67,2.24),{kind:'leak',label:'排水管漏了',hint:'拿探针扫排水管。',hint2:'找冒泡的那根。'});
  yield done(line);
  l.job='把漏水的管子接好';
  yield done(repair(line.pos,'水管脱节','抓拖 扳拧',{art:'hose'}));
  yield ring(19);
  l.low();l.job='推进，撑起头顶的土';
  yield done(doAt('Joint','上撑杆弯了','扳松 抓拔 抓装 扳拧',{model:'rail'}));l.calm();
  yield ring(23);
  s.jam=true;A.rock();G.yell('钢索缠上来了，快停刀！','panic');
  l.job='停推，割断钢索';
  const cable=put(Core);cable.label='钢索藏在护盖下';
  yield done(cable);
  l.job='停稳，把断头拉出来';
  yield done(doAt('Head','钢索缠住刀轴','扳松 抓拔',{park:true,art:'chain'}));
  s.jam=false;s.limit=34;
  l.job='换刀轴上的坏齿';
  yield done(doAt('Pit','刀齿打断了','抓装 扳敲',{park:true,model:'wheel'}));
  l.job='把传动轮推回去';
  yield done(doAt('Oil','传动轮跳槽','抓拖 扳拧',{model:'wheel'}));
  yield ring(26);
  l.job='抽走倒灌的水';
  yield done(doAt('Gate','回水阀卡住','气吸 抓拔 气打',{art:'stone'}));
  yield ring(29);
  G.yell('他们俩都在后头，那道门不能再开了！','alert');
  l.job='堵住后门的裂缝';
  yield done(doAt('Plate','门框撕裂','焊焊 冻',{model:'panel'}));
  yield ring(31);
  l.high(.05);l.job='停推，打开泄压阀';
  yield done(doAt('Ram','泄压阀锈死','焊烤 扳松',{park:true,model:'pump'}));
  l.calm();l.job='换一根油管';
  yield done(doAt('Joint','油管烧透了','抓拔 抓装',{art:'hose'}));
  yield ring(34);
  G.yell('看见光了！就隔着这面墙！','joy');
  l.job='停推，割开钢筋';
  yield done(doAt('Head','横着一根钢筋','焊切 抓拔',{art:'scrap',park:true}));
  s.limit=43;
  l.job='打开照明';
  yield done(doAt('Clay','照明线松了','抓拖 扳拧',{art:'light'}));
  yield ring(37);
  l.job='给刀盘降温';
  yield done(doAt('Pit','刀盘烧红了','冻 扳敲',{model:'wheel'}));
  yield ring(40);
  l.job='顶住最后一块管片';
  yield done(put(Plate));
  yield ring(43);
  s.hold={held:0,need:3};l.job='停推，敲开硬壳';
  yield done(put(Shell));
  l.shellCracked=true;l.mode='gold';l.held=0;l.good=false;
  G.yell('就差一点了，别让刀盘晃！','alert');
  const last=doAt('Head','最后一颗螺栓','扳拧',{model:'bolt'});
  Object.defineProperty(last,'barred',{get:()=>l.good&&l.held>=.44?'':'稳住推力'});
  for(const k of ['down','move','stroke']){
    const run=last[k].bind(last);
    last[k]=(...a)=>{
      if(!last.barred)return run(...a);
      if(k==='down')G.note(l.objective,last.hole(),1);
      return false;
    };
  }
  yield done(last);
  l.calm();l.open=true;s.limit=s.goal;
  yield ring(s.goal);
  s.safe=true;l.won=G.now;G.win();G.end=7.8;
}
