// 第四场 热迹诱敌。先拆掉追踪器，追兵就只认热气。故意烧热引它们贴上来，灯全亮了再减速。
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { V, lerp, sm } from '../kit.js';
import { Flight, cap, grip, clear, add, wall } from './rule.js';
import {repair,inspect} from './work.js';
import {Drop,launch} from './e4-drop.js';
import {tiePoint} from './freight.js';
import { Lock, Burn, Line, Net, Core, Seal, Pump } from './faults.js';
// 相撞那几秒按画面摆：R 是画面往右，HUB 是撞在哪
const R=V(.79,0,.61), HUB=V(6.9,.55,1.5), HITS=.95, END=2.7, LOOP=2;
const spot=(r,u,z=0)=>HUB.clone().addScaledVector(R,r).add(V(-.61*z,u,.79*z));

export class Chase extends Flight {
  constructor(g,s){
    super(g,s);
    s.v=s.low=71;s.heat=.48;s.km=s.total=40;
    Object.assign(this,{name:'离空投区',n:3,near:.42,seen:.05,tracked:true,cool:0,hitT:0,lure:'',take:1,lamps:0,windT:0,beat:0,beepT:0,wide:0,gone:0,errs:0,early:0,late:0,
      loop:null,trophy:0,rounds:0,patience:28,window:g.hard?1.31:1.87,road:[wall(32,.8,43),wall(21.2,.9,44),wall(6.2,1,45)]});
  }
  get busyHands(){return !!(this.gone||this.lure&&this.lure!=='off'||this.drop?.eject);}
  get cinematic(){return !!(this.gone||this.drop?.eject);}
  get why(){return this.specialWhy||super.why;}
  viewShot(g){return this.drop?.eye(g);}
  onFrame(){this.drop?.frame();}
  pace(v){return this.drop?0:super.pace(v);}
  readings(){
    const d=this.drop;
    if(!d)return {};
    return {measure:'已空投',main:d.index,unit:'/ 2 辆',rateLabel:d.loop?'复飞中':'',
      objective:this.todo||'解开货锁',bar:d.index*.5,progress:this.s.ratio,
      progressLabel:'高度',mini:g=>d.scope(g)};
  }
  get net(){return this.G.faults.find(f=>f.id==='net'&&!f.done);}
  climb(){
    const c=super.climb();
    if(this.n&&this.rounds>3)c.chase=-(this.rounds-3)*.7; // 一直绕着不肯引，它们越贴越紧
    if(!this.lure&&this.n&&this.near>.62&&!this.s.index)c.chase=-(this.near-.62)*4;
    return c;
  }
  heating(d){
    if(this.drop)return d*.78;
    // 引的时候火开大，烧得快一点；凉也凉得快一点
    if(this.lure==='lamps'||this.lure==='wind')return d>0?d*.6:d; // 贴住以后稳着火候等灯，不会一等就断火
    if(this.lure&&this.lure!=='off')return d>0?d*1.25:d;
    return d;
  }
  block(f){return f.id==='net'&&!f.free?'绷得太紧':'';}
  deny(f){return f.id==='net'?false:super.deny(f);}
  step(dt){
    if(this.drop){
      this.drop.tick(dt);
      if(!this.drop.eject && G.faults.some(f=>f.t>42&&!f.done)){
        this.specialWhy='舱门没打开，飞机飞过了营地';this.down=true;
      }
      if(this.impact&&(this.impact.left-=dt)<=0)this.impact=null;
      return;
    }
    super.step(dt);
    const s=this.s,g=this.G;
    this.beat=Math.max(0,this.beat-dt*7);
    if(this.loop&&!(this.lure==='off'&&!clear()))this.fly(dt);
    if(this.errs>=3){this.specialWhy='三次没能甩掉追兵，运输机被撞坏了';this.down=true;return;}
    if(!this.n)return;
    if(this.lure){
      if(this.lure==='near'){
        this.coldTime=this.s.ease?(this.coldTime||0)+dt:0;
        if(this.coldTime>5.5&&!this.noHeat){this.noHeat=true;g.yell('得加速，尾焰热了它才追过来！','alert',()=>s.ease);}
        if(this.coldTime>16){this.ram(14);this.coldTime=0;this.noHeat=false;}
      }
      return this.bait(dt);
    }
    // 追的是热气。追踪器还在的时候，凉透了它们也只退开一会儿。
    if(s.ease||s.heat<.5)this.cool+=dt;else this.cool=Math.max(0,this.cool-dt);
    let to=cap((s.heat-.40)*1.7,.06,.86);
    if(s.ease)to=Math.min(to,.12);
    if(this.tracked&&this.cool>3.2){to=Math.max(to,.52);if(this.cool>7)this.cool=0;}
    if(!this.tracked)to*=.75;
    this.near+=Math.sign(to-this.near)*Math.min(Math.abs(to-this.near),dt*(to<this.near?.20:.075));
    if(this.near>.80&&!s.index){if((this.hitT+=dt)>1.6){this.hitT=0;this.near=.5;this.ram(9);}}else this.hitT=0;
  }
  // 贴近 → 一盏一盏亮 → 全亮以后扑上来。减速只有在全亮以后才甩得掉。
  begin(k){this.noHeat=false;this.coldTime=0;this.lure='near';this.take=k;this.lamps=0;this.windT=0;this.near=cap(this.near,.27,.43);}
  bait(dt){
    const s=this.s,g=this.G;
    if(this.lure==='off'){this.near+=(.25-this.near)*Math.min(1,dt*2);return;}
    if(this.lure==='near'){
      // 甩不掉就不能带进营地：绕一圈接着引，引到几成还算几成
      if(s.km<2.2&&!this.loop){this.loop={t:0,left:LOOP,from:s.km};if(!this.rounds++)g.yell('不能把它们带进营地。绕着接着引。','alert');}
      const pull=s.surge>0?-.3:s.ease?-.16:cap((s.heat-.44)*.62,-.05,.21);
      this.near=cap(this.near+dt*pull,.08,1);
      if(this.near>=1){this.lure='lamps';this.lamps=0;this.windT=this.take>1?.7:.9;A.clink();g.hud.buzz(18);}
      return;
    }
    if(this.lure==='lamps'){
      if(s.surge>0)return this.scatter('断火了，热气没了，它们也散了。');
      if(s.ease)return this.scatter('早了，它们散开了。');
      if((this.windT-=dt)<=0){
        this.lamps++;this.beat=1;this.beepT=0;A.tn(560+240*this.lamps,.16,.17,'square');g.hud.buzz([20,40,20]);
        if(this.lamps<this.take)this.windT=1.5+Math.random()*.9;
        else{this.lure='wind';this.windT=this.window;A.whoosh();}
      }else if(this.lamps&&(this.beepT-=dt)<=0){this.beepT=.42;this.beat=.7;A.tn(620,.06,.08,'square');}
      return;
    }
    // 全亮了，正在扑过来
    const k=1-(this.windT-=dt)/this.window;
    if((this.beepT-=dt)<=0){this.beepT=.24-.15*k;this.beat=1;A.tn(820+800*k,.07,.15,'square');}
    if(s.ease){this.crash();return;}
    if(this.windT<=0){
      this.late++;this.errs++;this.ram(15);
      g.fx.pop(V(L.jet[0]+.9,.4,1),4,[6,2.2,.6]);g.fx.smoke(V(L.jet[0]+.7,.4,1),12,.05);s.heat=Math.max(.5,s.heat-.12);
      if(!g.faults.some(f=>f.id==='lock'&&!f.done))add(new Lock());
      this.away('晚了一步，撞上机翼了！');
    }
  }
  scatter(text){this.early++;this.errs++;this.hit(2+3*this.early,'early');this.away(text);}
  // 没甩掉：右上先画出绕行的航线，再把这段路算进去
  away(text){
    const s=this.s,g=this.G;
    this.lure='off';this.lamps=0;this.near=.55;A.tn(620,.34,.13,'triangle',210);g.yell(text,'alert');
    this.loop={t:0,left:LOOP,from:s.km};
  }
  fly(dt){
    const q=this.loop,s=this.s;q.t+=dt;
    if(q.t<1.8)return;
    // 航线画完，路程才开始往上加；前面的风墙跟着挪远
    const d=Math.min(q.left,dt*1.6);q.left-=d;s.km+=d;s.total=Math.max(s.total,s.km);
    if(q.left<=0){this.loop=null;if(this.lure==='off'){this.G.yell('绕一圈，再来。','calm');this.begin(this.take);}}
  }
  ram(v){
    const g=this.G,f=grip.t;
    this.hit(v,'ram');A.burst();A.thunder();g.fx.spark(V(L.jet[0]+.5,.5,1),20,3.4,[6,2.4,1]);
    if(f&&!f.done){g.note('震脱手了',f.a(),0);if(f.hd)f.up();g.free();}
  }
  crash(){
    const g=this.G;this.n-=this.take;this.gone=.001;this.step2=0;this.from=null;this.lure='';this.near=.2;this.s.heat-=.06;
    if(g.cur&&!g.cur.done){g.free();g.cur=null;}
    g.go(.55);A.whoosh();g.hud.buzz(30);g.yell(this.take>1?'它们收不住了！':'它收不住了！','alert');
  }
  // 追踪器夹出来，镜头停住，看着那盏红灯灭掉
  caught(pos){this.tracked=false;this.trophy=2.7;this.bugAt=pos.clone().add(V(-.36,.05,.1));this.s.index=false;this.G.go(.3);A.zap();}
  get hold(){return this.trophy>0;}
  watch(g){
    const q=g.hud.box;
    if(this.trophy>0)return g.fit({l:g.w*.26,r:g.w*.78,t:q.solid[1].b,b:q.solid[3].t},this.bugAt,.62,.42,V(-1,.06,.10));
    if(!this.gone||this.gone>END-.3)return null;
    return g.fit({l:g.w*.24,r:g.w*.80,t:q.solid[1].b,b:q.solid[3].t},spot(-1.1,.05),3.6,1.75,V(-.61,.05,.79));
  }
  // 热气一断，它们刹不住：两架拦腰撞上，单独一架擦过喷口栽下去
  wreck(g,dt,G){
    const k=this.gone+=dt,two=this.take>1,all=[g.drones[this.n],two?g.drones[this.n+1]:null].filter(Boolean);
    if(!this.from)this.from=all.map(d=>d.position.clone());
    const boom=(d,s,n)=>{const p=d.position;G.fx.pop(p,3*s,[6,2.8,.8]);G.fx.fire(p,Math.round(16*s),2.2*s);G.fx.smoke(p,Math.round(9*s),.05,{s1:1.5*s,life:1.5});G.fx.spark(p,Math.round(26*s),5);g.scrap(p,n,V(1.1,.2,.4),s);A.burst();G.hud.buzz([50,30,80]);};
    const way=[[spot(-1.9,-.62),spot(-.16,-.10)],[spot(1.5,1.05),spot(.30,.16)]];
    if(k<HITS)all.forEach((d,i)=>{
      const u=k/HITS,[m,e]=way[i],p=this.from[i],q=u*u*(1.6-.6*u);
      d.visible=true;d.position.copy(p).multiplyScalar((1-q)**2).addScaledVector(m,2*q*(1-q)).addScaledVector(e,q*q);
      d.rotation.set((i?-1:1)*1.15*q,(i?-.5:.9)*q,(i?-.55:.75)*q);d.scale.setScalar(1.2+.35*q);
      if(dt>0&&Math.random()<dt*30)G.fx.spark(d.position,2,1.2,[6,1.6,.5]);
    });
    else{
      if(this.step2<1){
        this.step2=1;this.shake=1.2;const p=spot(.05,.05);
        G.fx.pop(p,4.2,[7,5,2.4]);G.fx.spark(p,44,6.5);g.scrap(p,two?6:4,V(.7,.3,.3));A.thunder();A.burst();G.hud.buzz([70,30,110]);
        G.yell(two?'撞一块儿了！':'甩掉一架。还有两架。','joy');
      }
      const t=k-HITS;
      all.forEach((d,i)=>{
        if(!d.visible)return;
        const out=i?1.35:.70,s=i?-1:1;
        d.position.copy(spot(s*-.16+(i?1.25:-.55)*t,(i?.16:-.10)+(i?.95:.75)*t-.75*t*t,.3*t));
        d.rotation.x+=dt*(5+2*i)*s;d.rotation.z+=dt*(3.6+i)*s;d.rotation.y+=dt*2.2;
        if(dt>0){if(Math.random()<dt*42)G.fx.smoke(d.position,1,.045,{life:1.2,s1:.9,a:.7});if(Math.random()<dt*34)G.fx.fire(d.position,1,1.1);}
        if(t>out){d.visible=false;boom(d,i===all.length-1?1.25:.9,4);}
      });
    }
    if(k>END){this.gone=0;all.forEach(d=>d.visible=false);if(!G.cur)G.go(.6);}
  }
  labels(){
    const F=this.G.faults,a=F.find(f=>f.kind==='line'&&!f.done),b=F.find(f=>f.id==='jet'&&!f.done);
    if(this.G.focus&&!this.G.focus.done)return null;
    return a&&b?[[a,'油管　补好有劲'],[b,'喷口　灭了能多烧一会儿']]:null;
  }
  scene(t){this.seen=.05+.40*sm(.3,3.6,t);this.near=this.seen;if(t>.5&&!this.whoo){this.whoo=1;A.whoosh();}}
  show(g,dt,G){
    const t=G.now;
    if(this.gone)this.wreck(g,dt,G);
    if(this.trophy>0){
      const b=G.body.bug,k=2.7-this.trophy;b.visible=true;b.position.copy(this.bugAt);b.rotation.set(0,-Math.PI/2+.25*Math.sin(k*1.3),.18*Math.sin(k*2));
      this.bugLamp??=b.children.map(o=>o.material).find(m=>m.isMeshBasicMaterial);
      // 闪两下，暗下去
      const on=k<.35||k>.6&&k<.85?1:k<1.35&&k>1.1?.5:0;this.bugLamp?.color.setRGB(.10+1.3*on,.03+.2*on,.03+.12*on);
      if(k>1.35&&!this.dead){this.dead=1;A.tn(420,.5,.14,'triangle',90);G.yell('追踪器。怪不得甩不掉。','alert');}
    }else if(this.dead===1){this.dead=2;G.body.bug.visible=false;this.bugLamp?.color.setRGB(1,.23,.14);}
    this.seen=lerp(this.seen,this.near,1-Math.exp(-dt*5));
    const luring=this.lure&&this.lure!=='off';
    this.wide=lerp(this.wide,luring?1:0,1-Math.exp(-dt*2));
    const wind=this.lure==='wind',go=wind?1-this.windT/this.window:0,rush=.5*go+1.5*Math.max(0,go*2-1)**2;
    g.eye.color.setHex(0xe0381a);
    const hide=!this.n||G.scanning||G.sim.index||this.trophy>0||G.over;
    for(let i=0;i<this.n;i++){
      const d=g.drones[i],a=t*.9+i*2.1,on=!luring||i>=this.n-this.take,q=this.gone?0:sm(0,1,on?this.seen:Math.min(.25,this.seen));
      d.visible=!hide;if(hide)continue;
      const lit=luring&&this.n-1-i<this.lamps,turn=luring&&on&&!lit&&this.take>1&&i===this.n-2?1:0;
      d.position.set(lerp(11.6+1.4*this.wide,7.1,q)-(on?rush:0)+.34*Math.sin(a*1.3)+i*.62*(1-.4*q)+turn*.5,lerp(1-this.wide,.1,q)+(i-1)*lerp(1.7,1.2,q)+.16*Math.sin(a*1.7),lerp(-4.5+8*this.wide,.4,q)+.3*Math.cos(a)+(i===1?.5:0));
      if(luring&&this.take===1&&on)d.position.y-=1.08*this.wide;
      d.scale.setScalar(lerp(1.5,1.15,q));d.rotation.set(.28*Math.sin(a),.12*Math.sin(a*.7)+turn*.6,.10*Math.sin(a*1.1));
    }
  }
  // 亮着的灯是一团实心的光。第一次和第二次一样大。
  over(p,G){
    if(this.drop||!this.lamps||G.cur||G.scanning)return;
    const g=p.g;g.save();
    for(let i=0;i<this.lamps;i++){
      const d=G.body.guest.drones[this.n-1-i];if(!d?.visible)continue;
      const c=G.scr(d.localToWorld(V(-.65,.02,0))),r=cap(G.h*.052,13,26)*(1+this.beat*.22),q=g.createRadialGradient(c.x,c.y,0,c.x,c.y,r*1.7);
      q.addColorStop(0,'#fffde8');q.addColorStop(.26,'#fff8be');q.addColorStop(.58,'#ffcb4490');q.addColorStop(1,'#ffb50000');
      g.fillStyle=q;g.beginPath();g.arc(c.x,c.y,r*1.7,0,7);g.fill();
    }
    g.restore();
  }
  chart(g,ink,{X0,Y,PX}){
    const s=this.s,y=Y(s.v);
    // 尾焰越热越长，追兵从左边贴上来
    g.globalAlpha=.6;g.strokeStyle=s.heat>.6?'#ff9a4d':'#ffcd77';g.lineWidth=4;g.beginPath();g.moveTo(X0-14,y);g.lineTo(X0-14-10*cap((s.heat-.35)*2),y);g.stroke();g.globalAlpha=1;
    if(this.loop){
      // 绕行的航线：先看着它画完
      const k=cap(this.loop.t/1.5),x=X0+34,r=15;g.strokeStyle='#ffe08a';g.lineWidth=2.2;g.setLineDash([4,3]);g.beginPath();
      for(let i=0;i<=30*k;i++){const a=i/30*Math.PI*2-Math.PI/2;g.lineTo(x+r*1.7*Math.cos(a+Math.PI),23+r*.95*Math.sin(a+Math.PI));}
      g.stroke();g.setLineDash([]);if(k>.55)ink.text(g,'绕一圈',x,26,'#ffe08a',11,'center');
    }
    if(!this.n)return;
    // 单独一块放大：每架多近，机头灯亮没亮
    const w=62,x=W0-w-2;g.fillStyle='#071a26e8';g.beginPath();g.roundRect(x,2,w,24,5);g.fill();
    ink.disc(g,x+7,14,3.4,'#ffb45a');
    for(let i=0;i<this.n;i++){
      const on=!this.lure||i>=this.n-this.take,q=on?this.seen:.08,lit=this.lure&&this.n-1-i<this.lamps,px=x+54-34*q+(i%2)*3,py=8+i*(this.n>2?6:11)+(this.n===1?6:0);
      if(lit)ink.disc(g,px-5,py,5.4,'#fff3a0');
      ink.bird(g,px,py,.55,lit?'#fff':on&&q>.7?'#ff8a72':'#c3d0d6');
    }
  }
  words(){
    if(this.drop)return this.drop.gate?['看右上，落点进绿色再拉','#a0ffdc']:['','#eee'];

    if(this.loop)return [`绕一圈，多飞 ${LOOP} 公里`,'#ffe08a'];
    if(this.trophy>0||this.gone)return this.gone?['追兵撞上了','#9cf4dc']:['追踪器断电了','#9cf4dc'];
    if(this.lure==='wind')return [this.take>1?'两盏都亮了，正在扑过来':'灯亮了，正在扑过来','#fff2a8'];
    if(this.lure==='lamps')return [this.lamps?'亮了一盏，还有一盏没亮':'贴住了，灯还没亮','#ffcd77'];
    if(this.lure==='near')return [`追兵贴近 ${Math.floor(this.near*100)}%，越热越快`,'#ffcd77'];
    const near=this.next&&this.s.km-this.next.at<2||this.wall;
    if(this.n&&!near)return this.near>.7?['追兵贴上来了','#ff9c76']:this.tracked&&this.cool>3.4?['凉了，它们又贴回来了','#ffcd77']:['追兵离得还远','#a9c0c8'];
    return super.words();
  }
  deed(s){
    const far=Math.max(...(this.drop?.landed||[0]).map(Math.abs));
    return [far<=42&&!this.errs&&!s.surges&&s.low>=32&&!this.drop?.pass,
      far>42?'落点进绿区再拉锁，车少走一段。':this.drop?.pass?'赶在第一趟把两辆车都放下去。':
      this.errs?'等机头灯都亮了再收油。':s.surges?'温度到红线前先降温。':'给最后一段留多一点高度。'];
  }
  get loud(){return !!this.lure&&this.lure!=='off';}
  grading(o){
    if(!o.top&&this.errs)return '\n'+(this.late?'灯都亮了以后，减速晚了一步':'灯还没全亮就减速，多绕了一圈');
    return super.grading(o);
  }
  get reminder(){return this.drop?'白点是现在拉开货锁的预计落点，黄点是第一辆车。减速时落点变近。':this.lure?'越热，它们贴得越近。灯全亮以前减速，它们会散开。':this.net?'减速以后网会松，再用抓钳夹住绳结往右拉。':'';}
}
const W0=150;

