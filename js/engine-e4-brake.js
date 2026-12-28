// 尾轮落地那一刻，地速接管了镜头。拉杆能停在中间，拉越深，留给悬崖的距离就越多。
import {clamp} from './kit.js';
import {G} from './game.js';
import {A} from './engine-audio.js';
import {LAND} from './engine-runway.js';
export function runway(f){
  const length=72-f.offset;
  f.brake=0;f.rolling=LAND.speed;f.travel=0;f.remaining=length;
  G.goal='拉下刹车，停在崖前';
  f.slow=dt=>{
    if(f.rolling>0){
      const old=f.rolling;
      f.rolling=Math.max(0,old-(.19+f.brake*5.7)*dt);
      f.travel+=(old+f.rolling)*dt/2;
      f.remaining=length-f.travel;
      if(f.remaining<=0){f.lose('没刹住，冲出了跑道');return;}
      if(!f.rolling){
        f.stopAt=f.age;f.cancel();A.seat();G.hud.buzz([25,42,19]);
        G.goal='飞机停稳了';
      }
    }else if(f.age-f.stopAt>1.45)f.set('parcel');
  };
}
export function grip(f){
  const side=f.h.left?.16:.84;
  const w=G.w,h=G.h,k=Math.min(w/750,h/300);
  return {x:w*side,y:h*.345,dy:Math.min(h*.345,k*116),k};
}
export function pull(f,e){
  const q=grip(f),raw=(e.clientY+f.offsetY-q.y)/q.dy;
  f.brake=raw>.91?1:clamp(raw);
  if(f.brake>=.9&&!f.locked){f.locked=true;A.clang(.65);G.hud.buzz(23);}
}
export function lever(g,f){
  if(!f.rolling)return;
  const {x,y,dy,k}=grip(f),a=f.brake*dy,r=13*k;
  const steel=(t,b,colors)=>{
    const p=g.createLinearGradient(0,t,0,b);
    colors.forEach((color,i)=>p.addColorStop(i/(colors.length-1),color));return p;
  };
  function rect(x,y,w,h,r,c){g.fillStyle=c;g.beginPath();g.roundRect(x,y,w,h,r);g.fill();}
  g.save();g.translate(x,y);
  rect(-2.43*r,-1.82*r,4.86*r,dy+3.64*r,.65*r,'#141c24dd');
  rect(-.86*r,-.93*r,1.72*r,dy+1.9*r,.68*r,'#788881');
  rect(-.65*r,-.75*r,1.30*r,dy+1.58*r,.52*r,'#101918');
  for(const s of [-1,1])for(let i=0;i<8;i++){
    const w=(i%7?.55:.9)*r;
    rect(1.11*r*s-(s<0?w:0),i*dy/7,w,.15*r,1,i/7>f.brake?'#9ba29b':'#f9cc72');
  }
  rect(-.26*r,0,.52*r,a+.1,.1*r,'#7affcb');
  if(a<dy-2*r){
    const z=dy-1.3*r+Math.sin(8*f.t)*.36*r;
    g.lineWidth=k*3;g.strokeStyle='#fff0a9';
    for(let i=0;i<2;i++){
      g.beginPath();g.moveTo(-.41*r,z+i*8);g.lineTo(0,z+i*8+.38*r);g.lineTo(.41*r,z+i*8);g.stroke();
    }
  }
  rect(-2.71*r,a-.78*r,5.42*r,1.72*r,.46*r,'#0b1213');
  rect(-2.67*r,a-.86*r,5.34*r,1.51*r,.42*r,steel(a-.84*r,a+.65*r,['#ffe7af','#ffb44e','#db572e','#92220e']));
  for(let j=-2;j<=2;j++)rect(j*.71*r-.138*r,a-.69*r,.23*r,1.2*r,.09*r,'#86190370');
  g.font='900 '+Math.round(15*k)+'px sans-serif';g.textAlign='center';g.textBaseline='middle';
  rect(-2.7*r,dy+1.55*r,5.4*r,1.98*r,.5*r,'#151d1fee');
  g.fillStyle=f.brake>.82?'#98ffb8':'#ffdb92';g.fillText(f.brake>.82?'刹车中':'往下拉',0,dy+2.57*r);
  g.restore();
}
