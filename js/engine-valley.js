// 第四场的收尾：渡鸦掐了跑道灯，坡上的灯笼亮成两排；玩家自己点最后一次「滑翔」；停稳，把药箱拖进竹篮；回执；钢楔和停航令
// 落地还是那条规矩：此刻收油会滑到哪。道面上那圈光就是右上角虚线的头，压上白线再收油。接地前点「爬升」随时能拉起来重对
// 时间一律从 step 走，暂停就停。画面在 engine-runway.js 和 engine-basket.js
import {clamp,lerp,sm,damp} from './kit.js';
import {G} from './game.js';
import {A} from './engine-audio.js';
import {GR} from './gear.js';
import {Flight} from './engine-flight.js';
import {makeRunway,LAND} from './engine-runway.js';
import {makeBasket} from './engine-basket.js';
import {grip,runway,pull,lever} from './engine-e4-brake.js';
import {caption} from './engine-notice.js';

const DUR={lights:4,miss:2.2,taxi:3.2,receipt:5.2,proof:3.7},distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
// near 压着白线几米以内算贴线；zone 白线前后多少米能落；past 过了白线多远还拉着，就绕一圈；laps 最多绕几圈
export const FIELD={near:9,zone:[55,60],past:34,laps:3};
const strip=hard=>new Flight(hard,{start:LAND.alt,top:LAND.alt,speed:LAND.speed,sink:[2,0],climb:[3.2,3.2],lag:[.35,.5],heat:[0,0],hard:1.15,view:[-4,17],ahead:150,behind:22,fine:2,rough:.25,route:{name:'离白线',goal:'strip',len:LAND.start,pts:[[-400,0],[900,0]]}});

