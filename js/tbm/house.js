// 第二场：柱子中间的空当里停下修，柱子底下别停。来不及修完，就一只手推进，一只手扶楼。
import { V, clamp, damp } from '../kit.js';
import { Fault, Weld, WELD, CHILL, marks } from '../chain.js';
import { S as A } from './audio.js';
import { G } from './game.js';
import { grip, PUMP } from './bite.js';
import { L } from './layout.js';
import { PU, GR } from './tools.js';
import { Hidden, Ram, Oil, Plate, pull, turn } from './faults.js';
import { put, man, tick, Rule } from './beats.js';
import { strip, tag, W } from './dial.js';

const spot=side=>V(...(side<0?L.JackL:L.JackR)),who=side=>side<0?'左顶缸':'右顶缸';
const unload={k:PU,m:'pump',dir:1,oil:'old',h:'向右下拉，把重量卸过去'};
// 顶缸正扛着楼。空当里停稳，先卸力，再修
const jack=B=>class extends B{
  get barred(){return !G.sim.halted?'先停推':G.law.under?'柱子压着，修不动':null;}
  refuse(){
    if(!this.barred)return false;
    if(!(this.no2>0)){this.no2=1.1;G.note(this.barred,this.hole(),1);A.slip();G.hud.buzz([14,40,14]);G.law.balked(this);}
    return true;
  }
  down(x,y){return this.refuse()?false:super.down(x,y);}
  move(x,y){if(!this.refuse())super.move(x,y);}
  stroke(k,d){if(!this.refuse())super.stroke(k,d);}
  hold(...a){if(!this.refuse())super.hold(...a);}
  part(){return G.body.props.jacks[this.side>0?1:0].nut;}
  upd(dt){
    if(this.no2>0)this.no2-=dt;super.upd(dt);if(this.done)return;
    this.label=who(this.side)+(this.st?this.act||this.name:this.name);
    this.part().material.emissive.setRGB(.61+.25*Math.sin(G.now*7),.072,.009);
  }
  gone(){super.gone?.();const n=this.part();n.material.emissive.setRGB(0,0,0);n.visible=true;n.position.copy(spot(this.side));n.rotation.z=0;}
};
const make=(side,name,steps,o)=>({side,name,label:who(side)+name,load:1,pos:spot(side),steps:[unload,...steps],...o});
class JackNut extends jack(Fault){constructor(side){super(make(side,'松了',[turn(1.7)]));}}
class JackPin extends jack(Fault){
  constructor(side){
    super(make(side,'销子断了',[pull,{k:GR,m:'fit',want:'clamp',h:'把新销子推回圈里'}],{act:'换销子'}));this.off=V(-.62*side,-.05,.14);
  }
  left(i){if(i===1)this.part().visible=false;}
  put(p){const a=this.part();a.visible=!!p||this.st<2;a.position.copy(p||this.hole());}
}
class JackCrack extends jack(Weld){
  constructor(side){
    const p=spot(side),P=[[-.46,.13],[-.27,-.08],[-.08,.07],[.14,-.07],[.42,.11]];
    super({...make(side,'壳裂了',[WELD,CHILL]),secs:G.hard?7:10},P.map(([x,y])=>p.clone().add(V(x,y,.03))),1,.022);
  }
  born(){this.split();}
  a(){return this.st===this.ws?this.at(this.i):this.mid();}
}
// 左边漏油：渡鸦夹了只遥控盒在放油
class Box extends Hidden{
  constructor(){super({side:-1,inside:'clip',label:'左顶缸漏油',load:1,hint:'油在往外漏。拿探针照油路。',hint2:'对准黑盒，别松手。',steps:[{...pull,h:'向右拉，拽掉黑盒'}]});}
  left(i){if(i===0){this.label='油管上有只黑盒';G.law.once('box','有人夹了只黑盒，在放咱们的油！');}}
  put(p){G.body.moveInside(G.body.coin,p||this.hole());}
}
// 平衡泵。拉顶右边，推顶左边，手往哪头去就往哪头顶，松手自己回中
class Balance extends Fault{
  constructor(){
    super({label:'扶楼：平衡泵',load:0,pos:V(...L.Bal),special:1,steps:[{k:PU,m:'pull',h:'哪边低，就顶哪边',way:PUMP}]});this.k=0;this.top=9;
  }
  get lean(){return G.sim.tilt;}
  down(){this.touched=1;this.hd=true;A.grab();return true;}
  move(x,y){
    const h=G.scr(this.hole()),d=(x-h.x)*Math.cos(PUMP)+(y-h.y)*Math.sin(PUMP),k=clamp(d/88,-1,1);
    if(Math.abs(k-this.k)>.02&&Math.abs(k-(this.last||0))>.25){this.last=k;A.suck?.(Math.abs(k));G.hud.buzz(8);}
    this.k=k;this.idle=0;
  }
  up(){this.hd=false;}
  upd(dt){this.t+=dt;if(!this.hd){this.k=damp(this.k,0,12,dt);if(grip.t===this)grip.dx=grip.dy=0;}if(this.done)this.dead=true;}
  quit(){this.done=true;}
  // 楼、窗和两只顶缸都要看得见
  view3(){return G.fit({l:G.w*.18,r:G.w*.90,t:G.h*.10,b:G.hud.box.solid[3].t-2},V(-1.6,2.55,.4),4.2,1.55,V(.12,.05,1));}
  draw(){
    const p=G.hud.pen,g=p.g,s=G.scr(this.hole()),c=Math.cos(PUMP),n=Math.sin(PUMP),l=92,lean=this.lean;
    const need=Math.abs(lean)>.12?Math.sign(lean):0;
    g.save();g.lineCap='round';
    g.beginPath();g.moveTo(s.x-c*l,s.y-n*l);g.lineTo(s.x+c*l,s.y+n*l);g.lineWidth=11;g.strokeStyle='rgba(8,20,22,.85)';g.stroke();g.lineWidth=5;g.strokeStyle='#d8d3bd';g.stroke();
    for(const k of [-1,1]){
      const x=s.x+k*c*(l+17),y=s.y+k*n*(l+17),on=need===k&&!G.hard;
      g.beginPath();g.roundRect(x-15,y-13,30,26,5);g.fillStyle=on?'#ff8a3c':'#23393b';g.fill();g.lineWidth=2;g.strokeStyle='#efe7cc';g.stroke();
      tag(g,k<0?'左':'右',x,y,16,on?'#231005':'#efe7cc','#fff0');
    }
    const x=s.x+this.k*c*l,y=s.y+this.k*n*l;g.beginPath();g.arc(x,y,13,0,7);g.fillStyle='#ffc93f';g.fill();g.lineWidth=3;g.strokeStyle='#1a1205';g.stroke();
    g.restore();
  }
}

