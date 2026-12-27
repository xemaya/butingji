// 最后一个停机动作落到跑道上。时间一律从游戏的 step 走，暂停、系统切走都冻结。
// 跑道、交药和发动机共用一个 WebGL 上下文。每次重试都释放这个镜头的资源。
import {clamp,lerp,sm} from './kit.js';
import {G} from './game.js';
import {A} from './engine-audio.js';
import {GR} from './gear.js';
import {makeRunway} from './engine-runway.js';
import {makeParcel} from './engine-parcel.js';
import {seal} from './engine-crank.js';

const DUR={lights:4,approach:5,miss:2.2,taxi:3.2};
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function words(g,text,x,y,sz=15,c='#fff1cb',plate=true){
  g.save();g.textAlign='center';g.textBaseline='middle';
  g.font='800 '+sz+'px "PingFang SC","Noto Sans SC",sans-serif';
  const w=g.measureText(text).width+24;
  if(plate){
    g.fillStyle='#091719eb';g.beginPath();g.roundRect(x-w/2,y-sz*.9,w,sz*1.8,4);g.fill();
    g.strokeStyle='#ffeeb62e';g.lineWidth=1;g.stroke();
  }
  g.fillStyle=c;g.fillText(text,x,y+.5);g.restore();
}
function evidence(g,w,h,clock) {
  const t=sm(0,.34,clock),z=Math.min(w/660,h/295);
  g.save();
  g.fillStyle='rgba(2,10,12,'+.86*t+')';g.fillRect(0,0,w,h);
  g.globalAlpha=t;g.translate(w*.5,h*.51);g.scale(z,z);
  g.translate(0,15*(1-t));
  // 左边是带烧痕的楔子，右边是渡鸦的停航令。缺角恰好在同一方向。
  g.save();g.translate(-136,-10);g.rotate(-.10);
  const steel=g.createLinearGradient(-75,0,90,120);
  for(const [k,c] of [[0,'#939d94'],[.24,'#39474d'],[.61,'#1a252c'],[.8,'#647378'],[1,'#29343a']])steel.addColorStop(k,c);
  g.beginPath();g.moveTo(-58,-94);g.lineTo(58,-94);g.lineTo(44,97);g.lineTo(-43,89);g.closePath();g.fillStyle=steel;g.fill();
  g.lineWidth=4;g.strokeStyle='#aab3ac';g.stroke();g.fillStyle='#da9840';g.fillRect(-66,-85,132,17);g.fillRect(-46,66,92,10);
  seal(g,0,0,46,'#ffc77d');g.restore();
  g.save();g.translate(101,-9);g.rotate(.045);g.fillStyle='#f2e7c9';g.fillRect(-110,-95,220,190);
  g.strokeStyle='#86634777';g.lineWidth=1;g.strokeRect(-102,-87,204,174);
  words(g,'山 谷 邮 路',0,-67,12,'#684833',false);
  words(g,'停  航  令',0,-39,25,'#522d22',false);
  for(let i=0;i<4;i++){g.fillStyle='#9f8b6e';g.fillRect(-86,-10+i*14,80-i*7,2);}
  words(g,'渡鸦集团',-57,61,13,'#8a3326',false);seal(g,42,24,47,'#b22f22');g.restore();
  if(clock>.45){
    const pulse=.5+.5*Math.sin(clock*6);
    for(const [x,y] of [[-111,-40],[179,-12]]){
      g.beginPath();g.arc(x,y,11+pulse*2,0,Math.PI*2);g.lineWidth=2.6;g.strokeStyle='#ff9d48';g.stroke();
    }
  }
  words(g,'缺角对上了。渡鸦伪造了停航令！',0,111,19);
  g.restore();
}

