// 第一场 借热化冰。温度过了蓝线冰才化，掉回去又冻上。这股热留着化冰，还是放掉？
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { V, sm } from '../kit.js';
import { BURST } from './sim.js';
import { Flight, cap, grip, clear, add, wall, peak } from './rule.js';
import { marks } from '../chain.js';
import { Lock, Lip, Burn, Gate, Seal, Crust } from './faults.js';
export const LINE=.55, FROST=.50, STUCK=.30;
const JET=V(...L.jet);

export class Ice extends Flight {
  constructor(g,s){
    super(g,s);
    s.v=s.low=58;s.heat=.44;s.km=s.total=15;
    Object.assign(this,{name:'离云外',ice:.35,crack:0,crust:false,blue:LINE,dripT:0,patience:22,
      road:[wall(11.6,1,30),wall(4.6,4.1,0),peak(.42,30)]});
    this.road[2].hide=true;
  }
  get frozen(){return this.G.faults.filter(f=>f.icy&&!f.done);}
  get job(){const a=this.frozen,c=this.G.cur;return a.includes(c)?c:a.reduce((x,f)=>!x||f.ice>x.ice?f:x,null);}
  // 喷口的火正舔着阀门：收了油，那边的冰照样化
  roast(f){return f.id==='gate'&&this.G.faults.some(b=>b.id==='jet'&&!b.done);}
  phase(f){return f.ice<=STUCK?'open':this.roast(f)||this.s.heat>LINE?'melt':'cold';}
  heating(d){return d+(this.G.faults.some(f=>f.id==='jet'&&!f.done)?.006:0);}
  climb(){
    const c=super.climb();
    // 进气口整圈封死，发动机憋着气，光顶着也一直在沉
    if(this.crust)c.ice=this.s.ease?-.5:-1.1;
    return c;
  }
  block(f){
    if(f.id==='crust')return this.crack>=1?'':'还没裂，只掉冰屑';
    if(f.icy&&f.ice>STUCK&&!f.s.fire)return this.phase(f)==='melt'?'正在化，再等等':'冻住了';
    return f.chill&&!f.st&&this.s.heat>FROST?'太烫，霜挂不住':'';
  }
  deny(f){
    const no=super.deny(f);
    if(no&&f.icy&&(f.s.m==='tap'||f.s.m==='turn')&&this.noteT>.8)this.G.body.guest.shards(this.G.fx,f.hole(),5,1.1);
    return no;
  }
  melt(f,dt){
    const h=this.s.heat,was=f.ice;
    if(this.roast(f)){
      f.ice-=dt*(.10+Math.max(0,h-LINE)*.9);
      // 火一直烤着，阀芯也跟着热起来
      if(f.prep&&!f.force&&this.G.held!==f&&f.ice<=STUCK){f.heat=Math.min(.8,f.heat+.40*dt);f.p=f.heat;}
    }else if(h>LINE)f.ice-=dt*(.13+1.3*(h-LINE));
    else if(h<FROST)f.ice+=dt*.05;
    if(this.G.held===f&&f.s.fire)f.ice-=dt*.35;
    f.ice=cap(f.ice);
    if(was>STUCK&&f.ice<=STUCK){
      this.G.note('冰松了',f.hole(),3);A.clink();this.G.hud.buzz([14,30,14]);this.G.body.guest.shards(this.G.fx,f.hole(),16,1.7);
      if(!this.said){this.said=1;this.G.yell('化开了。趁热。','joy',()=>!f.done);}
    }
    if(was<=STUCK&&f.ice>STUCK){this.G.note('又冻上了',f.hole(),0);A.creak();}
  }
  step(dt){
    super.step(dt);
    const h=this.s.heat;
    if(this.crust){
      // 裂纹烧着才走，凉下来慢慢冻回去
      const was=this.crack;
      if(this.crack<1)this.crack=cap(this.crack+dt*(h>LINE?.105+.25*(h-LINE):h<FROST?-.035:0));
      this.ice=1-.5*this.crack;
      if(Math.floor(was*6)!==Math.floor(this.crack*6)&&this.crack>was){A.creak();this.G.body.guest.shards(this.G.fx,V(-4.3,2.2-4*this.crack,1.4),7,1.6);}
      if(was<1&&this.crack>=1){A.clink();A.thunder();this.shake=.6;this.G.hud.buzz([20,30,60]);this.G.yell('裂纹连上了！','joy');}
    }else this.ice=cap(this.ice+dt*(h>LINE?-.16:h<FROST?.03:0),0,.8);
    for(const f of this.G.faults){
      if(f.done)continue;
      if(f.icy&&f.id!=='crust')this.melt(f,dt);
      if(f.chill&&!f.st&&h>FROST)f.p=Math.max(0,f.p-dt*.8);
    }
  }
  icy(f,name,ice=1){
    f.icy=1;f.ice=ice;f.plain=f.label;
    Object.defineProperty(f,'label',{get(){return this.ice>STUCK?name:this.plain;},set(v){this.plain=v;}});
    const hint=f.hint.bind(f);
    f.hint=()=>{const h=hint();return h&&this.block(f)?[h[0],this.phase(f)==='melt'?'冰正在化':'冻住了，过了蓝线才化']:h;};
    return add(f);
  }
  labels(){
    const F=this.G.faults,a=id=>F.find(f=>f.id===id&&!f.done);
    if(this.G.focus&&!this.G.focus.done)return null;
    if(a('lock')&&a('lip'))return [[a('lock'),'气管　先修能爬高'],[a('lip'),'进气口　先修能多顶']];
    if(a('gate')&&a('jet'))return [[a('gate'),'阀门　冻死了'],[a('jet'),'喷口的火　烤着阀门']];
    return null;
  }
  // 冻着的那处，圈上一截蓝弧就是化了多少
  over(p,g){
    const f=g.cur;if(!f||f.done||g.leave)return;
    const a=g.scr(f.a()),q=f.id==='crust'?this.crack:f.icy?cap((1-f.ice)/(1-STUCK)):1;
    if(q<1&&!f.s.fire)p.gauge(a.x,a.y,marks.R(a,f),q,this.phase(f)==='melt'?'#8fdcff':'#5b8ba3');
  }
  words(){
    const h=this.s.heat,f=this.job,c=['#8fdcff','#ffcd77'];
    if(this.crust)return this.crack>=1?['裂纹连成一圈了','#9cf4dc']:[`裂纹走了 ${Math.floor(this.crack*100)}%`+(h>LINE?'':'，凉了不走'),h>LINE?c[1]:c[0]];
    if(f&&!(this.next&&this.s.km-this.next.at<1.6)&&!this.wall){
      const p=this.phase(f);
      return p==='open'?['冰松了','#9cf4dc']:p==='melt'?[(this.roast(f)?'火在烤冰 ':'冰在化 ')+Math.floor(cap((1-f.ice)/(1-STUCK))*100)+'%',c[1]]:['没到蓝线，冰不化',c[0]];
    }
    return super.words();
  }
  deed(s){const x=s.log.filter(e=>e.who==='wall').reduce((a,e)=>a+e.x,0);return [!s.surges&&x<4,s.surges?'一次都不断火，就是 S':'风往下压时不减速，就是 S'];}
  get reminder(){return this.crust?'温度在蓝线以上，裂纹才往前走。快过热时可以先减速，再接着烧。':'';}
  show(g,dt,G){
    const m=this.crust?this.crack:0;
    g.ice(this.crust?1.45-.45*m:G.scene?.2+.9*sm(.2,3.4,G.sceneT):this.ice,this.crust?m:0,G.faults,this);
    if(dt<=0||G.over)return;
    const v=G.faults.find(f=>f.icy&&!f.done&&f.ice>.05&&this.roast(f));
    if(v&&(this.fireT=(this.fireT||0)-dt)<=0){
      this.fireT=.035;const b=v.hole(),k=Math.random(),p=JET.clone().lerp(b,k),d=b.clone().sub(JET);p.y+=.42*Math.sin(k*Math.PI);p.z+=.22;
      G.fx.add({ty:1,x:p.x,y:p.y,z:p.z,vx:d.x*1.1,vy:d.y*1.1+.2,vz:.15,life:.34,c:[4.2,1.3,.24],a:.8,s0:.2,s1:.07});
      if(k<.4)G.fx.steam(b,1,{vx:.2,vy:.9,vz:.4,life:.7,a:.34,s1:.5});
      if(k<.3)g.drips(G.fx,b,.18,2);
    }
    if(this.s.heat>LINE&&(this.dripT-=dt)<=0){
      this.dripT=.07;
      if(this.ice>.04)g.drips(G.fx,V(L.fanX-.55,-1.9,1.1),.5,2);
      for(const f of G.faults)if(f.icy&&!f.done&&f.ice>.05)g.drips(G.fx,f.hole(),.16,2);
    }
  }
}

