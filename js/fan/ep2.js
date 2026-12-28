// 先看影子躲乱流，再决定要不要把维修的手腾出来借风。丢的高度、飞过的里程都由油门和风共同积分。
import {S as A} from './audio.js';
import {G} from './game.js';
import {sm} from '../kit.js';
import {Flight,cap,grip,peak,wall} from './rule.js';
import {route,site,spawn} from './e2-jobs.js';
import {buildPass,updatePass,winShot} from './e2-pass.js';

export const HIT=1.5,TAIL=5.8,PAIR=1.48;
const slip=new Set(['turn','tap','pull','fit']);
const distance=s=>s.total-s.km;
const warning='#ffb08f', green='#9cf4dc';
const crest=62;

export class Wake extends Flight{
  constructor(g,s){
    super(g,s);
    s.v=s.low=56;s.heat=.42;s.km=s.total=56;
    const strong=Math.random()<.5;
    Object.assign(this,{name:'离雪峰',strong,state:'calm',on:false,dir:1,n:0,q:[],t:99,steady:1,
      warn:g.hard?1.87:2.24,windy:0,rode:0,caught:0,missed:0,wave:0,ride:false,
      wake:[[7.4,strong?2.4:.2],[15.6,1],[24.4,1.05],[30,1.1],[48,1.5]],
      jobs:{},pending:[],i:0,spoken:-8,road:[wall(41.4,.8,55),wall(29,1,48),wall(19,.9,55),peak(.6,crest)]});
    this.pass=buildPass(g);
  }
  get tail(){return this.ride&&this.state==='tail'&&!this.s.ease&&!this.s.surge&&!this.G.scene;}
  get busyHands(){return this.tail;}
  get canTurn(){return this.state==='lull'||this.trio&&this.state==='tail'&&!this.tail||this.trio&&this.state==='calm';}
  get weak(){return this.wave===1&&!this.strong;}
  get sealed(){return !!this.jobs.last?.done;}
  get share(){return this.windy?this.rode/this.windy:0;}
  get loud(){return this.on;}
  get swift(){return this.on?1:2;}
  damage(){
    let lift=0,band=0;
    for(const f of this.G.faults){
      if(f.done||f.dead)continue;
      const k=1-.35*cap((f.st+f.p)/f.steps.length);
      lift+=f.lift*k;band+=f.band*k;
    }
    return {lift:Math.min(.82,lift*(this.G.hard?.49:.42)),band:Math.min(.14,.65*band)};
  }
  age(){
    let debt=0;
    for(const f of this.G.faults)if(!f.done)debt+=Math.max(0,f.t-30)*.018;
    this.overdue=Math.min(.46,debt);
  }
  climb(){
    const s=this.s,c=super.climb();
    if(s.surge>0)return c;
    if(this.state==='hit'){
      delete c.up;delete c.ease;delete c.wall;delete c.calm;
      if(s.ease)c.hold=-1.3;
      else c.gust=-(this.G.hard?5.6:4.2);
    }
    if(this.jobs.door&&!this.jobs.door.done&&c.up)c.up*=.22;
    if(this.tail){
      delete c.calm;
      c.gain=4.25*this.force*(1-.85*s.lift)*(.46+.54*this.steady);
    }
    // 机腹和雪脊的间隙。最后八公里坡陡，山头靠自己爬不上去。
    if(s.km<8.5&&s.km>.6)c.calm=-s.speed*4.65;
    return c;
  }
  heating(d){
    if(this.state==='hit')return this.s.ease?-.05:.088;
    // 散热百叶塞住，推力不变但温度上来得快。
    const sealed=this.jobs.vent&&!this.jobs.vent.done;
    return (this.tail?.018:d)+(sealed?.013:0);
  }
  pace(v){
    // 风扇被缠住，丢的是自己的推进，后面推来的风不打折。
    if(this.jobs.foil&&!this.jobs.foil.done)v*=.77;
    if(this.tail)return v+(this.trio?.39:.14)*this.force;
    return super.pace(v);
  }
  block(f){
    if(this.tail)return '减速才能腾出手';
    if(f.task==='last')return this.canTurn?'':'风停再拧';
    return this.state==='hit'&&slip.has(f.s.m)?'风里拿不稳':'';
  }
  quick(f){return f&&this.block(f)?0:1;}
  gain(f){
    if(f.task==='last')return 25;
    if(this.state==='hit'&&slip.has(f.s.m))return -3;
    return f.task==='door'?5:0;
  }
  scrape(){
    this.hit(12,'scrape');A.squall();A.burst();
    if(!this.jobs.rack&&!this.pending.some(j=>j[1]==='rack'))this.pending.unshift([0,'rack',.22,.02]);
    this.G.yell('擦到风墙下沿了！吊架松了！','panic');
  }
  // 都按真实里程释放。前一道还没做完，第二道可以先做；相邻位置不能互相盖住。
  tasks(){
    const g=this.G,pos=distance(this.s);
    while(this.i<route.length&&pos>=route[this.i][0]){
      const next=route[this.i++];
      if(next[1]==='last')this.pending.unshift(next);
      else this.pending.push(next);
    }
    const open=g.faults.filter(f=>!f.done&&!f.dead);
    if(this.jobs.last&&!this.jobs.last.done&&!g.cur)g.focus=this.jobs.last;
    if(open.length>=2||this.tail)return;
    if(open.length&&this.pending[0]?.[1]==='search')return;
    // 同一把箔带卷到两头，向玩家同时亮出两处。不能先清完一侧另一侧才冒出来。
    if(!this.jobs.foil&&pos>=25.6&&this.pending[0]?.[1]!=='last'){
      if(open.length)return;
      for(const key of ['foil','vent']){
        const i=this.pending.findIndex(q=>q[1]===key);
        this.jobs[key]=spawn(this,this.pending.splice(i,1)[0]);
      }
      g.focus=null;
      return;
    }
    const i=this.pending.findIndex((j)=>{
      const key=j[1];
      if(j[5]&&!this.jobs[j[5]]?.done)return false;
      if(key==='search'&&open.length)return false;
      const p=site(key,this);
      return open.every(f=>{
        if(f.blind)return false;
        const a=f.mid?f.mid():f.pos||f.a();
        return Math.hypot((p.x-a.x)*.815+(p.z-a.z)*.578,p.y-a.y)>2.02;
      });
    });
    if(i<0)return;
    const job=this.pending.splice(i,1)[0],key=job[1];
    this.jobs[key]=spawn(this,job);
    if(key==='last')g.focus=this.jobs.last;
  }
  side(){
    this.dir=++this.n%2?1:-1;
    this.t=this.warn;this.state='warn';this.sum=this.held=0;A.whoosh();
    this.G.hud.buzz(18);
  }
  send(force){
    this.on=true;this.wave++;this.force=force;this.trio=this.wave===this.wake.length;
    this.q=this.trio?[PAIR,PAIR]:[];
    this.side();
    this.G.yell(this.trio?'后头连着三架！趁风歇了拧螺栓。':this.wave===1?
      this.strong?'它飞得低。先减速，等它过去再借风！':'它飞得高，风太散。减速先修！':
      '影子过来了！先减速。','alert',()=>this.state==='warn'&&(this.wave===1||this.trio||!this.s.ease));
  }
  judge(){
    this.steady=this.sum?cap(this.held/this.sum):1;
    if(this.steady>=.64)this.caught++;
    else{this.G.miss++;this.missed++;this.impact={left:1.6,text:'乱流压低'};}
  }
  letGo(){
    const g=this.G,f=grip.t;
    if(f?.hd)f.up();
    if(g.scan?.x?.held)g.hud.cancel();
    if(f||g.cur){g.free();g.cur=g.focus=null;g.leave=0;g.go(.36);}
  }
  startRide(){
    const g=this.G;
    this.ride=true;
    this.letGo();
    if(this.weak&&!this.torn){
      this.torn=true;
      this.hit(8,'gust');A.burst();
      this.pending.unshift([0,'torn',.23,.05]);
      g.yell('风散了！把旧接口都扯裂了。','panic');
    }else{
      if(this.wave===1)this.firstRide=true;
      if(this.trio)this.lastRide=true;
      A.rise();
      this.takeoff=this.s.v;
      g.yell(this.trio?'坐稳！咱们冲过山头！':'托住了！稳住油门！','joy',()=>this.tail);
    }
  }
  tick(dt){
    const s=this.s,g=this.G,now=distance(s);
    const next=this.wake[this.wave];
    if(!this.on&&next&&now>=next[0])this.send(next[1]);
    if(!this.on)return;
    const rising=this.wasSlow&&!s.ease;
    this.t-=dt;
    if(this.t<=0){
      switch(this.state){
        case 'warn':{
          this.state='hit';this.t=HIT;A.squall();g.hud.buzz(s.ease?18:[32,30,55]);this.shake=s.ease?.25:.8;
          const f=grip.t;
          if(f&&!f.done&&f.task!=='last'&&this.block(f)){
            g.note('滑了，进度还在',f.a(),1);g.slip();if(f.hd)f.up();g.free();
          }
          break;
        }
        case 'hit':
          this.judge();
          if(this.q.length){
            this.state='lull';this.t=this.q.shift();A.clink();g.hud.buzz(26);
            if(!this.sealed&&!g.cur)g.yell('就是现在！','alert',()=>!this.sealed&&this.state==='lull');
          }else{
            this.state='tail';this.t=this.trio?7.6:TAIL;this.ride=false;A.rise();
            if(this.weak)g.yell('风散了，先修！硬借会扯裂接头。','alert',()=>this.state==='tail'&&!this.ride);
            else if(!this.trio||this.sealed)g.yell('风从后面来了，加速！','joy',()=>this.state==='tail'&&!this.ride);
          }
          break;
        case 'lull':this.side();break;
        case 'tail':
          this.state='calm';this.on=false;this.t=99;this.ride=false;
          if(this.wave===1&&!this.firstRide&&!this.torn)g.yell(this.strong?'错过了，下一阵咱们再借！':'稳住了。下一架贴得低再借。','calm');
          break;
      }
    }
    if(this.state==='hit'){this.sum+=dt;if(s.ease)this.held+=dt;}
    if(this.state==='tail'){
      if(s.ease||s.surge>0)this.ride=false;
      if(rising&&!s.surge&&!this.ride&&(!this.trio||this.sealed))this.startRide();
      if(!this.weak){
        this.windy+=dt;
        if(this.tail)this.rode+=dt;
      }
    }
  }
  step(dt){
    super.step(dt);
    if(this.down)return;
    this.tasks();
    this.tick(dt);
    this.wasSlow=this.s.ease;
  }
  deed(s){
    if(this.missed)return [false,'影子压过来就减速，别等机身歪了'];
    if(this.torn)return [false,'第一架飞得高，风散时先修好接口'];
    if(s.surges)return [false,'温度进红区就减速，别让发动机断火'];
    if(!this.lastRide)return [false,'最后一阵风，拧紧螺栓再点加速'];
    if(this.strong&&!this.firstRide)return [false,'第一架贴得低，等它过去就点加速'];
    if(this.pending.length||this.G.faults.some(f=>!f.done&&!f.dead))return [false,'翻山时还有伤，趁风歇了多修一处'];
    return [this.share>=.75,'顺风时再点加速，多借几秒'];
  }
  get why(){
    if(this.down)return !this.sealed?'最后的螺栓没拧紧，机翼吃不住风':!this.lastRide?'没借到最后一阵顺风，没翻过雪峰':'机腹蹭上雪峰，高度不够';
    return super.why;
  }
  get cost(){
    if(this.state==='warn'||this.state==='hit')return this.s.ease?'等风过':'快减速';
    if(this.state==='lull')return '别急加速';
    if(this.state==='tail'){
      if(this.trio&&!this.sealed)return '先拧螺栓';
      if(this.tail)return '借风中';
      if(this.weak)return '先修好';
      return this.s.ease?'加速借风':'先点减速';
    }
    return '';
  }
  readings(s){
    return {act:{v:s.heat,line:s.line,on:s.ease,advice:'',cost:this.cost}};
  }
  get reminder(){
    return this.on?(this.trio?'趁风停拧好吊架螺栓。等三架都过去，再点加速翻过雪峰。':'影子来时先减速。顺风时点加速借风，点减速就能接着修。'):'红影压下来先减速，绿箭头出现再加速。飞得太高的无人机，风散，容易扯开旧伤。';
  }
  scene(t){
    const k=t-2.12;
    this.state=k<0?'calm':k<1.7?'warn':k<2.8?'hit':'calm';
    this.t=k<1.7?this.warn*(1-k/1.7):HIT-(k-1.7);
    if(k>=.05&&!this.whoo){this.whoo=true;A.whoosh();}
    if(k>=1.7&&!this.jolt){
      this.jolt=true;A.squall();this.shake=1.18;
      const p=this.G.body.lock.position;
      this.G.fx.spark(p,19,2.2);this.G.fx.steam(p,6,{vx:1,vy:.8,vz:.8,life:.8,a:.5,s1:.6});
      this.G.body.lock.rotation.z=1.1;
    }
  }
  spool(dt){
    super.spool(dt);
    const to=this.state==='warn'?.05*sm(this.warn,.2,this.t):this.state==='hit'?(this.s.ease?.047:.13)*(1+.25*Math.sin(this.G.now*31)):0;
    this.lean+=(to*this.dir-this.lean)*(1-Math.exp(-dt*(this.state==='hit'?9:3)));
  }
  labels(){
    const f=this.jobs.foil,v=this.jobs.vent;
    if(this.G.focus&&!this.G.focus.done||this.tail)return null;
    if(f&&!f.done&&v&&!v.done)return [[f,'清风扇，飞得快'],[v,'通风口，凉得快']];
    return null;
  }
  show(g,dt,G){
    const w=this.state,u=g.u,k=w==='warn'?1-this.t/this.warn:w==='hit'?1:0;
    if(G.over){
      u.dark.value=u.gust.value=0;
      g.drones.forEach(d=>d.visible=false);
      return;
    }
    u.dir.value=-this.dir;u.pos.value=w==='warn'?-1.7+1.7*k:w==='hit'?1.5*(1-this.t/HIT):-2;
    u.dark.value=w==='warn'?Math.min(1,k*3):w==='hit'?1:0;
    const gust=w==='hit'?1:w==='tail'?(this.tail?.62:.15):0;
    u.gust.value+=(gust-u.gust.value)*Math.min(1,dt*7);
    for(let i=0;i<3;i++){
      const high=this.wave<2&&!this.strong;
      g.fly(G,i,i||G.over?0:k,this.dir,high?.007:G.cur?.05:.16);
      if(high&&g.drones[i].visible)g.drones[i].scale.multiplyScalar(.64);
    }
  }
  chart(g,ink,{X0,Y,t}){
    if(!this.on||G.scene)return;
    const y=Math.max(9,Y(this.s.v)-(this.weak?18:4));
    if(this.state==='warn'){
      for(let i=0;i<=this.q.length;i++){
        const x=X0+this.t*23+i*38;
        ink.bird(g,x,y,this.weak?.56:.84,'#ff8964');
        g.fillStyle='#ff8a5c44';g.fillRect(x+7,y-4,24,26);
      }
    }
    if(this.state==='hit'||this.state==='tail'){
      const bad=this.state==='hit';g.strokeStyle=bad?'#ff8a5c':'#9cf4dc';g.lineWidth=1.8;
      for(let i=0;i<4;i++){
        const q=(t*60+i*31)%120,yy=Y(this.s.v)-8+i*6;
        g.beginPath();g.moveTo(bad?145-q:10+q,yy);g.lineTo(bad?133-q:22+q,yy);g.stroke();
      }
    }
  }
  words(){
    const w=this.state;
    if(w==='hit')return ['乱流压下来了',warning];
    if(w==='warn')return [this.trio?'还剩 '+(this.q.length+1)+' 架':this.weak?'高飞，风散':'低飞，风强',warning];
    if(w==='lull')return ['风歇了，还剩 '+(this.q.length+1)+' 架',green];
    if(w==='tail'){
      if(this.weak)return [this.tail?'接口扯裂了':'风散，护住接口',warning];
      if(this.trio&&!this.sealed)return ['拧紧螺栓，再加速',warning];
      if(this.tail&&this.trio){
        const d=Math.ceil(crest-this.s.v);
        return [d>0?'借风中，差 '+d+' 才够':'够高了，稳住油门',d>0?warning:green];
      }
      return [(this.tail?'借风中':'顺风')+' 剩 '+this.t.toFixed(1)+' 秒',green];
    }
    return super.words();
  }
  onFrame(dt){updatePass(this,dt);}
  winShot(g){return winShot(g,this);}
}
export function* wind(){
  const r=G.rule,s=G.sim;
  yield 0;r.state='calm';r.t=99;
  yield ()=>s.km<=0;
  G.win();
  G.ct=1; // 翼下切到整机，避免镜头穿过机身。
}