export class Law extends Rule{
  constructor(G,s){
    super(G,s);s.goal=18;s.span=s.hard?95:110;
    this.pillars=[{a:4,b:6},{a:9,b:11},{a:14,b:17}];this.flip=1;this.flipT=1.2;this.A=[4.5,2.5];this.S=[6,3.5];this.carried=0;this.passed=0;
  }
  shot(){return {at:V(-1.0,1.62,.13),n:V(.5,.10,1),d:Math.max(12.15,19.1*G.h/G.w)*1.2,x:G.w*.5,y:G.h*.447};}
  // 来电时灯晃一下，左顶缸往下一沉
  scene(dt){const s=this.s;s.sick[0]=1;s.tilt+=(-.34-.1*Math.sin(G.now*2.2)-s.tilt)*Math.min(1,dt*2);s.swing=.7;}
  get under(){return this.pillars.some(p=>this.s.pos>=p.a&&this.s.pos<p.b);}
  get next(){return this.pillars.find(p=>this.s.pos<p.b);}
  get hurts(){return G.faults.filter(f=>f.side&&!f.done);}
  step(dt){
    const s=this.s,under=this.under,H=this.hurts,near=this.next&&this.next.a-s.pos<.7&&s.pos<this.next.b;
    s.sick[0]=+H.some(f=>f.side<0);s.sick[1]=+H.some(f=>f.side>0);
    s.feed=G.faults.some(f=>f.slow&&!f.done)?.74:1;
    this.spare(dt,[{key:'a',at:L.Bal,label:'先给顶缸打压',why:'先给顶缸打足压，过柱子稳当。',steps:[{k:PU,m:'pump',dir:-1,oil:'new',h:'向左上推，打足压'}]}],!s.halted&&!H.length&&!under&&this.next&&this.next.a-s.pos<2.4);
    s.load=damp(s.load,under?1:0,5,dt);s.swing=(under?.9:.25)*(H.length?1:.35)*(s.halted?.4:1);
    // 有伤，又到了柱子跟前，才轮得到平衡泵
    if(H.length&&near&&!this.bal){this.bal=put(new Balance());this.once('bal','哪边窗框低，就用气压枪把哪边顶起来！');}
    if(this.bal&&(!near&&!under||!H.length)){this.bal.quit();this.bal=null;}
    const k=this.bal?this.bal.k:0;
    if(under&&H.length){
      const sum=H.reduce((a,f)=>a+f.side,0);let dir=Math.sign(sum);
      if(H.length>1||!dir){if((this.flipT-=dt)<=0){this.flip*=-1;this.flipT=2.1+Math.random()*1.1;}if(H.length>1)dir=this.flip;}
      const rate=[0,.235,1.3][H.length]||1.8;
      const push=rate*(s.hard?1.25:1)*(s.halted?.5:1)*(this.firm?.6:1);
      s.tilt+=(dir*push+.10*Math.sin(this.t*2.3)-k*.95)*dt;
    }else s.tilt+=((s.sick[1]-s.sick[0])*.22-s.tilt)*Math.min(1,dt*1.6)-k*.5*dt;
    if(Math.abs(s.tilt)>=1){s.crack('tilt');s.tilt*=.42;}
    s.tilt=clamp(s.tilt,-1,1);
    // 柱子底下停着，楼往下坐
    if(under&&s.gear<.12)s.press(dt,(s.hard?3.2:4)*(this.firm?1.3:1),'sit');
    else s.ease(dt,under?3:2);
    s.sag=damp(s.sag,under&&s.halted?s.strain*1.5+.3:s.cracks*.25,4,dt);
    if(under&&!this.was){A.creak();this.firm=this.spend();this.hit=s.shocks;this.bear=1;}
    if(under&&!H.length)this.bear=0;
    if(!under&&this.was){A.seat();this.passed++;if(this.bear&&s.shocks===this.hit)this.carried++;}
    this.was=under;
    if(under&&s.halted&&s.haltTime>.5)this.once('sit','别停！咱们正顶在柱子底下，快推过去！','panic');
  }
  turned(on){if(on&&this.under)G.foul();}
  cracked(why,n){if(n<3)G.yell(why==='sit'?'楼往下坐了！快推出去！':n>1?'墙又裂了！再歪就倒了！':'窗户灭了一扇！楼歪了！','panic');}
  deeds(){return [[!G.sim.shocks,'墙上一道不裂'],[this.carried,'敢带一处伤，用平衡泵扶过一根柱子']];}
  get objective(){
    const H=this.hurts;
    return this.under?H.length?'扶着楼过去':'别停，推过柱子':H.length?H.some(f=>f.st)?'修好顶缸':'趁空当修顶缸':this.passed>2?'推出楼底':'从楼底下过去';
  }
  mini(g){
    const s=this.s,X=strip(g,s,{behind:2.1,span:8.3}),x0=X(s.pos);
    // 楼板跟着歪，三块粗的是柱子，中间是空当
    g.save();g.translate(W/2,12);g.rotate(s.tilt*.10);g.fillStyle='#59645f';g.fillRect(-W,-20,W*2,23);
    for(let i=0;i<9;i++){g.fillStyle=i===5?'#fff3b4':i%3===1?'#2a3536':'#d9a95a';g.fillRect(-52+i*12.5,-8,6,6);}
    g.restore();
    g.fillStyle='#2b241d';g.fillRect(0,40,W,20);
    for(const p of this.pillars){
      const a=X(p.a),b=X(p.b);if(b<0||a>W)continue;
      const on=s.pos>=p.a&&s.pos<p.b;g.fillStyle=on?'#ff8b45':'#c2b28c';g.fillRect(a,13,b-a,27);g.fillStyle='rgba(0,0,0,.25)';for(let x=a+5;x<b-3;x+=8)g.fillRect(x,16,2,21);
      if(b-a>16&&(a+b)/2>8&&(a+b)/2<110)tag(g,'柱',(a+b)/2,26,13,'#1f170b','#fff0');
    }
    g.fillStyle='#ffc93f';g.beginPath();g.roundRect(x0-24,43,26,12,4);g.fill();
    X.head(41,57);
  }
  stat(){return {passed:this.passed};}
}
export const intro=[
  man('渡鸦说，上头这栋楼早搬空了。'),
  man('没人？那三楼的灯，谁开的？','alert'),
];
export const ending=[
  man('楼没倒！三楼那盏灯不晃了。','joy'),
  man('等等……你听，脚底下有人在敲。三下。','alert'),
];
export function* mission(law){
  const s=G.sim;
  put(new JackNut(-1));if(!G.hard)G.yell('左顶缸松了。趁还没到柱子，停下修？','alert');
  // 顶缸的伤要停下修。机身上的活边推边修，没修好就走得慢，在柱子底下待得更久
  const plan=[[3,()=>job(Ram)],[6.5,()=>{A.rock();put(new JackCrack(1));put(Box);G.yell('右边壳裂了，左边在漏油！先修哪个？','panic');}],
    [9.7,()=>job(Oil)],[12.7,()=>{A.snap?.();A.rock();put(new JackPin(1));G.yell('销子断了！前头是最长的一根柱子！','panic');}],[15.4,()=>job(Plate)]];
  const job=F=>{if(G.faults.length<2)put(F).slow=1;};
  while(s.pos<s.goal-.002){
    if(plan.length&&s.pos>=plan[0][0])plan.shift()[1]();
    yield tick();
  }
  s.swing=0;G.go(.8);A.seat();yield .6;for(let i=0;i<3;i++){A.rap(.7);G.hud.buzz(18);yield .42;}
  G.win();
}
