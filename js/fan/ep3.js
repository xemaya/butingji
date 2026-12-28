// 第三场 空中重启。没有推力，高度是唯一的本钱。加速是压机头俯冲，减速是拉平。
import { S as A } from './audio.js';
import { G } from './game.js';
import { L } from './layout.js';
import { V, sm, rnd } from '../kit.js';
import { Flight, cap, grip, clear, add, wall, peak } from './rule.js';
import { Lip, Gate, Line, Ignite, Lock } from './faults.js';
export const MARK=.66, DROP=.57, DIVE=-3.6, GLIDE=-1.45, KICK=.127;

export class Relight extends Flight {
  constructor(g,s){
    super(g,s);
    s.v=s.low=88;s.heat=.30;s.km=s.total=13.5;s.flame=0;s.half=0;s.rpm=.5;s.core=.6;
    Object.assign(this,{name:'离山口',fire:0,n1:.34,ready:false,armed:false,tries:0,demo:0,patience:40,ember:0,
      road:[peak(5.4,10),wall(4.2,1.1,8),peak(1.2,46)]});
  }
  get cold(){return this.fire===0;}
  // 冰挡风，阀门卡着不送气。修好哪样，俯冲就省哪一截。
  // 启动阀没修好，拉平以后转速掉得快，点火的工夫就短
  get stiff(){return this.G.faults.some(f=>f.id==='gate'&&!f.done);}
  get push(){const on=id=>this.G.faults.some(f=>f.id===id&&!f.done);return KICK*(on('lip')?.43:1)*(on('gate')?.63:1);}
  heating(d){return this.fire?(this.fire===1?d*.85:d):-.03;}
  damage(){const d=super.damage();if(!this.fire)return {lift:0,band:0};return this.fire===1?{lift:Math.max(.85,d.lift),band:d.band}:d;}
  climb(){
    const s=this.s;
    if(!this.fire){const k=this.overdue;return s.ease?{glide:GLIDE-k}:{dive:DIVE-k};}
    const c=super.climb();
    if(this.fire===1){
      // 半圈火只够保平
      if(!s.ease&&s.surge<=0){c.up=Math.min(c.up||0,this.wall?1.1:0);if(this.lineBad)c.half=-.35;}
    }else if(this.fresh>0&&!s.ease)c.gain=2.9;
    return c;
  }
  get lineBad(){return this.G.faults.some(f=>f.kind==='line'&&!f.done);}
  pace(v){return this.fire?super.pace(this.fire===1?Math.min(v,.21):v):this.s.ease?.15:.26;}
  tilt(){return this.fire?super.tilt():this.s.ease?-.015:-.17;}
  spin(){return this.n1;}
  step(dt){
    super.step(dt);
    const s=this.s,g=this.G;this.fresh=Math.max(0,(this.fresh||0)-dt);
    if(!this.fire)this.n1=cap(this.n1+dt*(s.ease?-(this.stiff?.064:.042)*(this.n1>.12?1:0):this.push),.04,.95);
    else{
      const w=!!this.wall,top=this.fire===2?.98:s.ease?.44:w?.86:this.lineBad?.56:.78,k=this.fire===2?.5:w?.13:.055;
      this.n1+=Math.sign(top-this.n1)*Math.min(Math.abs(top-this.n1),dt*(top<this.n1?.07:k));
    }
    const was=this.ready;
    this.ready=this.fire<2&&(this.fire===0||!this.lineBad)&&(this.ready?this.n1>=DROP:this.n1>=MARK);
    if(!was&&this.ready){A.tn(760,.12,.14,'triangle',980);g.hud.buzz([18,40,18]);this.shown=null;}
    if(was&&!this.ready&&this.fire<2&&!g.held)g.yell('转速掉下来了，还能再冲。','alert',()=>!this.ready);
    // 点火口平时就在那儿。早了只冒烟，再来一次就行。
    const on=g.faults.find(f=>f.id==='plug'&&!f.done&&!f.dead);
    const want=this.fire===0?this.n1>.46||this.ready:this.fire===1&&!this.lineBad&&this.armed;
    if(!on&&want){const f=new Ignite();f.label=this.fire?'点另外半圈':'点火口';add(f);}
    if(on&&!want&&g.cur!==on)on.dead=true;
    if(this.ready&&on)this.present(on);
  }
  // 点火口在画面外时先退回近景，不替玩家咬上去
  present(f){
    const g=this.G;
    if(this.shown===f||grip.touch||g.held||g.leave)return;
    this.shown=f;
    if(g.cur&&g.cur!==f){g.free();g.cur=null;g.go(.32);}
    g.focus=f;
  }
  dim(f){return f.id==='plug'&&!this.ready&&this.G.cur!==f;}
  gain(f){return f.id==='plug'?(this.ready?20:-20):0;}
  puff(f){
    if(this.noteT>0)return;
    this.noteT=1.1;this.tries++;this.G.miss++;this.n1=Math.max(.04,this.n1-.05);
    this.G.fx.smoke(f.hole(),12,.12,{c:[.8,.82,.85]});A.slip();this.G.note('转速不够，只冒烟',f.hole(),1);
  }
  light(){
    const s=this.s,g=this.G;
    this.fire++;this.ready=false;this.shown=null;A.rise();A.burst();g.hud.buzz([20,30,80]);
    g.fx.pop(V(1.3,-.1,.9),2.6,[5,2.2,.5]);g.fx.fire(V(1.3,this.fire===1?.4:-.4,1),16,1.6);g.fx.fire(V(5.4,0,.4),12,2);
    if(this.fire===1){s.heat=.46;this.n1=Math.min(this.n1,.62);this.look=2.6;}
    else{
      // 火刚着，山脊就到跟前：先抢高度过前脊，再带着新伤翻山口
      const k=s.km,v=s.v,hi=Math.min(80,Math.round(v+(g.hard?17:16)));
      this.road=k>4.8?[Object.assign(peak(k-2.5,hi),{soft:true,pass:()=>this.over1=1}),peak(Math.max(1.2,k-5.6),Math.max(46,hi-6))]:[peak(1.2,46)];
      this.front=this.road.length>1;s.half=1;this.fresh=11;this.shake=.4;this.look=1.5;}
  }
  fired(){super.fired();this.n1*=.8;}
  // 第一把火以后，镜头带到没火的那半圈
  watch(g){return this.look>0?g.fit({l:g.w*.24,r:g.w*.80,t:g.h*.18,b:g.h*.74},V(1.25,-.1,.8),1.9,1.25,V(-.12,-.08,1)):null;}
  scene(t){
    const s=this.s,g=this.G;
    // 先喷一口火，轰鸣没了；机头压低一点，风扇又转半圈
    if(t>.35&&!this.bang){this.bang=1;A.burst();A.thunder();this.shake=1.2;const p=V(-4.6,.1,.6);g.fx.pop(p,5,[7,2.8,.7]);g.fx.fire(p,26,3);g.fx.smoke(p,14,.2,{s1:1.4,life:1.5});g.hud.buzz([60,40,90]);}
    const out=sm(.35,1.1,t);s.flame=1-out;s.half=1-out;
    this.n1=.9*(1-out)+.10*out;
    // 示范：机头压低，风声起来，扇叶跟着转；拉平又慢下来
    const dip=sm(2.9,3.5,t)*(1-sm(4.7,5.4,t));this.n1+=.24*dip;this.demoPitch=-.13*dip;
    if(t>2.9&&!this.windy){this.windy=1;A.nz(2.2,380,.8,.5,1100,'bandpass',0,A.eng);}
    if(t>5.6)this.demoPitch=0;
  }
  spool(dt){
    super.spool(dt);
    if(this.G.scene)this.pitch=this.demoPitch||0;
    const s=this.s;
    if(this.look>0)this.look-=dt;
    if(!this.G.scene){
      s.flame+=((this.fire?1:0)-s.flame)*(1-Math.exp(-dt*5));
      s.half+=((this.fire===2?1:0)-s.half)*(1-Math.exp(-dt*3));
    }
  }
  get cost(){return this.fire?'':this.s.ease?'俯冲':'拉平';}
  labels(){
    const F=this.G.faults,a=id=>F.find(f=>f.id===id&&!f.done);
    if(this.fire||this.G.focus&&!this.G.focus.done||this.ready)return null;
    if(a('lip')&&a('gate'))return [[a('lip'),'冰块　挡着风'],[a('gate'),'启动阀　卡住了']];
    return null;
  }
  get path(){return !this.fire;}
  // 俯冲的虚线：照现在的样子冲下去，转速够用时会掉到哪儿
  aim(){
    if(this.fire||this.ready)return null;
    const t=Math.max(0,MARK-this.n1)/this.push,v=this.s.v+t*(DIVE-this.overdue)*(this.G.hard?1.12:1);
    return {t,v,km:t*.26};
  }
  chart(g,ink,{X0,Y,PX}){
    const s=this.s,a=this.aim();
    if(a){
      const x=X0+a.km*PX,ok=a.v>8,c=ok?'#9cf4dc':'#ff7a52',y0=Y(s.v),y1=Y(Math.max(-4,a.v)),k=a.v<-4?(s.v+4)/(s.v-a.v):1,xx=X0+(x-X0)*k;
      g.setLineDash([3.5,3]);g.lineWidth=2;g.strokeStyle=c;g.beginPath();g.moveTo(X0+5,y0+2);g.lineTo(xx,y1);g.stroke();g.setLineDash([]);
      ink.disc(g,xx,y1,3.4,c);
      if(ok)ink.text(g,'转速够',Math.min(111,xx-14),y1-7<22?y1+12:y1-7,c,10);
    }
    // 转速：白线是点得着火的地方
    if(this.fire<2){
      const x=88,y=6,w=54;g.fillStyle='#061722d0';g.beginPath();g.roundRect(x-27,1,w+33,11,4);g.fill();
      ink.text(g,'转速',x-24,10,'#dbe8ea',9.5);g.fillStyle='#35505e';g.fillRect(x,y-2,w,5);
      g.fillStyle=this.ready?'#9cf4dc':'#ffcd77';g.fillRect(x,y-2,w*this.n1,5);g.fillStyle='#fff';g.fillRect(x+w*MARK-1,y-5,2,11);
    }
  }
  words(){
    const a=this.aim();
    if(this.ready)return ['转速够了，点得着','#9cf4dc'];
    if(a)return a.v>8?[`现在冲，会剩 ${Math.round(a.v)}% 高度`,a.v>30?'#9cf4dc':'#ffcd77']:['现在冲，高度不够','#ff8a72'];
    if(this.fire===1&&!this.wall&&this.next&&this.s.km>this.next.at+1.6)return ['半圈火，只够保平','#ffcd77'];
    return super.words();
  }
  get swift(){return this.s.km>2.4?4.5:2;}
  deed(s){return [!this.tries&&!s.surges&&s.low>=45,this.tries?'转速过了白线再点火，就是 S':'少冲一截，高度留住四成半，就是 S'];}
  get loud(){return this.ready;}
  get reminder(){return this.fire===0?'俯冲花高度，换来转速。转速过了白线，拉平也会再转一会儿，这时用焊割枪按住点火口。':
    this.fire===1?'半圈火爬不高。补好油管，把转速推过白线，再点另外半圈。风往下压时，扇叶转得更快。':'';}
  show(g,dt,G){
    g.ice(this.fire?0:.42*(G.faults.some(f=>f.id==='lip'&&!f.done)?1:.25),0,[]);
    const u=g.u;u.dark.value=0;u.dir.value=1;
    const wind=!this.fire&&(G.scene?this.demoPitch<-.02:!this.s.ease)?.7:0;
    u.gust.value+=(wind-u.gust.value)*Math.min(1,dt*4);
    if(dt<=0||G.over)return;
    if(this.fire===1&&Math.random()<dt*7)G.fx.smoke(V(5.2,-.4,.7),1,.05,{vx:rnd(1.4,2.4),s1:.8,a:.5});
  }
}
export function* relight(){
  const r=G.rule,s=G.sim;
  add(new Lip(),'冰块挡住进气口');const v=new Gate();v.name='启动阀卡住';add(v,v.name);yield 0;
  G.hud.hold(true);
  yield 1;G.yell('高度就这么多。修一处，少冲一截。','alert',()=>!r.fire&&s.ease);
  yield ()=>r.fire>=1;
  for(const f of G.faults)if(!f.done&&f.id!=='plug'){f.dead=true;f.gone?.();}
  if(G.cur&&!G.cur.done){G.free();G.cur=null;}
  G.hud.hold(false);G.yell('着了……只着了半圈。','alert');
  yield 1.4;add(new Line(),'供油管破了');r.look=1.6;A.squall();
  yield ()=>!r.lineBad;yield .3;
  r.armed=true;G.yell('油过来了。转速推上去，再点一把。','alert',()=>r.fire===1&&!r.ready);
  yield ()=>r.fire>=2;
  G.yell(r.front?'整圈都着了！前面就是山脊，快爬！':'整圈都着了！翻过去！','joy');
  if(r.front){
    yield ()=>r.road[0].hit;yield .5;
    A.squall();add(new Lock(),'震松了气管');G.yell('气管震松了，爬不动。山口就在前头！','panic');
  }
  yield ()=>s.km<=.5;yield ()=>clear()||s.km<=0;G.win();
}
