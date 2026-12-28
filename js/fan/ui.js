// 左上还要飞多远。右上是山脊、风墙和自己的高度。拇指外圈是温度。
import { Hud, link, store } from '../hud.js';
import { S as A } from './audio.js';
import { TOOLS, GR, PU, LN } from './tools.js';
import { chart, W, H } from './chart.js';
import { scene } from './scene.js';
import { shots, draw, tip, marks } from '../chain.js';
import { G } from './game.js';
import { grip } from './bite.js';
const faces=Object.fromEntries(['calm','alert','joy','panic'].map(k=>[k,'assets/crew/lin-'+k+'.webp']));

export const home=link('fan',{
  start(hard,best){UI.best=best||0;UI.go(hard);},
  show:()=>G.show.start(),stop:()=>G.show.stop(),mute:v=>G.hud.setMute(v),
});
export const UI={
  best:0,told:store.get('fan.told.tornado',{}),
  tell(k){this.told[k]=1;if(!window.JH_BOT)store.set('fan.told.tornado',this.told);},
  init(icons){
    if(home.inside)G.host.next=()=>{const hard=G.hard;G.menu();home.send('next',{hard});};
    G.hud=new Hud({
      app:document.getElementById('app'),cv:document.getElementById('gl'),grip,
      tools:TOOLS.map((t,i)=>({name:t.name,icon:icons[i]})),unit:'公里',mini:[W,H],host:G.host,
      parts:GR,partner:{name:'林姐',flip:['加速','减速'],face:faces},
    });
    scene.init(document.getElementById('app'));
    // 第一场的蓝线画在拇指外圈上
    const b=this.blue=document.createElement('span');b.className='fan-blue';b.hidden=true;G.hud.e.pal.querySelector('.ring').append(b);
    A.mute=G.hud.mute;
    for(const t of ['pointerup','touchend','click','keydown']) addEventListener(t,()=>{
      if(window.JH_BOT||G.state==='menu'&&!G.show.active)return;
      if(!A.on||A.x.state!=='running')A.start();
    },{capture:true,passive:true});
  },
  go(hard){
    if(G.show.active)G.show.stop();
    if(!window.JH_BOT)A.start();G.start(hard);
  },
  quit(){
    if(!home.inside&&!window.JH_BOT){location.href='index.html'+location.search;return;}
    G.menu();home.send('exit');
  },
  result(){
    if(G.state==='lost'){
      const e=G.rule.worst();
      if(G.hud.reading)G.hud.reading.failHint=e?'第 '+Math.round(e.a)+' 秒起丢得最多，一共 '+Math.round(e.x)+'% 高度。':undefined;
      G.hud.fail(G.why||'飞机撞上了山脊',G.sim.v);return;
    }
    const {rank,score,note,text}=G.res;
    A.stamp();
    G.hud.win({rank,score,note,text});
    home.send('done',{hard:!!G.hard,rank,score});
  },
  frame(dt){
    if(G.over){G.hud.frame(dt,{});return;}
    const s=G.sim,r=G.rule,bit=grip.t,off=G.scene||r.hold||r.busyHands,top=off?null:G.first();
    this.blue.hidden=r.blue==null;if(r.blue!=null)this.blue.style.setProperty('--blue',r.blue);
    const F=G.faults.filter(f=>!f.blind&&!f.done&&!r.dim(f)&&(!G.cur||G.cur===f));
    const rest=r.rest&&!r.rest.done&&(G.cur===r.rest||!G.cur&&G.tool===LN&&!G.scan)?r.rest:null;if(rest)F.push(rest);
    const spots=off||bit?[]:F.map(f=>{
      // 看整机点裂缝的中点；推近才显出焊割枪的起点。
      const a=G.scr(!G.cur&&f.mid?f.mid():f.a());
      return {t:f,x:a.x,y:a.y,r:G.cur?marks.R(a,f):22,top:f===top};
    });
    const scan=G.scan,aid=shots.look(!off&&G.port),ask=!off&&!top&&r.labels();
    const live=G.faults.filter(f=>!f.done&&!r.dim(f));
    // 两处都能先修时只问一句，不替玩家标红哪一处
    const cards=off?[]:ask?[{text:'先修哪一处？',w:1,t:this.ask}]:live.map(f=>({text:f.label,w:G.gain(f)+(f===top?99:0),t:f}));
    G.hud.frame(dt,{
      reminder:r.reminder,rateLabel:r.impact?.text??'',measure:r.name,
      main:s.km<=.02?0:Math.max(1,s.km),bar:s.progress,objective:'高度',progressLabel:'剩',progress:s.ratio,
      record:s.v,recordMeter:'高度',recordUnit:'%',low:s.v<25&&!off,mini:g=>chart(g,G),
      act:{v:s.heat,line:s.line,on:s.ease,advice:'',cost:off?'':r.cost||''},
      ...r.readings?.(s),
      cards,spots,tip:off?null:tip(bit),shots:shots.pips(),aid,hunt:scan&&scan.x.on?scan.x.look:null,
      draw:p=>{
        if(scan?.x.on)scan.x.draw(p);
        const local=G.faults.find(f=>f.x?.found&&f.x.win);if(local)local.x.frame(p);
        if(aid&&G.tool===PU&&!bit&&!shots.still)shots.draw(p);
        if(!off&&!G.leave)draw(p,bit);
      },
    });
  },
  ask:{label:'先修哪一处？',done:false,dead:false},
};
