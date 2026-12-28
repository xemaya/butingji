// 左上余速和航程。右上用云墙、机头和温度呈现换档结果。
import { TAU, lerp } from '../kit.js';
import { Hud, link, store } from '../hud.js';
import { S as A } from './audio.js';
import { RED } from './sim.js';
import { TOOLS, GR, PU, LN } from './tools.js';
import { shots, draw, tip, marks } from '../chain.js';
import { G } from './game.js';
import { grip } from './bite.js';
const W=118,H=64;
// 工具还没碰到零件时，只告诉玩家下一次要点哪。近景再换成操作手势。
function workTip(bit,top){
  const prompt=tip(bit),f=bit||G.cur||top;
  if(!f||f.done||f.blind||G.hard||G.leave)return prompt;
  if(G.rule.state==='hit'&&G.rule.block(f)){
    return {...prompt,key:'wake-hold',target:f,tool:G.tool>=0?G.tool:[].concat(f.need())[0],
      text:G.sim.ease?'尾流太猛，等风过':'先减速，稳住机身',quietTool:true,actionOnly:true};
  }
  if(!bit&&f.want==='weight'){
    const text=G.tool!==GR?'先选机械抓钳':!G.got?'点右边的配重':'先点空圈';
    return {...prompt,key:'fit-'+text,tool:GR,target:f,text,waiting:true};
  }
  if(!bit&&G.tool===GR&&f.id==='net'){
    const text=G.sim.ease?'点网绳中间的结':'先减速，让网松开';
    return {...prompt,key:'net-'+text,tool:GR,target:f,text};
  }
  if(!bit&&!f.st&&f.extract){
    const tool=G.tool===GR||G.tool===LN?G.tool:f.need()[0];
    const text=tool===GR?(G.sim.ease?'点铁片，用钳子拉':'减速后可用抓钳'):'先冻脆，再敲碎';
    return {key:'shard-'+text,tool,target:f,text};
  }
  if(!bit&&!G.cur&&G.tool===f.s.k&&f.id==='jam'&&!f.st)
    return {key:'jam',tool:G.tool,target:f,text:'点红铁片，来回喷冷'};
  return prompt;
}
const faces=Object.fromEntries(['calm','alert','joy','panic'].map(k=>[k,'assets/crew/lin-'+k+'.webp']));

