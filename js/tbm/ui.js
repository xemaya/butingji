import { Hud, link, store } from '../hud.js';
import { S as A } from './audio.js';
import { TOOLS, GR, PU } from './tools.js';
import { shots, draw, tip, marks } from '../chain.js';
import { G } from './game.js';
import { grip } from './bite.js';
import { W, H, plate } from './dial.js';
import { ending } from './mission.js';

export const home=link('tbm',{
  start(hard,best){UI.best=best||0;UI.go(hard);},
  show:()=>G.show.start(),stop:()=>G.show.stop(),mute:v=>G.hud.setMute(v),
});
export const UI={
  best:0,told:store.get('tbm.told.tornado',{}),
  tell(k){this.told[k]=1;if(!window.JH_BOT)store.set('tbm.told.tornado',this.told);},
  init(icons){
    if(home.inside)G.host.next=()=>{const hard=G.hard;G.menu();home.send('next',{hard});};
    G.hud=new Hud({
      app:document.getElementById('app'),cv:document.getElementById('gl'),grip,
      tools:TOOLS.map((t,i)=>({name:t.name,icon:icons[i]})),unit:'环',mini:[W,H],host:G.host,
      parts:GR,partner:{name:'陆禾',flip:['推进','停推'],face:{calm:'assets/crew/lu-calm.webp',joy:'assets/crew/lu-joy.webp',panic:'assets/crew/lu-panic.webp',alert:'assets/crew/lu-alert.webp'}},
    });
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
    if(G.state==='lost'){G.hud.fail(G.why,Math.round(G.sim.support));return;}
    const key='end'+G.ep,done=()=>{
      const {rank,score,note}=G.res;A.stamp();
      G.hud.win({rank,score,note:"\n"+note});home.send('done',{hard:!!G.hard,rank,score});
    };
    if(this.told[key])done();else G.hud.call(ending(G.ep),()=>{this.tell(key);done();});
  },
  frame(dt){
    if(G.over){G.hud.frame(dt,{});return;}
    const s=G.sim,law=G.law,bit=grip.t,off=!!G.reveal;
    const gap=Math.round(s.lead);
    G.hud.e.course?.style.setProperty('--water',Math.max(0,Math.min(100,s.water/s.goal*100)).toFixed(1)+'%');
    const F=G.faults.filter(f=>!f.blind&&!f.done&&(!G.cur||G.cur===f));
    // 现在推进状态不对、动不了手的，只留一个淡圈，不催工具
    const act=F.filter(f=>!f.barred).reduce((a,f)=>!a||G.gain(f)>G.gain(a)?f:a,null),stuck=bit?.barred&&bit.i==null;
    const spots=off||bit?[]:F.filter(f=>G.fog.of(f)<.60).map(f=>{
      // 看全机点裂缝的中点；推近才显出焊割枪的起点。
      const a=G.scr(!G.cur&&f.mid?f.mid():f.a());
      return {t:f,x:a.x,y:a.y,r:G.cur?marks.R(a,f):22,top:f===act};
    });
    G.openMarks=spots;
    const loose=G.offer,scan=G.scan,aid=shots.look(!off&&G.port);
    G.hud.frame(dt,{
      probeHint:G.law?.seek,probeAction:G.law?.found,
      main:law.left,measure:law.measure,progress:s.progress,objective:law.objective,instruction:law.instruction,
      record:s.lead,recordMeter:'领先积水',recordUnit:'环',
      rate:0,rateLabel:gap>0?'领先水'+gap+'环':s.lead>0?'水快追上了':'淹没前 '+Math.max(1,Math.ceil((1+s.lead)/s.tide))+' 秒',bar:s.support/100,low:s.lead<1.2,
      drop:false,mini:g=>plate(g,law),
      act:{v:0,line:1.01,want:false,on:s.halted,advice:''},
      part:loose&&!off?{icon:'assets/tbm/clamp.svg',name:'卡扣',t:loose.t,held:!!G.got}:null,
      // 同一画面最多两块牌，手上这处优先
      cards:off?[]:G.faults.filter(f=>!f.done).map(f=>({text:f.label,w:G.gain(f),t:f})).sort((a,b)=>(b.t===G.cur)-(a.t===G.cur)||b.w-a.w).slice(0,2),
      spots,tip:stuck?null:tip(bit),shots:shots.pips(),aid,
      fog:G.fog.look(F),hunt:scan&&scan.x.on?scan.x.look:null,
      draw:p=>{
        if(scan?.x.on)scan.x.draw(p);
        const local=G.faults.find(f=>f.x?.found&&f.x.win);if(local)local.x.frame(p);
        if(aid&&G.tool===PU&&!bit&&!shots.still&&!G.air)shots.draw(p);
        if(!G.scanning)G.fog.mark(p,F);
        if(!off&&!G.leave)draw(p,stuck?null:bit);
      },
    });
  },
};
