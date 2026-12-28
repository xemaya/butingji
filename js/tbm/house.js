// 04-2 危楼救援。空当里卸压修顶缸，或带着伤推进，用平衡泵撑过柱脚。
import {V,clamp,damp} from '../kit.js';
import {G} from './game.js';
import {S as A} from './audio.js';
import {L} from './layout.js';
import {Rule,man,lu} from './beats.js';
import {Prep} from './faults.js';
import {PU} from './tools.js';
import {strip,tag,W} from './dial.js';
import {Balance} from './e2-pump.js';
import {worklist,site,build,damaged,release} from './e2-jobs.js';
import {room,animateRoom,answerShot} from './e2-room.js';

const pillars=()=>[
  {from:4.6,a:7,b:10.5,edge:13.85,parts:[['loose',-1],['pad',-1]],say:'左边的垫板滑了！停推修，还是扶着过？'},
  {from:14,a:17,b:21,edge:25.5,parts:[['split',1],['leak',-1]],say:'右边开裂，左边漏油！先救哪头？'},
  {from:25.6,a:29,b:35,edge:37.1,parts:[['fall',-1],['pin',1]],say:'三楼的杯子在滑！这根柱子可真宽。'},
];
const alive=f=>!f.done&&!f.dead;
export class Law extends Rule{
  constructor(g,s){
    super(g,s);
    s.goal=s.limit=38;s.span=s.hard?258:300;
    this.pillars=pillars();
    this.passed=this.carried=this.bore=this.slide=this.velocity=this.sit=0;
    this.jobs={};this.tasks=worklist.map(a=>a.slice());
    this.A=[6,3];this.S=[10,6];this.won=0;
    this.room=room(g);
  }
  shot(){
    if(G.hud.calling)return G.fit({l:G.w*.13,r:G.w*.87,t:G.h*.04,b:G.h*.67},V(-3.54,4.24,1.96),4.68,1.62,V(.12,.05,1));
    return {at:V(-1.32,1.75,.32),n:V(.32,.079,1),d:Math.max(16.45,23*G.h/G.w),x:G.w*.523,y:G.h*.40};
  }
  scene(dt){
    const s=this.s;
    s.sick[0]=1;s.tilt=damp(s.tilt,-.51-.17*Math.sin(G.now*3),2.6,dt);s.swing=.74;
  }
  onFrame(dt,g){animateRoom(this,g);}
  winShot(g){return answerShot(g,this);}
  get next(){return this.pillars[this.passed];}
  get under(){const p=this.next;return !!p&&this.s.pos>=p.a&&this.s.pos<p.b;}
  get hurts(){return this.next?.jacks?.filter(alive)||[];}
  get working(){return G.faults.filter(alive);}
  get stopJob(){return this.working.find(f=>f.park);}
  get near(){return !!this.next&&this.next.a-this.s.pos<=1.12;}
  // 损伤不能隔着柱子修。只暂时撤下工位，出柱后按离手前的进度继续。
  carry(p){
    const f=this.hurts;
    if(!f.length||this.bal)return;
    if(f.includes(G.cur)){
      G.free();G.cur=null;G.leave=0;G.go(.32);
    }
    G.faults=G.faults.filter(q=>!f.includes(q));
    p.waiting=f;
    this.bal=G.add(new Balance());
    G.yell('用气压枪，往低的那边滑！','alert');
  }
  resume(p,passed){
    if(!this.bal)return;
    // 只给真正持续托过重量的那一下计分，点一下圈或没扶住都不算。
    if(passed&&G.cur===this.bal&&p.lifted>(p.b-p.a)*.7&&p.before===this.s.shocks){
      this.bal.next(Math.max(Math.abs(p.min),Math.abs(p.max))<.32?4:3);
    }else this.bal.quit();
    if(G.cur===this.bal){G.free();G.cur=null;G.leave=0;G.go(.48);}
    this.bal=null;
    for(const f of p.waiting){
      if(passed){
        release(f,p);
        f.edge=p.edge;
      }
      G.faults.push(f);
    }
    p.waiting=null;
  }
  approach(){
    const s=this.s,p=this.next;
    if(!p)return;
    if(!p.jacks&&s.pos>=p.from){
      p.jacks=p.parts.map(([k,side])=>damaged(k,side));
      G.yell(p.say,'alert');A.creak();G.hud.buzz([19,42,26]);
    }
    if(!p.jacks)return;
    if(!this.hurts.length&&!p.entered&&!p.prime&&s.pos<p.a-.28){
      p.prime=G.add(new Prep({at:L.Bal,key:'return'+this.passed,label:'给顶缸打油',
        steps:[{k:PU,m:'pump',oil:'new',dir:-1,h:'把卸出的油推回去'}]}));
      G.yell('能走了！打回卸出的油，顶缸就有力了。','calm');
    }
    if(!this.under&&s.halted&&s.gear<.05&&s.pos<p.a)this.resume(p,false);
    else if(this.near&&(!s.halted||this.under))this.carry(p);
    if(this.under&&!p.entered){
      p.entered=true;p.before=s.shocks;p.wounded=this.hurts.length;
      p.min=1;p.max=-1;p.lifted=0;p.leftTime=0;p.stress=0;
      p.charged=!!p.prime?.done;
      if(p.prime&&!p.prime.done){
        p.prime.leave();if(G.cur===p.prime){G.free();G.cur=null;G.go(.31);}
      }
      A.rock();G.hud.buzz(36);
      if(!this.bal)G.yell('柱脚压下来了！别停！');
    }
    if(s.pos>=p.b){
      if(this.bal){
        this.bore++;
        this.resume(p,true);
        if(p.before===s.shocks&&p.lifted>1)this.carried++;
        G.yell(p.leftTime>(p.b-p.a)*1.08&&this.passed===0?'垫板顶回去了，快拧紧！':'钻出来了！趁没压着，把油缸修好。','joy');
      }else G.yell(this.passed<2?'过去了！前面还有柱子。':'最宽的那根也过了！','joy');
      A.seat();p.after=s.shocks;
      this.passed++;
    }
  }
  work(){
    const s=this.s,open=this.working;
    s.limit=s.goal;
    for(const f of open)if(f.edge!=null)s.limit=Math.min(s.limit,f.edge);
    for(const [at,edge,key] of this.tasks)if(!this.jobs[key]&&s.pos>=at)s.limit=Math.min(s.limit,edge);
    if(this.bal||open.length>=2||this.hurts.length)return;
    const row=this.tasks.find(([at,,key,,dep])=>{
      if(this.jobs[key]||s.pos<at||dep&&!this.jobs[dep]?.done)return false;
      if(open.length&&(key==='scan'||key==='level'||open.some(f=>f.blind||f.park)))return false;
      const a=site(key,this);
      return open.every(f=>{
        const b=f.mid?f.mid():f.pos;
        return Math.hypot((a.x-b.x)*.95-(a.z-b.z)*.30,a.y-b.y)>2.52;
      });
    });
    if(!row)return;
    const [,edge,key,say]=row;
    const f=this.jobs[key]=build(key,this);
    f.task=key;f.edge=edge;
    if(key==='level')f.park=true;
    if(say&&(f.park||!G.cur&&G.hud.sayT<=0))G.yell(say,'alert');
  }
  load(dt){
    const s=this.s,p=this.next,under=this.under,hurts=this.hurts;
    const l=hurts.filter(f=>f.side<0).length,r=hurts.length-l;
    s.sick[0]=+!!l;s.sick[1]=+!!r;
    s.load=damp(s.load,+under,6,dt);
    s.swing=(under?.97:.27)*(hurts.length?1:.26)*(s.halted?.35:1);
    const push=this.bal?.k||0;
    if(under){
      // 压力沿柱脚从一只顶缸移向另一只。只救好一头时，楼总是向没修好的一头沉。
      const x=(s.pos-p.a)/(p.b-p.a);
      let tilt=0;
      if(hurts.length===1)tilt=hurts[0].side*.268;
      else if(hurts.length===2){
        tilt=l===2?-.384:this.passed===1?.491*Math.tanh(10*(.49-x)):-.53*Math.cos(2.72*Math.PI*x);
      }
      const load=tilt*(s.hard?1.14:1)+.074*Math.sin(3.1*this.t);
      s.tilt+=dt*(load-push*.99-(hurts.length?.061:1.2)*s.tilt);
      p.min=Math.min(s.tilt,p.min);p.max=Math.max(s.tilt,p.max);
      if(Math.abs(push)>.09&&Math.sign(push)===Math.sign(load)){
        p.lifted+=dt;
        if(push<0)p.leftTime+=dt;
      }
      const off=Math.abs(s.tilt);
      // 高压持续压着同一边会留下裂缝。正在往回扶时不再挤压那道缝。
      const easing=push*s.tilt>0&&Math.abs(push)>.69;
      p.stress=clamp(p.stress+dt*(easing?-1.28:Math.max(0,off-.122)*1.89-(off<.086?.12:0)));
      if(!hurts.length&&!p.charged)s.drag=.68;
      if(s.gear<.16){
        this.sit+=dt/(s.hard?3.22:3.95);
        if(s.haltTime>.5)this.once('sit','别停！楼往下坐了，快推进！','panic');
      }else this.sit=Math.max(0,this.sit-dt*.98);
      if(this.sit>=1){s.crack('sit');this.sit=0;p.stress=0;s.tilt*=.33;}
      else if(off>=1||p.stress>=1){s.crack('tilt');s.tilt*=.33;p.stress=0;}
      s.strain=Math.max(this.sit,p.stress,Math.abs(s.tilt)*.93);
      if(this.t>(this.shed||0)){
        const x=s.tilt>0?1.04:-4.24;
        G.fx.smoke(V(x,3.05,2),2,.14,{c:[.31,.29,.24],vx:-.45,vy:-.53,s0:.04,s1:.23,life:.58,a:.55});
        this.shed=this.t+.17;
      }
    }else{
      this.sit=Math.max(0,this.sit-dt*.8);
      s.tilt=damp(s.tilt,(r-l)*.118-push*.21,2.45,dt);
      s.ease(dt,.94);
    }
    s.sag=damp(s.sag,.22*s.cracks+this.sit*.83,4,dt);
    // 瓷杯有惯性。楼扶回正位才停住，反向发力能把滑到桌沿的杯子救回来。
    this.velocity+=dt*(s.tilt*1.42-this.velocity*1.7);
    this.slide=clamp(this.slide+dt*this.velocity,-.34,.44);
    if(this.slide===-.34||this.slide===.44)this.velocity*=.2;
  }
  step(dt){
    this.approach();
    this.work();
    const s=this.s;
    s.feed=this.bal?1:this.working.some(f=>!f.prep&&!f.unloaded&&!f.side)?.76:1;
    // 两头刚卸过压，泵油还没送回之前推进缸使不上全力。
    const oil=this.next?.prime;
    s.drag=oil&&!oil.done?.61+.39*oil.p:1;
    this.load(dt);
    if(G.hud.sayT>0&&G.hud.pals){
      const text=G.hud.e.say.textContent;
      if((G.scanning&&text.includes('探针'))||(!s.halted&&text.includes('快推进'))||
         (this.jobs.level?.done&&text.includes('停下'))||
         (s.halted&&this.hurts.length&&text.includes('停推修')))G.mute();
    }
    if(this.jobs.repairWall?.done&&!s.healed&&s.restore()){
      G.yell('裂缝合上了！','joy');A.seat();
    }
  }
  turned(on){if(on&&this.under){G.foul();G.yell('柱子正压着！快推进！','panic');}}
  balked(){if(!this.under)this.once('stop','先点停推，等刀盘停稳。');}
  cracked(why,n){
    if(n>=3)return;
    if(!this.s.healed&&!this.tasks.some(q=>q[2]==='repairWall')){
      const pos=this.next?.b??this.s.pos;
      this.tasks.unshift([pos,this.next?.edge??37.9,'repairWall','墙裂了，赶紧打浆补好！']);
    }
    G.yell(why==='sit'?'楼压下来了，快推进！':this.s.tilt<0?'左墙裂了，快往左托！':'右墙裂了，快往右托！','panic');
  }
  deeds(){return [[!G.sim.shocks,'把楼扶稳，一道都别裂']];}
  get objective(){
    if(this.under)return this.bal?'扶稳，别停':'推进过柱';
    if(this.stopJob?.task==='level')return '锁住四缸';
    if(this.stopJob)return '探空心管片';
    if(this.bal)return '准备扶楼';
    if(this.hurts.length)return this.s.halted?'卸压修顶缸':'修缸或扶楼';
    return this.passed>=3?'推出楼底':'撑住楼脚';
  }
  get instruction(){
    if(this.under&&this.s.halted)return '快推进，楼在下沉';
    if(this.bal)return G.cur===this.bal?'往低的那边滑':'气压枪点平衡泵';
    if(this.stopJob&&!this.s.halted)return '点停推';
    if(this.hurts.length&&!this.s.halted)return '停推修，或推进扶楼';
    if(this.s.halted&&!this.hurts.length&&!this.stopJob)return '点推进';
    return '';
  }
  mini(g){
    const s=this.s,X=strip(g,s,{behind:2.1,span:8.3}),x0=X(s.pos);
    g.save();g.translate(W/2,12);g.rotate(s.tilt*.14);g.fillStyle='#59645f';g.fillRect(-W,-20,W*2,23);
    for(let i=0;i<9;i++){g.fillStyle=i===5?'#fff3b4':i%3===1?'#2a3536':'#d9a95a';g.fillRect(-52+i*12.5,-8,6,6);}
    g.restore();
    g.fillStyle='#2b241d';g.fillRect(0,40,W,20);
    for(const p of this.pillars){
      const a=X(p.a),b=X(p.b);if(b<0||a>W)continue;
      const on=s.pos>=p.a&&s.pos<p.b;g.fillStyle=on?'#ff8b45':'#c2b28c';g.fillRect(a,13,b-a,27);
      g.fillStyle='rgba(0,0,0,.25)';for(let x=a+5;x<b-3;x+=8)g.fillRect(x,16,2,21);
      if(b-a>16&&(a+b)/2>8&&(a+b)/2<110)tag(g,'柱',(a+b)/2,26,13,'#1f170b','#fff0');
    }
    g.fillStyle='#ffc93f';g.beginPath();g.roundRect(x0-24,43,26,12,4);g.fill();
    X.head(41,57);
  }
  stat(){return {passed:this.passed,carried:this.carried};}
}
export const intro=[
  lu('我看见你了！这栋楼我来撑！','alert'),
  man('渡鸦还说搬空了。三楼那束手电，一直在晃！','alert'),
];
export const ending=[
  man('三楼朝咱们闪了两下！','joy'),
  lu('楼稳了。走，接那两个工友。','joy'),
];
export function* mission(law){
  const s=G.sim;
  yield ()=>law.jobs.level?.done&&s.pos>=s.goal-.002;
  s.safe=true;s.swing=0;s.tilt=0;
  law.won=G.now;A.seat();G.win();
  G.end=3.18;
}