export const home=link('fan',{
  start(hard,best){UI.best=best||0;UI.go(hard);},
  show:()=>G.show.start(),stop:()=>G.show.stop(),mute:v=>G.hud.setMute(v),
});
export const UI={
  best:0,told:store.get('fan.told',{}),
  tell(k){this.told[k]=1;if(!window.JH_BOT)store.set('fan.told',this.told);},
  init(icons){
    if(home.inside)G.host.next=()=>{const hard=G.hard;G.menu();home.send('next',{hard});};
    G.hud=new Hud({
      app:document.getElementById('app'),cv:document.getElementById('gl'),grip,
      tools:TOOLS.map((t,i)=>({name:t.name,icon:icons[i]})),unit:'节',mini:[W,H],host:G.host,
      parts:GR,partner:{name:'林姐',flip:['加速','减速'],face:faces},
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
      const why=s.surges?'引擎过热，飞机失速':G.coasting?'减速太久，飞机失速':'速度太低，飞机失速';
      G.hud.fail(G.why||why,s.v);return;
    }
    const {rank,score,note,text}=G.res;
    A.stamp();
    G.hud.win({rank,score,note,text});
    home.send('done',{hard:!!G.hard,rank,score});
  },
  frame(dt){
    if(G.over){G.hud.frame(dt,{});return;}
    const s=G.sim,bit=grip.t,top=G.first(),off=!!G.reveal;
    const F=G.faults.filter(f=>!f.blind&&!f.done&&(!G.cur||G.cur===f));
    const spots=off||bit?[]:F.filter(f=>G.fog.of(f)<.60).map(f=>{
      // 看整机点裂缝的中点；推近才显出焊割枪的起点。
      const a=G.scr(!G.cur&&f.mid?f.mid():f.a());
      return {t:f,x:a.x,y:a.y,r:G.cur?marks.R(a,f):22,top:f===top};
    });
    const loose=G.offer,scan=G.scan,aid=shots.look(!off&&G.port);
    G.hud.frame(dt,{
      reminder:G.rule?.reminder,
      instruction:G.rule?.guide || (s.index&&!s.ease?'点减速，等黄叶进圈':s.breakout&&s.ease?'航线已清，点加速冲出去':''),
      rateLabel:G.rule.impact?.left>.36?'撞 −'+G.rule.impact.loss:undefined,
      main:s.v,progress:G.progress??s.progress,objective:G.objective??(s.index?'校平扇叶':s.breakout?'冲出风暴':undefined),rate:shots.still?0:s.rate,bar:s.ratio,low:s.ratio<.24,
      drop:!shots.still&&s.rate<-2.3,mini:g=>this.mini(g),
      act:{v:s.heat,line:RED,index:s.index,on:s.ease,want:!off&&s.want,advice:G.advice,returnCue:true},
      part:loose&&!off?{icon:'assets/fan/'+loose.k+'.svg',name:loose.k==='blade'?'叶轮':'配重',t:loose.t,held:!!G.got}:null,
      cards:off?[]:G.faults.filter(f=>!f.done).map(f=>({text:f.label,w:G.gain(f),t:f})),
      spots,tip:workTip(bit,top),shots:shots.pips(),aid,
      fog:G.fog.look(F),hunt:scan&&scan.x.on?scan.x.look:null,
      draw:p=>{
        if(scan?.x.on)scan.x.draw(p);
        const local=G.faults.find(f=>f.x?.found&&f.x.win);if(local)local.x.frame(p);
        if(aid&&G.tool===PU&&!bit&&!shots.still&&!G.air)shots.draw(p);
        if(!G.scanning)G.fog.mark(p,F);
        if(!off&&!G.leave&&!(bit&&G.rule.state==='hit'&&G.rule.block(bit)))draw(p,bit);
      },
    });
  },
  mini(g){
    const s=G.sim,heat=s.heat;
    const line=(points,w,c)=>{
      g.beginPath();for(const [x,y] of points)g.lineTo(x,y);g.strokeStyle=c;g.lineWidth=w;g.stroke();
    };
    g.fillStyle='rgba(6,23,34,.88)';g.beginPath();g.roundRect(0,0,W,H,7);g.fill();
    g.lineCap='round';g.lineJoin='round';
    line([[9,25],[88,18],[107,16]],1.5,'#4e7c91');
    line([[96,6],[96,34]],2,'#9cf4dc');
    for(const [x,y,r] of [[40,17,7],[49,14,10],[58,19,7],[69,23,9],[77,20,5]]){
      g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle='#62788a';g.fill();
    }
    line([[54,13],[49,21],[54,21],[49,31]],2,'#ffcd7c');
    const x=lerp(15,105,s.progress),y=lerp(24,16,s.progress)+(1-s.ratio)*7;
    g.save();g.translate(x,y);g.rotate(s.ease?.14:-.13);
    g.beginPath();for(const [a,b] of [[11,0],[5,-2],[1,-2],[-4,-9],[-6,-9],[-3,-2],[-8,-1],[-10,-4],[-12,-4],[-11,0],[-12,4],[-10,4],[-8,1],[-3,2],[-6,9],[-4,9],[1,2],[5,2]])g.lineTo(a,b);
    g.closePath();g.fillStyle=s.ratio<.24?'#ff7c57':'#effbfa';g.strokeStyle='#082533';g.lineWidth=1.7;g.stroke();g.fill();g.restore();
    g.fillStyle='#e9f3ef';g.font='bold 12px sans-serif';g.fillText('温度',6,54);
    line([[36,50],[108,50]],5,'#324856');
    line([[36,50],[36+72*heat,50]],5,heat>=RED?'#ff6549':s.ease?'#77d7fa':'#ffcd77');
    line([[36+72*RED,43],[36+72*RED,56]],2,'#ff624b');
  },
};
