// 赛道与仪表共用真实距离。路线压成小图时只改变投影，两个车标分别取各自经过的米数。
import L from './layout.js';
import { LAP, CORNERS, PIT } from './sim.js';
export const MW = 126, MH = 78;
const a = [0, ...CORNERS.flatMap(c => [c.a, c.b]), LAP];
const b = [0, ...L.corners.flat(), 1];
const pts = L.map.map(([x,y])=>[x * 95 + 8, 4 + y * 46]);
const curve = [];
for (let i=0; i<pts.length; i++) {
  const at = j => pts[(i+j+pts.length)%pts.length];
  for (let j=0; j<12; j++) {
    const t=j/12;
    curve.push([0,1].map(k=>{
      const p=at(-1)[k], q=at(0)[k], r=at(1)[k], s=at(2)[k];
      return .5*(2*q+(r-p)*t+(2*p-5*q+4*r-s)*t*t+(3*q-p-3*r+s)*t*t*t);
    }));
  }
}
const n = curve.length;
export function trackPosition(distance) {
  const x = distance % LAP;
  let i=1;
  while(i<a.length-1 && x>a[i]) i++;
  const u=(b[i-1]+(b[i]-b[i-1])*(x-a[i-1])/(a[i]-a[i-1]))*n;
  const v=Math.floor(u), p=curve[v%n], q=curve[(v+1)%n];
  return [p[0]+(q[0]-p[0])*(u-v), p[1]+(q[1]-p[1])*(u-v)];
}
const white='#fff7df', red='#ff6746', mint='#77e3cf', amber='#ffcc74';
export function dashboard(g,G) {
  const s=G.sim;
  const text=(t,x,y,size,color=white,align='left')=>{
    g.font='bold '+size+'px "B612","PingFang SC",sans-serif';
    g.fillStyle=color; g.textAlign=align; g.fillText(t,x,y);
  };
  g.save();
  g.fillStyle='rgba(7,15,17,.86)';
  g.beginPath(); g.roundRect(0,0,MW,MH,5); g.fill();
  g.lineJoin='round'; g.lineCap='round';
  function line(from, to, width, color) {
    g.beginPath();
    for (let i=Math.floor(from*n);i<=to*n;i++) g.lineTo(...curve[i%n]);
    g.strokeStyle=color; g.lineWidth=width; g.stroke();
  }
  const oil = G.scan?.constructor.name==='Oil' || s.race.id===3 || s.oil < .7;
  const water = s.race.id===2 || s.coolant < .93;
  line(0,1,3,'#778989');
  L.corners.forEach(([lo,hi],i)=>{
    const c=CORNERS[i];
    const now=s.s>=c.a-115 && s.s<c.b;
    const alert=oil && c.left && s.oil<.54;
    line(lo,hi,now?6:4,alert?red:now?amber:oil&&c.left?'#b8884b':'#bdb89f');
  });
  const [x,y]=trackPosition(0);
  for (let i=0;i<4;i++) for(let j=0;j<2;j++) {
    g.fillStyle=(i+j)%2?'#090d0c':'#fff';
    g.fillRect(x+2*j-2,y-5+i*2,2,2);
  }
  if (s.race.pit && !s.serviced) {
    const [x,y]=trackPosition(PIT); text('P',x+6,y,11,amber);
  }
  function dot(pos,color,offset) {
    const [x,y]=trackPosition(pos);
    g.beginPath(); g.arc(x,y+offset,4.2,0,Math.PI*2);
    g.fillStyle=color; g.fill(); g.lineWidth=1.5; g.strokeStyle='#041013'; g.stroke();
  }
  // 同一位置的两点分道排列，不能为了看得见后车故意把它挪后。
  const close=Math.abs(s.d - Math.round(s.d/LAP)*LAP)<220;
  dot(s.other,red,close?-3.5:0);
  dot(s.distance,white,close?3.5:0);
  const ignition=s.race.id===1 && !water;
  const meter=oil?'油压':water?'液位':'水温', pct=oil?s.oil:water?s.coolant:s.T;
  const risk=oil?pct<.45:water?pct<.66:pct>.8;
  const col=risk?red:oil?amber:mint;
  if (ignition) {
    const firing=L.order[Math.floor(G.m.cyc*8)%8];
    for(let i=0;i<8;i++){
      const x=106+(i>>2)*9, y=6+(i%4)*10;
      g.fillStyle=G.deadset?.has(i)?red:firing===i?white:'#51a891';
      g.fillRect(x,y,7,8);
    }
  } else {
  g.fillStyle='#283536'; g.fillRect(110,7,9,39);
  g.fillStyle=col; g.fillRect(110,46-39*pct,9,39*pct);
  g.fillStyle='#132123'; for(let k=1;k<9;k++) g.fillRect(110,46-39*k/9,9,1);
  }
  g.fillStyle='#394443'; g.fillRect(5,52,116,1);
  if (s.stopped) {
    text('停站 '+s.pitTime.toFixed(1)+'s',6,69,12,amber);
    text(s.rivalWait?'对手 '+Math.ceil(s.rivalWait)+'s':'对手出站',120,69,10,red,'right');
  } else {
    text(Math.round(s.speed*3.6),6,71,17);
    text('km/h',40,70,10,'#a7b5ae');
    if (ignition) text((8-(G.deadset?.size||0))+' / 8 缸',120,70,11,G.deadset?.size?red:mint,'right');
    else text(meter+' '+Math.round(pct*100),120,70,11,col,'right');
  }
  g.restore();
}

