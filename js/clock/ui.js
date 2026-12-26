// 船越过边缘红线会擦礁。小图同时画航向和礁带余量，红圈与阿岚的稳舵提示同步。
import { TAU, clamp } from '../kit.js';
import { Hud, store, link } from '../hud.js';
import { S as A } from './audio.js';
import { START, WARN } from './sim.js';
import { TOOLS } from './tools.js';
import { G } from './game.js';
import { grip, size } from './bite.js';

const W=118,H=58,R=(f,s)=>clamp(size(f)*s.k*1.20+7,22,Math.min(52,G.h*.127));
export const home=link('clock',{
  start(hard,best){UI.best=best||0;UI.go(hard);},show:()=>G.show.start(),
  stop:()=>G.show.stop(),mute:v=>G.hud.setMute(v),
});
export const UI={
  best:0,told:store.get('clock.told',{})||{},
  tell(k){this.told[k]=1;if(!window.JH_BOT)store.set('clock.told',this.told);},
  init(icons) {
    if(home.inside)G.host.next=()=>{G.menu();home.send('next',{hard:G.hard});};
    const app=this.app=document.getElementById('app');
    G.hud=new Hud({app,cv:document.getElementById('gl'),grip,unit:'米',mini:[W,H],host:G.host,
      tools:TOOLS.map((t,i)=>({name:t.name,icon:icons[i]})),
      partner:{name:'阿岚',text:'稳舵',face:'assets/crew/lan.webp'}});
    A.mute=G.hud.mute;
    for(const t of ['pointerup','touchend','keydown'])addEventListener(t,()=>{
      if((G.state!=='menu'||G.show.active)&&(!A.on||A.x.state!=='running')&&!window.JH_BOT)A.start();
    },{capture:true,passive:true});
  },
  go(hard){
    if(G.show.active)G.show.stop();
    if(!window.JH_BOT)A.start();
    G.start(hard);
  },
  quit(){if(!home.inside&&!window.JH_BOT){location.href='index.html'+location.search;return;}G.menu();home.send('exit');},
  result(){
    if(G.state==='lost'){
      const f=G.hid||G.first();
      G.hud.fail(G.sim.over?'稳舵太久，船撞礁了':G.sim.misses>=3?'没踩准拍子，船撞礁了':(f?f.label+'，':'')+'船撞礁了');
      return;
    }
    const done=()=>{
      const {rank,score}=G.res;
      A.stamp();G.hud.win({rank,score,best:this.best>0&&score>this.best,find:'assets/crew/ring-e.svg'});
      this.best=Math.max(this.best,score);home.send('done',{hard:G.hard,rank,score});
      if(!home.inside&&!window.JH_BOT) {
        const k=G.hard?'h':'n',a=store.get('best.clock',{})||{},old=a[k],order='CBAS';
        a[k]={rank:old&&order.indexOf(old.rank)>order.indexOf(rank)?old.rank:rank,score:Math.max(old?.score||0,score)};
        store.set('best.clock',a);
      }
    };
    if(!this.told.end){
      G.hud.call([{who:'partner',text:'校时送到了。',mood:'joy'},
        {who:'mate',text:'点火的是师傅。',mood:'alert'}],done);
      this.tell('end');
    } else done();
  },
  frame(dt) {
    if(G.state!=='play'){G.hud.frame(dt,{});return;}
    const s=G.sim,bit=grip.t,top=G.first();
    const F=G.faults.filter(f=>!f.hid&&!f.done&&(!G.cur||f===G.cur));
    G.hud.frame(dt,{
      main:s.v,rate:s.rate,bar:s.v/START,low:s.v<START*.24||G.finale&&s.v<START*.39,mini:g=>this.mini(g),
      act:G.steer?{v:s.err,line:WARN,on:s.pressed}:null,
      look:!!G.hid&&!G.see,seeing:G.see,ask:G.see?(G.hid?.key==='Ring'?'哪个在倒转？':'哪个停了？'):'',
      cards:G.faults.filter(f=>!f.done).map(f=>({text:f.label,w:G.gain(f),t:f})),
      spots:G.see||bit?[]:F.map(f=>{
        const q=G.scr(f.mid?f.mid():f.a());
        return {t:f,x:q.x,y:q.y,r:G.cur?R(f,q):22,top:f===top};
      }),
      tip:bit&&!bit.done?{key:bit.constructor.name+bit.st,text:bit.text,way:bit.by==='trace'?this.along(bit):bit.way||0}:null,
      draw:pen=>{
        if(bit&&!bit.done&&G.fl>=1){const q=G.scr(bit.a());bit.draw(pen,q,R(bit,q));}
      },
    });
  },
  along(f){const a=G.scr(f.a()),b=G.scr(f.at(f.i+9));return Math.atan2(b.y-a.y,b.x-a.x);},
  mini(g) {
    const s=G.sim,w=W/2,c=clamp(s.v/START),hot=s.err>=WARN||c<.24||G.finale&&c<.39;
    const reach=19+27*c;
    g.save();g.beginPath();g.roundRect(0,0,W,H,7);g.clip();
    g.fillStyle='#09222aec';g.fillRect(0,0,W,H);
    g.translate(w,0);
    // 岸线向下移动，逼近时水道会变窄。与左上距离使用同一份数据。
    for(const sign of [-1,1]) {
      g.save();g.scale(sign,1);g.beginPath();g.moveTo(w,0);
      for(let y=-4;y<=H+6;y+=4){
        const a=y-G.time*8;
        g.lineTo(reach+4*Math.sin(a*.28)+2.4*Math.sin(a*.76),y);
      }
      g.lineTo(w,H);g.closePath();g.fillStyle=hot?'#793c28':'#405450';g.fill();
      g.strokeStyle=hot?'#fa7055':'#83bab7';g.lineWidth=1.6;g.stroke();g.restore();
    }
    g.strokeStyle='#b8d3d1';g.setLineDash([3,4]);g.beginPath();g.moveTo(0,0);g.lineTo(0,H);g.stroke();g.setLineDash([]);
    const x=s.delta*(reach-7),y=36;
    g.translate(x,y);g.rotate(s.delta*.39);
    g.fillStyle=s.pressed?'#82fff2':hot?'#ff775b':'#fcf0c8';
    g.beginPath();g.moveTo(0,-12);g.lineTo(7,8);g.lineTo(0,5);g.lineTo(-7,8);g.closePath();g.fill();
    g.beginPath();g.arc(0,0,10+4*Math.abs(Math.cos(G.turn*TAU)),0,TAU);
    g.strokeStyle='rgba(200,239,226,.35)';g.stroke();g.restore();
  },
};
