// 本章多出来的画面字：右上小图的底和裂纹、刀盘转速、地面冒泥掉土。都画在 hud 现成的画布上。
import { clamp, mod, TAU } from '../kit.js';
import { G } from './game.js';
export const W=118,H=60;

const text=(g,s,x,y,size,c,align='center')=>{
  g.font=`800 ${size}px "Noto Sans SC","PingFang SC",sans-serif`;g.textAlign=align;g.textBaseline='middle';
  g.lineWidth=3.5;g.strokeStyle='rgba(6,12,14,.85)';g.strokeText(s,x,y);g.fillStyle=c;g.fillText(s,x,y);
};
// 自己画的字和图都登记位置，互相让开；试玩手也照这个查有没有压着
const word=(g,s,x,y,size,c)=>{const l=s.replace(/ /g,'').length*size/2+3;G.marks.words.push([x-l,y-size*.62,x+l,y+size*.62,s]);text(g,s,x,y,size,c);};
const hit=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
const bar=(g,x,y,x2,y2,w,c)=>{g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.lineWidth=w;g.strokeStyle=c;g.stroke();};

const DARK_CRACK=[[[20,0],[25,7],[21,12],[29,20],[26,27]],[[96,60],[91,51],[96,46],[87,38],[90,32]],[[118,16],[108,20],[103,15],[93,23],[85,21]]];
// 小图里的字。描边传透明就不描
export const tag=(g,s,x,y,size,c,edge='rgba(6,12,14,.85)')=>{
  g.font=`800 ${size}px "Noto Sans SC","PingFang SC",sans-serif`;g.textAlign='center';g.textBaseline='middle';
  if(edge!=='#fff0'){g.lineWidth=3;g.lineJoin='round';g.strokeStyle=edge;g.strokeText(s,x,y);}
  g.fillStyle=c;g.fillText(s,x,y);
};
// 一条剖面跟着机头走。前面看得见六环，后面留两环，水从左边漫过来
export function strip(g,s,{behind=2.1,span=8.3}={}){
  const from=s.pos-behind,X=r=>(r-from)/span*W;
  X.from=from;X.to=from+span;
  X.head=(top,bottom)=>{
    const x=X(s.pos),w=X(s.water);
    if(w>1){
      g.save();g.globalAlpha=.78;g.fillStyle='#2f8fe0';g.beginPath();g.moveTo(0,top+4);
      const e=Math.min(w,W);for(let i=0;i<=8;i++)g.lineTo(e-5+3*Math.sin(G.now*4+i),top+4+(bottom-top-4)*i/8);
      g.lineTo(0,bottom);g.fill();g.restore();
    }
    g.fillStyle='#071613';g.fillRect(x-3.5,top-2,7,bottom-top+4);g.fillStyle='#ffc93f';g.fillRect(x-2,top-1,4,bottom-top+2);
    if(!s.halted&&!s.jam){const u=mod(G.now*1.6,1)*4;g.beginPath();g.moveTo(x+4+u,(top+bottom)/2-5);g.lineTo(x+10+u,(top+bottom)/2);g.lineTo(x+4+u,(top+bottom)/2+5);g.fill();}
  };
  return X;
}
// 小图的底和裂纹。三道裂纹画在边框上，眼前快裂的那一道慢慢长出来
export function plate(g,law){
  const s=G.sim;
  g.save();g.beginPath();g.roundRect(0,0,W,H,8);g.fillStyle='rgba(7,20,23,.94)';g.fill();g.clip();
  law.mini(g);
  g.lineJoin=g.lineCap='round';
  for(let i=0;i<3;i++){
    const k=i<s.cracks?1:i===s.cracks?clamp(s.strain):0;if(k<.06)continue;
    const P=DARK_CRACK[i],n=1+k*(P.length-1);
    g.beginPath();g.moveTo(...P[0]);
    for(let j=1;j<P.length&&j<n+1;j++){const u=Math.min(1,n-j);if(u<=0)break;g.lineTo(P[j-1][0]+(P[j][0]-P[j-1][0])*u,P[j-1][1]+(P[j][1]-P[j-1][1])*u);}
    g.lineWidth=6;g.strokeStyle='#240703';g.stroke();g.lineWidth=2.6;g.strokeStyle=k<1?'#ffb04a':'#ff5030';g.stroke();
  }
  g.restore();
  const hot=s.cracks>=2||s.strain>.45,p=hot?.6+.4*Math.sin(G.now*8):1;
  g.beginPath();g.roundRect(1,1,W-2,H-2,8);g.lineWidth=2;g.strokeStyle=s.cracks>=2?`rgba(255,80,48,${p})`:s.strain>.12?`rgba(255,176,74,${p})`:'rgba(168,190,180,.5)';g.stroke();
}

