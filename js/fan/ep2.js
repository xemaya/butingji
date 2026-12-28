// 第二场 借尾流。影子先到，风后到。风里拧、敲、拉会滑手，喷、焊、抽照样能做。风尾是顺风，加速就能借它爬高。
import { S as A } from './audio.js';
import { G } from './game.js';
import { sm } from '../kit.js';
import { Flight, cap, grip, clear, add, wall } from './rule.js';
import { Lock, Lip, Pump, Burn, Duct } from './faults.js';
export const HIT=1.5, TAIL=3, PAIR=2.4;
const SLIP=new Set(['turn','tap','pull','fit']);
export class Wake extends Flight {
  constructor(g,s){
    super(g,s);
    s.v=s.low=56;s.heat=.42;s.km=s.total=15;
    // t 是离下一阵风还有几秒；负的就是正在吹、刚吹过
    Object.assign(this,{name:'离圈外',on:false,t:99,warn:g.hard?2.4:3,q:[],n:0,dir:1,state:'calm',steady:1,sum:0,held:0,caught:0,trio:false,
      patience:26,road:[wall(8.2,.8,34),wall(1.5,.9,74)]});
  }
  // 发动机带伤，借到的风就少
  get tail(){return this.state==='tail'&&!this.s.ease&&this.s.surge<=0&&!this.G.scene;}
  climb(){
    const s=this.s,c=super.climb();
    if(this.state==='hit'){
      for(const k in c)if(c[k]>0)c[k]=0;
      if(s.ease){delete c.ease;delete c.wall;c.hold=-1.3;}else c.gust=-(this.G.hard?6:4.2);
    }else if(this.tail){delete c.calm;c.gain=(this.G.big?6.2:3.1)*(1-.55*Math.min(1,s.lift))*(.45+.55*this.steady);}
    return c;
  }
  heating(d){
    if(this.state==='hit')return this.s.ease?-.05:.14;
    return this.tail?.02:d;
  }
  pace(v){return super.pace(this.tail?v+.14:v);}
  block(f){return this.state==='hit'&&SLIP.has(f.s.m)?'风里拿不稳':'';}
  gain(f){return (this.state==='warn'||this.state==='hit')&&SLIP.has(f.s.m)?-3:0;}
  send(t,n=1){this.on=true;this.t=t;this.q=Array(n-1).fill(PAIR);this.side();}
  side(){this.n++;this.dir=this.n%2?1:-1;}
  tick(dt){
    if(!this.on)return;
    const was=this.state;this.t-=dt;const t=this.t;
    if(t<=-HIT&&this.q.length){
      // 前一架刚过，后一架的影子已经压过来
      this.t+=HIT+this.q.shift();this.judge();this.side();this.state='warn';A.whoosh();return;
    }
    this.state=t>this.warn?'calm':t>0?'warn':t>-HIT?'hit':t>-HIT-TAIL?'tail':'calm';
    if(this.state==='warn'&&was!=='warn')A.whoosh();
    if(this.state==='hit'){
      if(was!=='hit'){
        A.squall();this.sum=this.held=0;this.G.hud.buzz(this.s.ease?18:[40,30,60]);this.shake=this.s.ease?.25:.9;
        const f=grip.t;
        if(f&&!f.done&&this.block(f)){this.G.note('滑开了，拧好的还在',f.a(),1);this.G.slip();if(f.hd)f.up();this.G.free();}
      }
      this.sum+=dt;if(this.s.ease)this.held+=dt;
    }
    if(was==='hit'&&this.state==='tail'){this.judge();A.rise();this.G.big=this.trio;}
    if(this.state==='calm'&&(was==='tail'||was==='hit')){this.on=false;this.t=99;}
  }
  judge(){this.steady=this.sum?cap(this.held/this.sum):1;if(this.steady>.6)this.caught++;else{this.G.miss++;this.missed=(this.missed||0)+1;}}
  get swift(){return this.on?1:2;}
  deed(s){return [!this.missed&&!s.surges&&this.share>=.78,this.missed?'每道影子到了都先减速，就是 S':s.surges?'一次都不断火，就是 S':`顺风借到 ${Math.round(this.share*100)}%，借满八成就是 S`];}
  step(dt){super.step(dt);this.tick(dt);if(this.state==='tail'&&!this.G.scene){this.windy=(this.windy||0)+dt;if(this.tail)this.rode=(this.rode||0)+dt;}}
  // 顺风一共吹了多久，加速借到了几成
  get share(){return this.windy?this.rode/this.windy||0:0;}
  scene(t){
    // 开场：影子扫过机头，一秒后机身猛地一歪，螺栓跳出来
    const T=t-.7;this.state=T<0?'calm':T<1.6?'warn':T<2.5?'hit':T<4.2?'tail':'calm';this.t=T<1.6?this.warn*(1-T/1.6):-(T-1.6);
    if(T>=1.6&&!this.jolt){this.jolt=1;A.squall();this.shake=1.2;const p=this.G.body.lock.position;this.G.fx.spark(p,22,3);this.G.fx.steam(p,8,{vx:1,vy:.8,vz:.8,life:.8,a:.5,s1:.6});this.G.body.lock.rotation.z=1.1;}
    if(T>=.1&&!this.whoo){this.whoo=1;A.whoosh();}
  }
  spool(dt){
    super.spool(dt);
    const w=this.state,to=w==='warn'?.05*sm(this.warn,.2,this.t):w==='hit'?(this.s.ease?.045:.13)*(1+.25*Math.sin(this.G.now*31)):0;
    this.lean+=(to*this.dir-this.lean)*(1-Math.exp(-dt*(w==='hit'?9:3)));
  }
  labels(){
    const F=this.G.faults,a=id=>F.find(f=>(f.kind||f.id)===id&&!f.done);
    if(this.G.focus&&!this.G.focus.done)return null;
    if(a('lock')&&a('jet'))return [[a('lock'),'气管　怕风，拧到一半会滑'],[a('jet'),'喷口　风里也能喷']];
    if(a('lip')&&a('oil'))return [[a('lip'),'电缆　怕风'],[a('oil'),'换油　风里也能做']];
    return null;
  }
  show(g,dt,G){
    const w=this.state,u=g.u,k=w==='warn'?1-this.t/this.warn:w==='hit'?1:0;
    u.dir.value=-this.dir;u.pos.value=w==='warn'?-1.7+1.7*k:w==='hit'?-1.5*this.t/HIT:-2;
    u.dark.value=w==='warn'?Math.min(1,k*3):w==='hit'?1:0;
    const gust=w==='hit'?1:w==='tail'?(G.sim.ease?.15:.5):0;
    u.gust.value+=(gust-u.gust.value)*Math.min(1,dt*7);
    for(let i=0;i<3;i++)g.fly(G,i,this.trio?k*1.25-.1*i:i?0:w==='warn'?k*1.02:0,this.dir,i*.07);
    for(let i=0;i<3;i++)if(G.state==='win')g.drones[i].visible=false;
  }
  // 一道道影子从右边开过来，后面拖着风
  chart(g,ink,{X0,Y,t}){
    if(!this.on||G.scene)return;
    const y=Math.max(12,Y(this.s.v)-9);let at=this.t;
    for(let i=0;i<=this.q.length;i++){
      const x=X0+at*19;
      if(at>-.2&&x<156){ink.bird(g,x,y,.75,at<this.warn?'#ff8a5c':'#d5e2e6');g.fillStyle=at<this.warn?'#ff8a5c44':'#d5e2e622';g.fillRect(x+7,y-4,HIT*19,30);}
      if(i<this.q.length)at+=HIT+this.q[i];
    }
    if(this.state==='hit'||this.state==='tail'){
      const c=this.state==='hit'?'#ff8a5c':'#9cf4dc';g.strokeStyle=c;g.lineWidth=1.8;
      for(let i=0;i<4;i++){const q=(t*60+i*31)%120,yy=Y(this.s.v)-9+i*6;g.beginPath();g.moveTo(this.state==='hit'?145-q:10+q,yy);g.lineTo(this.state==='hit'?133-q:22+q,yy);g.stroke();}
    }
  }
  words(){
    const w=this.state,more=this.q.length;
    if(w==='hit')return ['乱流打过来了','#ffb08f'];
    if(w==='warn')return [more?`影子近了，后面还有 ${more} 架`:'影子近了','#ffb08f'];
    if(w==='tail')return [this.tail?'顺风正托着飞机':'顺风，还剩 '+Math.max(0,HIT+TAIL+this.t).toFixed(1)+' 秒','#9cf4dc'];
    return super.words();
  }
  get reminder(){return this.state==='hit'?'风里别拧、敲、拉。喷、焊、抽油能接着做。':'影子到了先减速。风过以后有三秒顺风，这时加速爬得最快。';}
}
export function* wind(){
  const r=G.rule,s=G.sim;
  G.big=false;yield 0;r.state='calm';
  add(new Lock());add(new Burn());r.send(r.warn+3.2);
  yield ()=>r.state==='warn'||clear();G.yell('又一架。来得及干完再干。','alert',()=>r.state==='warn');
  yield ()=>r.state==='calm'&&!r.on;
  yield clear;yield .8;
  // 两架连着来
  add(new Pump());add(new Lip(),'电缆卷进来了');r.send(r.warn+1.6,2);
  G.yell('后面还跟着一架。','alert',()=>r.q.length>0);
  yield ()=>!r.on;yield clear;
  // 没活了就把剩下的路飞完，山口前三架编队压上来
  let extra=0;
  while(s.km>5.0){if(!r.on&&s.km>7.4&&!extra){extra=1;r.send(r.warn+.8);}yield .1;}
  yield ()=>!r.on;
  r.trio=true;r.send(r.warn+.5,3);add(new Duct());
  G.yell('那个口子太高，靠自己上不去。借它们一把。','alert',()=>r.state!=='tail');
  yield ()=>s.km<=r.road[1].at-.9;
  r.done=true;
  yield ()=>s.km<=0;G.big=false;G.win();
}
