// 四场共用的飞法：高度、温度、路上的风墙和山头。每场在自己的文件里改掉其中几件事。
// 规则只管数。模型在 guest.js，右上的图在 chart.js，台词和按钮旁的字不替玩家做决定。
import { cap, EFF, TOP } from './sim.js';
import { grip } from './bite.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { Lock, Rest } from './faults.js';

// 高度是怎么丢的。[回看时的短句, 结算时的整句]
export const LOST={
  ease:['减速太久','减速飞太久，一直在往下沉'],hot:['过热断火','发动机过热，推力断了'],wall:['风里减速','在下沉气流里减速，被压下去了'],
  calm:['风往下压','下沉气流把飞机往下压'],scrape:['擦到下沿','没够到缺口，擦进了乱流'],fault:['带伤飞','故障拖着没修，爬不起来'],
  gust:['迎风硬顶','影子到了还加速，被尾流掀了一下'],hold:['挨了尾流','尾流压了一下'],dive:['俯冲','俯冲花掉了高度'],glide:['没有推力','发动机没点着，一直在往下滑'],
  half:['只着半圈','火只着了半圈，爬不起来'],ram:['被撞','减速晚了，被追兵撞上'],early:['减速早了','灯没全亮就减速，追兵散开了'],
  peak:['没翻过山头','高度不够，没翻过前面的山头'],ice:['冰越结越厚','进气口的冰没化开'],chase:['甩不开追兵','追兵贴得太近，搅乱了气流'],
};
export class Flight {
  constructor(g,s){
    this.G=g;this.s=s;this.road=[];this.overdue=0;this.noteT=0;this.restT=3;this.lean=0;this.pitch=0;this.shake=0;this.boost=0;
    this.dash=false;this.choice=null;this.idleT=0;this.dry=true;this.name='离山口';this.impact=null;this.tips={};
  }
  // ---- 飞 ----
  heating(d){return d;}
  damage(){
    let lift=0,band=0;
    for(const f of this.G.faults){
      if(f.done||f.dead||f.blind)continue;
      const [a,b]=EFF[f.kind||f.id]||[0,0],k=1-.35*cap((f.st+f.p)/f.steps.length);
      lift+=a*k;band+=b*k;
    }
    return {lift:Math.min(1.1,lift),band:Math.min(.22,band)};
  }
  get wall(){const k=this.s.km;return this.road.find(o=>o.kind==='wall'&&k<=o.at&&k>o.at-o.thick);}
  get next(){const k=this.s.km;return this.road.find(o=>k>o.at);}
  climb(){
    const s=this.s,w=this.wall,out={};
    if(s.surge>0)out.hot=-6.2;
    else if(s.ease)out[w?'wall':'ease']=w?-3:-1.5;
    else{
      // 高处空气稀，光靠自己爬不上去
      out.up=1.45*cap((96-s.v)/24)*Math.max(0,1-s.lift);
      if(s.lift>1)out.fault=-(s.lift-1)*4;
      if(w)out.calm=-1.75;
    }
    if(this.overdue>0)out.fault=(out.fault||0)-this.overdue;
    if(this.boost>0)out.gain=this.boost;
    return out;
  }
  // 身上没坏处，高度也够过下一处：飞得快，不让人干等
  get swift(){return 2;}
  pace(v){return this.dash?1.6:this.idleT>1.5&&!this.wall&&!this.lure&&!this.s.ease&&(!this.next||this.s.v>=this.next.gap+4)?v*this.swift:v;}
  // 放久了会越坏越快，不能靠来回换档一直拖下去
  age(dt){
    let late=0;
    for(const f of this.G.faults)if(!f.done&&!f.dead)late+=Math.max(0,f.t-(this.patience||24))*.06;
    this.overdue=Math.min(3.5,late);
  }
  travel(){
    const s=this.s;
    for(const o of this.road){
      if(o.hit||s.km>o.at)continue;
      o.hit=true;
      if(s.v>=o.gap){if(o.kind==='wall')A.squall();o.pass?.();continue;}
      if(o.kind==='peak'&&!o.soft){s.hurt(s.v,'peak');this.down=true;return;}
      this.scrape(o);
    }
  }
  // 擦进缺口下沿：掉一大截，再坏一处。攒够了高度就还救得回来。
  scrape(){
    const g=this.G;
    this.hit(20,'scrape');A.squall();A.burst();
    if(g.faults.filter(f=>!f.done).length<2&&!g.faults.some(f=>f.id==='lock'))g.add(new Lock());
    g.yell('擦到下沿了！抓稳！','panic');
  }
  hit(x,who){
    const s=this.s;x=Math.min(x,s.v);this.shake=1;this.impact={left:1.7,text:'高度 −'+Math.round(x)};
    s.hurt(x,who);this.G.combo=0;this.G.hud.buzz([42,36,50]);
  }
  // ---- 手上这处现在能不能动 ----
  block(){return '';}
  quick(f){return f&&this.block(f)?.05:1;}
  gain(){return 0;}
  dim(){return false;}
  fired(){this.shake=1;}
  roll(){return this.lean+this.pitch+(this.shake||0)*.045*Math.sin(this.G.now*43);}
  // 抬头、低头都慢慢来，看得出是哪一下按出来的
  tilt(){const s=this.s;return s.surge>0?-.05:s.ease?-.035:.045*(1-.6*Math.min(1,s.lift));}
  deny(f){
    const why=this.block(f);
    if(!why)return false;
    if(this.noteT<=0){this.noteT=.85;this.G.note(why,f.a(),1);this.G.slip();}
    return true;
  }
  step(dt){
    this.noteT-=dt;this.age(dt);this.travel();
    if(this.impact&&(this.impact.left-=dt)<=0)this.impact=null;
    // 手空着就能给轴承喷冷。有用，但不逼人做。
    this.restT-=dt;
    if(this.rest?.dead)this.rest=null,this.restT=8;
    const can=this.restT<=0&&!this.cold&&!this.G.faults.some(f=>f.id==='seal'&&!f.done);
    if(!this.rest&&can)this.rest=new Rest();
    if(this.rest&&!can&&this.G.cur!==this.rest)this.rest=null,this.restT=1;
    this.rest?.upd(dt);
    const free=!this.G.faults.some(f=>!f.done)&&!this.dash;
    this.idleT=free?this.idleT+dt:0;
    if(!this.lure&&!this.drop&&!this.busyHands&&this.idleT>1.1&&this.rest&&!this.tips.rest){this.tips.rest=1;this.G.yell('手空着？液氮枪可以给轴承降降温。');}
  }
  spool(dt){
    this.pitch+=(this.tilt()-this.pitch)*(1-Math.exp(-dt*3));this.shake=Math.max(0,this.shake-dt*1.8);
  }
  // 高度最亏的那一段
  worst(skip=[]){
    const L=this.s.log.filter(e=>!skip.includes(e.who));
    return L.reduce((a,e)=>!a||e.x>a.x?e:a,null);
  }
  get why(){const e=this.worst();return e?LOST[e.who][1]:'飞机撞上了山脊';}
  grading({q,top}){
    if(top)return '';
    const s=this.s,e=this.worst(['hold','calm','glide','dive']),out=[];
    if(s.surges)out.push([.10+.04*s.surges,'发动机过热断火 '+s.surges+' 次，咚咚响时还来得及收']);
    if(e&&e.x>7)out.push([.45*(1-cap(s.low/55))*cap(e.x/25),'第 '+Math.round(e.a)+' 秒起，'+LOST[e.who][1]+'，丢了 '+Math.round(e.x)+'% 高度']);
    out.push([.35*(1-q),'修得再快再准些，能少丢点高度']);
    return '\n'+out.sort((a,b)=>b[0]-a[0])[0][1];
  }
  labels(){return null;}
  words(){
    const o=this.next,s=this.s,w=this.wall;
    if(w)return [s.ease?'风在往下压，掉得快':'风在往下压','#ffb08f'];
    if(!o||s.km-o.at>4.6)return ['前面暂时没有风墙','#a9c0c8'];
    const d=Math.max(0,s.km-o.at).toFixed(1),short=Math.ceil(o.gap-s.v);
    return [(o.kind==='peak'?'山头还有 ':'风墙还有 ')+d+' 公里'+(short>0?'，差 '+short:'，够高'),short>0?'#ffcd77':'#9cf4dc'];
  }
}
export { cap, grip, TOP };
export const clear=()=>!G.faults.some(f=>!f.done)&&!G.leave&&!G.cur;
export const add=(f,label)=>{if(label)f.label=label;return G.add(f);};
export const wall=(at,thick,gap)=>({kind:'wall',at,thick,gap});
export const peak=(at,gap)=>({kind:'peak',at,thick:.9,gap});
