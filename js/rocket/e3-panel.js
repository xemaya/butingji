import { TAU, clamp } from '../kit.js';
import { keep,fuse,brackets } from './ep.js';
import { point, pivot } from './e3-bay.js';
const ink='#f5f0d9',dark='#081523',red='#ff7456',green='#7cf2b8',gold='#ffd477';
function box(g,x,y,w,h,col,r=3){
  g.fillStyle=col;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();
}
function text(g,s,x,y,color=ink,n=12){
  g.fillStyle=color;g.font='800 '+n+'px "Noto Sans SC",sans-serif';g.textBaseline='middle';g.textAlign='center';g.fillText(s,x,y);
}
function line(g,x,y,u,v,c,w=2){g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke();}
function bead(g,x,y,r,c){g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();}
function fuel(g,E){
  text(g,'燃料',19,65,gold);
  for(let i=0;i<4;i++){
    const x=39+i*18;
    box(g,x,58,13,14,'#455965',2);
    if(i<E.fuel){
      const leak=E.bleedArm&&i===E.fuel-1;
      const fill=leak?clamp(E.oilTime/13):1;
      box(g,x+1,71-12*fill,11,12*fill,leak?red:i===0?'#ffb14e':'#a3d9ee',2);
    }
  }
}
function windowLine(g,x,y,w,E){
  const a=(E.alignment+1)*.5,r=E.width*.5*w;
  line(g,x,y,x+w,y,'#944a37',9);
  line(g,x+w*.5-r,y,x+w*.5+r,y,'#189b6c',10);
  line(g,x+w*a,y-10,x+w*a,y+10,'#101b25',6);
  line(g,x+w*a,y-9,x+w*a,y+9,ink,3);
}
export function panel(g,E){
  g.save();box(g,0,0,118,78,'rgba(6,18,27,.95)',7);g.lineCap='round';
  if(E.incoming){
    text(g,'废舱回摆',59,15,red,14);
    const a=1-clamp(E.warning/2);
    box(g,8,31,102,11,'#5a2b27');box(g,8,31,102*a,11,red);
    text(g,(a*2).toFixed(1)+' 秒',59,62,ink,17);
  }else if(E.pin){
    text(g,E.aligned?'对齐了':'看白点',59,15,E.aligned?green:gold,14);
    windowLine(g,12,36,94,E);fuel(g,E);
  }else if(E.request||E.on){
    const s=E.request==='tug'?'绳子拉力':E.request==='reel'?'绞盘拉力':E.on?'推力':'推开废舱';
    text(g,s,59,14,gold,14);
    const r=E.on?E.burn:0;
    line(g,12,36,107,36,'#40535e',8);line(g,58,36,92,36,'#247751',11);
    bead(g,12+95*clamp(r/1.9),36,5.6,ink);
    fuel(g,E);
  }else if(!E.inspected){
    // 面板给出错误读数，真实锁爪仍咬着。探针照到弹簧后才纠正。
    for(let i=0;i<3;i++){
      const x=21+i*38;
      text(g,['左','主','右'][i],x,12,ink);
      box(g,x-15,21,30,23,'#0b483d');text(g,'已松开',x,33,green,10);
    }
    fuel(g,E);
  }else{
    const label=E.separated?'废舱脱开':E.braced?'检修臂托着':'废舱在摆';
    text(g,label,59,12,E.braced?green:gold);
    const d=E.offset*7;
    line(g,20,36,98,36,'#68747b',4);
    for(let i=0;i<3;i++){
      const j=[0,2,1][i],x=20+i*39,t=E.loose[j],c=t?green:E.loaded===j?gold:red;
      line(g,x-4,24,x+4,24,'#8e9999',3);
      line(g,x,25,x,t?28:39,c,4);line(g,x, t?28:39,x+6,t?26:39,c,3);
    }
    box(g,45+d,38,28,8,E.separated?'#81909a':'#cf7734',2);
    fuel(g,E);
  }
  g.restore();
}
export function overlays(p,E){
  const G=E.G,g=p.g;
  if(G.hud.calling||E.safe||G.hud.les)return;
  keep(p);E.pointer(p);
  if(E.incoming){
    const {x,y}=G.scr(point(.8,.12,.61));
    const f=1-clamp(E.warning/2);
    fuse(p,x,y,Math.min(G.h*.153,52),f,true);
    // 舷窗留空，看得见废舱逼近。点火只在原来的键上提示。
    for(const side of [-1,1]){
      const u=x+side*(G.h*.18+52*f);
      line(g,u,y-12,u-side*12,y,red,4);line(g,u-side*12,y,u,y+12,red,4);
    }
    const z=g.createLinearGradient(0,0,G.w,0);
    z.addColorStop(0,'rgba(255,48,21,.43)');z.addColorStop(.28,'rgba(255,48,21,0)');
    z.addColorStop(.72,'rgba(255,48,21,0)');z.addColorStop(1,'rgba(255,48,21,.43)');
    g.fillStyle=z;g.fillRect(0,0,G.w,G.h);
  }else if(E.pin){
    const a=G.scr(E.pin.hole());
    if(G.cur===E.pin){
      const r=clamp(G.h*.059,16,26);
      windowLine(g,a.x-48,a.y-2.02*r,96,E);
      if(E.aligned)brackets(p,a.x,a.y,38,green,.92);
    }else if(E.aligned)brackets(p,a.x,a.y,29,green,.94);
  }else if(E.inspect?.x?.on&&E.inspect.x.held){
    const x=E.inspect.x,q=x.win,b=G.scr(pivot(E.loaded,.6));
    if(q&&x.aligned){
      g.save();g.beginPath();g.rect(q.x-q.w,q.y-q.h,q.w*2,q.h*2);g.clip();
      p.arc(b.x,b.y,13+4*Math.cos(14*G.now));p.ink(2.6,gold,.8);g.restore();
    }
  }
  g.restore();
}
