// 最后一个停机动作落到跑道上。时间一律从游戏的 step 走，暂停、系统切走都冻结。
// 跑道、交药和发动机共用一个 WebGL 上下文。每次重试都释放这个镜头的资源。
import {clamp,lerp,sm} from './kit.js';
import {G} from './game.js';
import {A} from './engine-audio.js';
import {GR} from './gear.js';
import {makeRunway} from './engine-runway.js';
import {makeParcel} from './engine-parcel.js';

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
    const clinic={x:w*.752,y:Math.min(h*.58,inner-33)};
    const customs={x:w*.248,y:clinic.y};
    const centre={x:w*.5,y:Math.min(h*.45,clinic.y-25)};
    const box=this.given>0?clinic:this.cursor||centre;
    return {customs,clinic,box,centre};
  }
  meter(){
    return {v:G.alt,bar:1,low:false,drop:false,record:G.alt};
  }
  set(phase){
    this.phase=phase;this.age=0;this.h.once();this.h.e.pal.classList.remove('post-ready');this.h.sayT=0;
    const bar=this.h.root;
    if(phase==='approach'){
      G.shy=false;G.goal='等绿灯';
      this.h.once('着陆',()=>this.land());
    }else G.shy=true;
    if(phase==='miss'){
      this.laps++;G.hud.buzz([15,50,15]);A.slip();G.goal='复飞';
    }
    if(phase==='taxi'){
      G.goal='滑行';G.progress=.92;A.dead();this.h.buzz([42,24,22]);A.clang(.75);
    }
    if(phase==='parcel'){
      this.crate=makeParcel();this.runway.dispose();this.runway=null;
      bar.classList.add('post-parcel');G.goal='送到诊所';G.progress=.96;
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
    }else if(phase==='proof'&&this.age>3.85)this.complete=true;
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
    else this.crate.render(r,{...common,...this.marks,t:this.t,age:this.age,phase:this.phase,
      held:this.pointer!=null,wrong:this.wrong,given:this.given});
  }
  draw(g){
    const w=G.w,h=G.h,cx=w/2,y=Math.max(25,this.h.box.solid[0].t+18),big=h>=470?21:15;
    const say=(t,c)=>words(g,t,cx,y,big,c);
    if(this.phase==='proof'){
      if(this.age>.76)words(g,'缺的是同一个角！停航令是渡鸦伪造的！',cx,h-Math.max(21,h*.079),big);
      return;
    }
    if(this.phase==='lights')return say(this.age<1.92?'渡鸦把跑道灯掐了！':'村里把灯点起来了！');
    if(this.phase==='miss')return say(this.early?'落早了，拉起复飞！':'错过白线，再来一次！');
    if(this.phase==='approach') {
      const text=this.green?'现在点着陆！':this.u>.88?'绿灯已过':'白线亮绿灯时，点着陆';
      say(text,this.green?'#8affbc':'#ffe5b0');
      this.h.e.pal.classList.toggle('post-ready',this.green);
    }
    if(this.phase==='taxi')say('落地了，送药去诊所！','#96ffce');
    if(this.phase!=='parcel')return;
    if(this.delivered!=null)return say('诊所收到了！药赶上了！','#a7ffdf');
    const {box,clinic}=this.marks;
    const iron=this.h.tool===GR,held=this.pointer!=null;
    if(this.age<.58)say('渡鸦要扣下这箱药！','#ffb889');
    else if(this.wrong>0)say('那是渡鸦的！认准诊所的十字灯','#ff9776');
    else if(this.age-this.last<1)say('对准诊所的绿灯再松开');
    else say(iron?'把药箱拖到诊所，松手':'选抓钳，夹住药箱');
    if(this.age<.58)return;
    // 让抓钳和十字标识露出来。四个角是对准标记，窗口里面没有额外的假按钮。
    if(!iron||this.delivered!=null)return;
    const p=held?clinic:box,scale=Math.min(h/270,w/726);
    const margin=held?2:2+2*Math.sin(this.t*4);
    g.save();g.translate(p.x,p.y);g.scale(scale,scale);
    g.strokeStyle=held?'#b1ffe9':'#ffdfa1';g.shadowColor='#0a1018';g.shadowBlur=2;
    g.lineWidth=1.65;g.beginPath();
    for(const a of [-1,1])for(const b of [-1,1]){
      const x=a*(margin+(held?60:53)),y0=b*(margin+(held?39:33));
      g.moveTo(x-9*a,y0);g.lineTo(x,y0);g.lineTo(x,y0-b*9);
    }
    g.stroke();g.restore();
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
      stop(e);if(this.pointer!=null||this.age<.58||this.rebound)return;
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
      const {box,clinic,customs}=this.marks;this.pointer=null;
      const reach=clamp(G.h*.18,44,88);
      if(distance(box,clinic)<reach){
        this.cursor=clinic;this.delivered=this.age;this.given=.001;
        this.h.root.classList.add('post-signed');
        A.seat();this.h.buzz([20,40,40]);return;
      }
      this.rebound={x:box.x,y:box.y,at:this.age};
      if(distance(box,customs)<reach){
        this.wrong=1;this.mistakes++;this.h.buzz([18,20,18]);A.slip();
      } else this.last=this.age;
    });
  }
  dispose(){
    for(const [node,type,fn] of this.handlers)node.removeEventListener(type,fn,true);
    this.handlers=[];this.h.root.classList.remove('post-flight','post-parcel','post-proof','post-signed');
    this.h.e.pal.classList.remove('post-ready');this.h.once();
    this.runway?.dispose();this.crate?.dispose();this.runway=this.crate=null;
  }
}
