// 赛道与仪表共用真实距离。路线压成小图时只改变投影，两个车标分别取各自经过的米数。
import L from './layout.js';
import { LAP, CORNERS, PIT, SHORT, SHORT_CORNERS , RESERVE, COOL } from './sim.js';
import { GRAVEL } from './incidents.js';
export const MW = 126, MH = 78;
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
// 短道是一个横着的 8 字：一头左弯，一头右弯
const eight=Array.from({length:n},(_,i)=>{const t=(i/n-.06)*Math.PI*2;return [52+43*Math.sin(t),25-19*Math.sin(2*t)];});
const chart=(lap,corners,marks,line)=>({lap,corners,marks,line,a:[0,...corners.flatMap(c=>[c.a,c.b]),lap],b:[0,...marks.flat(),1]});
const LONG=chart(LAP,CORNERS,L.corners,curve), SMALL=chart(SHORT,SHORT_CORNERS,[[.19,.43],[.69,.93]],eight);
const chartOf=s=>s?.race.id===4?SMALL:LONG;
export function trackPosition(distance, m=LONG) {
  if(typeof m==="number")m=m===4?SMALL:LONG;
  const x = distance % m.lap, {a,b,line}=m;
  let i=1;
  while(i<a.length-1 && x>a[i]) i++;
  const u=(b[i-1]+(b[i]-b[i-1])*(x-a[i-1])/(a[i]-a[i-1]))*n;
  const v=Math.floor(u), p=line[v%n], q=line[(v+1)%n];
  return [p[0]+(q[0]-p[0])*(u-v), p[1]+(q[1]-p[1])*(u-v)];
}
const white='#fff7df', red='#ff6746', mint='#77e3cf', amber='#ffcc74';
export function dashboard(g,G) {
  const s=G.sim, m=chartOf(s);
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
    for (let i=Math.floor(from*n);i<=to*n;i++) g.lineTo(...m.line[i%n]);
    g.strokeStyle=color; g.lineWidth=width; g.stroke();
  }
  const oil = G.scan?.constructor.name==='Oil' || s.race.id===2 || s.oil < .7;
  const water = s.coolant < .93;
  line(0,1,3,'#778989');
  m.marks.forEach(([lo,hi],i)=>{
    const c=m.corners[i];
    const phase=s.phase, now=c===s.corner && phase==='corner', soon=c===s.corner && phase==='approach';
    const alert=oil && c.left && s.oil<.54;
    line(lo,hi,now||soon?6:4,alert?red:now?amber:soon?white:oil&&c.left?'#b8884b':'#bdb89f');
  });
  const [x,y]=trackPosition(0,m);
  for (let i=0;i<4;i++) for(let j=0;j<2;j++) {
    g.fillStyle=(i+j)%2?'#090d0c':'#fff';
    g.fillRect(x+2*j-2,y-5+i*2,2,2);
  }
  // 接驳区画在小图上，送链条的车沿着路边赶过来
  if (s.race.pit && !(s.valve&&s.chain) && s.lap<2) {
    const on=s.zone || s.hook;
    for(let d=1700;d<=2600;d+=60){const [x,y]=trackPosition(d,m);g.fillStyle=on?(Math.floor(s.t*4)%2?'#fff0b8':amber):'#a87a35';g.fillRect(x-1.5,y-1.5,3,3);}
    const [x,y]=trackPosition(PIT,m); text('修',x-13,y+4,11,amber);
    if(!s.chain){const k=s.delivery,[cx,cy]=trackPosition(PIT-1500*(1-k),m);g.fillStyle='#111';g.fillRect(cx-5,cy+4,10,7);g.fillStyle=amber;g.fillRect(cx-4,cy+5,8,5);}
  }
  function dot(pos,color,offset) {
    const [x,y]=trackPosition(pos,m);
    g.beginPath(); g.arc(x,y+offset,4.2,0,Math.PI*2);
    g.fillStyle=color; g.fill(); g.lineWidth=1.5; g.strokeStyle='#041013'; g.stroke();
  }
  // 同一位置的两点分道排列，不能为了看得见后车故意把它挪后。
  const close=Math.abs(s.d - Math.round(s.d/m.lap)*m.lap)<220;
  if (s.sprint) {
    const [x,y]=trackPosition(s.other,m);g.strokeStyle='#ff673c';g.lineWidth=1.2;
    g.beginPath();g.arc(x,y-(close?3.5:0),6.5+1.5*Math.cos(s.t*7),0,Math.PI*2);g.stroke();
  }
  if (s.smoking) { // 冒烟：红点后面拖三团白烟
    for(let i=0;i<3;i++){const [x,y]=trackPosition(s.other-(24+i*26)-10*Math.sin(s.t*8),m);
      g.globalAlpha=.85-.22*i;g.fillStyle='#f3f1e6';g.beginPath();g.arc(x,y-(close?3.5:0),4+i*1.3,0,Math.PI*2);g.fill();}
    g.globalAlpha=1;
  }
  dot(s.other,red,close?-3.5:0);
  dot(s.distance,white,close?3.5:0);
  const arc = s.arc>.16;
  const tight = s.loaded && s.strain>.48 && !G.damage?.once.has('strain');
  const pressure=G.cur?.constructor.name==='Core' && !G.cur.st && [1,4].includes(s.race.id);
  const seal=G.damage?.seal>0 && !G.damage.once.has('burst');
  const hot = s.coolingLoad > .60 && !s.stopped;
  const danger=!!G.cur && !s.stopped && (s.T>.79||s.cut>0);
  const unusual=arc||tight||pressure||seal||hot||danger;
  if (s.t-G.cleanExit<1.05 && !s.stopped) {
    const [cx,cy]=trackPosition(s.distance,m);
    g.strokeStyle=mint;g.lineWidth=1.8;g.beginPath();g.arc(cx,cy,7+(s.t-G.cleanExit)*3,0,Math.PI*2);g.stroke();
  }
  const parts=s.race.pit && !s.stopped && !s.chain && s.lap<2 && !unusual, worn=s.race.id===2 && !s.stopped, ignition=s.race.id===1 && !water && !unusual;
  // 只显示当前最有用的一种状态。警戒线有含义，水压不再伪装成测量出来的百分比。
  const dirty=s.race.id===4 && s.grit>.12 && !unusual;
  const pct=dirty?s.grit:danger?Math.min(1,s.T):hot?Math.min(1,s.coolingLoad):pressure?(s.waterJet?1:.24):
    seal?Math.min(1,G.damage.seal/4.2):arc?s.arc:tight?s.strain:oil?s.oil:water?s.coolant:s.T;
  const meter=danger?'水温高':hot?'过热':pressure?(s.waterJet?'正在喷':'可以焊'):
    seal?'要爆管':
    arc?'烧邻缸':dirty?(s.grit>.6?'快塞住':'吸碎胶'):s.tow>.4?'借风热':tight?'带绷紧':oil?(pct<.55?'油压低':'油压稳'):water?(pct<.72?'水不足':pct<.95?'可补水':'水量足'):'水温';
  const risk=unusual||dirty?pct>.6:oil?pct<.45:water?pct<.72:pct>.8;
  const col=risk?red:oil?amber:mint;
  if (worn) { // 轴承还剩几格。磨掉一格暗一格，三格全暗就停转
    for(let i=0;i<3;i++){
      const y=34-i*13.5, left=Math.max(0,Math.min(1,3-s.wear-i));
      g.fillStyle='#2a3233';g.fillRect(109,y,11,12);
      g.fillStyle=s.wear>=2?red:s.wear>=1?amber:mint;g.fillRect(109,y+12*(1-left),11,12*left);
      if(s.film>0&&i===2-Math.floor(s.wear)){g.strokeStyle='#ffe9b0';g.lineWidth=1.5;g.strokeRect(108.5,y-.5,12,13);}
    }
  } else if (s.stopped) { // 拖车还剩多少劲
    const q=s.reserve/RESERVE;
    g.fillStyle='#283536';g.fillRect(110,7,9,39);g.fillStyle=s.reserve>5?amber:red;g.fillRect(110,46-39*q,9,39*q);
    if(!q){g.strokeStyle=red;g.lineWidth=1.5;g.strokeRect(109.5,6.5,10,40);}
  } else if (parts) { // 链条送到哪儿了
    g.fillStyle='#283536';g.fillRect(110,7,9,39);g.fillStyle=s.chainHere?mint:amber;g.fillRect(110,46-39*s.delivery,9,39*s.delivery);
  } else if (ignition) {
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
    text('拖 '+Math.round(s.speed*3.6),5,70,12,amber);
    text('他',45,69,10,red); text(Math.round(s.rivalSpeed*3.6),60,70,11,red);
    text(s.reserve>0?'拖力 '+Math.ceil(s.reserve):'没劲了',122,70,11,s.reserve>5?amber:red,'right');
  } else {
    // 与赛道上的白车、红车同色，减速时可以直接比较还快多少。
    text('我',4,70,10,white);
    text(Math.round(s.speed*3.6),39,71,13,white,'right');
    g.fillStyle='#9f372b';g.beginPath();g.roundRect(42,58,15,14,2);g.fill();
    text('他',49.5,69,10,'#fff0cc','center');
    text(Math.round(s.rivalSpeed*3.6),79,71,13,red,'right');
    if (worn) text(s.oil<.55?'油压低':'轴承 '+Math.max(0,3-Math.floor(s.wear)),121,70,11,s.oil<.55||s.wear>=2?red:mint,'right');
    else if (parts) text(s.chainHere?'链已到':'链 '+Math.floor(s.delivery*100)+'%',122,70,11,s.chainHere?mint:amber,'right');
    else if (ignition) text((8-(G.deadset?.size||0))+'/8 缸',122,70,11,G.deadset?.size?red:mint,'right');
    else if(danger){
      g.fillStyle='#9c2719';g.fillRect(81,54,43,21);
      text(s.cut>0?'断油':s.slow?'降温中':'水温高',121,70,12,white,'right');
    }else text(meter,121,70,12,col,'right');
  }
  g.restore();
}