function* work(p,label,ops,kind='line',model,opts){
  repair(p,label,ops,{kind,model,...opts});yield clear;
}
function* lure(r,n){
  if(!G.sim.ease&&G.sim.heat>.72){
    G.yell('先把温度降一点。得留出大火引它的余地。','alert',()=>G.sim.heat>.54);
    yield ()=>G.sim.heat<.54||!G.sim.ease&&G.sim.surge>0;
  }
  r.begin(n);
  G.yell(n===1?'追踪器灭了。烧热一点，把它引过来！':'两架一起引。亮一盏，别收油！','alert',()=>r.lure==='near');
  while(r.n>(n===1?2:0)||r.gone){
    yield .06;
    if(r.lure==='off')yield clear;
  }
}
export function* decoy(){
  const r=G.rule,s=G.sim;
  add(new Net());
  yield 0;
  G.yell('拖网勒在风扇上了，减速！','alert',()=>!!r.net&&!s.ease);
  yield clear;
  const coil=V(-1.33,.02,1.684),intake=V(-2.87,.11,2.23),jet=V(3.54,.37,1.47);
  yield* work(intake,'扯松了进气环','抓拖 扳拧','lip','rail');
  yield* work(V(-1.79,-.57,1.76),'油管上结着冰','焊烤 气吸 扳敲','oil','pipe');
  r.cool=3.3;
  G.yell('我都收油了，它们怎么还知道我在哪儿？','alert');
  add(new Core());yield clear;
  yield ()=>r.trophy<=0;
  yield* work(coil,'信号线搭在了壳上','抓拔 扳松','lip','cable',{hints:['把废线拔干净','松开压线片']});
  G.yell('油泵在漏。火得烧得起来，才骗得过它。','alert');
  yield* work(V(.46,.49,1.42),'油泵壳裂了','气吸 焊焊 冻','line','pump');
  yield* work(V(2.65,1.05,1.31),'喷口推杆脱了','抓装 扳拧','gate','rail');
  yield* lure(r,1);
  A.squall();add(new Line());add(new Burn());
  G.yell('它擦着咱们过去了！油管着了！','panic');
  yield clear;
  yield* work(V(2.035,-.21,1.26),'碎片扎进叶片','抓拔 焊焊 冻','lip','scrap');
  yield* work(V(-1.04,.71,1.56),'风扇外壳发颤','扳敲 扳拧','gate','wheel');
  yield* work(V(-.65,-1.325,1.71),'冷却水在冒泡','扳松 气吸 气打','oil','pipe');
  add(new Lock());yield clear;
  G.yell('火忽大忽小，看看这排线。','alert');
  const f=inspect(V(-.29,.67,1.636),{label:'哪根线烧断了',hint:'用探针沿着接线盒慢慢找。',hint2:'找电线断开的那头。'});
  yield clear;
  yield* work(f.pos,'点火线断了','抓拖 焊焊','gate','cable');
  yield* work(jet,'尾喷口歪了','焊烤 扳敲 冻','gate','nozzle');
  yield* lure(r,2);
  r.near=0;
  G.yell('甩掉了！后舱，准备开门！','joy');
  add(new Seal());
  yield clear;
  yield* work(V(.43,-.69,1.51),'燃油接头还在漏','扳拧 气打','oil','pipe');
  yield* work(V(3.26,-.49,1.372),'碎片挡住放油阀','冻 抓拔','gate','panel');
  yield* work(V(1.98,.714,1.557),'尾门的电线断了','抓拖 焊焊','gate','cable');

  // 飞过雪崩带。两辆车都锁在实物地轨上，三处保险不解除，手碰不到最后一把货锁。
  G.free();G.cur=null;s.index=false;
  const d=r.drop=new Drop(G);
  r.rest=null;r.name='已空投';r.road=[];
  G.ct=1;
  r.todo='打开尾门';
  G.yell('下面全是雪，看不见跑道。开门，放车！','alert');
  yield* work(tiePoint(3.86,1.84,1.13),'尾门油缸没劲','气吸 气打','gate','pump');
  yield* work(tiePoint(-4.41,1.22,1.228),'门栓冻住了','焊烤 扳松','gate','bolt');
  d.unlocked=d.clock;A.clink();
  r.todo='解开一号的保险';
  yield* work(tiePoint(1,.67,1.23),'一号绑带被轧住','焊切 抓拔','gate','rail');
  yield* work(tiePoint(1.97,.28,1.22),'导轨上有冰','扳敲 气吸','gate','rail');
  G.yell('看右上，白点落进绿格就拉！','alert',()=>d.index===0);
  yield* launch(r,d);if(r.down)return;
  r.todo='把二号送上滑轨';
  G.yell(d.turn?'风转了，看风袋！':'看一号的伞，风还在往那边吹。','alert');
  yield* work(tiePoint(-2.94,.75,1.23),'二号锁链绞死了','扳松 焊切 抓拔','gate','rail',{art:'chain'});
  yield* work(tiePoint(-1.093,.74,1.244),'右轨卡住','抓拖 扳拧','gate','rail');
  d.rollSecond=true;A.whoosh();
  yield ()=>d.forward===1;
  r.todo='准备放二号';
  yield* work(tiePoint(1.92,.281,1.19),'尾轮压歪了','扳敲 扳拧','gate','wheel');
  yield* launch(r,d);if(r.down)return;
  if(d.landed.every(x=>Math.abs(x)>57)){
    r.specialWhy='两台车都离营地太远';r.down=true;return;
  }
  G.win();
}
