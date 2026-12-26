// 上方只有火线距离和山路小图。左手控汽，右手沿用六件工具。
import { TAU, clamp, lerp } from '../kit.js';
import { Hud, link, store } from '../hud.js';
import { S as A } from './audio.js';
import { START, SLOPE } from './sim.js';
import { TOOLS } from './tools.js';
import { G } from './game.js';
import { grip, size } from './bite.js';
const W=118,H=60,R=(f,s)=>Math.max(22,size(f)*s.k*1.22+5);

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
      partner:{name:'石叔',text:'放汽',face:'assets/crew/shi.webp'},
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
      const why=s.empty?'断汽太久，火追上了':s.boils?'汽压爆表，火追上了':s.press<.29?'放汽太多，车跑不动了':'山火追上了车尾';
      G.hud.fail(why);return;
    }
    const finish=()=>{
      const {rank,score}=G.res;A.stamp();
      const saves=store.get('best.loco',{}),k=G.hard?'h':'n',o=saves[k]||{},order='CBAS';
      const high=home.inside?this.best:o.score||0;
      G.hud.win({rank,score,best:high>0&&score>high,find:G.found?'assets/crew/ring-v.svg':undefined});
      this.best=Math.max(this.best,score);
      if(!home.inside&&!window.JH_BOT){
        saves[k]={rank:order.indexOf(o.rank)>order.indexOf(rank)?o.rank:rank,score:Math.max(high,score)};
        store.set('best.loco',saves);
      }
      home.send('done',{hard:G.hard,rank,score});
    };
    if(this.told.end)finish();
    else G.hud.call([
      {text:'过桥了。火甩在对岸了！',mood:'joy'},
      {text:'阿岚来电，船要进礁区。',who:'mate'},
      {text:'她说航海钟慢了一拍。',who:'mate',mood:'alert'},
    ],()=>{this.tell('end');finish();});
  },
  frame(dt){
    if(G.state!=='play'){G.hud.frame(dt,{});return;}
    const s=G.sim,bit=grip.t,top=G.first(),see=G.dark;
    const F=G.faults.filter(f=>!f.hid&&!f.done&&(!G.cur||G.cur===f));
    const spots=see||bit?[]:F.map(f=>{
      const a=G.scr(f.mid?f.mid():f.a());
      return {t:f,x:a.x,y:a.y,r:G.cur?R(f,a):22,top:f===top};
    });
    const tip=bit&&!bit.done&&G.tool===bit.need()?{
      key:bit.constructor.name+bit.st,text:bit.text,way:bit.by==='trace'?this.along(bit):bit.way||0,
    }:null;
    G.hud.frame(dt,{
      main:s.v,rate:s.rate,bar:s.ratio,low:s.ratio<.24,mini:g=>this.mini(g),
      look:!!G.hid&&!see,seeing:see,ask:G.see?'哪只阀没转？':'',
      act:!see&&s.stage>=4?{v:s.press,line:s.red,on:s.release,stuck:s.empty?'已经放空了！':''}:null,
      cards:see?[]:G.faults.map(f=>({text:f.label,w:G.gain(f),t:f})),spots,tip,
      draw:pen=>{
        if(bit&&!bit.done&&G.fl>=1&&!see){const q=G.scr(bit.a());bit.draw(pen,q,R(bit,q));}
      },
    });
  },
  along(f){const a=G.scr(f.a()),b=G.scr(f.at(f.i+8));return Math.atan2(b.y-a.y,b.x-a.x);},
  mini(g){
    const s=G.sim;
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
      3+clamp(s.since/50)*.69:s.stage===5?(s.dump?3.69+.31*clamp(1-s.crest/SLOPE):4.06+.91*clamp(s.coast/15)):5+clamp(s.since/27);
    const [x,y]=place(route),[fx,fy]=place(Math.max(0,route-.18-s.ratio*1.35));
    g.fillStyle='rgba(10,20,20,.82)';g.beginPath();g.roundRect(0,0,W,H,6);g.fill();
    g.lineCap='round';g.lineJoin='round';line(P,3,'#939c8c');
    line(P.slice(3,6),3,s.dump?'#ffcc6b':'#c6b997');
    g.fillStyle='#ff6741';
    const tx=Math.min(x-9,fx);g.beginPath();g.moveTo(tx-4,fy-7);g.lineTo(tx+5,fy);g.lineTo(tx-5,fy+1);g.fill();
    dot(x,y,7,'#11242a');dot(x,y,5,'#faf8e2');
    const color=s.press>=s.red?'#ff6445':s.press<.27?'#a0cbd8':'#f1c779';
    g.fillStyle='#ece8da';g.font='bold 12px sans-serif';g.fillText('汽压',6,53);
    line([[37,49],[109,49]],5,'#39484b');line([[37,49],[37+72*s.press,49]],5,color);
    line([[37+72*s.red,43],[37+72*s.red,54]],2,'#ff6445');
  },
};
