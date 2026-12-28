// 风把救援车吹到哪里，按松开货锁时的高度、飞行速度、风向积分。
// 小图显示到现在为止看得见的风。转向时，先出去的白伞和舱里的布条一起偏。
import {V,sm,lerp,clamp,grp,box,at,mg,mesh,tube,THREE as T} from '../kit.js';
import {repair} from './work.js';
import {tiePoint} from './freight.js';
import {S as A} from './audio.js';

export class Drop {
  constructor(g){
    this.g=g;this.s=g.sim;this.c=g.freight;
    this.turn=Math.random()<.5;
    this.drift=Math.random()<.5?-1:1;
    this.wind=this.drift*4.4;
    this.clock=0;this.landed=[];this.struck=[];this.wait=0;
    this.rerun=false;this.loop=false;this.pass=0;this.roll=0;this.gate=0;
    this.c.root.visible=true;
    this.c.lamp.intensity=7;
    this.c.prepare(0,1.82,true);this.c.prepare(1,-2.074,true);
    const root=this.c.root;
    const rail=(x,y,z,w,h,d)=>at(box(w,h,d,.023),x,y,z);
    const parts=[];
    for(const x of [-4.4,3.86]){
      parts.push(rail(x,.93,.91,.39,2.15,.317),rail(x,2.052,.86,.53,.23,.38));
      for(const y of [.24,1.41])parts.push(rail(x,y,.91,.41,.18,.452));
    }
    const m=new T.MeshStandardMaterial({color:0x89949c,roughness:.5});
    root.add(mesh(mg(parts),m,false));
    const band=new T.MeshStandardMaterial({color:0xed5c31,side:T.DoubleSide});
    this.sock=grp();this.sock.position.set(3.94,2.1,.974);root.add(this.sock);
    this.sock.add(mesh(new T.CylinderGeometry(.112,.195,.939,13,1,true).rotateZ(-Math.PI/2).translate(.47,0,0),band,false));
    this.signal=new T.MeshBasicMaterial({color:0xffbf64});root.add(mesh(rail(3.842,1.78,1.136,.25,.086,.09),this.signal,false));
  }
  get index(){return this.landed.length;}
  get speed(){return this.s.ease?10.2:17.6;}
  get seenWind(){return this.turn&&this.index===1 ? -this.drift*6.1 : this.drift*4.4;}
  // 落点沿航线投影。伞打开前保留飞行惯性，开伞后逐渐变成跟风飘。
  predict(){
    let u=this.run,air=this.speed*1.51;
    const duration=4.4+this.s.v*.049;
    for(let i=0;i<36;i++){
      const dt=duration/36;
      air+=(this.wind-air)*(1-Math.exp(-dt*(i<6?.22:1.37)));u+=air*dt;
    }
    return u;
  }
  start(){
    this.run=-158;this.gate=1;this.timer=0;this.closed=false;this.missed=false;
    const n=this.index+1;
    this.pending=repair(tiePoint(2.983,.63,1.19),'拉开'+(n===1?'一':'二')+'号货锁','抓拔',
      {model:'rail',id:'release',hints:['看落点，白点进绿区时拔锁'],onDone:()=>this.drop()});
    this.pending.cargoPin=true;A.clink();
  }
  drop(){
    if(!this.gate||this.closed)return;
    const x=this.predict();
    this.struck.push({distance:x,wind:this.wind,speed:this.speed,height:this.s.v,
      pass:this.pass,when:this.g.time});
    this.landed.push(x);this.timer=0;this.gate=0;this.roll=0;this.eject=true;
    this.c.straps[this.index-1].visible=false;
    this.g.hud.buzz([30,32,72]);A.whoosh();
  }
  tick(dt){
    this.clock+=dt;this.timer+=dt;
    this.wind=lerp(this.wind,this.seenWind,1-Math.exp(-dt*.8));
    if(this.eject){
      this.roll=sm(.44,2.26,this.timer);
      if(this.timer>=6.7){this.eject=false;this.timer=0;this.next=true;this.g.ct=1;}
    }else if(this.gate){
      this.run+=this.speed*dt;
      if(this.predict()>105&&!this.closed){
        this.closed=true;this.gate=0;this.timer=0;
        const f=this.pending;
        if(this.g.cur===f){this.g.free();this.g.cur=null;this.g.go(.4);}
        f.dead=f.done=true;
        f.release();
        this.missed=true;
      }
    }
    if(this.rollSecond)this.forward=clamp((this.forward||0)+dt*.75);
  }
  frame(){
    const t=this.clock,c=this.c;
    this.sock.rotation.z=this.wind<0?-Math.PI+.13:-.13;
    this.sock.rotation.y=.11*Math.sin(6*t)+.032*Math.sin(t*12);
    c.ramp.rotation.z=-Math.PI*.51*(this.unlocked?sm(0,1.1,t-this.unlocked):0);
    const x=lerp(-2.074,1.82,sm(0,1,this.forward||0));
    c.load[1].position.x=x;c.straps[1].position.x=x;
    for(let i=0;i<2;i++){
      const dropping=this.eject&&this.index===i+1;
      c.load[i].visible=this.index<=i || dropping;
      if(dropping){
        c.load[i].position.x=1.82+6.04*this.roll;
        c.load[i].position.y=.04-1.3*sm(.45,1,this.roll);
        c.load[i].rotation.z=-.30*sm(.55,1,this.roll);
      }
      if(i<this.index)c.straps[i].visible=false;
    }
    this.signal.color.setHex(this.gate&&Math.abs(this.predict())<=42?0x42ff9d:0xff7332);
  }
  eye(g){
    const rect=g.hud.box.solid;
    const x=this.eject?this.roll*2.78:0;
    return g.fit({l:14,r:g.w-14,t:rect[1].b-10,b:rect[3].t+38},
      tiePoint(x,1.05,.34),5.48,2.19,V(-.05,.11,1));
  }
  scope(g){
    const mint='#90ffd9',yellow='#ffca70',ink='#f3efe3',k=this.gate;
    const text=(v,x,y,c,size=12)=>{
      g.fillStyle=c;g.font=`900 ${size}px sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(v,x,y);
    };
    g.save();g.fillStyle='#0c2233';g.fillRect(0,0,150,70);
    text(this.wind>0?'风向右  →':'←  风向左',75,11,yellow);
    g.fillStyle='#566a72';g.fillRect(7,30,136,8);
    g.fillStyle='#19ae71';g.fillRect(53,23,44,22);
    g.fillStyle='#ccffe6';g.fillRect(74,24,2,20);
    const dot=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,6.29);g.fill();};
    if(this.index)dot(clamp(75+this.landed[0]*.524,9,141),36,3.4,yellow);
    if(k){
      const dx=this.predict();
      dot(clamp(75+dx*.524,8,142),34,5.8,'white');
      text(Math.abs(dx)<42?'现在拔锁':'落点差 '+Math.ceil(Math.abs(dx))+' 米',74,57,Math.abs(dx)<42?mint:ink,13);
    }else text(this.loop?'再绕一圈':this.index?('一号偏了 '+Math.abs(Math.round(this.landed[0]))+' 米'):'松开两侧锁扣',75,57,ink);
    g.restore();
  }
}

export function* launch(e,d){
  const g=e.G;
  do{
    d.start();e.todo=d.index?'看风，拉二号货锁':'白点进绿区，拉开一号';
    yield ()=>d.eject||d.missed;
    if(d.missed){
      if(d.pass++){d.tooLate=true;e.specialWhy='两次都飞过了空投区';e.down=true;return;}
      d.loop=true;g.yell('飞过头了！还能再绕一圈。','alert');e.hit(9,'scrape');
      const belt=repair(tiePoint(-.31,.63,1.24),'滚轮弹簧脱了','抓装 扳拧',{model:'wheel',id:'latch'});
      e.todo='绕回来，再试一次';
      yield ()=>belt.done&&!g.cur;
      const tube=repair(tiePoint(3.74,.84,1.31),'刹车管憋气','扳松 气吸 扳拧',{model:'pipe',id:'brake'});
      yield ()=>tube.done&&!g.cur;
      d.loop=false;
    }
  }while(d.missed&&!e.down);
  e.todo='伞开了！';yield ()=>!d.eject;
}

