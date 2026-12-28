// 右上的侧面图：左边是自己，右边是前面五公里。山脊、风墙的缺口、照现在这样飞会到哪儿，都画在同一把尺子上。
import { ink } from './cue.js';
import { clamp } from '../kit.js';
export const W=150,H=70,X0=27,PX=22,AHEAD=5.4;
export const Y=v=>7+(1-v/100)*35;
const wave=x=>.5+.28*Math.sin(x*2.1)+.22*Math.sin(x*4.7+1.3);
export function chart(g,G){
  const s=G.sim,r=G.rule,X=k=>X0+(s.km-k)*PX,t=G.now;
  g.save();g.lineCap='round';g.lineJoin='round';
  g.fillStyle='rgba(6,23,34,.93)';g.beginPath();g.roundRect(0,0,W,H,7);g.fill();g.save();g.clip();
  const inFront=r.road.filter(o=>o.at-o.thick<s.km+1.2&&o.at>s.km-AHEAD-.4&&!o.hide);
  for(const o of inFront){
    const x=X(o.at),w=o.thick*PX,y=Y(o.gap);
    if(o.kind==='wall'){
      g.fillStyle='rgba(116,178,214,.20)';g.fillRect(x,2,w,47);
      g.strokeStyle='rgba(168,214,238,.62)';g.lineWidth=1.3;
      for(let i=6;i<w;i+=11)for(let j=0;j<3;j++){
        const yy=(t*17+j*17+i*3)%50;
        g.beginPath();g.moveTo(x+i,yy-6);g.lineTo(x+i,yy);g.moveTo(x+i-2.6,yy-2.8);g.lineTo(x+i,yy);g.lineTo(x+i+2.6,yy-2.8);g.stroke();
      }
      if(o.gap>2){
        g.fillStyle='#d8683cc4';g.fillRect(x,y,Math.min(w,24),49-y);
        g.strokeStyle='#ffe2ad';g.lineWidth=2;g.beginPath();g.moveTo(x-3,y);g.lineTo(x+Math.min(w,24)+2,y);g.stroke();
      }
    }else{
      g.fillStyle='#8199a8';g.beginPath();g.moveTo(x-20,51);g.lineTo(x-6,y+7);g.lineTo(x+4,y);g.lineTo(x+13,y+8);g.lineTo(x+30,51);g.fill();
      g.fillStyle='#eef7fb';g.beginPath();g.moveTo(x-3,y+5);g.lineTo(x+4,y);g.lineTo(x+10,y+6);g.lineTo(x+5,y+5);g.lineTo(x+2,y+8);g.fill();
    }
  }
  // 山脊
  g.beginPath();g.moveTo(-2,52);
  for(let x=-2;x<=W+2;x+=5)g.lineTo(x,42.5+6*(1-wave(s.total-s.km+x/PX)));
  g.lineTo(W+2,52);g.closePath();g.fillStyle='#33495a';g.fill();g.strokeStyle='#ff6d4d';g.lineWidth=1.4;g.stroke();
  r.chart?.(g,ink,{X,Y,X0,PX,t});
  const y=Y(s.v);
  // 照这样飞下去
  if(!r.path){
    const o=r.next,d=clamp(o?s.km-o.at:9,0,3.2),k=s.shown/Math.max(.05,s.speed);
    let far=Math.min(d||3.2,3.2);if(k<0)far=Math.min(far,s.v/-k);
    const v=clamp(s.v+k*far,0,100),ok=!o||s.km-o.at>3.2||v>=o.gap;
    g.setLineDash([3,3]);g.lineWidth=1.5;g.strokeStyle=ok&&v>0?'#9cf4dcb0':'#ffb45ad0';
    g.beginPath();g.moveTo(X0+9,y);g.lineTo(X0+far*PX,Y(v));g.stroke();g.setLineDash([]);
    if(o&&s.km-o.at<=3.2&&o.gap>2)ink.disc(g,X0+far*PX,Y(v),2.6,ok?'#9cf4dc':'#ff9a4d');
  }
  const low=s.v<25;
  ink.plane(g,X0-4,y,-1.6*r.pitch-r.lean*2,low?(t%.5<.3?'#ff5b3c':'#ffb09c'):'#effbfa',.78);
  g.restore();
  g.fillStyle='#0a1d2a';g.beginPath();g.roundRect(0,51,W,19,[0,0,7,7]);g.fill();
  const [text,c]=low&&!r.loud?['离山脊太近了！','#ff8a72']:r.words();
  ink.text(g,text,7,65,c,12);
  g.restore();
}
