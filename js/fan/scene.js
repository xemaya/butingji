// 过场：接手前的几秒现场、赢了以后的话、输了以后的回看。都画在自己的一层上，公用界面这时收起来。
import { LOST } from './rule.js';
import { G } from './game.js';
import { ink } from './cue.js';
import { sm, clamp } from '../kit.js';
let box,line,lamps,cv;
const el=(tag,cls)=>{const e=document.createElement(tag);e.className=cls;return e;};
export const scene={
  on:false,t:0,L:[],i:0,
  init(app){
    box=el('div','fan-scene');line=el('p','fan-line');line.innerHTML='<b></b><span></span>';
    lamps=el('div','fan-lamps');lamps.innerHTML='<i></i>'.repeat(10);cv=el('canvas','fan-replay');
    box.append(line,lamps,cv);app.append(box);
    // 点一下就跳过这一段
    box.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();this.skip();});
  },
  open(plan,again){
    this.play(again?[]:plan.open);this.on=true;this.len=plan.lead;this.t=again?plan.again:0;
    G.hud.root.classList.add('fan-hold');box.classList.add('tap');
  },
  close(plan){this.play(plan.close);box.classList.add('tap');this.lamps=G.ep===3;},
  play(L){this.L=L;this.i=0;this.t=0;this.lamps=false;box.className='fan-scene show';cv.style.display='none';this.say(null);},
  say(a){line.classList.toggle('on',!!a);if(a){line.firstChild.textContent=a[1];line.lastChild.textContent=a[2];
    G.hud.host.voice(1.2,a[1]==='林姐'?'alert':'calm',a[1]==='林姐'?'partner':'guest');}},
  skip(){
    if(this.t<.35&&!this.on)return;
    if(this.on)this.t=Math.max(this.t,this.len);
    else if(G.over&&G.end>.2&&G.finishTime>.6)G.end=.05;
  },
  // 走一步；还没演完返回真
  step(dt){
    this.t+=dt;
    while(this.i<this.L.length&&this.t>=this.L[this.i][0]){this.say(this.L[this.i]);this.i++;}
    if(this.lamps)[...lamps.children].forEach((e,i)=>e.classList.toggle('on',this.t>.5+i*.2));
    lamps.classList.toggle('on',!!this.lamps);
    if(this.on&&this.t>=this.len){this.stop();G.hud.root.classList.remove('fan-hold');return false;}
    return this.on;
  },
  stop(){this.on=false;box.className='fan-scene';this.say(null);lamps.classList.remove('on');this.log=null;G.hud.root.classList.remove('fan-hold');},
  // 输了：把最后一段高度重画一遍，圈出丢得最多的那一段
  replay(track,log){
    this.play([]);box.classList.add('tap');cv.style.display='block';
    const end=track.length?track[track.length-1][0]:0,from=Math.max(0,end-26);
    this.track=track.filter(p=>p[0]>=from);
    this.log=log.filter(e=>e.b>=from).reduce((a,e)=>!a||e.x>a.x?e:a,null);
    this.span=[from,end];
  },
  draw(){
    if(!this.track?.length||cv.style.display==='none')return;
    const d=Math.min(2,devicePixelRatio||1),w=Math.min(G.w*.62,560),h=Math.min(G.h*.5,220);
    if(cv.width!==Math.round(w*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d);cv.style.width=w+'px';cv.style.height=h+'px';}
    const g=cv.getContext('2d'),[a,b]=this.span,top=Math.max(40,...this.track.map(p=>p[1]));
    const X=t=>14+(w-28)*(t-a)/Math.max(1,b-a),Y=v=>h-26-(h-62)*v/top;
    g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,w,h);
    g.fillStyle='rgba(6,20,30,.86)';g.beginPath();g.roundRect(0,0,w,h,10);g.fill();
    g.beginPath();g.moveTo(8,h-14);for(let x=8;x<=w-8;x+=9)g.lineTo(x,h-25+5*Math.abs(Math.sin(x*.21)));g.lineTo(w-8,h-10);g.closePath();g.fillStyle='#33495a';g.fill();g.strokeStyle='#ff6d4d';g.lineWidth=2;g.stroke();
    const now=a+(b-a)*sm(.2,1.7,this.t),e=this.log;
    const run=(t0,t1,c,lw)=>{g.beginPath();let n=0;for(const [t,v] of this.track)if(t>=t0&&t<=t1){g[n++?'lineTo':'moveTo'](X(t),Y(v));}g.strokeStyle=c;g.lineWidth=lw;g.lineJoin='round';g.stroke();};
    run(a,now,'#dff0f2',2.6);
    if(e&&now>e.a){
      run(Math.max(a,e.a),Math.min(now,e.b),'#ff7a52',5);
      if(this.t>1.5){
        g.globalAlpha=clamp((this.t-1.5)*4);g.font='800 15px "PingFang SC","Microsoft YaHei",sans-serif';
        const s=`第 ${Math.round(e.a)} 秒　${LOST[e.who][0]}　高度 −${Math.round(e.x)}%`,q=g.measureText(s).width/2+4,x=clamp(X((Math.max(a,e.a)+e.b)/2),q+8,w-q-8);
        g.textAlign='center';g.fillStyle='#ffd0b8';g.fillText(s,x,22);g.globalAlpha=1;
        g.strokeStyle='#ff7a5288';g.lineWidth=1.4;g.beginPath();g.moveTo(X((Math.max(a,e.a)+e.b)/2),28);g.lineTo(X((Math.max(a,e.a)+e.b)/2),Y(top*.98));g.stroke();
      }
    }
  },
};