export class Valley{
  // sag 机器没修完，每秒多掉几米
  constructor(o={}){
    this.h=G.hud;this.sag=o.sag||0;this.t=this.age=0;this.laps=o.laps||0;this.off=0;this.bounced=0;this.wide=0;this.given=0;this.on=0;this.last=-9;this.dragged=0;
    this.s=strip(G.hard);this.s.up=true;this.s.thrust=1;this.runway=makeRunway();this.handlers=[];this.phase='lights';this.coach=!G.hard&&!G.ui.told.touch; // 头一回落地才提一句什么时候点
    this.h.root.classList.add('post-flight');this.h.sayT=0;G.noCards=true;G.goal='落到跑道上';G.progress=.9;G.shy=true;G.fog.clear();A.quiet();this.attach();
  }
  get u(){return clamp(this.age/(DUR[this.phase]||1));}
  get landed(){return ['parcel','receipt','proof'].includes(this.phase);}
  get spot(){const s=this.s;return s.x+s.alt/s.sinking*s.speed+(s.up?.35:s.vs>-s.sinking*.6?.2:0)*s.speed;} // 此刻收油，轮子会落在离起点几米
  get err(){return this.spot-this.s.len;}
  get live(){return this.phase==='final';}
  get mini(){return this.s;} // 右上角照样画侧面图
  get brakeMark(){return grip(this);}
  get marks(){
    const w=G.w,h=G.h,rail=this.h.box.solid[3],k=Math.min(h/270,w/726),y=Math.min(h*.60,rail.t-46*k),start={x:w*.5-176*k,y:y-14*k},bin={x:w*.5+112*k,y:y+4*k};
    return {start,bin,box:this.cursor||start,k};
  }
  // 左上角：对准白线，落地以后等停稳
  meter(){
    if(this.phase==='taxi')return {v:this.remaining,name:'离崖边',unit:'米',bar:this.brake,low:this.rolling>0&&this.remaining<36,drop:false,record:0};
    const s=this.s;return {v:Math.abs(s.len-s.x),name:s.x>s.len?'过了白线':'离白线',unit:'米',bar:clamp(s.x/s.len),low:this.press==='up',drop:false,record:s.alt};
  }
  // 只有快冲过头、或者会落在跑道外头，才催一下
  get press(){if(!this.live||this.s.up||this.s.since<.5)return null;return this.err>FIELD.zone[1]-6||this.err<-FIELD.zone[0]+4?'up':null;}
  get dial(){return this.live?{v:G.sim.heat,line:null,want:!!this.press,even:false,advice:this.press?this.err>0?'过头了':'够不着':''}:null;}
  act(on){if(!this.live)return;this.s.set(on);A.gust(on);if(!on)this.chose=1;}
  set(phase){
    this.phase=phase;this.age=0;const bar=this.h.root;bar.classList.toggle('eng-final',phase==='final'||phase==='taxi');G.shy=phase!=='final';
    if(phase==='final'){this.s=strip(G.hard);this.s.up=true;this.s.thrust=1;this.chose=0;this.fresh=1;}
    if(phase==='miss'){this.laps++;A.gust(true);A.whoosh();this.h.buzz(18);}
    if(phase==='taxi'){runway(this);A.seat();A.clang(.7);A.slip();this.h.buzz([22,42,30]);G.progress=.94;}
    if(phase==='parcel'){bar.classList.add('post-parcel');G.goal='把药交出去';G.progress=.96;this.h.flash(GR,'ask');}
    if(phase==='receipt'){A.radio();G.progress=1;}
    if(phase==='proof'){bar.classList.remove('post-parcel');bar.classList.add('post-proof');G.progress=.99;A.stamp();this.skipper();}
  }
  skipper(){if(this.skip)return;const b=this.skip=document.createElement('button');b.className='h-cut-skip';b.type='button';b.textContent='跳过';b.addEventListener('click',()=>{if(!G.paused&&this.age>.3)this.complete=true;});document.getElementById('app').appendChild(b);}
  step(dt){
    this.t+=dt;this.age+=dt;const p=this.phase;
    if(p==='lights'){if(!this.cut&&this.age>.92){this.cut=1;A.dead();A.clang(.5);}if(!this.lit&&this.age>2.05){this.lit=1;A.zap();}if(this.u>=1)this.set('final');}
    else if(p==='final')this.fly(dt);
    else if(p==='miss'){this.on=damp(this.on,0,9,dt);if(this.u>=1)this.set('final');}
    else if(p==='taxi')this.slow(dt);
    else if(p==='parcel')this.carry(dt);
    else if(p==='proof'){if(this.u>=1)this.set('receipt');}
    else if(p==='receipt'&&this.u>=1)this.complete=true;
  }
  fly(dt){
    const s=this.s,F=FIELD;if(this.fresh){if(!this.h.stuck){this.fresh=0;this.h.hold(true);}else if(this.age>.4)this.fresh=0;}
    s.step(dt,{power:1,sag:this.sag});const near=Math.abs(this.err)<F.near;if(near&&this.on<.1&&!this.rung){this.rung=1;A.tick(.9);G.hud.buzz(14);}if(!near)this.rung=0;this.on=damp(this.on,near?1:0,14,dt);
    if(s.up&&s.x>s.len+F.past){if(this.laps>=F.laps-1)this.lose('没油再绕一圈了');else this.set('miss');return;}
    if(!s.hit)return;const e=s.x-s.len;s.alt=0;
    if(e>F.zone[1])this.lose('冲出跑道了');
    else if(e<-F.zone[0]){if(this.bounced++)this.lose('没够着跑道');else{s.alt=.4;s.vs=6;this.h.hold(true);s.set(true);A.burst();A.clang(1);this.h.buzz([60,40,90]);this.hop=this.t;}}
    else{this.offset=e;this.off=Math.round(Math.abs(e));G.ep.tell('touch');this.set('taxi');}
  }
  lose(text){G.failText=text;this.failed=1;G.lose();}
  carry(dt){
    if(this.h.tool!==GR&&this.pointer!=null)this.cancel();
    if(this.rebound){const q=this.marks.start,w=sm(0,.42,this.age-this.rebound.at);this.cursor={x:lerp(this.rebound.x,q.x,w),y:lerp(this.rebound.y,q.y,w)-Math.sin(w*Math.PI)*16};if(w>=1)this.cursor=this.rebound=null;}
    if(this.delivered!=null){const g=this.age-this.delivered;this.given=clamp(g/.85);if(!this.sat&&g>.5){this.sat=1;A.seat();A.clink();this.h.buzz([20,40,40]);}if(g>1.81)this.set('proof');}
    else if(this.age>.9&&this.h.tool!==GR&&!this.h.hard&&(this.signal=(this.signal||0)-dt)<=0){this.h.flash(GR,'ask');this.signal=2;}
  }
  sound(paused){const fly=!paused&&!this.landed;A.loop('wind',paused?0:this.landed?.12:this.phase==='taxi'?.26:.55,this.landed?300:500);A.loop('hum',fly&&this.phase!=='taxi'?this.phase==='final'&&!this.s.up?.16:.45:0,this.phase==='final'&&!this.s.up?82:115);}
  render(r){
    if((this.width!==G.w||this.height!==G.h)&&this.pointer!=null)this.cancel();this.width=G.w;this.height=G.h;const o={w:G.w,h:G.h,t:this.t,phase:this.phase},s=this.s;
    if(this.landed&&this.runway){this.runway.render(r,{...o,phase:'still',u:0});this.crate=makeBasket(r.domElement);this.runway.dispose();this.runway=null;} // 跑道的最后一帧留下来当远景
    if(this.runway)this.runway.render(r,{...o,u:this.u,pose:{travel:this.travel,elapsed:this.age,left:s.len-s.x,alt:Math.max(0,s.alt),vs:s.vs,on:clamp(this.on),spot:this.phase==='final'?Math.max(.5,this.spot-s.x):null}});
    else this.crate.render(r,{...o,...this.marks,age:this.age,held:this.pointer!=null,given:this.phase==='parcel'?this.given:1,note:this.phase==='receipt'?this.age:0});
  }
  draw(g){
    const w=G.w,h=G.h,low=h-Math.max(24,h*.085),say=(t,who='',y=low)=>caption(g,who,t,{y}),p=this.phase;
    if(p==='lights'){if(this.cut)say(this.age<2.3?'渡鸦掐了跑道灯。':'村里把灯笼点起来了。',this.age<2.3?'':'阿岚');return;}
    if(p==='miss')return say('拉起来，绕一圈。','阿岚');
    if(p==='final'){if(this.hop&&this.t-this.hop<1.6)return say('落早了，弹起来了！','阿岚');if(this.coach&&!this.chose&&!this.press&&this.s.up)return say(Math.abs(this.err)<FIELD.near?'就是现在，点「滑翔」。':this.err>0?'过头了，再绕一圈。':'光圈压上白线，再点「滑翔」。','阿岚');return;}
    if(p==='taxi'){
      if(this.failed)return;
      lever(g,this);
      if(!this.rolling)say('停住了！医生，来接药！','阿岚');
      else if(this.brake<.73)say(this.age<2.25?'刹车杆，拉到底！':'前面就是悬崖！','阿岚');
      return;
    }
    if(p==='proof'){if(this.age>.56)say('你看，连印上缺的角都一样。','阿岚');return;}
    if(p==='receipt'){if(this.age<2.6)say('药收到了。这个，你带回去。','医生');return;}
    if(p!=='parcel'||this.delivered!=null||this.age<.5)return;
    const {box,bin,k}=this.marks,iron=this.h.tool===GR,held=this.pointer!=null;if(!held)say(iron?'把药箱拖进竹篮。':'选抓钳。','阿岚',Math.max(22,h*.09));if(!iron)return;
    const q=held?{x:bin.x,y:bin.y-40*k}:box,m=held?2:2+2*Math.sin(this.t*4);g.save();g.translate(q.x,q.y);g.scale(k,k);
    for(const [z,c] of [[5,'rgba(8,14,20,.85)'],[2.2,held?'#a9ffe2':'#ffdfa1']]){g.lineWidth=z;g.strokeStyle=c;g.beginPath();for(const a of [-1,1])for(const b of [-1,1]){const x=a*(m+(held?68:56)),y=b*(m+(held?30:36));g.moveTo(x-11*a,y);g.lineTo(x,y);g.lineTo(x,y-b*11);}g.stroke();}g.restore();
  }
  cancel(){this.pointer=null;this.cursor=null;this.rebound=null;}
  attach(){
    const node=this.h.cv;let shell=window;try{if(window.top?.innerWidth)shell=window.top;}catch{} // 竖屏时外壳把整个游戏转过来，内部宽高不变。一转屏就把正拖着的箱子放回去
    const bounds=()=>shell.innerWidth+'x'+shell.innerHeight,reset=()=>{if(this.pointer!=null&&bounds()!==this.grabSize)this.cancel();},hook=(o,type,fn)=>{o.addEventListener(type,fn,true);this.handlers.push([o,type,fn]);};
    for(const type of ['resize','orientationchange'])hook(shell,type,reset);
    const valid=()=>this.h.live()&&this.phase==='parcel'&&this.delivered==null,stop=e=>{e.stopImmediatePropagation();e.preventDefault();};
    hook(node,'pointerdown',e=>{
      if(this.phase==='taxi'&&this.h.live()&&this.rolling){
        stop(e);
        const {x,y,dy,k}=this.brakeMark;
        if(this.pointer!=null||Math.abs(e.clientX-x)>54*k||Math.abs(e.clientY-y-this.brake*dy)>45*k)return;
        this.pointer=e.pointerId;this.grabSize=bounds();this.offsetY=y+dy*this.brake-e.clientY;
        try{node.setPointerCapture(e.pointerId);}catch{}
        A.clink();return;
      }
      if(!valid())return;stop(e);if(this.pointer!=null||this.age<.5||this.rebound)return;const {box}=this.marks,p={x:e.clientX,y:e.clientY};
      if(this.h.tool!==GR){A.slip();this.h.flash(GR,'ask');return;}if(distance(p,box)>clamp(G.h*.22,56,104))return;
      this.pointer=e.pointerId;this.grabSize=bounds();this.offset={x:box.x-p.x,y:box.y-p.y};try{node.setPointerCapture(e.pointerId);}catch{}this.cursor=box;A.clink();G.hud.buzz(12);
    });
    const move=e=>{if(this.pointer!==e.pointerId)return;stop(e);
      if(this.phase==='taxi'&&this.h.live()&&this.rolling&&bounds()===this.grabSize){pull(this,e);return;}
      if(!valid()||bounds()!==this.grabSize){this.cancel();return;}this.cursor={x:clamp(e.clientX+this.offset.x,25,G.w-25),y:clamp(e.clientY+this.offset.y,Math.min(G.h*.30,120),this.h.box.solid[3].t-20)};};
    hook(node,'pointermove',move);for(const type of ['pointercancel','lostpointercapture'])hook(node,type,e=>{if(this.pointer===e.pointerId)this.cancel();});
    hook(node,'pointerup',e=>{
      if(this.pointer!==e.pointerId)return;
      move(e);
      if(this.phase==='taxi'){this.cancel();return;}
      if(!this.cursor)return;const {box,bin,k}=this.marks;this.pointer=null;
      if(distance(box,{x:bin.x,y:bin.y-30*k})<clamp(G.h*.24,58,110)){this.cursor=box;this.delivered=this.age;this.given=.001;this.h.root.classList.add('post-signed');A.slip();return;}
      this.rebound={x:box.x,y:box.y,at:this.age};this.dragged++;A.slip();
    });
  }
  dispose(){
    for(const [node,type,fn] of this.handlers)node.removeEventListener(type,fn,true);this.handlers=[];this.skip?.remove();
    this.h.root.classList.remove('post-flight','post-parcel','post-proof','post-signed','eng-final');this.runway?.dispose();this.crate?.dispose();this.runway=this.crate=null;
  }
}