// 屏幕边上的落土和溅泥。推近修理时看不见地面，靠它还能分出高低
function spill(g,k,t,w,h){
  const n=Math.abs(k),low=k<0;if(n<.12)return;
  g.save();
  for(let i=0;i<26;i++){
    const side=i%3,q=mod(i*.618,1),x=side?w*(.66+.31*q):w*(.19+.13*q);
    const u=mod(t*(low?.95:.75)+i*.377,1),r=(2.6+3.6*mod(i*.27,1))*(.6+.6*n);
    if(i/26>n*1.15)continue;
    const y=low?u*u*h*.86-6:h*(1.02-u*(1-u)*4*(.32+.32*q)*(.6+.5*n));
    const cx=low?x+4*Math.sin(i):x+(u-.5)*34*(i%2?1:-1);
    // 水汽夹着泥浆甩出成细长水滴；掉土时是带断层面的碎石。
    g.save();g.globalAlpha=(low?.88:.95)*(1-(low?.62:.35)*u);
    g.translate(cx,y);g.rotate(low?i*.48+u*4.6:(i%2?1:-1)*.35*(1-u*2));
    const size=r*.70;
    if(low){
      g.fillStyle=['#85664f','#8c735c','#b09776'][i%3];
      g.beginPath();g.moveTo(-size,0);g.lineTo(-.36*size,-size);g.lineTo(size,-size*.43);g.lineTo(size*.52,size);g.lineTo(-.52*size,.52*size);g.closePath();g.fill();
      g.beginPath();g.moveTo(-size,0);g.lineTo(-.36*size,-size);g.lineTo(size,-.43*size);g.lineTo(size*.1,-.14*size);g.fillStyle='#ddc296b0';g.fill();
    }else{
      const v=1+Math.abs(2*u-1)*1.5,a=size*.76;
      const water=g.createRadialGradient(-a*.32,-a*.26,0,0,0,a*1.21);
      water.addColorStop(0,'#efd7b0');water.addColorStop(.4,'#b88350');water.addColorStop(1,'#5a3a20');
      g.scale(1,v);g.fillStyle=water;g.beginPath();g.ellipse(0,0,a,a*1.23,0,0,TAU);g.fill();
      g.fillStyle='#dcbe927e';g.fillRect(-a*.15,-2.72*a,.93,a);
    }
    g.restore();
  }
  g.restore();
  if(!G.hard&&n>.45){
    // 托盘推到约 78% 处；提示移到左侧，宁可换行也不能盖住辨别假表的唯一证据。
    const M=null,H=G.hud,left=H.left||H.giving||H.pt&&!H.got;
    const preferred=left?w*.29:w*.865;
    const y=low?left?h*.38:Math.max(h*.36,M?M[3]+13:0):h*(left?.57:.66);
    const blocks=[M,...G.marks.words].filter(Boolean);
    const loc=[[preferred,y],[w*.28,h*.49],[w*.59,h*.33],[w*.25,h*.62]];
    const [xx,yy]=loc.find(([x,y])=>!blocks.some(b=>hit([x-52,y-13,x+52,y+13],b)))||loc[0];
    word(g,low?'▼ 头顶掉土':'▲ 脚下冒泥',xx,yy,15,low?'#ffd79a':'#ffab74');
  }
}
// 刀盘边上的转速弧：空转时越转越快、发蓝，咬硬岩时又慢又红
function spin(g,w,h){
  const s=G.sim,q=G.scr(G.body.hub),v=s.rpm,off=s.halted||s.jam,mad=s.light>0&&!off,dull=s.light<0&&!off;
  const r=clamp(q.k*1.15,20,54),a=mod(G.turn*TAU/6*2.2,TAU),c=mad?'#7fd8ff':dull?'#ff6b3c':'#e9e2c8';
  if(off&&!s.jam)return;
  g.save();g.lineCap='round';g.globalAlpha=mad||dull?1:.4;
  for(let i=0;i<(mad?4:2);i++){const b=a+i*TAU/(mad?4:2);g.beginPath();g.arc(q.x,q.y,r,b,b+.35+.5*clamp(v-.5));g.lineWidth=mad?5:3.5;g.strokeStyle=c;g.stroke();}
  g.restore();
  if(!mad&&!dull)return;
  // 提示随刀盘走，给故障圈、举件和工具栏让路。
  const marks=G.openMarks||[];
  const at=[[q.x-r*.5,q.y-r-12],[q.x-r-64,q.y],[q.x-r*.5,q.y+r+13],[q.x+r+62,q.y],
    [q.x-r-67,q.y-42],[q.x-r-67,q.y+42],[w*.4,h*.42],[w*.44,h*.56]];
  const point=at.find(([x,y])=>x>=65&&x<=w-65&&y>76&&y<h-89&&
    marks.every(m=>Math.abs(x-m.x)>m.r+59||Math.abs(y-m.y)>m.r+15));
  if(!point)return;
  const [x,y]=point;
  word(g,mad?"空转，不出土":"发沉，滚石头",clamp(x,66,w-66),y,16,c);
}
export function overlay(pen){
  if(G.state!=='play'||G.hud.calling)return;
  const g=pen.g,{W:w,H:h}=G.hud,wide=!G.cur&&!G.scanning&&G.near<.3;
  G.marks.words.length=0;
  g.save();
  if(G.ep===4)spill(g,G.body.sign,G.now,w,h);
  if(wide&&G.ep===1)spin(g,w,h);
  G.law.over(g,w,h,wide);
  g.restore();
}
