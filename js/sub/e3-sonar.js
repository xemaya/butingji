// 静音也能读的航道。白色为光束，绿色为能躲进去的岩影。左侧三格与黑艇警觉共用判定。
import { clamp, TAU } from '../kit.js';
import { G } from './game.js';
import { MW as W,MH as H } from './road.js';

const white='#f4f2e6',teal='#6be2c0',yellow='#ffc962',red='#ff7056',dark='#0d2027';
function text(g,s,x,y,c,size=12){
  g.font='800 '+size+'px "Noto Sans SC","PingFang SC",sans-serif';
  g.fillStyle=c;g.textBaseline='middle';g.textAlign='center';g.fillText(s,x,y);
}
function line(g,x,y,u,v,width,color){
  g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function dot(g,x,y,r,color){
  g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
}
function rect(g,x,y,w,h,c,r=3){
  g.fillStyle=c;g.beginPath();g.roundRect(x,y,Math.max(0,w),h,r);g.fill();
}

export function sonar(g,e){
  const s=G.sim,mouth=e.stage===6&&e.docked;
  g.save();rect(g,0,0,W,H,'rgba(3,17,24,.94)',8);
  const risk=e.alert>0||e.lit||e.snag,warning=e.eta<1.45;
  const status=e.dead?'脱险':e.snag?.st==='ready'?'绳绷紧了':e.snag?'钩子来了':e.distracted?'它追桶了':
    e.listen>0?'它在听':e.shadeOn?'躲住了':e.lit?'灯照着':warning?'灯快到了':e.covered?'在石影里':'灯已转开';
  text(g,status,36,13,e.dead?teal:risk?red:warning?yellow:teal);
  const eta=e.eta>0&&(warning||e.distracted);
  if(!e.dead&&!e.snag&&eta)text(g,Math.ceil(e.eta)+'秒',83,13,white,11);
  // 一次停下来听，二次甩钩，三次箱子被拖走。
  if(!eta&&!e.dead)text(g,'声',89,13,e.alert?red:white,11);
  for(let j=0;j<3;j++){
    const v=j<e.alert?1:j===e.alert?e.heat:0;
    rect(g,104+j*17,7,13,10,'#3d5257');
    if(v>0)rect(g,104+j*17,7,13*v,10,j===0?yellow:red);
  }
  const a=22,y=39,scale=1.6,px=x=>a+(x-e.x)*scale;
  g.beginPath();g.rect(3,21,W-6,34);g.clip();
  for(const q of e.stops){
    const left=px(q.a),right=px(q.b);
    if(right<0||left>W)continue;
    rect(g,left,y-10,right-left,18,'#125749',2);
    line(g,left,y+8,right,y+8,2,teal);
    g.fillStyle='#819091';g.beginPath();g.moveTo(right-5,y+8);g.lineTo(right,y-(q.high?13:4));g.lineTo(right+6,y+8);g.fill();
  }
  if(e.stage===6){
    const x=px(e.anchorX)+14;
    line(g,x,y-10,x,y+5,2.5,yellow);line(g,x-4,y-5,x+4,y-5,2,yellow);
    g.beginPath();g.arc(x,y,6,0,Math.PI);g.strokeStyle=yellow;g.lineWidth=2.5;g.stroke();
  }
  if(!e.dead){
    const b=e.distracted?130:clamp(98-e.alert*13,36,138);
    const x=e.distracted?139:e.snag?35:a+e.rel*scale,span=12*scale;
    g.fillStyle=e.turning&&!e.distracted?'#b3d7e019':e.shadeOn?'#cdffe734':e.lit?'#ffb370a9':'#f8f0ba62';
    g.beginPath();g.moveTo(b-7,23);g.lineTo(x-span,y+7);g.lineTo(x+span,y+7);g.closePath();g.fill();
    if(!e.turning)line(g,x-span,y+7,x+span,y+7,2.4,e.lit?red:white);
    rect(g,b-10,20,21,8,'#9c3226',5);dot(g,b-7,25,2.2,white);
    if(e.distracted)dot(g,x,y-3,4,'#84edff');
    if(!e.turning&&!e.distracted&&e.rel>12){
      for(let j=0;j<2;j++){
        const p=x-span-4-j*6;
        line(g,p,y-3,p-4,y+1,2,white);line(g,p-4,y+1,p,y+5,2,white);
      }
    }
  }
  rect(g,a-10,y-5,21,11,'#070f19',6);rect(g,a-8,y-3,17,7,yellow,4);dot(g,a+4,y,2,white);
  g.restore();g.save();
  if(e.snag?.st==='ready'||e.snag?.st==='drag'){
    const n=e.snag,r=clamp(1-n.t/(n.st==='ready'?e.response:n.limit));
    text(g,n.hang?'脱钩':'箱扣',21,60,white);line(g,42,60,148,60,6,'#3f5259');
    line(g,42,60,42+106*r,60,6,r<.34?red:yellow);
  }else{
    const value=e.dead?'沟口':mouth?'锚边':e.docked?'已到':Math.ceil(e.gap)+'米';
    text(g,value,28,59,white);
    const level=clamp(s.danger);
    text(g,'水位',71,59,level>.77?yellow:white);
    line(g,91,59,150,59,5,'#405259');
    if(level>.02)line(g,91,59,91+59*level,59,5,level>.78?red:'#76cdf6');
    line(g,150,53,150,65,2,red);
  }
  g.restore();
}
function washing(g,e,w,h){
  // 特写时光也沿同一条轨迹扫过。用暗区衬出锥形亮带，不盖住工具落点。
  if(e.dead||e.distracted||e.snag||e.turning||e.rel>29||e.rel<-23)return;
  const near=G.cur||G.close||G.near>.23;
  const c=G.cur?G.scr(G.cur.a()):{x:w*.49,y:h*.44};
  const x=c.x+e.rel/12*w*.169,k=e.covered?.27:1;
  const gradient=g.createLinearGradient(x-w*.28,0,x+w*.28,0);
  gradient.addColorStop(0,'rgba(255,243,203,0)');
  gradient.addColorStop(.42,'rgba(255,241,191,.13)');
  gradient.addColorStop(.75,'rgba(255,255,243,.20)');
  gradient.addColorStop(1,'rgba(250,225,172,0)');
  if(near){
    g.save();g.globalAlpha=k*clamp(1-Math.max(0,Math.abs(e.rel)-12)/15);
    g.beginPath();g.moveTo(w*.95,-5);g.lineTo(x-w*.18,h*.74);g.lineTo(x+w*.17,h*.74);g.closePath();
    g.fillStyle=gradient;g.fill();
    g.beginPath();g.ellipse(x,c.y,w*.169,h*.325,0,0,TAU);g.strokeStyle=e.lit?'#ffde8caa':'#fff9d54f';g.lineWidth=2;g.stroke();g.restore();
  }
  if(!e.lit&&!e.listen)return;
  const hot=e.heat>.57;
  const edge=g.createLinearGradient(0,0,w,0);
  for(const [a,b]of [[0,.52],[.105,.03],[.47,0],[.84,.015],[1,.55]])edge.addColorStop(a,hot?'rgba(255,74,43,'+b+')':'rgba(255,219,114,'+b+')');
  g.fillStyle=edge;g.fillRect(0,0,w,h);
}
export function signals(p,e){
  if(e.bye)return;
  const g=p.g,w=G.w,h=G.h;
  g.save();washing(g,e,w,h);
  if(!G.close&&G.near<.48){
    for(const q of e.echoes){
      const c=G.scr(q.v),r=17+q.t*48*q.scale;
      p.arc(c.x,c.y,r);p.ink(3-q.t*1.9,e.noiseT>.05||e.alert?red:yellow,(1-q.t)*.78);
    }
    // 应答器的声纹和探照灯同向。离开底座后先看到两道蓝白色水纹。
    if(e.distracted){
      const c=G.scr(e.deck.beacon.b.position);
      for(const d of [0,.49]){
        const z=(e.diversion.t*1.2+d)%1;
        p.arc(c.x,c.y,9+z*32);p.ink(2,'#95ecfd',1-z);
      }
    }
  }
  if(e.snag?.hang&&e.snag.st==='drag'){
    const a=G.scr(e.anchor.eye());p.arc(a.x,a.y,(G.cur?23:14)+2*Math.sin(G.now*9));p.ink(4,'#ffdd68');
  }
  if(e.lit&&!e.snag){
    const x=G.cur?G.scr(G.cur.hole()).x:w*.5,y=G.hud.box.solid[3].t-13;
    if(e.heat>.018){
      line(g,x-33,y,x+33,y,6,'#161e24');
      line(g,x-33,y,x-33+66*e.heat,y,4,e.heat>.53?red:yellow);
    }
  }
  g.restore();
}