export function objectiveFor(G) {
  const s=G.sim;
  const label=s.stopped ? G.service : G.pitChoice ? '可进站' :
    s.race.pit&&!s.serviced ? (s.callPit?'准备进站':'等进站') :
    s.remaining<600 ? '终点 '+Math.ceil(s.remaining)+'m' : '第 '+G.mile+' / '+s.race.laps+' 圈';
  return {objective:label, progress:s.progress, measure:s.d < -.5?'落后':s.d>.5?'领先':'并排'};
}
export function instruction(G) {
  const s=G.sim;
  if (G.grid>0) return '';
  if (s.stopped) return G.service==='点火'?'点左下「点火」出站':G.service==='启动'?'启动中':'';
  if (G.pitChoice) return '现在点进站，或下圈自动进站';
  if (s.race.pit && !s.serviced && !s.callPit && s.lap===1) return '下一弯后自动进站';
  if (s.oilTurn) return s.slow ? '稳住油压，出弯再加速' : '左弯将至，减速护住油压';
  if (s.remaining<215) return s.d<0 ? '冲刺，抢到他前面！' : '冲刺，守到终点！';
  if (s.T>.8 && !s.slow) return '水温高，点减速';
  if (s.slow && s.T<.46) return '温度下来了，点加速';
  if (s.oilRisk && G.doses && !s.still) return '机油少，往注油口推一针可补满';
  return '';
}
export function lights(g,G) {
  const s=G.sim;
  if (G.hud.calling || G.hud.les || G.paused || G.over) return;
  const grid=G.grid>0 || s.t<.63;
  g.save();
  if (grid) {
    g.translate(G.w*.5,G.h*.29);
    g.fillStyle='rgba(8,14,15,.90)'; g.beginPath();g.roundRect(-67,-18,134,36,7);g.fill();
    for(let i=0;i<3;i++) {
      const on=G.gridLight>i, color=G.grid===0?mint:red;
      const x=(i-1)*41;
      g.fillStyle=on?color:'#293032';g.shadowColor=color;g.shadowBlur=on?14:0;
      g.beginPath();g.arc(x,0,11,0,Math.PI*2);g.fill();
      if(on){g.shadowBlur=0;g.fillStyle='rgba(255,255,240,.65)';g.beginPath();g.arc(x-3,-4,3,0,Math.PI*2);g.fill();}
    }
  } else if (G.cue && s.t < G.cueUntil && !G.cur && !G.scan && !G.dark) {
    g.translate(G.w*.5,G.h*.23);
    g.globalAlpha=Math.min(1,(G.cueUntil-s.t)*3);
    g.fillStyle='rgba(0,11,17,.87)';g.beginPath();g.roundRect(-49,-14,98,28,3);g.fill();
    g.fillStyle=s.d>=0?amber:white;g.textAlign='center';g.font='bold 15px "PingFang SC",sans-serif';g.fillText(G.cue,0,5);
  }
  g.restore();
}
