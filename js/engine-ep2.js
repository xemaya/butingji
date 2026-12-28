// 三座桥共用同一条峡谷。选哪条缝，靠机身的实际高度，风向由烟、飘带和雨先后报出。
import {V,damp,clamp,rnd} from './kit.js';
import {G} from './game.js';
import {P} from './engine.js';
import {A} from './engine-audio.js';
import {Ep,RAVEN} from './engine-ep.js';
import {Gorge} from './engine-gorge.js';
import {passage} from './engine-e2-canyon.js';
import {jobs,schedule,service,underPath,overPath} from './engine-e2-jobs.js';

export const RULE={sight:[154,66,22],scrape:28,saves:2};
export const ROUTE={
  name:'离谷口',goal:'mouth',len:4530,
  pts:[[-200,89],[0,105],[310,96],[570,116],[880,133],[1110,118],[1380,106],[1620,129],[1910,118],
    [2120,104],[2270,119],[2400,131],[2690,116],[3010,132],[3280,148],[3525,134],[3780,147],[3975,186],
    [4095,179],[4230,160],[4480,148],[4620,92],[5200,56]],
  slabs:[{a:920,b:1070,lo:245,hi:950},{a:2210,b:2410,lo:230,hi:286},{a:4260,b:4450,lo:272,hi:950}],
  winds:[{a:390,b:693,w:-5.8},{a:1220,b:1480,w:-4.6},{a:1710,b:2000,w:4.8},
    {a:2520,b:2830,w:-5.65},{a:3430,b:3710,w:-5.1},{a:3960,b:4350,w:6.45}],
};

export class Ep2 extends Ep{
  id=2;goal='穿过岩桥';fail='撞上谷底了';low='谷底贴上来了！';
  tune={start:250,speed:22,sink:[3.4,.30],climb:[-9,11.5],route:ROUTE,haste:2.2};
  look={rain:1,fall:0,warm:0};
  scrapes=0;grace=0;recording=[];radio=null;puff=0;w=0;sand=0;over=false;vent=null;tight=1e9;crash=0;
  jobs={};passed=0;queue=[];mark=0;oil=.91;

