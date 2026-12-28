// 站在舱门朝前看，机器的右脚在镜头这一侧。选择直接点两只前脚。
import { V, clamp, TAU } from '../kit.js';
import { PU } from './tools.js';
import { cabin, mount, center } from './e3-harness.js';
const gold='#ffcf69',ice='#9eeafa',go='#7ff5b8',warn='#ff8163';
function label(g,x,y,text,c,w){
  g.save();g.font='900 13px "Noto Sans SC",sans-serif';
  g.textBaseline='middle';g.textAlign='center';
  g.fillStyle='rgba(12,21,23,.93)';g.beginPath();g.roundRect(x-w/2,y-13,w,26,5);g.fill();
  g.strokeStyle=c;g.lineWidth=1.2;g.stroke();g.fillStyle=c;g.fillText(text,x,y+.5);g.restore();
}
export function view(G){
  const e=G.episode,s=G.sim,box=G.hud.box.solid,wide=G.w/G.h>2.5;
  if(!e||G.state==='lost')return null;
  const rect={l:G.w*.14,r:G.w*.88,t:box[1].b+2,b:box[3].t-2};
  const fit=(v,w,h,n)=>G.fit(rect,v,w,h,n);
  if(e.locked)return fit(cabin(.26,.20,.45),2.32,1.22,V(.35,.13,1));
  if(e.final)return fit(mount(0,3.68,.5),2.66,1.28,V(.29,.16,1));
  if(e.people&&!e.breath&&!s.moving&&s.k<.05){
    return fit(cabin(-.1,.02,.65),2.6,wide?.77:.95,V(.105,.09,1));
  }
  if(G.pre>0||G.hud.calling)return fit(V(-.18,3.48,.21),3.69,1.64,V(1.02,.32,1));
  if(e.choosing){
    return fit(V(.84,1.57,.11),4.66,2.84,V(1.17,.42,1));
  }
  const f=G.first();
  if(f&&!f.done&&!s.moving){
    const a=f.mid?f.mid():f.a();
    // 同一把气压枪还能打应急针。把工件和红色总油口都留在画面里，不能挤在一起。
    if(f.s.k===PU||f.clearPort||f.sideways&&f.i_===0){
      const port=mount(-.42,2.80,1.02);
      const mid=a.clone().lerp(port,.43);
      return fit(mid,2.23,.826,V(a.x<port.x?.29:-.15,-.065,1));
    }
    if(a.y>3.13 || f.sideways){
      return fit(V(-.12,2.93,.40),4.04,2.03,V(.39,.19,1));
    }
    if(!s.ready)return fit(V(.04,2.05,.06),5.04,2.97,V(.25,.13,1));
  }
  // 前脚落点摆动时把前面的桥面放进来，不能把绿圈埋在底下的工具栏里。
  return fit(V(.88,1.47,.20),6.66,wide?2.81:2.98,V(.68,.35,1));
}

export function panel(p,G){
  const e=G.episode,s=G.sim,h=G.hud,g=p.g;
  if(G.pre>0||h.calling||G.cutscene||G.over)return;
  if(e.choosing){
    const edge=h.box.solid[3].t-20,mid=G.w/2;
    e.feet=[];
    for(const key of ['rf','lf']){
      const right=key==='rf',f=s.feet[key],a=G.scr(V(f.x,.34,f.z));
      const x=clamp(a.x+(right?-73:65),right?mid-105:mid+72,G.w-85);
      const y=clamp(a.y-12,88,edge);
      const color=right?gold:ice;
      e.feet.push({key,x:a.x,y:a.y,x1:x,y1:y});
      g.save();g.strokeStyle=color;g.lineWidth=2;g.beginPath();g.moveTo(x,y);g.lineTo(a.x,a.y);g.stroke();
      g.beginPath();g.arc(a.x,a.y,15+1.36*Math.sin(G.now*6),0,TAU);g.stroke();
      g.fillStyle=right?'rgba(255,188,81,.19)':'rgba(81,225,255,.22)';g.fill();
      label(g,x,y,right?'右脚 · 收带':'左脚 · 快走',color,88);g.restore();
    }
  }else if(e.final&&!e.taut&&G.cur===e.reel){
    const k=e.reel,near=G.cur===k&&G.ct>.84;
    if(!k)return;
    const a=G.scr(center()),w=near?Math.min(108,G.w*.158):69;
    const y=Math.max(h.box.solid[1].b+19,a.y-54);
    const x=a.x;
    g.save();g.lineCap='round';
    const half=w*(G.hard?.30:.395);
    for(const [len,c,b]of [[w+1,'#101617',14],[w,'#b88956',6],[half,go,7]]){
      g.strokeStyle=c;g.lineWidth=b;g.beginPath();g.moveTo(x-len,y);g.lineTo(x+len,y);g.stroke();
    }
    const dot=x+w*e.sway;
    g.lineWidth=3;g.strokeStyle='#102122';g.fillStyle=k.centered?go:'#fff4da';
    g.beginPath();g.arc(dot,y,6,0,TAU);g.fill();g.stroke();g.restore();
  }else if(e.path&&!e.secured&&!G.cur&&G.ct>.88&&!s.moving){
    const a=G.scr(cabin(0,.20,.87)),b=h.box.solid;
    const x=clamp(a.x+104,232,G.w-175),y=clamp(a.y-11,b[1].b+14,b[3].t-49);
    const c=s.pod>=2?warn:s.pod>.98?gold:go;
    g.save();g.lineCap='round';
    g.strokeStyle='#101920';g.lineWidth=10;g.beginPath();g.moveTo(x-34,y);g.lineTo(x+32,y);g.stroke();
    for(let i=0;i<3;i++){
      g.lineWidth=5;g.strokeStyle=[go,gold,warn][i];g.beginPath();g.moveTo(x-33+22*i,y);g.lineTo(x-16+22*i,y);g.stroke();
    }
    g.fillStyle='#fff';g.fillRect(x-35+22*clamp(s.pod,0,3),y-8,4,16);g.restore();
  }
}
