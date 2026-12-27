// 上方只有火线距离和山路小图。左手控汽，右手沿用六件工具。
import { TAU, clamp, lerp } from '../kit.js';
import { Hud, link, store } from '../hud.js';
import { S as A } from './audio.js';
import { SLOPE } from './sim.js';
import { scripts, status } from './story.js';
import { routeHUD } from './routehud.js';
import { TOOLS, GR, PU } from './tools.js';
import { shots, draw, tip, marks } from '../chain.js';
import { G } from './game.js';
import { grip } from './bite.js';
const W=118,H=60;

export const home=link('loco',{
  start(hard,best){UI.best=best||0;UI.go(hard);},
  show:()=>G.show.start(),stop:()=>G.show.stop(),mute:v=>G.hud.setMute(v),
});
export const UI={
  best:0,told:store.get('loco.told',{}),
  tell(k){this.told[k]=1;if(!window.JH_BOT)store.set('loco.told',this.told);},
  init(icons){
    if(home.inside)G.host.next=()=>{const hard=G.hard;G.menu();home.send('next',{hard});};
    G.hud=new Hud({
      app:document.getElementById('app'),cv:document.getElementById('gl'),grip,
      tools:TOOLS.map((t,i)=>({name:t.name,icon:icons[i]})),unit:'米',mini:[W,H],host:G.host,
      parts:GR,partner:{name:'石叔',flip:['蓄汽','放汽'],face:Object.fromEntries(['calm','alert','panic','joy'].map(k=>[k,'assets/crew/shi-'+k+'.webp']))},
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
    if(G.state==='lost'){
      const s=G.sim;
      const why=s.steamLoss>.38?'汽管一直在漏，火追上了':s.empty?'断汽太久，火追上了':s.boils?'汽压爆表，火追上了':s.press<.29?'放汽太多，车跑不动了':'山火追上了车尾';
      G.hud.fail(why,s.v);return;
    }
    const finish=()=>{
      const {rank,score,note}=G.res; A.stamp();
      G.hud.win({rank,score,note});
      home.send('done',{hard:!!G.hard,rank,score});
    };
    const key='dispatch-end-'+G.part;
    if(this.told[key])finish();
    else G.hud.call(scripts[G.part].ending,()=>{this.tell(key);finish();});
  },
  frame(dt){
    if(G.over){G.hud.frame(dt,{});return;}
    const s=G.sim,bit=grip.t,top=G.first(),off=!!G.reveal;
    const F=G.faults.filter(f=>!f.blind&&!f.done&&(!G.cur||G.cur===f));
    const spots=off||bit?[]:F.filter(f=>G.fog.of(f)<.60).map(f=>{
      // 看全车点裂缝的中点；推近才显出焊割枪的起点。
      const a=G.scr(!G.cur&&f.mid?f.mid():f.a());
      return {t:f,x:a.x,y:a.y,r:G.cur?marks.R(a,f):22,top:f===top};
    });
    const drive=s.route.demand(s);
    const bridge=s.lastSpan>0?(s.want?s.release?'点蓄汽，拉车尾过桥':'点放汽，别爆管':s.press<.46?'等汽压升起来':'整列过桥中'):'';
    const loose=G.offer,scan=G.scan,aid=shots.look(!off&&G.port);
    // 矮屏里高处的安全阀靠近顶牌。单牌移到空着的一侧，圈心与触摸坐标不变。
    const cards=G.hud.e.cards, box=G.hud.box.solid[1];
    const high=!G.cur&&spots.find(f=>f.y-f.r<box.b+7&&Math.abs(f.x-G.w/2)<94);
    cards.classList.toggle('clear-valve',!!high && high.x>=G.w*.47);
    G.hud.frame(dt,{
      instruction:drive?.instruction||bridge||(s.dump?(s.crest>0?'先上坡，别提前放空':s.release?'等汽压归零，再拆主阀':'点放汽，排空才能拆阀'):''),
      main:s.v,mile:s.stage,progress:s.progress,objective:status(s),rate:shots.still?0:s.rate,bar:s.ratio,low:s.ratio<.24,
      drop:!shots.still&&s.rate<-5.65,mini:g=>this.mini(g),
      act:off?null:drive||{busy:s.dump&&s.crest<=0&&s.release?'放空中':'',v:s.press,line:s.red,on:s.release,want:s.want,dump:s.dump,returnCue:true,stuck:s.empty?'已经放空了！':''},
      part:loose&&!off?{icon:'assets/loco/valve.svg',name:'阀芯',t:loose.t,held:!!G.got}:null,
      cards:off?[]:G.faults.filter(f=>!f.done).map(f=>({text:f.label,w:G.gain(f),t:f})),
      spots,tip:tip(bit),shots:shots.pips(),aid,
      fog:G.fog.look(F),hunt:scan&&scan.x.on?scan.x.look:null,
      draw:p=>{
        if(scan?.x.on)scan.x.draw(p);
        const local=G.faults.find(f=>f.x?.found&&f.x.win);if(local)local.x.frame(p);
        if(aid&&G.tool===PU&&!bit&&!shots.still&&!G.air)shots.draw(p);
        if(!G.scanning)G.fog.mark(p,F);
        if(!off&&!G.leave)draw(p,bit);
      },
    });
  },
  mini(g){
    const s=G.sim;
    if(s.ep!==4){routeHUD(g,G);return;}
    const line=(pts,w,c)=>{
      g.beginPath();for(const [x,y] of pts)g.lineTo(x,y);g.strokeStyle=c;g.lineWidth=w;g.stroke();
    };
    const dot=(x,y,r,c)=>{
      g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
    };
    const P=[[6,35],[22,34],[36,28],[50,30],[74,10],[94,29],[112,29]];
    const place=k=>{
      const a=Math.min(P.length-2,Math.floor(k));
      return P[a].map((v,j)=>lerp(v,P[a+1][j],clamp(k-a)));
    };
    const route=s.stage<4?Math.max(0,s.stage-1)+clamp(s.since/18):s.stage===4?
      3+clamp(s.since/50)*.69:s.stage===5?(s.dump?3.69+.31*clamp(1-s.crest/SLOPE):4.06+.91*clamp(s.coast/15)):5+(s.lastSpan==null?.51*clamp(s.since/27):.51+.49*(1-s.lastSpan/22));
    const [x,y]=place(route),[fx,fy]=place(Math.max(0,route-.18-s.ratio*1.35));
    g.fillStyle='rgba(10,20,20,.82)';g.beginPath();g.roundRect(0,0,W,H,6);g.fill();
    g.lineCap='round';g.lineJoin='round';line(P,3,'#939c8c');
    line(P.slice(3,6),3,s.dump?'#ffcc6b':'#c6b997');
    g.fillStyle='#ff6741';
    const tx=Math.min(x-9,fx);g.beginPath();g.moveTo(tx-4,fy-7);g.lineTo(tx+5,fy);g.lineTo(tx-5,fy+1);g.fill();
    dot(x,y,7,'#11242a');dot(x,y,5,'#faf8e2');
    // 排汽一圈四拍，漏汽时第三拍缺席。关掉声音也能看到最低点那一下。
    const missed=G.faults.some(f=>f.jet&&!f.done);
    const stage=Math.floor(G.turn*4)%4;
    for(let j=0;j<4;j++){
      const beat=(j+1)%4,off=missed&&beat===3,hot=stage===beat&&!s.empty;
      const x=11+j*8;
      g.fillStyle=off?'#d15d3c':hot?(j===0?'#ffe394':'#e9f2ee'):'#54706c';
      g.fillRect(x,off?15:hot?7:11,4,off?2:hot?10:6);
    }
    const color=s.press>=s.red?'#ff6445':s.press<.27?'#a0cbd8':'#f1c779';
    g.fillStyle='#ece8da';g.font='bold 12px sans-serif';g.fillText('汽压',6,53);
    line([[37,49],[109,49]],5,'#39484b');line([[37,49],[37+72*s.press,49]],5,color);
    line([[37+72*s.red,43],[37+72*s.red,54]],2,'#ff6445');
  },
};
