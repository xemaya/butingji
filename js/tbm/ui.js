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
      parts:GR,partner:{name:'陆禾',flip:['推进','排土'],face:{calm:'assets/crew/lu-calm.webp',joy:'assets/crew/lu-joy.webp',panic:'assets/crew/lu-panic.webp',alert:'assets/crew/lu-alert.webp'}},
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
      G.hud.fail(G.why||why,s.support);return;
    }
    const {rank,score,note}=G.res;
    A.stamp();
    G.hud.win({rank,score,note});
    home.send('done',{hard:!!G.hard,rank,score});
  },
  frame(dt){
    if(G.over){G.hud.frame(dt,{});return;}
    const s=G.sim,bit=grip.t,top=G.first(),off=!!G.reveal;
    G.hud.e.pal.classList.toggle('listen',!!s.doubt);
    const F=G.faults.filter(f=>!f.blind&&!f.done&&(!G.cur||G.cur===f));
    const spots=off||bit?[]:F.filter(f=>G.fog.of(f)<.60).map(f=>{
      // 看全机点裂缝的中点；推近才显出焊割枪的起点。
      const a=G.scr(!G.cur&&f.mid?f.mid():f.a());
      return {t:f,x:a.x,y:a.y,r:G.cur?marks.R(a,f):22,top:f===top};
    });
    const loose=G.offer,scan=G.scan,aid=shots.look(!off&&G.port);
    G.hud.frame(dt,{
      main:s.support,progress:G.progress??s.progress,objective:G.objective??(s.inspect?'调平开窗':s.jam?'重启刀盘':undefined),
      instruction:G.instruction,
      rate:shots.still?0:s.rate,rateLabel:s.listen!=null&&s.listen<1?' ':undefined,bar:s.ratio,low:s.ratio<.24,
      drop:!shots.still&&s.rate<-1.11,mini:g=>this.mini(g),
      act:{busy:s.hush?'刀停了':'',advice:G.advice,v:s.listen??(s.vent?1-s.pressure:s.pressure),line:s.line,on:s.vent,want:s.want,returnCue:true},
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
    if(s.light&&G.hud.one){
      // 判断空实时，压力表已经不能换档。这里直接显示刀盘的真实快慢。
      const speed=Math.max(0,Math.min(1,(s.rpm-.38)/1.39));
      const x=25+68*speed;
      line(25,18,93,18,8,'#586965');
      line(25,18,48,18,8,'#cf663b');line(70,18,93,18,8,'#379fc1');
      line(x,8,x,28,6,'#071613');line(x,8,x,28,3,'#fff8da');
      g.fillStyle=mild;g.fillText('慢',11,18);g.fillText('快',107,18);
      g.fillText('刀盘转速',59,44);g.restore();return;
    }
    g.fillStyle=low?hot:mild;g.fillText('低',11,18);
    g.fillStyle=high?hot:mild;g.fillText('高',107,18);
    line(25,18,93,18,9,'#ba543e');
    if(guide){
      g.shadowColor='#8dfec1';g.shadowBlur=3+flash*8;
      line(45,18,73,18,12+3*flash,'#86ffc4');g.shadowBlur=0;
    }
    line(45,18,73,18,10,s.aim?'#485657':guide?'#25d18c':'#29ac8c');
    if(s.inspect)line(52,18,66,18,10,'#ffe490');
    const tip=25+68*s.pressure;
    line(tip,9,tip,27,5,'#071613');line(tip,9,tip,27,3,'#fffce0');
    // 两侧印着修正压力的方向。哪一边亮起，按陆禾就执行那一边。
    if(s.hush||G.hud.one){
      g.fillStyle=mild;g.fillText(s.hush?'刀盘已停':'土压',59,45);
      g.restore();return;
    }
    for(const push of [true,false]){
      const x=push?29:89,lit=push?low:high;
      if(lit){g.fillStyle='#624519';g.beginPath();g.roundRect(x-25,33,50,23,5);g.fill();}
      g.fillStyle=lit?hot:'#c4d4ce';g.fillText(push?'推进→':'←排土',x,45);
    }
    g.restore();
  },
};
