// 第一场：图纸有真有假。刀盘发飘就停下灌浆，发沉就接着推。
import { V } from '../kit.js';
import { Fault } from '../chain.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { LN, PU } from './tools.js';
import { Ram, Oil, Plate, Clay, Head, Hidden, parked } from './faults.js';
import { clear, put, man, coin, tick, Rule } from './beats.js';
import { strip, tag } from './dial.js';

const push=(h='向左上推，灌浆')=>({k:PU,m:'pump',dir:-1,oil:'mud',h}),back={k:PU,m:'pump',dir:1,oil:'mud',h:'浆顶回来了，向右下拉'};
const chill={k:LN,m:'paint',v:.72,h:'来回喷，冻住流泥'};
const LABEL={[PU]:'往洞里灌浆',[LN]:'洞边在流泥'};
const name=f=>f.s.dir>0?'浆顶回来了':f.st&&f.s.k===PU&&f.st===f.steps.length-1?'再灌一次':LABEL[f.s.k];
// 洞口塌在前盾边上，看得见，直接灌
class Hole extends parked(Fault){
  constructor(steps=[push(),push('再向左上推，压实')]){super({label:'往洞里灌浆',load:1,pos:V(...L.Pit),steps});this.fill=0;}
  born(){G.body.props.pit(0);}
  left(){this.fresh=1;}
  upd(dt){
    super.upd(dt);if(this.done)return;
    if(this.fresh){this.fresh=0;this.label=name(this);}
    this.fill=Math.max(this.fill,(this.st+this.p)/this.steps.length);G.body.props.pit(this.fill);
  }
  gone(){G.body.props.pit(1);}
}
// 洞藏在壳后头，先拿探针找
class Buried extends parked(Hidden){
  constructor(low,steps){
    super({low,inside:'soil',label:'找出空洞',load:1,hint:'用探针扫，找空洞。',hint2:'对准黑洞，别松手。',steps});this.fill=0;
  }
  left(){this.fresh=1;}
  upd(dt){
    super.upd(dt);if(this.done||!this.st)return;
    if(this.fresh){this.fresh=0;this.label=name(this);}
    this.fill=Math.max(this.fill,(this.st-1+this.p)/(this.steps.length-1));
  }
  gone(){super.gone();this.fill=1;}
}
const FILL=[()=>new Hole(),()=>new Buried(true,[push(),back,push('再向左上推，压实')]),
  ()=>new Buried(false,[chill,push(),push('再向左上推，压实')])];