  start(){
    super.start();G.noCards=false;G.cap=G.hard?3:2;
    this.gorge=new Gorge(G.sky.bg.parent);
    this.gorge.flag.tangle=1;
  }
  dispose(){super.dispose();this.gorge?.dispose();this.gorge=null;}
  get leak(){return !this.jobs.seal?.done&&!this.jobs.tear?.done;}
  get sight(){return RULE.sight[this.leak?0:this.jobs.flag?.done?1:2];}
  map(){return {sight:this.sight};}
  ahead(n){const s=G.sim,q=s.route.winds.find(v=>s.x>v.a-n&&s.x<v.b);return q?Math.sign(q.w):0;}
  get reminder(){
    return !this.plan?'留一股烟能早看清风。要保住油压就封管。':
      G.sim.x<2390?'第二座桥上下都能过。飘带贴下去，风就往下压。':'最后一道梁低。飘带往上扬，点滑翔压低机头。';
  }
  get instruction(){
    if(this.choosing)return '留烟补油，或焊住漏口';
    if(G.sim.x>3890&&G.sim.x<4450&&G.sim.up&&G.sim.alt>208)return '滑翔，别顶上石梁';
    return '';
  }
  env(e){
    super.env(e);
    const active=G.open_();
    let drag=0,heat=0;
    for(const f of active){
      const worn=clamp((f.t-8)/22),open=1-.42*(f.st+f.p)/f.steps.length;
      drag+=(.035+.056*worn)*open;
      if(f.task==='wire'||f.task==='strand'||f.task==='hinge'){e.sag+=.42; e.shake+=.46;}
      if(f.task==='rod'||f.task==='mat'){e.shake+=1.12;drag+=.088;}
      if(f.task==='dry'||f.task==='intake'||f.task==='throttle'||f.task==='chip')drag+=.18;
      if(f.task==='hotOil'||f.task==='cooler'||f.task==='six')heat+=.22;
    }
    if(this.leak){
      drag+=.06+clamp(1-this.oil)*.17;
      e.power*=1-.86*clamp((.22-this.oil)/.22);
    }
    e.power*=1-Math.min(.68,drag);e.hot*=1+Math.min(.44,heat);
    e.hold||=G.sim.still>0;
  }
  report(text,report,wind){
    this.radio={text,t:0};
    if(report&&this.recording.length<2)this.recording.push({report,smoke:+(wind>0)});
    A.radio();
  }
  lead(list){
    if(this.choosing)return null;
    return list.find(f=>f.red||f.burning)||list.find(f=>f.task==='tear');
  }
  // 下一个弯里要托住，还是要压低。不要替玩家决定第二座走哪边。
  urge(s){
    this.why='';this.low='谷底贴上来了！';
    const b=s.route.slabs.find(v=>v.b>s.x);
    const d=b?(b.a-s.x)/s.speed:1e3,w=this.ahead(this.sight);
    const flyingOver=b?.hi<500&&(s.alt>b.hi||s.up&&s.alt>b.lo&&d>2.6);
    if(b&&!flyingOver&&s.up&&d<11&&s.alt+Math.max(0,s.vs)*.66>b.lo-(w>0?45:18)){
      this.why='压低机头';return 'down';
    }
    if(b&&b.hi<500&&s.x>b.a-145&&s.alt>b.hi-8&&s.alt<b.hi+22&&!s.up){this.why='越过桥顶';this.low='已经过了桥沿，继续爬！';return 'up';}
    if(!s.up&&s.climbing>0&&s.clear<(w<0?57:33)&&s.heat<.88){this.why='离地太近';return 'up';}
    if(s.up&&s.heat>.80&&s.clear>44&&s.since>2.1){this.why='太烫了';return 'down';}
    return null;
  }
  tick(gd,dt){
    super.tick(gd,dt);
    if(this.why&&this.press)G.act.advice=this.why;
  }
  open(s){
    return !this.queue.length&&s.x<3840&&!this.ahead(185)&&s.heat<.78&&s.fall(s.up).t>8;
  }
  // 实际完成第一道动作才选定处理漏油的办法。打开放大看，不会替玩家做选择。
  choose(){
    const a=this.jobs.keep,b=this.jobs.seal;
    const k=a.st||a.p>.015?'keep':b.st||b.p>.015?'seal':null;
    if(!k)return;
    const drop=k==='keep'?b:a;
    this.plan=k;this.choosing=false;
    drop.release();drop.done=drop.dead=true;
    delete this.jobs[drop.task];
    this.yell(k==='keep'?'留一点烟，咱们看它往哪飘。':'焊好以后，盯住红飘带。','calm',()=>!this.jobs[k].done,true);
    if(k==='seal')this.queue.push([1090,'brace','底下那一下，把起落架蹭弯了！']);
  }
  work(){
    const s=G.sim,x=s.x,j=this.jobs;
    if(this.choosing)this.choose();
    if(this.leak){
      const c=this.oil;
      if(j.keep?.done&&!this.primed){this.primed=true;this.oil=1;}
      else this.oil=Math.max(0,this.oil-(s.up?1.42:1)*this.elapsedOil);
      if(c>.24&&this.oil<=.24)this.yell('油压快到底了！快把口子焊住。','panic',()=>this.leak,true);
    }
    if(j.keep?.done&&this.oil<.44&&!this.frayed){
      this.frayed=true;this.queue.unshift([x,'tear','裂口越来越大，得包个钢套了！']);
    }
    while(this.mark<schedule.length&&x>=schedule[this.mark][0]){
      const item=schedule[this.mark++];
      if(item[1]==='branch')this.queue.push(...(this.over?overPath:underPath));
      else this.queue.push(item);
    }
    const open=G.open_();
    if(this.choosing||open.length>=G.cap||G.scan)return;
    for(let i=0;i<this.queue.length;i++){
      const [at,key,line,after]=this.queue[i];
      if(x<at)continue;
      if(this.plan&&after&&['keep','seal','flame'].includes(after)&&
        (this.plan==='keep'?after==='seal':after!=='seal')){this.queue.splice(i--,1);continue;}
      if(after&&!j[after]?.done)continue;
      if(key==='choice'){
        if(open.length)return;
        this.queue.splice(i,1);
        j.keep=service(this,'keep');j.seal=service(this,'seal');this.choosing=true;
        this.yell('要留烟看风，就拧小油阀。怕漏光就焊住。','alert',()=>this.choosing,true);
        break;
      }
      if(key==='rod'&&open.length)return;
      const p=jobs[key][0];
      const px=G.h/(2*Math.tan(Math.PI/10))/G.frame('all').d;
      if(open.some(q=>p.distanceTo(q.hole())*px<59))continue;
      this.queue.splice(i,1);
      const f=j[key]=service(this,key);
      if(line&&G.sayT>1.4)this.yell(line,'alert',()=>!f.done);
      if(key==='rod')G.hud.flash(4,'ask');
      break;
    }
  }
  step(gd){
    if(this.film||this.stop||G.sim.still>0)return;
    const s=G.sim;this.t+=gd;
    this.grace=Math.max(0,this.grace-gd);this.crash=Math.max(0,this.crash-gd*.94);
    if(this.radio&&(this.radio.t+=gd)>4.2)this.radio=null;
    if(!this.live)return;
    this.elapsedOil=gd*(this.primed?.0069:.0108);
    this.work();
    const b=s.slab(s.x);
    if(b){
      this.tight=Math.min(this.tight,Math.max(b.lo-s.alt,s.alt-b.hi));
      if(b.hi<500)this.over=s.alt>=b.hi;
    }
    this.passed=s.route.slabs.filter(p=>s.x>p.b).length;
    G.goal=this.choosing?'处理漏油':this.passed===1?'第二座桥':this.passed===2?'最后一道梁':this.passed===3?'飞出峡谷':'第一座桥';
    if(s.x>228&&this.recording.length===0)this.report('谷里没风','谷里没风',-1);
    if(s.x>1470&&!this.warnedBridge){
      this.warnedBridge=true;
      this.yell('第二座桥能翻过去！缸太热就走下面。','alert',()=>s.x<2150,true);
    }
    if(s.x>3800&&this.recording.length===1)this.report('前方下沉','前方下沉',1);
    if(s.x>3910&&this.ahead(this.sight)>0&&!this.warnedLast){
      this.warnedLast=true;
      this.yell('看飘带！风是往上托的。','alert',()=>s.x<4290,true);
    }
  }
  touch(h){
    const s=G.sim,q=h.slab,rock=h.kind!=='ground';
    const depth=rock?Math.min(s.alt-q.lo,q.hi-s.alt):0;
    const out=rock?(s.alt-q.lo<q.hi-s.alt?q.lo-4:q.hi+4):s.ground(s.x)+7;
    G.failText=rock?'撞上岩桥了':this.leak&&this.oil<.22?'机油漏光，拉不起机头了':'擦进了谷底的急流';
    if(this.grace>0){s.alt=out;s.vs=0;return true;}
    if(this.scrapes>=RULE.saves||depth>RULE.scrape)return false;
    this.scrapes++;this.grace=1.8;this.crash=1;this.cd=out<s.alt?1:-1;
    s.alt=out;s.vs=rock?0:4;A.burst();A.clang(1);G.shake=19;G.flash=.46;G.hud.buzz([60,40,78]);
    this.yell(rock?'蹭到石梁了！':'轮子碰到水了！','panic',()=>this.crash>0,true);
    for(let i=0;i<6;i++)G.fx.spark(V(rnd(-3.6,3.6),this.cd*rnd(3.4,4.3),.9),8,4);
    this.queue.unshift([s.x,'scrape']);
    return true;
  }
  margin(){return clamp(.77-.30*this.scrapes+.23*clamp(this.tight/32));}
  gradeFlight(r){
    r.text=this.scrapes?'擦碰 '+this.scrapes+' 次':this.over?'从第二座桥上翻过':'从第二座桥下钻过';
    if((this.scrapes||G.open_().length||this.queue.length)&&r.rank==='S')r.rank='A';
    this.score=G.score=Math.round(15000*r.v+1000*(1-this.scrapes/2));r.score=this.score;
  }
  *run(){
    const s=G.sim;
    if(!this.told.gorge2){
      yield* this.show(passage());
      this.tell('gorge2');
    }
    this.live=true;
    yield ()=>s.x>=s.len;
    this.live=false;G.progress=1;
    G.go('all',.35);
    if(!G.hud.log.reduced)yield* this.show(passage(true,this.tight));
    G.win();
  }
  draw3(dt){
    const s=G.sim,now=this.ahead(this.jobs.flag?.done?66:22);
    this.gorge.step(dt,s,5*now+(s.vs>0?-.39:.31));
    const X=this.look;
    X.fall=-now*.62;X.rain=damp(X.rain,now?2.1:.9,1.6,dt);X.shade=this.gorge.shade;
    this.w=damp(this.w,this.ahead(154),2.4,dt);
    if(!this.leak||G.state!=='play')return;
    this.puff+=dt;
    while(this.puff>.0){
      this.puff-=.032;
      if(G.near>.5){this.whiff();continue;}
      G.fx.smoke(P(2,rnd(-.12,.12),2.75,.7),1,.03,{a:.71,vx:rnd(3.4,4.6)*(1-.35*Math.abs(this.w)),vy:this.w*rnd(4.6,6)+rnd(-.25,.35),vz:.1,w:-.4,s0:.22,s1:rnd(1.25,1.84),life:rnd(1.3,1.9)});
    }
    if(G.near<=.5)this.vent=null;
  }
  whiff(){
    const W=G.w,H=G.h,c=G.cur?G.scr(G.cur.a()):{x:W/2},o=this.vent??={x:W*(c.x>W*.55?.24:.80),y:H*.50};
    const D=G.dist*.5,p0=G.wld(o.x,o.y,D),R=G.wld(o.x+100,o.y,D).sub(p0).multiplyScalar(.01),U=G.wld(o.x,o.y-100,D).sub(p0).multiplyScalar(.01);
    const px=R.length(),w=this.w,v=R.clone().multiplyScalar((1-.6*Math.abs(w))*58+rnd(-5,5)).addScaledVector(U,w*74+rnd(-6,7));
    G.fx.smoke(p0,1,.04,{a:.92,vx:v.x,vy:v.y,vz:v.z,w:0,s0:12*px,s1:34*px,life:rnd(.9,1.3)});
  }
  draw(p){
    if(this.choosing&&!G.cur&&!G.close){
      const g=p.g;g.save();g.font='800 13px sans-serif';g.textAlign='center';g.textBaseline='middle';
      for(const [f,text,side] of [[this.jobs.keep,'拧阀留烟',-1],[this.jobs.seal,'焊管保油',1]]){
        const a=G.scr(f.a()),x=a.x+side*62;
        if(G.h<315&&side<0&&!G.hud.left)a.y=Math.min(106,a.y);
        g.fillStyle='#0a1a21ed';g.beginPath();g.roundRect(x-33,a.y-11,66,22,5);g.fill();
        g.fillStyle='#ffdf9f';g.fillText(text,x,a.y);
      }
      g.restore();
    }
    if(!this.radio||G.hud.pt||G.hud.giving||G.over)return;
    const g=p.g,S=G.hud.box.solid,m=this.logo??=Object.assign(new Image(),{src:RAVEN});
    const x=S[2].l,y=S[2].b+4;
    g.save();g.fillStyle='rgba(58,12,13,.95)';g.beginPath();g.roundRect(x,y,122,39,6);g.fill();
    if(m.complete&&m.naturalWidth)g.drawImage(m,x+5,y+8,22,22);
    g.textBaseline='middle';g.font='800 12px sans-serif';g.fillStyle='#ffb8a7';g.fillText('渡鸦气象台',x+34,y+11);
    g.fillStyle='#fff7ec';g.font='900 14px sans-serif';g.fillText(this.radio.text,x+34,y+27);
    g.restore();
  }
}
