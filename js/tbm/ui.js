// 小图的指针始终左塌右拱。只有左手按键随档位换字。
import { Hud, link, store } from '../hud.js';
import { S as A } from './audio.js';
import { TOOLS, GR, PU } from './tools.js';
import { shots, draw, tip, marks } from '../chain.js';
import { G } from './game.js';
import { grip } from './bite.js';
const W=118,H=60;

export const home=link('tbm',{
  start(hard,best){UI.best=best||0;UI.go(hard);},
  show:()=>G.show.start(),stop:()=>G.show.stop(),mute:v=>G.hud.setMute(v),
});
export const UI={
  best:0,told:store.get('tbm.told',{}),
  tell(k){this.told[k]=1;if(!window.JH_BOT)store.set('tbm.told',this.told);},
  init(icons){
    if(home.inside)G.host.next=()=>{const hard=G.hard;G.menu();home.send('next',{hard});};
    G.hud=new Hud({
      app:document.getElementById('app'),cv:document.getElementById('gl'),grip,
      tools:TOOLS.map((t,i)=>({name:t.name,icon:icons[i]})),unit:'%',mini:[W,H],host:G.host,
      parts:GR,partner:{name:'小野',flip:['推进','排土'],face:{calm:'assets/v8/ye-calm.webp',joy:'assets/v8/ye-joy.webp',panic:'assets/v8/ye-shout.webp',alert:'assets/v8/ye-shout.webp'}},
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
      const why=s.pressure>.7?'土压太高，路面拱了':s.pressure<.3?'土压太低，路面塌了':'地面塌了，隧道被埋住了';
      G.hud.fail(why);return;
    }
    const finish=()=>{
      const {rank,score}=G.res;A.stamp();
      const saves=store.get('best.tbm',{}),k=G.hard?'h':'n',o=saves[k]||{},order='CBAS';
      const high=home.inside?this.best:o.score||0;
      G.hud.win({rank,score,note:G.res.note,best:high>0&&score>high,find:G.found?'assets/crew/ring-e.svg':undefined});
      this.best=Math.max(this.best,score);
      if(!home.inside&&!window.JH_BOT){
        saves[k]={rank:order.indexOf(o.rank)>order.indexOf(rank)?o.rank:rank,score:Math.max(high,score)};
        store.set('best.tbm',saves);
      }
      home.send('done',{hard:G.hard,rank,score});
    };
    if(this.told.end)finish();
    else G.hud.call([
      {text:'林姐！你们都在吗？',mood:'alert'},
      {text:'人都出来了。账本也在。',name:'林姐',face:'assets/crew/lin-calm.webp',mood:'joy'},
      {text:'快上运输机！',mood:'joy'},
    ],()=>{this.tell('end');finish();});
  },
  frame(dt){
    if(G.over){G.hud.frame(dt,{});return;}
    const s=G.sim,bit=grip.t,top=G.first(),off=!!G.reveal;
    const F=G.faults.filter(f=>!f.blind&&!f.done&&(!G.cur||G.cur===f));
    const spots=off||bit?[]:F.filter(f=>G.fog.of(f)<.60).map(f=>{
      // 看全机点裂缝的中点；推近才显出焊割枪的起点。
      const a=G.scr(!G.cur&&f.mid?f.mid():f.a());
      return {t:f,x:a.x,y:a.y,r:G.cur?marks.R(a,f):22,top:f===top};
    });
    const loose=G.offer,scan=G.scan,aid=shots.look(!off&&G.port);
    G.hud.frame(dt,{
      main:s.support,progress:s.progress,objective:s.inspect?'调平开窗':s.jam?'重启刀盘':undefined,
      instruction:s.inspect?'让指针停在中间，打开检修窗':undefined,
      rate:shots.still?0:s.rate,bar:s.ratio,low:s.ratio<.24,
      drop:!shots.still&&s.rate<-1.11,mini:g=>this.mini(g),
      act:{v:s.vent?1-s.pressure:s.pressure,line:s.line,on:s.vent,want:s.want,returnCue:true},
      part:loose&&!off?{icon:'assets/tbm/clamp.svg',name:'卡扣',t:loose.t,held:!!G.got}:null,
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
    const s=G.sim,guide=!!G.hud.les;
    const flash=guide?.5+.5*Math.cos(G.now*5):0;
    const low=s.vent&&s.want,high=!s.vent&&s.want;
    const line=(x,y,x2,y2,w,c)=>{
      g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.strokeStyle=c;g.lineWidth=w;g.stroke();
    };
    g.save();g.beginPath();g.roundRect(0,0,W,H,10);g.fillStyle='rgba(7,20,23,.92)';g.fill();
    g.lineCap='round';g.textBaseline='middle';g.textAlign='center';g.font='bold 14px sans-serif';
    const mild='#c2d1ca',hot='#ffcf66';
    g.fillStyle=low?hot:mild;g.fillText('低',11,18);
    g.fillStyle=high?hot:mild;g.fillText('高',107,18);
    line(25,18,93,18,9,'#ba543e');
    if(guide){
      g.shadowColor='#8dfec1';g.shadowBlur=3+flash*8;
      line(45,18,73,18,12+3*flash,'#86ffc4');g.shadowBlur=0;
    }
    line(45,18,73,18,10,guide?'#25d18c':'#29ac8c');
    if(s.inspect)line(52,18,66,18,10,'#ffe490');
    const tip=25+68*s.pressure;
    line(tip,9,tip,27,5,'#071613');line(tip,9,tip,27,3,'#fffce0');
    // 两侧印着修正压力的方向。哪一边亮起，按小野就执行那一边。
    for(const push of [true,false]){
      const x=push?29:89,lit=push?low:high;
      if(lit){g.fillStyle='#624519';g.beginPath();g.roundRect(x-25,33,50,23,5);g.fill();}
      g.fillStyle=lit?hot:'#c4d4ce';g.fillText(push?'推进→':'←排土',x,45);
    }
    g.restore();
  },
};
