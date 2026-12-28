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
  const oil = G.scan?.constructor.name==='Oil' || s.race.id===3 || s.oil < .7 && s.race.id!==2;
  const water = s.race.id===2 || s.coolant < .93;
  line(0,1,3,'#778989');
  L.corners.forEach(([lo,hi],i)=>{
    const c=CORNERS[i];
    const now=s.s>=c.a-115 && s.s<c.b;
    const alert=oil && c.left && s.oil<.54;
    line(lo,hi,now?6:4,alert?red:now?amber:c===s.wetAt?'#65d2ef':oil&&c.left?'#b8884b':'#bdb89f');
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
  if (s.sprint) {
    const [x,y]=trackPosition(s.other);g.strokeStyle='#ff673c';g.lineWidth=1.2;
    g.beginPath();g.arc(x,y-(close?3.5:0),6.5+1.5*Math.cos(s.t*7),0,Math.PI*2);g.stroke();
  }
  dot(s.other,red,close?-3.5:0);
  dot(s.distance,white,close?3.5:0);
  const arc = s.arc>.16;
  const tight = s.loaded && s.strain>.48 && !G.damage?.once.has('strain');
  const pressure=G.cur?.constructor.name==='Core' && !G.cur.st && [2,5].includes(s.race.id);
  const seal=G.damage?.seal>0 && !G.damage.once.has('burst');
  const hot = s.coolingLoad > .60 && !s.stopped;
  const danger=!!G.cur && !s.stopped && (s.T>.79||s.cut>0);
  const purge=s.venting&&!s.cut, wet=s.wetTurn || s.slip>.2;
  const unusual=arc||tight||pressure||seal||hot||danger||purge||wet;
  if (s.t-G.cleanExit<1.05 && !s.stopped) {
    const [cx,cy]=trackPosition(s.distance);
    g.strokeStyle=mint;g.lineWidth=1.8;g.beginPath();g.arc(cx,cy,7+(s.t-G.cleanExit)*3,0,Math.PI*2);g.stroke();
  }
  const ignition=s.race.id===1 && !water && !unusual;
  // 只显示当前最有用的一种状态。警戒线有含义，水压不再伪装成测量出来的百分比。
  const pct=danger?Math.min(1,s.T):hot?Math.min(1,s.coolingLoad):pressure?(s.waterJet?1:.24):
    purge?s.trappedAir:wet?s.slip:seal?Math.min(1,G.damage.seal/4.2):arc?s.arc:tight?s.strain:oil?s.oil:water?s.coolant:s.T;
  const meter=danger?'水温高':hot?'过热':pressure?(s.waterJet?'正在喷':'可以焊'):
    purge?(s.slow?'排气中':'泵进气'):wet?(s.slip>.15?'打滑了':'路面湿'):seal?'要爆管':
    arc?'烧邻缸':tight?'带绷紧':oil?(pct<.55?'油压低':'油压稳'):water?(pct<.72?'水不足':'水量足'):'水温';
  const risk=unusual?pct>.63:oil?pct<.45:water?pct<.72:pct>.8;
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
  if(G.grid>0){
    text('时速',5,70,11,white);
    text('白  我',40,70,11,white);
    text('红  17 号',119,70,11,red,'right');
  } else if (s.stopped) {
    text('牵引 '+Math.round(s.speed*3.6),6,69,12,amber);
    text('渡鸦 '+Math.round(s.rivalSpeed*3.6),120,69,11,red,'right');
  } else {
    // 与赛道上的白车、红车同色，减速时可以直接比较还快多少。
    text('我',4,70,10,white);
    text(Math.round(s.speed*3.6),39,71,13,white,'right');
    g.fillStyle='#9f372b';g.beginPath();g.roundRect(42,58,15,14,2);g.fill();
    text('17',49.5,69,10,'#fff0cc','center');
    text(Math.round(s.rivalSpeed*3.6),79,71,13,red,'right');
    if (ignition) text((8-(G.deadset?.size||0))+'/8 缸',122,70,11,G.deadset?.size?red:mint,'right');
    else if(danger){
      g.fillStyle='#9c2719';g.fillRect(81,54,43,21);
      text(s.cut>0?'断油':s.slow?'降温中':'水温高',121,70,12,white,'right');
    }else text(meter,121,70,12,col,'right');
  }
  g.restore();
}

export function objectiveFor(G) {
  const s=G.sim;
  const label=s.stopped ? G.service : G.pitChoice ? '可进站' :
    s.race.pit&&!s.serviced ? (s.callPit?'靠近维修车':s.lap===0?'首圈可进站':'本圈进站') :
    s.starved ? '缺水限速' : s.venting ? (s.slow?'水泵排气中':'水泵进气') : s.wetTurn ? '弯道积水' :
    s.remaining<600 ? '终点 '+Math.ceil(s.remaining)+'m' : '第 '+G.mile+' / '+s.race.laps+' 圈';
  const rateLabel=Math.round(s.speed*3.6)===Math.round(s.rivalSpeed*3.6)?'同速':s.vs>0?(s.d<-.5?'追近':'拉开'):(s.d>.5?'被追近':'被甩开');
  return {objective:label, progress:s.progress, measure:s.d < -.5?'落后':s.d>.5?'领先':'并排',rateLabel};
}
export function instruction(G) {
  const s=G.sim;
  if (G.grid>0) return '';
  if (s.stopped) return G.service==='点火'?'点左下「点火」脱钩':G.service==='启动'?'启动中':'';
  if(G.cur?.aid)return s.race.id===3?'推针补油，车速不变':'应急针能防过热，不会加速';
  if(G.e.stuck)return '油门卡住了，先把弹簧装回去';
  if(s.cut>0)return '水温太高，发动机断油了';
  if(s.starved)return '水太少，车跑不快！拿气压枪补水';
  if(s.venting)return s.slow?'水泵在排气，等气排完再提速':'点减速，把水泵里的气排掉';
  if(s.wetTurn)return s.slow?'等轮胎抓稳，出弯再加速':s.slip>.2?'轮胎打滑！快点减速':'前面有积水，点减速';
  if(G.cur?.pressureWeld)return G.cur.surge?'减速让水停喷，再沿缝焊':'水停了，先焊完再加速';
  if(s.t-s.bledAt<1.45)return s.bled===2?'气排光了，能挂六挡了！':'气排完了，水又流起来了！';
  if(G.scan)return '';
  if (G.pitChoice) return '现在修会丢距离，晚一圈要带伤跑';
  if (s.race.pit && !s.serviced && !s.callPit && s.lap===1) return '下一弯后自动进站';
  if(s.T>.835 && !s.slow && !G.e.stuck)return '水温过高！减速防断油';
  if (s.coolingLoad > .74) {
    const act = s.hotPart === '排气管' ? '拧紧排气管' : s.hotPart === '皮带' ? '换皮带' : '清理风扇';
    return (s.coolingLoad >= 1 ? '动力受限，' : '积热过高，') + act;
  }
  if(s.arc>.5 && !s.slow)return '电弧快串过去了，先减速';
  if(s.loaded && s.strain>.76 && !G.damage.once.has('strain'))return '皮带在抖，点减速卸力';
  if (s.oilTurn) return s.slow ? '稳住油压，出弯再加速' : '左弯将至，减速护住油压';
  if (s.remaining<180 && s.T<.76) return s.slow?'最后的直道，点加速！':s.d<0?'前面就是终点，追上他！':'冲线！';
  if(s.still>0)return '';
  if(s.t-G.cleanExit<.95)return '出弯正好！';
  if(s.slow && s.bendVisible)return s.exitSoon?'快到弯尾了':'守住弯道，出弯再加速';
  if(!s.bendVisible && s.t-G.outOfBend<2.5 && s.slow && s.T<.66)return '直道到了，点加速';
  if(!s.exitSoon && s.next<.8 && s.T>.56 && !s.slow)return '弯道亮黄，点减速';
  if (s.T>.8 && !s.slow) return '水温高，点减速';
  if (s.slow && !s.bendVisible && s.next>1.2 && s.T<.66) return '直道到了，点加速';
  if (s.oilRisk && G.doses && !s.still) return '油不够了。用气压枪点橙色加号';
  return '';
}
export function lights(g,G) {
  const s=G.sim;
  if (G.hud.calling || G.hud.les || G.paused || G.over) return;
  if(G.view==='all' && !G.cur && s.arc>.12){
    const live=G.open_().find(f=>f.cyl && !f.st);
    if (live) {
      const target=G.scr(live.a());
      g.save(); g.beginPath();
      g.arc(target.x,target.y,28,-Math.PI/2,(2*s.arc-.5)*Math.PI);
      g.strokeStyle=s.arc>.65?'#ff5c31':'#ffd362'; g.lineWidth=4;g.stroke();g.restore();
    }
  }
  const grid=G.grid>0 || s.t<.63;
  if(!grid && !s.stopped && !G.cur && !G.scan && !G.dark && !G.open_().length) {
    // 赛道旁的水幕随轮速掠过，留下整个缸体可操作。泵进气时，气泡和水流显示真实剩余量。
    if(s.wetTurn && !G.hud.log.reduced){
      g.save();
      g.strokeStyle='rgba(176,225,253,.45)';g.lineWidth=1.6;
      const edge=G.w*.26, y=G.h*.68;
      g.beginPath();
      for(let i=0;i<22;i++){
        const t=(s.t*(1.7+i%3*.24)+i*.2983)%1;
        const x=edge*(.4+1.34*t),h=G.h*(.04+.15*Math.sin(t*3+i*.034)+.11*s.slip);
        const sign=i%2?1:-1;
        const X=G.w/2+sign*x,Y=y-h+Math.cos(i*13)*G.h*.066;
        g.moveTo(X,Y);g.lineTo(X+sign*(9+14*t),Y+3);
      }
      g.stroke();g.restore();
    }
    if(s.venting && !G.cur && !G.hud.pops.length){
      const y=Math.max(G.h*.26,G.hud.box.solid[1].b+24);
      g.save();g.translate(G.w*.5,y);
      g.fillStyle='#071619e8';g.beginPath();g.roundRect(-77,-15,154,30,6);g.fill();
      g.fillStyle='#42736c';g.fillRect(-68,-6,136,12);
      g.fillStyle=mint;g.fillRect(-68,-6,136*(1-s.trappedAir),12);
      g.beginPath();g.rect(68-136*s.trappedAir,-6,136*s.trappedAir,12);g.clip();
      g.fillStyle='rgba(255,241,195,.88)';
      for(let j=0;j<16;j++){
        const x=1-((G.hud.log.reduced?0:s.t*.38)+.117*j)%1;
        g.beginPath();g.arc(136*x-68,Math.sin(x*22+j)*3,1.7+j%3*.49,0,2*Math.PI);g.fill();
      }
      g.restore();
    }
  }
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
  } else if (!s.venting && G.cue && s.t < G.cueUntil && !G.cur && !G.scan && !G.dark && !G.hud.pops.length) {
    g.translate(G.w*.5,Math.max(G.h*.23,G.hud.box.solid[1].b+22));
    g.globalAlpha=Math.min(1,(G.cueUntil-s.t)*3);
    const major=G.cue==='反超'||G.cue==='限速解除';
    const ink=major?mint:s.d>=0?amber:white;
    const w=major?64:52;
    g.fillStyle='rgba(0,11,17,.92)';g.beginPath();g.roundRect(-w,-16,w*2,32,4);g.fill();
    g.fillStyle=ink;
    if(major){g.fillRect(-w,-16,4,32);g.fillRect(w-4,-16,4,32);}
    g.textAlign='center';g.font='900 '+(major?21:16)+'px "PingFang SC",sans-serif';g.fillText(G.cue,0,major?7:6,w*2-10);
  }
  g.restore();
}