export function objectiveFor(G) {
  const s=G.sim;
  const label=s.stopped ? G.service : s.hook ? '等拖车靠近' : s.zone ? '可以约拖车' :
    s.remaining<600 ? '终点 '+Math.ceil(s.remaining)+'m' : '第 '+G.mile+' / '+s.race.laps+' 圈';
  const rateLabel=Math.round(s.speed*3.6)===Math.round(s.rivalSpeed*3.6)?'同速':s.vs>0?(s.d<-.5?'追近':'拉开'):(s.d>.5?'被追近':'被甩开');
  return {objective:label, progress:s.progress, measure:s.d < -.5?'落后':s.d>.5?'领先':'并排',rateLabel};
}
// 该不该收油，全章只在这里判断一次。按钮、旁边的短字和中间那行字都读它，不会各说各话。
// want 真是减速，假是加速，空着是不催。cue 是按钮旁的短字，text 是手上没活时的一整句。
export function plan(G) {
  const s=G.sim, no={want:null,cue:'',text:''};
  if(G.grid>0 || s.stopped || s.finished)return no;
  const P=(want,cue,text)=>({want,cue,text});
  if(G.e.stuck)return P(null,'','油门卡住了，先把弹簧装回去');
  if(s.cut>0)return P(null,'','水温太高，发动机断油了');
  const core=G.open_().find(f=>f.pressureWeld), phase=s.phase, bend=phase==='corner';
  let q=no;
  const gravel=s.race.id===1 && s.distance>GRAVEL.a && s.distance<GRAVEL.b;
  if(s.hook)return s.slow?no:P(true,'减速挂钩','减速，让拖车挂上');
  if(G.cur?.name3==='Match'&&!G.cur.st)return !s.slow&&s.bend<.26?P(true,'对记号','减速，对齐链轮的记号'):no;
  if(!s.slow){
    if(gravel && s.distance>GRAVEL.b-130)q=P(true,'前面碎石','前面是碎石，减速过去');
    else if(G.cur && G.cur===core)q=P(true,'减速止水','减速，水停了再焊');
    else if(s.arc>.5)q=P(true,'压住火花','火花快窜过去了，减速压住');
    else if(s.T>.86)q=P(true,'快开锅了','水快烧开了，减速降温');
    else if(s.loaded && s.strain>.7 && !G.damage.once.has('strain'))q=P(true,'皮带在抖','皮带在抖，减速让它松下来');
    else if(s.race.id===2 && s.wear>2 && s.left>.2 && G.e.blockage>.3)q=P(true,'轴承快磨穿','轴承只剩一格，减速少磨');
    else if(s.oilTurn)q=P(true,'左弯缺油','左弯缺油，减速护住轴承');
    else if(bend && core)q=P(true,'弯里能焊','进弯了，减速焊水箱');
    else if(bend && s.T>(s.race.id===2 && s.corner.left && !G.scan?.x?.on ? .78 : G.scan?.x?.on ? .84 : .6))q=P(true,'弯里降温','进弯了，减速降温');
  }else if(!gravel && !(core && G.cur===core) && !G.scan && !bend && phase!=='approach' && !s.oilTurn && s.arc<.05){
    if(s.remaining<200)q=P(false,'最后一段','最后一段，加速冲线！');
    else if(s.T<.64)q=P(false,'出弯了','出弯了，加速追');
  }
  // 刚按完不马上催反向。快开锅、最后一段除外。
  if(q.want!==null && s.t-s.flippedAt<(s.T>.92 && q.want || s.remaining<200 && !q.want ? .8 : 6))return no;
  return q;
}
export function instruction(G) {
  const s=G.sim;
  if (G.grid>0) return '';
  if (s.stopped) return G.service==='点火'?'点左下「点火」脱钩':G.service==='启动'?'启动中':'';
  if(G.scan && !s.hook)return '';
  const q=plan(G); if(q.text)return q.text;
  if (s.coolingLoad > .74) {
    const act = s.hotPart === '排气管' ? '拧紧排气管' : s.hotPart === '皮带' ? '换皮带' : '清理风扇';
    return (s.coolingLoad >= 1 ? '动力受限，' : '积热过高，') + act;
  }
  return '';
}
// 换线的键：画在右下角空着的路面上，字写按下去会怎样。只在看全景、两车够近时出来。
export function lineKey(G) {
  const s=G.sim;
  if(G.state!=='play' || G.over || G.grid>0 || G.view!=='all' || (G.cur&&!G.cur.finishLead) || G.dark || G.scan&&G.close || G.hud.calling || !s.near)return null;
  const same=s.line===s.rline, r=G.h<330?27:32;
  const dive=s.dive, cool=s.T<COOL;
  const text=dive ? cool ? '切内线' : '先降温' : s.d<0 ? same ? '换线超他' : '贴尾借风' : same ? '换线甩开' : '挡住他';
  return {x:G.w-r-26,y:G.h-r-(G.h<330?34:44),r,text,ready:s.roomy&&s.t-s.lineAt>=.9,same,dive:dive&&cool};
}
// 拖钩：接驳区里才出现。点一下约，再点一下取消。小图也能点。
export function hookKey(G) {
  const s=G.sim;
  if(G.state!=='play' || G.over || G.view!=='all' || G.cur || G.hud.calling || !s.zone)return null;
  const low=G.h<330, r=low?24:29;
  return {x:G.w-r-29,y:G.h-(low?141:190),r,text:s.hook?'取消拖车':'约拖车',on:s.hook};
}
function drawHook(g,G) {
  const k=hookKey(G); if(!k)return;
  const {x,y,r}=k, beat=.5+.5*Math.sin(G.now*8);
  g.save();g.fillStyle=k.on?'#e79a2c':'rgba(8,16,18,.9)';g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  g.lineWidth=2.5+(k.on?0:beat*2);g.strokeStyle=amber;g.stroke();
  const u=r/24;g.translate(x,y-1);g.scale(u,u);g.strokeStyle=k.on?'#14201f':'#ffe3a0';g.lineWidth=4.2;g.lineCap='round';
  g.beginPath();g.moveTo(0,-15);g.lineTo(0,-3);g.arc(0,4,7,-Math.PI/2,Math.PI*.95);g.stroke();
  g.beginPath();g.arc(0,-15,2.6,0,7);g.stroke();
  g.restore();g.save();
  g.font='900 13px "PingFang SC",sans-serif';g.textAlign='center';const w=g.measureText(k.text).width+14;
  g.fillStyle=k.on?'#ffd694':'#ece7d4';g.beginPath();g.roundRect(x-w/2,y+r-5,w,19,4);g.fill();
  g.fillStyle='#1b2524';g.fillText(k.text,x,y+r+9.5);g.restore();
}
function drawLine(g,G) {
  const k=lineKey(G); if(!k)return;
  const s=G.sim,{x,y,r}=k, hot=s.tow>.4&&s.T>.72 || s.blocked;
  g.save();g.globalAlpha=k.ready?1:.45;
  g.fillStyle='rgba(8,16,18,.88)';g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();
  g.lineWidth=k.dive?3.5+2*Math.sin(G.now*9):2.5;g.strokeStyle=k.dive?'#ffd362':hot?red:s.rtow>.3?amber:mint;g.stroke();
  // 两条线和两辆车，上面是前进方向
  g.strokeStyle='#5c6b6b';g.lineWidth=1.5;g.setLineDash([4,4]);g.beginPath();g.moveTo(x,y-r+7);g.lineTo(x,y+r-7);g.stroke();g.setLineDash([]);
  const car=(line,dy,c)=>{g.fillStyle=c;g.beginPath();g.roundRect(x+(line?1:-1)*r*.38-4.5,y+dy-7,9,14,3);g.fill();};
  const gap=Math.max(-1,Math.min(1,s.d/30)), sep=Math.abs(s.d)<5?s.d*1.2:Math.sign(gap)*(8+7*Math.abs(gap));
  if((s.line?1:0)===(s.rline?1:0) && s.tow+s.rtow>.2){const top=Math.min(sep,-sep)/1;g.strokeStyle=mint;g.lineWidth=1.5;for(const o of [-6.5,6.5]){g.beginPath();g.moveTo(x+(s.line?1:-1)*r*.38+o,y+top);g.lineTo(x+(s.line?1:-1)*r*.38+o,y-top+6);g.stroke();}}
  car(s.rline,sep,red);car(s.line,-sep,white);
  g.font='900 13px "PingFang SC",sans-serif';g.textAlign='center';
  const w=g.measureText(k.text).width+14;g.fillStyle='#ece7d4';g.beginPath();g.roundRect(x-w/2,y+r-4,w,20,4);g.fill();
  g.fillStyle='#1b2524';g.fillText(k.text,x,y+r+11);
  g.restore();
}
const s_t=G=>G.sim.t;
export function lights(g,G) {
  const s=G.sim;
  if (G.hud.calling || G.hud.les || G.paused || G.over || G.duel.active) return;
  if(lineKey(G) && !G.ui.told.line && !G.hard && s_t(G)>9 && G.sayT>2.6 && !G.open_().length){G.ui.tell('line');G.yell('右下角能换线。贴着他借风跑得快，也更热。');}
  drawHook(g,G);drawLine(g,G);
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
  } else if (G.cue && s.t < G.cueUntil && !G.cur && !G.scan && !G.dark && !G.hud.pops.length) {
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
