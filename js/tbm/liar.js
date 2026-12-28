// 第四场：表先是准的，后来被人动了两回手脚。脚下冒泥是压力高，头顶掉土是压力低，地面从来不骗人。
// real 是地面上的真压力，gauge 是表上的数，中间是 .5。推着会涨，停推会落。
import { V, clamp, damp } from '../kit.js';
import { Fault } from '../chain.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { IW } from './tools.js';
import { Ram, Gate, Oil, Plate, Clay, Clip, Core, parked } from './faults.js';
import { put, man, crew, tick, Rule } from './beats.js';
import { tag, W, H } from './dial.js';

// 最后一环的硬壳。停稳了敲三下，透出三道光
class Shell extends parked(Fault){
  constructor(){super({label:'前头是层硬壳',load:1.2,pos:V(3.55,.35,1.05),steps:[{k:IW,m:'tap',n:3,h:'点三下，把壳敲裂'}]});}
  on(n){G.sim.hold.held=n;G.sim.flash=1;A.clang(.6+n*.15);A.rock();G.fx.spark(this.hole(),14,3);G.hud.buzz([30,30,50]);G.body.kick=1;}
}
export class Law extends Rule{
  constructor(G,s){
    super(G,s);s.goal=24;s.span=s.hard?106:120;s.limit=23;this.A=[6.5,4];this.S=[7,4.2];this.mode='calm';this.lie=null;this.lag=[];this.hush=0;
  }
  // 机器往右让一点，喊话别盖住机尾的出土口
  shot(){if(this.s.hold)return;return {at:V(.1,-.05,.13),n:V(.7,.14,1),d:Math.max(12.15,19.1*G.h/G.w),x:G.w*.56,y:G.h*.447};}
  scene(dt){const s=this.s;s.real+=(.72-s.real)*Math.min(1,dt*.7);s.gauge=s.real;}
  step(dt){
    const s=this.s,push=!s.halted&&s.gear>.1,m=this.mode;
    s.feed=G.faults.some(f=>f.slow&&!f.done)?.74:1;
    this.spare(dt,[{key:'a',at:L.Ram,label:'先顶实撑板',why:"趁稳当，先把撑板顶实。",steps:[{k:IW,m:'turn',n:1.2,h:'顺时针画圈，顶实'}]}],m==='calm'&&push&&!s.hold&&s.pos<21.5);
    let v=s.real;
    if(m==='high'){
      // 泥出不去：越推越高，停下慢慢落，停久了又嫌低
      if(this.wait>0)this.wait-=dt;else v+=push?(.93-v)*(this.firm?.3:.42)*dt+.03*dt:-(this.slowly||.085)*dt;
    }else if(m==='low'){
      // 前头土松：推着顶得住，停下就往下陷
      if(this.drop>0){this.drop-=dt;v+=((this.firm?.2:.17)-v)*Math.min(1,dt*2.4);}
      else v+=push?(.235-v)*Math.min(1,dt*.8):-.075*dt;
    }else v+=(.5-v)*Math.min(1,dt*(push?.75:.4));
    s.real=clamp(v,.03,.97);
    this.lag.push(s.real);
    let to=s.real+.012*Math.sin(G.now*9);
    if(this.lie==='red')to=.90+.02*Math.sin(G.now*17);
    if(this.lie==='mid')to=.5;
    if(this.lie==='early')to=Math.max(.80,s.real);
    s.gauge=damp(s.gauge,to,this.lie==='mid'?9:5,dt);
    const d=s.real-.5;
    if(Math.abs(d)>.29)s.press(dt,s.hard?3.6:4.6,d>0?'high':'low');else s.ease(dt,3);
    if(s.hold&&!this.open&&push&&s.pos>22.99)s.press(dt,7,'shell');
  }
  cracked(why,n){if(n<3)G.yell(why==='shell'?'硬顶顶不动！管片裂了！':why==='high'?'泥都冒到街上了！路裂了！':'路陷下去了！头顶要塌！','panic');}
  balked(f){if(f instanceof Shell)this.once('shell','顶着敲不动，先停下。');}
  get objective(){
    const s=this.s,f=G.faults.find(f=>!f.done);
    if(s.hold)return this.open?'前头透光了':'敲开最后一层';
    if(f instanceof Core)return '表管里有东西';if(f instanceof Clip)return '查查表管';
    return '带他们上去';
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
    const q=a(s.gauge);g.beginPath();g.moveTo(cx,cy);g.lineTo(cx+Math.cos(q)*(r-1),cy+Math.sin(q)*(r-1));g.lineWidth=3.4;g.lineCap='round';g.strokeStyle='#1c1410';g.stroke();g.beginPath();g.arc(cx,cy,4,0,7);g.fillStyle='#1c1410';g.fill();
    tag(g,'低',cx-17,cy+15,12,'#e9e2c8','#fff0');tag(g,'高',cx+17,cy+15,12,'#e9e2c8','#fff0');
  }
  stat(){return {real:+this.s.real.toFixed(2),mode:this.mode,lie:this.lie};}
  deeds(){return [[!G.sim.shocks,'路面一道不裂'],[this.heed,'表修好后先报险，信它一回，赶在冒泥前压住']];}
  high(slowly){this.firm=this.spend();this.mode='high';this.slowly=slowly;}
  low(){this.firm=this.spend();this.mode='low';this.drop=1.6;A.rock();}
  calm(){this.mode='calm';}
}
export const intro=[
  man('出口还有二十四环。人坐稳了，水可没停。'),
  man('路灯杆往上拱了，表针也偏高。','alert'),
];
export const ending=[
  {name:'广播',face:'assets/crew/radio.svg',text:'……地下没有人员被困。重复，地下没有人员被困。',mood:'calm'},
  crew('那我是谁？','joy'),
];
export function* mission(law){
  const s=G.sim,at=p=>function*(){while(s.pos<p||!law.rested||s.gear<.9)yield tick();},done=function*(f){while(!f.done)yield tick();};
  // 一、表是准的：冒泥，停推，把积泥抽掉
  law.high(.07);law.once('one','冒泥，表也高。停推抽泥！');
  yield* done(put(Gate));law.calm();A.seat();
  // 二、表还是准的：掉土，推着才顶得住
  yield* at(4)();law.low();law.once('two','头顶掉土，表也偏低。别停，推着顶住！');
  yield .5;yield* done(put(Ram));law.calm();A.seat();
  const job=function*(p,F){while(s.pos<p)yield tick();put(F).slow=1;};
  yield* job(6.7,Plate);
  // 三、针冲红，头顶却在掉土
  while(G.faults.some(f=>!f.done)&&s.pos<10.5)yield tick();yield* at(8.6)();law.lie='red';A.snap?.();law.low();
  G.yell('表冲到红格了！可头顶怎么在掉土？','panic');yield .5;
  yield* done(put(Clip));law.lie=null;law.calm();A.seat();G.yell('有人在表管上夹了东西！这下表准了。','joy');
  // 四、修好的表比地面早三秒报信
  yield* at(12.6)();law.lie='early';law.high(.085);law.wait=3;law.once('early','表先跳了，地面还没动静。');
  yield .3;const c=put(Clay);law.heed=law.early=true;while(!c.done){if(s.real>.62)law.heed=false;if(law.wait<=0&&law.lie)law.lie=null;yield tick();}
  law.early=false;law.lie=null;law.calm();A.seat();
  yield* job(14.7,Oil);
  // 五、针停在正中，脚下冒泥
  while(G.faults.some(f=>!f.done)&&s.pos<18.5)yield tick();yield* at(16.4)();law.lie='mid';law.high(.05);A.rock();yield 1.6;
  G.yell('表稳稳当当的……脚下怎么在冒泥？','panic');yield .4;
  yield* done(put(Core));law.lie=null;law.calm();A.seat();G.yell('又一只夹子！两回都是同一伙人！','alert');
  yield* job(20.2,Ram);
  // 六、最后一层硬壳。敲裂以后不再提示，等玩家自己推
  while(s.pos<22.99)yield tick();
  A.rock();s.hold={held:0,need:3};G.yell('撞上硬壳了！停下，敲开它！','alert');
  yield* done(put(Shell));law.open=true;s.limit=99;G.mute();A.quiet?.();
  while(s.pos<s.goal-.002)yield tick();
  G.go(.69);A.rock();yield 1.2;G.win();
}
