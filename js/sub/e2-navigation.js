// 两种受力。靠岸前和水头硬碰硬会撕裂船头；挂上定位缆，回流往后拽，需要短推卸力。
import { V, clamp, lerp, damp, sm } from '../kit.js';
import { S as A } from './audio.js';
import { CREW, LINE } from './sim.js';
import { G } from './game.js';
import { sign } from './story.js';
import { Voyage, M, MW, MH, LINE_, STOP_, WARN_, label } from './road.js';
import { Piers, Surge } from './outfall.js';
import { Bed } from './stone.js';
import { cable } from './sea.js';
import { Evidence, GREEN, CLEAR, MARK, BOX } from './e2-evidence.js';

export const WAY=138;
const LEE=[[-14,6],[24,42],[66,82],[104,118]], SPEED=8;
const START=8.7, LINE_A=20;
const ANCHOR=V(4.24,.25,.68), POST=V(6.97,-.53,-.06);
const waves=(n,at,moored)=>({t:at,d:moored?3.35:n%2?3.2:2.25});

export class Channel extends Voyage {
  constructor(){
    super({id:'e2',goal:'找排污管',len:WAY});
    Object.assign(this,{T:0,arm:0,purity:1,got:0,drift:0,hits:0,tension:0,
      flow:0,near_k:0,phase:'',first:null,second:false,cap:WAY,
      stage:'approach',cine:true,stops:LEE.map(([a,b])=>({a,b}))});
    G.sim.seepy=.92;
    this.drownHelp='推进时主泵停着。看见舱里水快到红线，点悬停，让泵把水抽下去。';
    this.bed=new Bed(this.root);
    this.piers=new Piers(this.root,LEE.length);
    this.surge=new Surge(this.root);
    this.site=new Evidence(this.root);
    this.tow=cable(this.root);
    this.schedule(START);
    this.intro=!this.old;
    this.place(0);
  }
  get gap(){return Math.max(0,WAY-this.x);}
  get eta(){return this.wave.t-this.T;}
  get wave(){return this.sg[0];}
  get warning(){return this.eta<2.3;}
  get meter(){
    return this.final ? {record:Math.ceil(this.clock),recordUnit:'秒',recordMeter:'大浪还差'}
      : {record:Math.round(100*clamp(this.tension)),recordMeter:'系缆拉力',recordUnit:'%'};
  }
  get tie(){return this.picking&&this.first==null&&!G.cur;}
  schedule(at){
    this.sg=[waves(0,at,this.phase)];
    for(let i=1;i<=2;i++)this.extend(i);
  }
  extend(n){
    const q=this.sg.at(-1);
    this.sg.push(waves(n,q.t+q.d+(this.phase?(this.openGate?8.8:10.9):8.2),this.phase));
  }
  moor(){
    this.tension=.21;this.was=false;this.phase='pipe';this.v=0;this.x=WAY;this.cur=0;
    this.schedule(this.T+6.8);
    this.shout('缆绳挂上了！回流来时，推一把帮它卸力。','alert',()=>this.eta>1.5);
    A.seat();G.fx.bubbles(ANCHOR,11,2,.5);
  }
  // 开场、翻看证物、收尾都不计耗损。等待玩家确认期间由 hud.call 冻结整帧。
  stepSim(gd,e) {
    if(this.cine||this.locked)return;
    if(this.filling>0){
      const v=G.sim.lv[CREW];
      e.leak[CREW]+=this.filling*(v<.30?.027:G.hard?.0047:.0036);
    }
    G.sim.step(gd,e);
  }
  rise(gd) {
    const s=G.sim;
    if(this.final||this.detached){
      if(this.final&&!this.locked)this.clock-=gd;
      if(this.clock<5&&!this.warned){this.warned=true;A.alarm();}
      return;
    }
    if(this.eta+this.wave.d<=0){
      this.sg.shift();this.extend(++this.waveNo);
      this.was=false;
    }
    const w=this.wave,hit=this.on_=this.eta<=0;
    const lee=this.under();
    if(this.warning&&!w.called){
      w.called=true;A.knock(.9);G.hud.buzz(14);
      if(this.phase)this.site.pipe.flush=2.4+w.d;
    }
    if(hit&&!this.was){
      if(this.phase)this.tension+=.125;
      this.was=true;A.nz(1.62,185,.6,.69,85,'lowpass');G.shake=Math.max(G.shake,lee?2:5);
      if(!this.phase&&!this.route){
        this.route=this.x>=LINE_A||s.on?'rush':'fix';
        this.atSplit=this.x;
      }
    }
    this.flow=damp(this.flow,hit&&!lee?1:0,7,gd);
    if(!this.phase){
      this.cur=-this.flow*2.08;
      // 已按悬停时仍有短暂滑行，不能把桨的余转当成仍在顶着水头。
      if(hit&&!w.strike&&!lee&&s.on&&s.push>.42&&this.eta>-.75){
        w.strike=true;this.hits++;G.jolt(8);G.fx.shards(ANCHOR,12);
        s.lv[CREW]+=G.hard?.165:.11;
        G.note('船头裂了 '+this.hits+'/3',ANCHOR,1);A.burst();
        this.shout('水头撞上来了，快停桨！','panic',()=>s.on&&this.on_);
      }
      return;
    }
    // 系缆受力与舱内漏水是两条真实的约束。只会推进就灌水，只会悬停就断缆。
    // 桨还在空转时来回换档，转速不够顶回去。
    this.cur=0;
    const power=s.push*s.motorEff*(1-.93*s.choke),force=(this.openGate?.186:.16)*(G.hard?1.18:1);
    this.tension=clamp(this.tension+gd*((hit?force:-.003)-.245*power+.083*s.choke));
    this.maxT=Math.max(this.maxT||0,this.tension);
    if(this.tension>.68&&!this.red){
      this.red=true;A.alarm();G.hud.buzz([12,42,24]);
      this.shout('绳子要绷断了！往前推！','panic',()=>this.tension>.55&&!s.on);
    }
    if(this.tension<.43)this.red=false;
  }
  step(gd,dt){
    if(!this.cine&&!this.locked){
      this.T+=gd;
      if(!this.samples?.[1]?.done){
        this.purity=clamp(this.purity-gd/(this.phase?216:125));
        if(this.purity<.25&&!this.dilute){
          this.dilute=true;
          this.shout('他们在冲管子，绿水快没了！','panic',()=>!this.samples?.[1]?.done);
        }
      }
      this.rise(gd);super.step(gd,dt);
      if(this.rigged&&!this.phase&&this.gap<.16)this.moor();
      if(!this.route&&this.x>LINE_A+3){this.route='rush';this.atSplit=this.x;}
    }
    this.near_k=damp(this.near_k,this.phase?1:0,3.7,dt);
    this.update(dt);
    this.remind(gd);
    this.place(dt);
    this.readings();
  }
  remind(dt){
    const s=G.sim;
    if(this.phase||this.cine||this.blocked||s.on||this.gap<.16||s.danger>.62){
      this.waitForPush=0;this.callForPush=false;return;
    }
    // 右手还在忙，可以先修。最后一处收工以后再给一次完整的反应时间。
    if(this.rigged&&!this.clearedDeck){this.clearedDeck=true;this.waitForPush=0;}
    this.waitForPush=(this.waitForPush||0)+dt;
    const ready=this.waitForPush>6.1;
    this.callForPush=ready&&!this.warning&&this.eta>3.2;
    if(!ready||G.hard||G.sayT<2.7||G.hud.grip.touch||G.cur)return;
    if(!this.prompted||this.rigged&&!this.lastPrompt){
      this.prompted=true;
      if(this.rigged)this.lastPrompt=true;
      const go=this.callForPush;
      const text=go?'水退了，咱们赶紧贴过去！':'等这股水过去，就能往前了。';
      this.shout(text,'alert',()=>!s.on&&!this.blocked&&!this.phase&&this.waitForPush>6&&go===this.callForPush);
      G.hud.buzz([18,65,14]);
    }
  }
  place(dt){
    const wake=[], near=G.near||0, shiver=this.warning&&!this.phase&&!this.cine;
    LEE.forEach(([a,b],i)=>{
      const x=4.6+(b-this.x)*M;
      this.piers.put(i,x+(shiver?.047*Math.sin(G.now*45):0));
      if(x>-7&&x<16)wake.push(x);
    });
    const d=this.final?this.clock:this.eta, a=5+d*5.1,b=a+(this.final?25:5.1*this.wave.d);
    this.surge.step(dt,a,b,wake,this.purity,a<22&&b>-12&&!this.cine,near);
    this.bed.step(this.x);
    const span=this.site.case.o.position.clone();
    if(this.phase&&!this.locked&&!this.final&&!this.detached){
      this.tow.span(this.mooring.eye.position,POST,1.3-.57*this.tension);
      this.tow.material.emissive.setRGB(.24+1.54*this.tension,.56*(1-this.tension),.22*(1-this.tension));
    }else if(this.drift>.015)this.tow.span(BOX,span,1.1);
    else this.tow.visible=false;
    this.site.step(dt,this);
  }
  lean(){return -.29*G.sim.lv[CREW]+.016*G.sim.push+.015*this.flow;}
  get urge(){
    const s=G.sim;
    if(this.cine||this.final||this.locked)return '';
    if(!this.phase&&this.gap<.1)return G.sim.on?'悬停抽水':'';
    if(s.danger>.84&&s.on)return '悬停抽水';
    if(!this.phase){
      if(this.blocked&&s.on)return '悬停维修';
      if(this.warning&&s.on)return '水头来了，悬停';
      if(!s.on&&!this.warning&&this.eta>3.2&&s.danger<.54&&!this.blocked)return this.callForPush?'':'推进过墩';
      return '';
    }
    if(!s.on&&(this.tension>.37||this.warning))return '推进，松缆';
    if(s.on&&!this.warning&&this.tension<.09)return '悬停抽水';
    return '';
  }
  act(){
    if(this.cine)return null;
    return {v:clamp(G.sim.danger),line:this.callForPush&&!G.hard?0:null,on:G.sim.on,want:false,advice:this.urge,
      cost:G.sim.on?'泵停':'抽水中'};
  }
  readings(){
    const s=G.sim;
    if(this.cine)return;
    this.instruction=this.tie?'':this.urge;
    const phase=this.phase;
    if(this.final){
      const v=clamp(this.clock/this.startClock);
      this.gauge={name:'浪到还差',unit:'秒',v:Math.max(0,Math.ceil(this.clock)),bar:v,low:v<.44};
    }else if(phase){
      const t=this.tension;
      this.gauge={name:'系缆拉力',v:Math.round(100*t),unit:'%',bar:t,low:t>.66};
    }else this.gauge={name:'离管口',v:Math.ceil(this.gap),unit:'米',bar:1-this.x/WAY,low:false};
    if(this.stage==='drain')this.goal=this.raised?'堵住漏口':this.filling?'拧回进水阀':'抽干前舱';
    if(this.stage==='arm'&&!this.phase&&this.gap<.2&&this.mooring&&!this.rigged)this.goal='系好定位缆';
    if(!phase&&this.rigged&&!s.on&&this.waitForPush>4){
      this.goal=this.warning?'先避开水头':'靠上排污管';
      this.instruction=this.callForPush?'点左下角的推进':this.warning?'等这股水过去':'';
    }else if(!phase&&this.rigged&&s.on)this.goal='靠上排污管';
    if(this.stage==='approach'){
      this.goal=this.blocked?'让船动起来':this.warning&&s.on?'避开水头':'开到排污管';
      this.progress=Math.max(this.progress,.17*this.x/WAY);
    }
  }
  judge(){
    if(this.cine||this.locked)return false;
    if(this.hits>=3)return this.lose('bow','船头被撞开了','管墩开始抖就点悬停。大水过去，再点推进。');
    if(this.clock<=0&&this.final){
      this.lost=true;this.site.case.o.rotation.z=-.1;A.buckle();G.jolt(9);
      return this.lose('case','浪把样本箱卷走了','把锁扣拖进圈里，再用扳手顺时针拧紧。');
    }
    if(this.tension>=1&&!this.detached)return this.lose('tow','系缆断了，船被冲走了','到了管口就看拉力。回流来时推进，绳松了就悬停。');
    if(this.purity<=0&&!this.samples?.[1]?.done)return this.lose('wash','排污管被冲干净了','躲过水头就推进。先取绿水，别让人冲掉证据。');

    if(G.sim.lv[CREW]>=LINE&&this.filling>0)return this.lose('full','前舱的水淹过了仪表','捞回样本箱就拧回进水阀，再用气压枪抽走积水。');
    return super.judge();
  }
  over_(dt) {
    if(!this.lost)return;
    const o=this.site.case.o;
    o.position.x-=dt*(2.2+6*G.ot);o.position.y+=.82*dt;o.position.z+=.92*dt;o.rotation.z+=2.3*dt;
    this.tow.visible=false;this.site.arm.o.visible=false;
  }
  probeFit(v){
    if(v!=='wall')return;
    const scale=Math.min(G.w*.257,G.h*.61);
    return {look:MARK.clone().add(V(0,0,-.24)),d:G.h*1.539/scale,ox:G.w*.5,oy:G.h*.386};
  }
  camera(Q){
    const {w,h}=G;
    if(this.shot)return this.shot;
    if(this.intro){
      const k=sm(.6,2.35,G.time);
      // 读开场白时仍看得见排污管往外喷水，船况和任务计时保持不动。
      if(G.hud.calling){
        const dt=Math.min(.05,G.now-(this.plumeTime??G.now));
        this.plumeTime=G.now;
        this.site.pipe.flush=1;
        this.site.pipe.step(dt,1,h*(G.ren?.getPixelRatio()||1));
      }
      return {at:[6.54,lerp(-.27,-.83,k)],s:h*lerp(.195,.236,k),x:w*.5,y:h*lerp(.435,.286,k)};
    }
    const bar=G.hud.box.solid[3], snap=sm(0,1,this.near_k);
    const wide=Math.min(Q.s*.934,(bar.t-27)/5.83,w*.053),skid=this.skidView||0;
    // 滑橇故障要看到船底的实物，同时给上方的观察窗留出触摸区。
    const s=lerp(wide,Math.min(wide,(bar.t-106)/4.98),skid);
    const close=this.inspect||this.picking||this.stage==='mark';
    const dock=close?Math.min((bar.t-44)/3.96,w*.079):Math.min(s,w*.048);
    // 低矮屏幕把管壁和两处取样口留在工具栏、故障牌、小图之间。
    const x=close?6.73:1.85,y=close?-.61:-.22;
    return {at:[lerp(.36,x,snap),lerp(-1.12*skid,y,snap)],x:w*.50,
      y:lerp(lerp(Q.y,(bar.t+47)*.5,skid),close?(bar.t+42)*.5:(bar.t+14)*.5,snap),s:lerp(s,dock,snap)};
  }
  paint(p){
    if(this.cine)return;
    super.paint(p);
    const g=p.g;
    if(this.tie&&G.near<.32) {
      g.save();
      for(const [q,t,c] of [[GREEN,'浓水 · 气压枪','#b7ec65'],[CLEAR,'清水 · 抓钳','#83e2ff']]){
        const a=G.scr(q);
        sign(p,t,Math.min(a.x+(q===GREEN?-24:16),G.w-271),a.y-44,c,'#0d2929');
      }
      g.restore();
    }
    if(G.near>.34||G.view!=='all')return;
    if(!this.phase&&this.warning) {
      const c=G.scr(V(4.24,.64,.45));
      g.save();sign(p,this.under()?'管墩挡住了':G.sim.on?'悬停！':'等水过去',c.x,c.y-19,this.under()?LINE_:WARN_);g.restore();
    }
  }
  under_(g,px) {
    const a=px(this.x+this.eta*SPEED),b=px(this.x+(this.eta+this.wave.d)*SPEED);
    g.fillStyle=this.warning?'rgba(187,231,69,.53)':'rgba(132,217,93,.32)';
    g.fillRect(a,13,b-a,MH-18);g.fillStyle='#b4ee64';
    for(let x=a+6;x<b-3;x+=11){g.beginPath();g.moveTo(x,24);g.lineTo(x+6,20);g.lineTo(x+6,28);g.fill();}
  }
  shelter(g,a,b,q){
    g.fillStyle='rgba(155,202,226,.18)';g.fillRect(a,16,b-a,MH-17);
    if(q.a<0)return;
    g.fillStyle='#b1bfbe';g.fillRect(b,15,6,51);g.fillRect(b-3,11,12,6);g.fillStyle='#e1ab48';g.fillRect(b,28,6,3);
  }
  far_(g,px){
    const x=px(WAY);g.fillStyle='#bb7642';g.fillRect(x,30,11,40);g.fillStyle='#b2f184';g.fillRect(x-1,22,13,8);
  }
  bar(g,px){
    // 船尾压住时航程也是零。这里先说卡在哪里，不能把它误报成水淹过线。
    if(this.blocked&&!G.sim.flooding){
      label(g,this.route==='rush'?'船尾被压住':'滑橇陷住了',86,52,WARN_);
      return;
    }
    super.bar(g,px);
  }
  mini(g){
    if(!this.phase){
      super.mini(g);
      if(this.purity<.4)label(g,'绿水剩 '+Math.ceil(100*this.purity)+'%',82,24,WARN_);
      return;
    }
    g.save();g.fillStyle='rgba(6,16,21,.87)';g.beginPath();g.roundRect(0,0,MW,MH,8);g.fill();
    const q=this.final?clamp(1-this.clock/this.startClock):this.tension;
    const c=q>.68?STOP_:q>.39?WARN_:LINE_;
    const title=this.final?'浪头逼近':G.sim.danger>.84?'水满 · 悬停':this.warning?'回流 · 推进':q>.37?'缆紧 · 推进':'缆松 · 悬停';
    label(g,title,80,11,this.final?WARN_:this.warning?'#c3ef6a':c);
    g.fillStyle='#f0b542';g.fillRect(8,26,20,8);
    g.fillStyle='#9e6448';g.fillRect(134,23,14,17);
    g.beginPath();g.moveTo(28,30);g.quadraticCurveTo(79,51-q*23,134,30);g.strokeStyle=c;g.lineWidth=3;g.stroke();
    const x=this.final?134-q*104:clamp(this.eta/8)*104+30;
    g.fillStyle=this.final?'#fa8348':'#b3ed77';
    for(let i=0;i<2;i++){g.beginPath();g.moveTo(x+i*7,26);g.lineTo(x+i*7+5,21);g.lineTo(x+i*7+5,31);g.fill();}
    for(let i=0;i<3;i++){
      const on=this.site.case.has[i],color=['#7de3ff','#c5ef63','#ffb55c'][i];
      g.fillStyle=on?color:'#2d4547';g.beginPath();g.roundRect(6+i*50,46,47,21,4);g.fill();
      label(g,i===1&&this.purity<.35&&!this.samples?.[1]?.done?('剩'+Math.ceil(100*this.purity)+'%'):['清水','浓水','编号'][i],29+i*50,56,on?'#fefbf0':color);
    }
    g.restore();
  }
}