export class Law extends Rule{
  constructor(G,s){
    super(G,s);s.goal=20;
    // 头一格写着实，其实空。后两格空实、真假都随机；多数时候正好有一格是假的
    const e=[coin(),coin()],pair=Math.random()<.7?(coin()?[1,0]:[0,1]):coin()?[1,1]:[0,0];
    const zone=(a,b,empty,lie,o)=>({a,b,empty,paper:empty!==!!lie?'空':'实',real:null,done:false,...o});
    this.A=[4.6,2];this.S=[6.8,4.3];
    this.soft=coin();
    this.zones=[zone(0,1.9,true,1),zone(4.6,7.2,e[0],pair[0]),zone(11.2,13.8,e[1],pair[1]),
      {a:17.6,b:20,empty:false,paper:coin()?'实':'空',real:null,done:false,last:true}];
    this.trace=[];this.fills=0;this.z=null;this.marks=0;
    // 来水按这一局有几个洞定死
    const n=1+e.filter(Boolean).length+ +this.soft;
    s.span=(80+8*n)*(s.hard?.88:1);
    this.holes=n;
  }
  // 来电时：越转越快，出土口断了
  scene(){this.s.light=1;}
  enter(z){
    const s=this.s;this.z=z;z.a=Math.max(z.a,s.pos);z.at=this.t;
    if(z.empty){s.light=1;s.limit=z.a+1;z.b=Math.max(z.b,z.a+1.4);A.spin(true);G.hud.buzz([12,30,12,30]);}
    else{s.light=-1;s.drag=.66;this.half=Math.floor(s.pos*2);A.spin(false);G.hud.buzz([50,30,50]);}
  }
  leave(){const z=this.z;z.done=true;this.z=null;this.s.light=0;this.s.drag=1;this.s.limit=99;}
  // 硬到一半忽然变轻
  turn(){
    const z=this.z,s=this.s;z.real='实';z.cut=s.pos;
    const n={a:s.pos,b:20,empty:true,paper:z.paper,real:null,done:false,last:true,tail:true};z.b=s.pos;z.done=true;
    this.zones.push(n);this.enter(n);
  }
  step(dt){
    const s=this.s,z=this.z;
    this.spare(dt,[{key:'a',at:L.Gate,label:'先备一管浆',why:'路还长，先抽一管浆备着。',steps:[{k:PU,m:'pump',dir:1,oil:'mud',h:'向右下拉，抽一管浆'}]},
      {key:'oil',after:3.6,at:L.Head,label:'给刀盘上油',why:'给刀盘上点油，咬硬土能快些。',steps:[{k:PU,m:'pump',dir:-1,oil:'new',h:'向左上推，上油'}]}],!s.halted&&!s.jam&&!z?.empty&&s.pos<19);
    if(z&&!z.empty&&!z.oiled&&this.spend('oil')){z.oiled=1;s.drag=.76;}
    s.feed=G.faults.some(f=>f.slow&&!f.done)?.74:1;
    // 填好的洞留在身后
    if(this.shutAt!=null&&s.pos>this.shutAt+.55){this.shutAt=null;G.body.props.hidePit();}
    if(!z){
      const next=this.zones.find(q=>!q.done&&s.pos>=q.a);
      if(next&&(this.rested||next.a<=0))this.enter(next);
      s.ease(dt);return;
    }
    if(z.empty){
      // 洞没填上就过不去。推着会塌，停下就不再塌
      if(s.halted){
        s.ease(dt,6);
        if(!this.fault&&s.haltTime>0&&s.gear<=0)this.open(z);
      }else if(this.t-z.at>(z.tail||z.a<1?1.4:.6))s.press(dt,s.hard?3.5:4.5,'void');
      return;
    }
    s.ease(dt);
    if(s.jam)return;
    if(s.halted){if((this.stay=(this.stay||0)+dt)>.5)this.seize(z);}
    else this.stay=Math.min(this.stay||0,0);
    // 每咬进半环就崩一把石头，图纸下面多一笔
    const h=Math.floor(s.pos*2);
    if(h>this.half){
      this.half=h;z.real='实';this.trace.push(s.pos);s.flash=.7;A.clink();G.hud.buzz(26);
      for(let i=0;i<4;i++)G.fx.spark(V(3.7,1.1-i*.7,1.3),7,2.7);
    }
    if(z.last&&this.soft&&s.pos>=z.a+1.1&&this.rested)return this.turn();
    if(s.pos>=z.b-.01&&!z.last){this.leave();this.judge(z);}
  }
  judge(z){
    const lied=z.real!==z.paper;
    G.score+=300;G.yell(lied?'图上写反了，我改过来！':'这一格，图倒没骗人。',lied?'alert':'calm');
  }
  open(z){
    z.real='空';this.fault=put(!z.tail&&FILL[this.fills]?FILL[this.fills++]():new Hole());
    if(this.prep&&!this.prep.done)this.prep.leave();
    // 提前抽好一管浆，省掉头一下
    if(this.fault.steps.filter(q=>q.k===PU).length>1&&this.spend()){const i=this.fault.steps.findIndex(q=>q.k===PU);this.fault.steps.splice(i,this.fault.steps[i+1].dir>0?2:1);G.yell('浆是现成的，一把灌满！','joy');}
    G.mute();A.clink();this.once('fill','停住了！洞口在上头，拿气压枪灌浆！');
  }
  filled(){
    const z=this.z,s=this.s;this.fault=null;s.strain=0;
    if(s.cracks&&!s.healed){s.healed=1;s.cracks--;G.yell('路面补平了一道！','joy');}
    else if(z.tail)G.yell('填实了。压过去！','joy');
    else this.judge(z);
    this.leave();A.seat();this.shutAt=s.pos;
  }
  seize(z){
    this.stay=-1.6;const s=this.s;s.jam=true;s.opening=0;z.real='实';G.foul();this.stuck=1;A.rock();
    this.lock=G.faults.find(f=>f instanceof Head&&!f.done)||put(new Head(true));this.lock.label='刀盘抱死了';G.yell('是硬土！一停，刀盘就抱死了！','panic');
  }
  freed(){const s=this.s;s.jam=false;s.opening=0;this.lock=null;this.stay=-2.4;}
  cracked(why,n){if(n<3){G.foul();G.yell(n>1?'又塌一块！前面是空的！':'路面塌了一块！前面是空的！','panic');}}
  deeds(){return [[!G.sim.shocks,'空洞一露头就停，一道不裂'],[!this.stuck,'发沉时别停，不让刀盘抱死']];}
  get objective(){
    const s=this.s,z=this.z;
    if(s.jam)return '敲松刀盘';
    if(z?.empty&&s.halted)return '填实空洞';
    if(z?.last)return '最后两环';
    return '核对地层图';
  }
  mini(g){
    const s=this.s,X=strip(g,s),[l,r]=[X.from,X.to];
    // 上面是渡鸦的图，下面是刀盘切出来的
    g.fillStyle='#ddd2ad';g.fillRect(3,5,112,23);g.fillStyle='#17282b';g.fillRect(3,30,112,25);
    const m=X(s.pos);g.fillStyle='#8b7355';g.fillRect(X(Math.max(l,0)),33,Math.max(0,m-X(Math.max(l,0))),19);
    for(const z of this.zones){
      const end=z.empty&&z.done&&!z.tail?z.b:z.b;
      if(z.b<l||z.a>r)continue;
      const a=Math.max(3,X(z.a)),b=Math.min(115,X(end)),mid=(a+b)/2,w=b-a;
      if(!z.tail){
        const e=z.last?Math.min(115,X(20)):b,c=(a+e)/2,air=z.paper==='空';
        g.fillStyle=air?'#f3ecd6':'#a08457';g.fillRect(a,6,e-a,21);
        if(air){g.setLineDash([3,2]);g.strokeStyle='#5b523d';g.lineWidth=1.5;g.strokeRect(a+1.5,7.5,e-a-3,18);g.setLineDash([]);}
        if(e-a>13)tag(g,z.paper,c,17,14,'#231c10','#fff0');
      }
      const q=Math.min(b,m);
      if(z.real&&q>a){
        if(z.empty){
          g.fillStyle='#05090a';g.fillRect(a,33,b-a,19);const k=z.done?1:this.fault?.fill||0;
          g.fillStyle='#b9bcb2';g.fillRect(a,52-19*k,b-a,19*k);if(b-a>13)tag(g,'空',mid,43,13,k>.6?'#1b2526':'#ff8d6c','#fff0');
        }else{
          g.fillStyle='#5d4030';g.fillRect(a,33,q-a,19);g.fillStyle='#ff9a57';
          for(let h=Math.ceil(z.a*2)/2;h<=s.pos&&h<=z.b;h+=.5){const x=X(h);if(x>4)g.fillRect(x-1.5,35,2.5,15);}
          if(q-a>13)tag(g,'实',(a+q)/2,43,13,'#ffe0b0','#fff0');
        }
      }
    }
    X.head(4,55);
  }
}
// 结尾：实测的一张叠在渡鸦那张上
function sheet(){
  const c=document.createElement('canvas'),g=c.getContext('2d'),R=720/20;c.width=800;c.height=420;
  g.fillStyle='#e3d8b4';g.fillRect(0,0,800,420);g.font='900 26px "PingFang SC",sans-serif';g.textAlign='center';g.textBaseline='middle';
  // 旧楼压在上面
  g.fillStyle='#4c5550';g.fillRect(190,34,420,112);for(let i=0;i<8;i++){g.fillStyle=i===4?'#ffce62':'#7b827a';g.fillRect(212+i*49,60,28,34);}
  g.fillStyle='#e3d8b4';g.fillText('旧楼',400,122);g.fillStyle='#6b5a3c';g.fillRect(40,152,720,10);
  g.textAlign='left';g.fillStyle='#4a4231';g.font='800 22px "PingFang SC",sans-serif';g.fillText('渡鸦的图',44,184);g.fillText('咱们打的',44,392);g.textAlign='center';
  g.font='900 30px "PingFang SC",sans-serif';
  for(const z of G.law.zones){
    const x=40+z.a*R,w=(z.b-z.a)*R;
    if(!z.tail){g.fillStyle=z.paper==='空'?'#f6f0dc':'#a98f63';g.fillRect(x,204,w,56);g.strokeStyle='#6b5a3c';g.setLineDash([6,5]);g.strokeRect(x,204,w,56);g.setLineDash([]);g.fillStyle='#2c2416';if(w>30)g.fillText(z.paper,x+w/2,232);}
    g.fillStyle=z.empty?'#15191a':'#6d4634';g.fillRect(x,290,w,72);g.fillStyle=z.empty?'#ff7a56':'#ffdcae';if(w>30)g.fillText(z.empty?'空':'实',x+w/2,326);
    const real=z.empty?'空':'实';if(!z.tail&&real!==z.paper){g.strokeStyle='#c62a12';g.lineWidth=6;g.beginPath();g.moveTo(x+6,254);g.lineTo(x+w-6,210);g.stroke();g.lineWidth=2;}
  }
  return c.toDataURL('image/jpeg',.88);
}
export const intro=[
  man('渡鸦给的地层图，头一格写着硬土。陆姐，照着推就行。'),
  man('……陆姐，土呢？出土口怎么不掉土了？','alert'),
];
export const ending=[
  ()=>({...man('咱们打的记号，和原图一叠……空洞全压在那栋旧楼底下。','alert'),img:sheet()}),
  {text:'留着，给他们看。',mood:'calm'},
];
export function* mission(law){
  const s=G.sim;
  if(!G.hard)G.yell('刀盘发飘，不掉土。前面怕是空的。','alert');
  // 机身上的活，边推边修。没修好就走得慢
  const left=[Plate,Ram,Oil,Head,Clay],soft=[2.4,14.8];
  while(s.pos<s.goal-.002){
    if(law.fault?.done){law.fault=null;law.filled();}
    if(law.lock?.done)law.freed();
    const z=law.z;
    if(!s.jam&&!s.halted&&!G.faults.length){
      // 咬硬土先震松油缸，再来就是刀盘卡了石头
      const late=law.quiet>5.2&&(s.pos>13||left.length>2);
      const hard=z&&!z.empty&&!z.job&&s.pos>z.a+.35&&law.quiet>(z.last?0:2.5);
      const F=hard?(z.last?[Head,Oil,Clay]:[Ram,Oil,Clay]).find(q=>left.includes(q)):!z&&(s.pos>=soft[0]||late)?[Plate,Oil,Ram,Clay].find(q=>left.includes(q)):null;
      if(hard)z.job=1;else if(F)while(soft.length&&soft[0]<=s.pos)soft.shift();
      if(F){left.splice(left.indexOf(F),1);const f=put(F);f.slow=1;law.once('job',f.label+'，走不快。边推边修！');}
    }
    if(law.z&&!law.z.empty)law.once('hard','发沉，还滚石头。这是硬土！');
    yield tick();
  }
  G.go(.7);A.rock();yield .5;G.win();
}