export function* thaw(){
  const r=G.rule,s=G.sim;
  r.icy(new Lock(),'气管冻住了');r.icy(new Lip(),'进气口冻住了');
  yield 0;yield 1.2;G.yell('温度过了蓝线，冰才化。','calm',()=>r.frozen.length>1);
  yield clear;yield .9;
  // 留火还是灭火
  r.icy(new Gate(),'阀门冻死了');add(new Burn());A.squall();
  G.yell('喷口着了。那火正好烤着阀门……','alert',()=>r.job&&r.roast(r.job));
  yield clear;yield .6;
  const b=new Seal();b.chill=1;add(b,'轴承发红');
  G.yell('冰处理完了，轴承倒烧红了。','alert',()=>!b.done&&!b.st);
  yield clear;
  // 最后一片下沉气流：冰沿整圈封住进气口
  yield ()=>s.km<=4.9;
  A.squall();r.crust=true;const c=new Crust();c.icy=1;c.ice=0;add(c);
  G.yell('整圈都封上了。再烧一会儿，它自己会裂。','alert',()=>r.crack<.4);
  yield clear;
  r.crust=false;r.ice=0;r.crack=0;r.road=[];r.overdue=0;r.dash=true;r.boost=5;A.burst();A.rise();
  for(const [y,z] of [[1.7,1],[.4,2],[-1.2,1.5],[1.9,-.4],[-.4,2]])G.body.guest.shards(G.fx,V(-4.3,y,z),20,3.4);
  G.hud.buzz([30,20,60]);G.yell('通了！抬头！','joy');
  yield 1.7;G.win();
}
export { BURST, grip };
