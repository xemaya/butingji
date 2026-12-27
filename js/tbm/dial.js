// 本章多出来的画面字：小图上的金格和楼脚天平、地层图、刀盘转速、地面冒泥掉土。
// 都画在 hud 现成的画布上，不碰 ui.js。小图是接在 UI.mini 后面补画的。
import { clamp, mod, TAU } from '../kit.js';
import { G } from './game.js';
const W=118,H=60,BONE='#fff4d2',DARK='rgba(10,20,22,.88)';

const text=(g,s,x,y,size,c,align='center')=>{
  g.font=`800 ${size}px "Noto Sans SC","PingFang SC",sans-serif`;g.textAlign=align;g.textBaseline='middle';
  g.lineWidth=3.5;g.strokeStyle='rgba(6,12,14,.85)';g.strokeText(s,x,y);g.fillStyle=c;g.fillText(s,x,y);
};
// 自己画的字和图都登记位置，互相让开；试玩手也照这个查有没有压着
const word=(g,s,x,y,size,c)=>{const l=s.replace(/ /g,'').length*size/2+3;G.marks.words.push([x-l,y-size*.62,x+l,y+size*.62,s]);text(g,s,x,y,size,c);};
const hit=(a,b)=>a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
const bar=(g,x,y,x2,y2,w,c)=>{g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.lineWidth=w;g.strokeStyle=c;g.stroke();};

// 楼脚那场没有土压：画一根横梁、两只脚，重块压在哪侧就在哪侧
function scale(g){
  const s=G.sim,T=s.test,w=T?clamp(T.pos,-1.1,1.1):s.w;
  g.save();g.beginPath();g.roundRect(0,0,W,H,10);g.fillStyle='rgba(7,20,23,.92)';g.fill();g.lineCap='round';
  if(T)bar(g,59-17,23,59+17,23,13,'#1d8f6c');
  const x=59+w*34,dy=w*3;
  bar(g,18,26-dy,100,26+dy,5,'#c2b48f');
  for(const k of [-1,1]){
    const v=s.str[k>0?1:0],on=!T&&k*w>.6,px=59+k*34,top=30+k*dy;
    bar(g,px,top+2,px,40,9,v>.72?'#ff4b2c':on?'#ffb03c':'#35c9a5');
    text(g,k<0?'左':'右',px+k*17,37,13,on?'#ffcf66':'#8fe6cb');
  }
  g.fillStyle=T&&Math.abs(T.pos)<.5?'#7dffc4':'#fff4d2';
  g.beginPath();g.roundRect(x-10,7+(w>0?dy:-dy)*w*.4,20,14,3);g.fill();
  if(T){bar(g,28,51,90,51,6,'#294247');bar(g,28,51,28+62*clamp(T.held/T.need),51,6,'#7dffc4');}
  else text(g,w<-.6?'压在左边':w>.6?'压在右边':'正在移',59,51,13,'#e9e2c8');
  g.restore();
}
function extra(g){
  const s=G.sim,at=v=>25+68*v;
  if(s.aim){
    // 金格：门栓要的那一段。指针进去的一刻才拉得动
    const [a,b]=s.aim,hot=s.open;
    g.save();g.lineCap='butt';
    bar(g,at(a),18,at(b),18,14,hot?'#fff0a0':'#f2b632');
    g.lineCap='round';const x=at(s.pressure);bar(g,x,8,x,28,5,'#071613');bar(g,x,8,x,28,3,'#fffce0');g.restore();
  }
  if(s.lie&&s.noticed){
    g.save();g.fillStyle='rgba(60,10,4,.66)';g.fillRect(4,4,W-8,27);
    text(g,'表不准',59,18,15,'#ff8d6c');g.restore();
  }
}
export function dress(UI){
  const mini=UI.mini;
  UI.mini=function(g){if(G.sim.legs)return scale(g);mini.call(this,g);extra(g);};
}
// 左下角两个字：楼脚那场管重量往哪边移
export function words(hud,ep){
  if(!hud?.P)return;
  hud.P.flip=ep===2?['移右','移左']:['推进','排土'];hud.palText();
}