export class Valley{
  constructor(){
    this.h=G.hud;this.phase='lights';this.t=0;this.age=0;this.laps=0;
    this.wrong=0;this.given=0;this.mistakes=0;this.coil=0;
    this.runway=makeRunway();this.handlers=[];this.last=-1;
    this.h.root.classList.add('post-flight');
    this.h.once();this.h.hold(false);
    this.h.sayT=0;G.noCards=true;G.goal='找到跑道';G.progress=.84;
    G.ep.instruction='';G.shy=true;G.fog.clear();
    A.quiet();
    this.attach();
  }
  get u(){return clamp(this.age/(DUR[this.phase]||1));}
  get landed(){return this.phase==='parcel'||this.phase==='proof';}
  get green(){return this.phase==='approach' && this.u>=.68 && this.u<=.88;}
  get marks(){
    const w=G.w,h=G.h,rail=this.h.box.solid[3],inner=Math.max(112,rail.t);
    const doctor={x:w*.752,y:Math.min(h*.58,inner-33)};
    const glove={x:w*.248,y:doctor.y};
    const centre={x:w*.5,y:Math.min(h*.45,doctor.y-25)};
    const box=this.given>0?doctor:this.cursor||centre;
    return {glove,doctor,box,centre};
  }
  meter(){
    return {v:G.alt,bar:1,low:false,drop:false,record:G.alt};
  }
  set(phase){
    this.phase=phase;this.age=0;this.h.once();this.h.e.pal.classList.remove('post-ready');this.h.sayT=0;
    const bar=this.h.root;
    if(phase==='approach'){
      G.shy=false;G.goal='对准白线';
      this.h.once('停机',()=>this.land());
    }else G.shy=true;
    if(phase==='miss'){
      this.laps++;G.hud.buzz([15,50,15]);A.slip();G.goal='复飞';
    }
    if(phase==='taxi'){
      G.goal='滑行';G.progress=.92;A.dead();this.h.buzz([42,24,22]);A.clang(.75);
    }
    if(phase==='parcel'){
      this.crate=makeParcel();this.runway.dispose();this.runway=null;
      bar.classList.add('post-parcel');G.goal='交给村医';G.progress=.96;
      A.radio();this.h.flash(GR,'ask');
    }
    if(phase==='proof'){
      bar.classList.remove('post-parcel');bar.classList.add('post-proof');
      G.goal='核对印章';G.progress=1;A.stamp();
    }
  }
  land(){
    if(this.phase!=='approach')return;
    this.early=this.u<.68;
    if(this.green){this.touchdown=this.u;this.set('taxi');}
    else this.set('miss');
  }
  step(dt){
    this.t+=dt;this.age+=dt;
    const phase=this.phase;
    if(phase==='lights'&&this.u>=1)this.set('approach');
    else if(phase==='approach'){
      if(this.green&&!this.windowSeen){this.windowSeen=true;A.tick(.88);G.hud.buzz(14);}
      if(this.u>=1){this.early=false;this.set('miss');}
    }else if(phase==='miss'&&this.u>=1){this.windowSeen=false;this.set('approach');}
    else if(phase==='taxi'&&this.u>=1)this.set('parcel');
    else if(phase==='parcel'){
      if(this.h.tool!==GR&&this.pointer!=null)this.cancel();
      this.wrong=Math.max(0,this.wrong-dt/.65);
      if(this.rebound){
        const q=this.marks.centre,w=sm(0,.52,this.age-this.rebound.at);
        this.cursor={x:lerp(this.rebound.x,q.x,w),y:lerp(this.rebound.y,q.y,w)-Math.sin(w*Math.PI)*20};
        if(w>=1){this.cursor=null;this.rebound=null;}
      }
      if(this.delivered!=null){
        this.given=clamp(this.age-this.delivered);
        if(this.age-this.delivered>2.0)this.set('proof');
      } else if(this.age>1.25 && this.h.tool!==GR && !this.h.hard && this.h.tools[GR] && (this.signal=(this.signal||0)-dt)<=0) {
        this.h.flash(GR,'ask');this.signal=2;
      }
    }else if(phase==='proof'&&this.age>3.5)this.complete=true;
  }
  sound(paused){
    const fly=!paused&&!this.landed && (this.phase!=='lights'||this.age>2.1);
    A.loop('wind',fly?(this.phase==='taxi'?.26:.6):0,500);
    A.loop('hum',fly&&this.phase!=='taxi'?.4:0,115);
  }
  render(r){
    if((this.width!==G.w||this.height!==G.h)&&this.pointer!=null)this.cancel();
    this.width=G.w;this.height=G.h;
    const common={w:G.w,h:G.h};
    if(this.runway)this.runway.render(r,{...common,t:this.t,phase:this.phase,u:this.u});
    else this.crate.render(r,{...common,...this.marks,t:this.age+(this.phase==='proof'?3:0),
      held:this.pointer!=null,wrong:this.wrong,given:this.given});
  }
  draw(g){
    const w=G.w,h=G.h,cx=w/2,y=Math.max(25,this.h.box.solid[0].t+18),big=h>=470?21:15;
    const say=(t,c)=>words(g,t,cx,y,big,c);
    if(this.phase==='proof')return evidence(g,w,h,this.age);
    if(this.phase==='lights')return say(this.age<2.3?'渡鸦把跑道灯关了！':'村民举起了灯笼！');
    if(this.phase==='miss')return say(this.early?'停早了，再飞一趟！':'错过白线，再来一次！');
    if(this.phase==='approach') {
      const text=this.green?'白线到了，点停机！':this.u>.88?'白线过去了':'白线到机轮下，点停机';
      say(text,this.green?'#8affbc':'#ffe5b0');
      this.h.e.pal.classList.toggle('post-ready',this.green);
    }
    if(this.phase==='taxi')say('落地了！药箱还在。','#96ffce');
    if(this.phase!=='parcel')return;
    if(this.delivered!=null)return say('村医收到药了！','#a7ffdf');
    const {box,glove,doctor}=this.marks;
    const iron=this.h.tool===GR,held=this.pointer!=null;
    if(this.age<1.1)say('渡鸦要扣下药箱！','#ffb889');
    else if(this.wrong>0)say('黑手套是渡鸦！给提灯的人。','#ff9776');
    else if(this.age-this.last<1)say('对准提灯的手再松开。');
    else say(iron?'把药箱拖给提灯的村医':'选机械抓钳，拖动药箱');
    if(this.age<1.1)return;
    if(!held){
      const r=clamp(h*.13,29,70);
      g.beginPath();g.arc(box.x,box.y,r+6+3*Math.sin(this.t*5),0,Math.PI*2);
      g.strokeStyle=iron?'#fff4c6':'#ffbe61';g.lineWidth=2;g.stroke();
    }else{
      g.beginPath();g.arc(doctor.x,doctor.y,clamp(h*.15,40,80),0,Math.PI*2);
      g.lineWidth=2;g.strokeStyle='#97f8d1';g.setLineDash([7,6]);g.stroke();g.setLineDash([]);
    }
  }
  cancel(){this.pointer=null;this.cursor=null;this.rebound=null;}
  attach(){
    const node=this.h.cv;
    // 竖屏时外壳把整个游戏旋转，内部逻辑宽高可以完全不变。
    // 方向变化即撤回正在拖的箱子，绝不把旋转后的坐标计成递错。
    let shell=window;
    try { if(window.top?.innerWidth) shell=window.top; }catch{}
    const bounds=()=>shell.innerWidth+'x'+shell.innerHeight;
    const reset=()=>{if(this.pointer!=null&&bounds()!==this.grabSize)this.cancel();};
    for(const type of ['resize','orientationchange']){
      shell.addEventListener(type,reset,true);this.handlers.push([shell,type,reset]);
    }
    const on=(type,fn)=>{node.addEventListener(type,fn,true);this.handlers.push([node,type,fn]);};
    const valid=()=>this.h.live()&&this.phase==='parcel'&&this.delivered==null;
    const stop=e=>{e.stopImmediatePropagation();e.preventDefault();};
    on('pointerdown',e=>{
      if(!valid())return;
      stop(e);if(this.pointer!=null||this.age<1.1||this.rebound)return;
      const {box}=this.marks;
      const p={x:e.clientX,y:e.clientY};
      if(this.h.tool!==GR){A.slip();this.h.flash(GR,'ask');return;}
      if(distance(p,box)>clamp(G.h*.20,52,104)){this.last=this.age;return;}
      this.pointer=e.pointerId;this.grabSize=bounds();
      this.offset={x:box.x-p.x,y:box.y-p.y};
      try{node.setPointerCapture(e.pointerId);}catch{}
      this.cursor=box;A.clink();G.hud.buzz(12);
    });
    const move=e=>{
      if(this.pointer!==e.pointerId)return;
      stop(e);if(!valid()||bounds()!==this.grabSize){this.cancel();return;}
      this.cursor={x:clamp(e.clientX+this.offset.x,25,G.w-25),y:clamp(e.clientY+this.offset.y,Math.min(G.h*.43,144),this.h.box.solid[3].t-32)};
    };
    on('pointermove',move);
    on('pointercancel',e=>{if(this.pointer===e.pointerId)this.cancel();});
    on('lostpointercapture',e=>{if(this.pointer===e.pointerId)this.cancel();});
    on('pointerup',e=>{
      if(this.pointer!==e.pointerId)return;
      move(e);if(!this.cursor)return;
      const {box,doctor,glove}=this.marks;this.pointer=null;
      const reach=clamp(G.h*.18,44,88);
      if(distance(box,doctor)<reach){
        this.cursor=doctor;this.delivered=this.age;this.given=.001;
        A.seat();this.h.buzz([20,40,40]);return;
      }
      this.rebound={x:box.x,y:box.y,at:this.age};
      if(distance(box,glove)<reach){
        this.wrong=1;this.mistakes++;this.h.buzz([18,20,18]);A.slip();
      } else this.last=this.age;
    });
  }
  dispose(){
    for(const [node,type,fn] of this.handlers)node.removeEventListener(type,fn,true);
    this.handlers=[];this.h.root.classList.remove('post-flight','post-parcel','post-proof');
    this.h.e.pal.classList.remove('post-ready');this.h.once();
    this.runway?.dispose();this.crate?.dispose();this.runway=this.crate=null;
  }
}
