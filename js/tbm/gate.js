// 第三场：避难舱的门被土顶死了。土压升到位或降到位，门栓才松那么一会儿，趁那一下动手。
import { Fault } from '../chain.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { IW, GR } from './tools.js';
import { Hidden, Head, Seam, Gate, Plate, refuse } from './faults.js';
import { clear, put, flip } from './beats.js';

const HI=()=>G.hard?[.74,.86]:[.71,.88],LO=()=>G.hard?[.14,.26]:[.12,.29];
const drag={k:GR,m:'pull',d:86,way:Math.PI,h:'往左拉'},spin=(n,dir)=>({k:IW,m:'turn',n,dir,h:dir>0?'顺时针画圈':'逆时针画圈'});
export class Latch extends Fault{
  // plan 每步一项：'h' 要高压，'l' 要低压
  constructor(i,plan,steps){
    super({i,plan,steps,pos:G.body.props.latch(i),name:['上栓','中栓','下栓'][i],label:'',load:.8,bias:0});
  }
  get high(){return this.plan[this.st]==='h';}
  born(){this.set();}
  set(){G.sim.aim=this.high?HI():LO();this.updateLabel();}
  updateLabel(){
    const s=G.sim;
    const passed=this.high?s.real>s.aim[1]:s.real<s.aim[0];
    const now=this.s.m==='turn'?'拧':'拉';
    this.label=this.name+(s.open?'松了，快'+now:passed?'过头了':this.high?'要高压':'要低压');
  }
  left(i){this.lapse=0;if(i<this.steps.length-1){this.swap=1;}}
  part(){return G.body.props.bars[this.i];}
  put(p){G.body.props.slide(this.i,p);}
  // 门栓没松就硬来：咬死，工具弹开。拧到一半窗口过了也停住，进度留着
  bar(){
    if(G.sim.open){this.lapse=0;return false;}
    // 干到一半窗口过了不算犯规，没松就去拽才算
    if(this.p<.02&&!this.sin){this.sin=1;G.foul();}
    // 操作文字与金格、松栓判定共用实时边界，严苛和标准不再各猜一组阈值。
    const s=G.sim;
    refuse(this,s.want?s.vent?'点推进':'点排土':'进金格再动手');
    return true;
  }
  move(x,y){if(!this.bar())super.move(x,y);}
  hold(...a){if(!this.bar())super.hold(...a);}
  upd(dt){
    super.upd(dt);if(this.done)return;
    if(this.swap){this.swap=0;this.set();}
    const s=G.sim,open=s.open,o=this.part(),e=o.material.emissive;
    if(open!==this.was){this.was=open;if(open){A.clink();G.hud.buzz(26);}}
    // 压过了头还写「要高压」，会和小表上亮着的「排土」打架
    this.updateLabel();
    if(open){e.setRGB(.05,.62+.3*Math.sin(G.now*14),.25);if(!this.hd)o.position.copy(o.userData.at).y+=.016*Math.sin(G.now*37);}
    else{e.setRGB(.62+.2*Math.sin(G.now*5),.07,.01);if(!this.hd)o.position.copy(o.userData.at);}
  }
  gone(){
    G.sim.aim=null;const o=this.part();o.material.emissive.setRGB(0,0,0);o.visible=false;
    G.fx.spark(this.hole(),16,3,[3,5,4]);A.clang(1);
  }
}
// 刀盘停了才听得见。找到敲的那块板，照着拍子回三下
class Knock extends Hidden{
  constructor(){
    super({low:true,inside:'knock',label:'谁在敲门？',load:0,hint:'用探针找敲击声。',hint2:'对准抖动的隔板，别松手。',beat:v=>A.rap(.15+v*.85),
      steps:[{k:IW,m:'tap',n:3,h:'圈合拢时敲，回三声'}],err:0,last:-Infinity});
    this.beat=true;
  }
  cycles(){return (G.now-G.sim.rapStart)/G.sim.gap;}
  freq(){return 1/G.sim.gap;}
  left(i){if(i===0){this.label='回敲三下';G.yell('听见了，咱们这就来！');}}
  down(){
    // 探针自动推近后，第一点既能接扳手也能赶上这一拍。没赶上不算误敲。
    const first=!this.armed;this.armed=true;
    if(first&&Math.abs(this.late())>(G.hard?.115:.165))return false;
    return Head.prototype.down.call(this);
  }
}
for(const k of ['phase','late','draw'])Knock.prototype[k]=Head.prototype[k];

export const intro=[
  {name:'阿满',face:'assets/crew/radio.svg',text:'陆姐，门后就是避难舱，两个工友还在里头！',mood:'panic'},
  {name:'阿满',face:'assets/crew/radio.svg',text:'用土压顶门。指针进金格，门栓就松了。',mood:'alert'},
];
export function* mission(){
  const s=G.sim;
  s.enter(1,12);yield .72;yield* flip();
  if(!G.hard)G.yell('先拿抓钳，进金格就拉！','alert');
  put(new Latch(0,'h',[drag]));yield clear;
  // 不等回中。上一道门栓刚开，排土与清泥就可一起做。
  s.enter(1,26);put(Gate);yield clear;yield .48;
  if(!G.hard)G.yell('这回要低压，盯左边的金格！','alert');
  put(new Latch(1,'l',[spin(1.5,-1)]));yield clear;
  s.enter(2,42);put(Seam);yield clear;yield .44;

  let hush=false;
  const wasVenting=s.vent;
  G.hud.once('停刀',()=>{hush=true;if(wasVenting)G.hud.hold(true);},true);
  G.yell('听，里面有动静！停刀！','alert');yield ()=>hush;
  s.hush=true;A.quiet();yield .25;
  // 敲门、右上角的灯、松手后的节奏圈共用一个节拍。找门板时能提前听到后两声。
  s.gap=G.hard?.61:.72;s.rapStart=G.now;
  G.yell('有人敲门！拿探针找那块隔板。');put(Knock);
  for(const v of [1,.76,.94]){
    s.rap++;A.rap(v);G.hud.buzz(18);
    if(s.rap<3)yield ()=>G.now-s.rapStart>=s.gap*s.rap;
  }
  yield clear;G.yell('他们回话了！两个都在！','joy');s.enter(3,58);yield .87;
  s.hush=false;A.spin(true);s.strike(.36);
  put(new Latch(2,'hl',[drag,spin(1.4,1)]));yield clear;

  s.enter(4,78);A.rock();G.yell('渡鸦又把上面两根锁回去了！','panic');
  G.body.props.relock(G.now);
  yield .68;put(Plate);yield clear;yield .42;
  put(new Latch(0,'lh',[spin(1.3,-1),drag]));yield clear;
  G.yell('还剩中间这根！先拧，再拉！','alert');s.enter(5,90);
  put(new Latch(1,'hh',[spin(1.3,1),drag]));yield clear;
  s.enter(6,96);s.sprint(.74);G.yell('门开了，快出来！','joy');A.rock();
  s.strike(.5);yield ()=>s.progress>=1;
  G.go(.69);yield .94;G.yell('接住！是他们留的原图。','joy');yield 1;G.win();
}