// 屏幕边上的落土和溅泥。推近修理时看不见地面，靠它还能分出高低
function spill(g,k,t,w,h){
  const n=Math.abs(k),low=k<0;if(n<.12)return;
  g.save();
  for(let i=0;i<26;i++){
    const side=i%3,q=mod(i*.618,1),x=side?w*(.66+.31*q):w*(.19+.13*q);
    const u=mod(t*(low?.95:.75)+i*.377,1),r=(2.6+3.6*mod(i*.27,1))*(.6+.6*n);
    if(i/26>n*1.15)continue;
    const y=low?u*u*h*.86-6:h*(1.02-u*(1-u)*4*(.22+.30*q)*(.6+.5*n));
    const cx=low?x+4*Math.sin(i):x+(u-.5)*34*(i%2?1:-1);
    g.globalAlpha=low?.95*(1-u*.5):.95;
    g.fillStyle=low?['#c79a62','#a37a4c','#e0b980'][i%3]:['#6d4a2a','#8a6038','#543820'][i%3];
    g.beginPath();
    if(low){g.moveTo(cx-r,y);g.lineTo(cx-r*.2,y-r);g.lineTo(cx+r,y-r*.3);g.lineTo(cx+r*.5,y+r*.9);g.closePath();}
    else g.ellipse(cx,y,r*1.15,r*1.6,.3*(i%3),0,TAU);
    g.fill();g.strokeStyle='rgba(12,10,8,.6)';g.lineWidth=1;g.stroke();
  }
  g.restore();
  if(!G.hard&&n>.45){
    const M=G.marks.chart,L=G.hud.left,y=low?L?h*.40:Math.max(h*.36,M?M[3]+13:0):h*(L?.6:.7); // 左手修时喊话在右边，字让到左边
    word(g,low?'▼ 头顶掉土':'▲ 脚下冒泥',w*(L?.32:.865),y,15,low?'#ffd79a':'#ffab74');
  }
}
// 渡鸦给的图：纸上写的一行，刀盘咬出来的盖一个红章
function chart(g,w,t){
  const M=G.map,c=37,x=w-M.cells.length*c-14,y=78;G.marks.chart=[x-6,y-4,x+M.cells.length*c+6,y+54];
  g.save();g.beginPath();g.roundRect(x-6,y-4,M.cells.length*c+12,58,7);g.fillStyle='rgba(222,211,176,.93)';g.fill();
  g.font='800 11px "PingFang SC",sans-serif';g.textAlign='left';g.textBaseline='middle';g.fillStyle='#4a4231';g.fillText('渡鸦给的地层图',x,y+6);
  M.cells.forEach((q,i)=>{
    const l=x+i*c,wrong=q.real&&q.real!==q.paper;
    g.fillStyle=q.paper==='空'?'#e9e3cf':'#a98f63';g.fillRect(l+1,y+15,c-3,33);
    if(q.paper==='空'){g.setLineDash([3,3]);g.strokeStyle='#6b614a';g.lineWidth=1.5;g.strokeRect(l+4,y+18,c-9,27);g.setLineDash([]);}
    g.textAlign='center';g.fillStyle=wrong?'rgba(50,40,26,.45)':'#2c2416';g.font='900 17px "PingFang SC",sans-serif';g.fillText(q.paper,l+c/2-(q.real?9:0),y+32);
    if(q.real){
      const k=clamp((t-q.t)*4);g.save();g.translate(l+c/2+10,y+32);g.rotate(-.14);g.scale(2-k,2-k);
      g.strokeStyle='#c62a12';g.lineWidth=2;g.strokeRect(-9,-10,18,20);g.fillStyle='#c62a12';g.font='900 15px "PingFang SC",sans-serif';g.fillText(q.real,0,1);g.restore();
    }
    if(i===M.at&&!q.real){g.strokeStyle='#e0461c';g.lineWidth=2.5;g.strokeRect(l+1,y+15,c-3,33);}
  });
  g.restore();
}
// 刀盘边上的转速弧：空转时越转越快、发蓝，咬硬岩时又慢又红
function spin(g,w,h){
  // 假表那段不写字，只让空转的弧自己转起来
  const s=G.sim,q=G.scr(G.body.hub),v=s.rpm,loose=s.lie&&G.body.sign<-.3,mad=loose||s.light>0&&!s.park,dull=s.light<0&&!s.park;
  const r=clamp(q.k*1.15,20,54),a=mod(G.turn*TAU/6*2.2,TAU),c=mad?'#7fd8ff':dull?'#ff6b3c':'#e9e2c8';
  g.save();g.lineCap='round';g.globalAlpha=mad||dull?1:.4;
  for(let i=0;i<(mad?4:2);i++){const b=a+i*TAU/(mad?4:2);g.beginPath();g.arc(q.x,q.y,r,b,b+.35+.5*clamp(v-.5));g.lineWidth=mad?5:3.5;g.strokeStyle=c;g.stroke();}
  g.restore();
  if(loose||!mad&&!dull)return;
  // 字放在弧的上、左、下三处里不压地层图和工具栏的那一处
  const M=G.marks.chart,at=[[q.x-r*.5,q.y-r-12],[q.x-r-44,q.y],[q.x-r*.5,q.y+r+13]];
  const [x,y]=at.find(([x,y])=>y>76&&y<h-92&&!(M&&hit([x-40,y-12,x+40,y+12],M)))||at[1];
  word(g,mad?'刀盘空转':'刀盘发沉',x,y,16,c);
}
function legs(g){
  const s=G.sim,T=s.test;
  for(const j of G.body.props.jacks){
    const on=T?T.pos*j.side>.25:s.side===j.side,free=!T&&!s.bearing(j.side),v=G.body.tag.set(j.at[0],3.05,2.1),q=G.scr(v);
    if(on){
      const y=q.y+3*Math.sin(G.now*7);
      for(let i=0;i<2;i++){g.beginPath();g.moveTo(q.x-13,y-12+i*9);g.lineTo(q.x,y-3+i*9);g.lineTo(q.x+13,y-12+i*9);g.lineJoin='round';g.lineCap='round';g.lineWidth=8;g.strokeStyle='#2a0d06';g.stroke();g.lineWidth=4.5;g.strokeStyle='#ff5a34';g.stroke();}
    }else if(free)text(g,'卸了载',q.x,q.y+4,14,'#8ff0c8');
  }
}
export function overlay(pen){
  if(G.state!=='play'||G.hud.les||G.hud.calling)return;
  const g=pen.g,{W:w,H:h}=G.hud,s=G.sim,wide=!G.cur&&!G.scanning&&G.near<.3;
  G.marks.words.length=0;G.marks.chart=null;
  g.save();
  if(G.map&&wide&&!G.hud.giving)chart(g,w,G.now);
  spill(g,G.body.sign,G.now,w,h);
  if(s.legs){if(wide)legs(g);}
  else if(wide&&!s.jam&&!s.hush&&(G.ep===1||s.light||s.lie))spin(g,w,h);
  g.restore();
  // 楼脚那场右边吃力也要亮提示，头像自己的红圈只管左边那一档
  if(s.legs)G.hud.e.pal.classList.toggle('ask',!G.hard&&!G.hud.one&&!s.test&&s.call>s.edge);
}
