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
  set(){G.sim.aim=this.high?HI():LO();this.label=this.name+(this.high?'要高压':'要低压');}
  left(i){this.lapse=0;if(i<this.steps.length-1){this.swap=1;}}
  part(){return G.body.props.bars[this.i];}
  put(p){G.body.props.slide(this.i,p);}
  // 门栓没松就硬来：咬死，工具弹开。拧到一半窗口过了也停住，进度留着
  bar(){
    if(G.sim.open){this.lapse=0;return false;}
    // 干到一半窗口过了不算犯规，没松就去拽才算
    if(this.p<.02&&!this.sin){this.sin=1;G.foul();}
    // 操作文字与金格、松栓判定共用实时边界，严苛和标准不再各猜一组阈值。
    refuse(this,G.sim.real>G.sim.aim[1]?'太高了，先排土':'太低了，先推进');
    return true;
  }
  move(x,y){if(!this.bar())super.move(x,y);}
  hold(...a){if(!this.bar())super.hold(...a);}
  upd(dt){
    super.upd(dt);if(this.done)return;
    if(this.swap){this.swap=0;this.set();G.yell(this.high?'这下要推高！':'这下要放低！','alert');}
    const s=G.sim,open=s.open,o=this.part(),e=o.material.emissive;
    if(open!==this.was){this.was=open;if(open){A.clink();G.hud.buzz(26);}}
    // 压过了头还写「要高压」，会和小表上亮着的「排土」打架
    this.label=this.name+(open?'松了，快！':(this.high?s.real>.7:s.real<.3)?'过头了':this.high?'要高压':'要低压');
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
    super({low:true,inside:'knock',label:'听，谁在敲',load:0,hint:'拿探针听隔板。',hint2:'停在会动的那块板上。',beat:v=>A.rap(.15+v*.85),
      steps:[{k:IW,m:'tap',n:3,h:'圈缩到底时敲'}],err:0,last:-Infinity});
  }
  left(i){if(i===0)this.label='回敲三下';}
}
for(const k of ['phase','late','down','draw'])Knock.prototype[k]=Head.prototype[k];

const mid=()=>Math.abs(G.sim.real-.5)<.17;
export const intro=[
  {name:'阿满',face:'assets/crew/radio.svg',text:'塌方把两个工友堵在避难舱里了！',mood:'panic'},
  {name:'阿满',face:'assets/crew/radio.svg',text:'陆姐，把指针移进黄格，门栓就松了！',mood:'alert'},
];
export function* mission(){
  const s=G.sim;
  s.enter(1,12);yield 1;yield* flip();
  if(!G.hard)G.yell('点推进，指针进黄格再拉！','alert');
  put(new Latch(0,'h',[drag]));yield clear;
  G.yell('开了！快排土！','joy');s.enter(1,26);yield mid;yield .7;
  put(Gate);yield clear;yield .7;
  if(!G.hard)G.yell('这道反着来，放低土压！','alert');
  put(new Latch(1,'l',[spin(1.5,-1)]));yield clear;
  G.yell('快推进，顶上要掉！','alert');s.enter(2,42);yield mid;yield .6;
  put(Seam);yield clear;yield .6;

  G.yell('有人在敲！先停刀！','alert');let hush=false;yield 1;yield ()=>!s.want;
  const wasVenting=s.vent;
  G.hud.once('停刀',()=>{hush=true;if(wasVenting)G.hud.hold(true);});yield ()=>hush;
  s.hush=true;A.valve(true);A.quiet();yield .9;
  for(const v of [1,.7,.8]){A.rap(v);G.hud.buzz(18);yield .4;}
  G.yell('嘘。拿探针听隔板。');put(Knock);yield clear;
  G.yell('他们回话了，两个都在！','joy');s.enter(3,58);yield 1.2;
  s.hush=false;A.spin(true);s.strike(.36);yield .8;

  if(!G.hard)G.yell('下栓两道：先高，再低！','alert');
  put(new Latch(2,'hl',[drag,spin(1.4,1)]));yield clear;
  s.enter(4,78);yield mid;yield .5;
  A.rock();G.yell('渡鸦把门又锁上了！','panic');
  const {bars}=G.body.props;bars[0].visible=bars[1].visible=true;
  bars.forEach(o=>o.position.copy(o.userData.at));
  put(Plate);yield clear;yield .5;
  put(new Latch(0,'lh',[spin(1.3,-1),drag]));yield clear;
  G.yell('最后一道！顶住别漏！','alert');s.enter(5,90);
  put(new Latch(1,'hh',[spin(1.3,1),drag]));yield clear;
  s.enter(6,96);s.sprint(1.4);G.yell('门开了！快出来！','joy');A.rock();
  s.strike(.5);yield ()=>s.progress>=1;
  G.go(.69);yield .98;G.yell('两人都出来了！','joy');yield 1.2;G.win();
}
