// 窗外三条亮线跟随各自的出线柱。只有此刻的三个目的地可以直接点。
import { V,TAU,clamp,sm } from '../kit.js';
import { polar,deg } from './layout.js';

const plain=' "Noto Sans SC",sans-serif';
const cold='#86e6ff',lit='#ffd086',red='#ff896f';
function plate(g,x,y,w,h,bg,edge){
  g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,7);g.fillStyle=bg;g.fill();
  if(edge){g.lineWidth=1.6;g.strokeStyle=edge;g.stroke();}
}
export function view(e,T){
  const G=e.G,H=G.hud,B=H.box.bite,low=G.h<330;
  if(e.hunting){
    e.wasH=true;
    const v=G.fit({...B,b:B.b-(low?8:0)},polar(deg(67.5),4.18,.6),1.72,.62,V(-.28,.72,.665));
    if(low)v.y-=43;return v;
  }
  if(e.wasH){e.wasH=false;G.go(.38);}
  if(e.pan!=null){
    const a=sm(.14,3.25,e.pan);
    const at=e.firstLine===0?V(-20,-2.5+a,-44.6):e.firstLine===1?V(13.25,-6.84+1.3*a,-44):
      V(24.2-6.86*a,-1.53,-13.21);
    const from=e.firstLine===0?V(-17.72-a,-.62,-36.19-a):e.firstLine===1?V(10.1+a,-7.83+2.29*a,-36.36-.74*a):
      V(15.4-1.1*a,-.58-1.05*a,-1.23-4.5*a);
    const dir=from.sub(at);
    return {at,n:dir.clone().normalize(),d:dir.length(),x:G.w*.5,y:G.h*.47};
  }
  if(!e.go&&e.dark){
    const k=sm(.54,1.76,e.t);
    return {...T,at:V(.16,.26,.12),n:V(.08,.68,1),d:T.d*(1-.44*k)};
  }
  if(e.choosing)return {...T,at:V(0,.88,-1),n:V(0,.34,1),d:T.d*1.09};
  // 前侧工位抬高至工具栏以上。断口的位置仍取自三维电缆本身。
  const f=e.rescue||e.job;
  const depth=e.choice?1.39:f?.pos?.z??0;
  const n=V(.013,.55,1).normalize();
  const at=V(0,.28,Math.max(0,(depth-.52)*.91));
  const d=T.d*(e.phase===1?.91:1);
  let y=T.y-(low?8:2);
  // 故障牌与工具栏之间给锁点各留出一个完整的点击圈。
  if(f?.pos&&!e.choice){
    const pos=f.pos.clone().sub(at), camDepth=d-pos.dot(n);
    const off=(pos.y*n.z-pos.z*n.y)*G.h/(.64984*camDepth);
    y=clamp(y,H.box.solid[1].b+30+off,H.box.solid[3].t-35+off);
  }
  return {...T,at,n,d,y};
}

export function paint(e,p){
  const G=e.G,g=p.g,s=e.s;
  if(e.hidOn&&(!e.hid.done||e.hid.x.o>0)){
    const x=e.hid.x;if(x.on)x.draw(p);else x.frame(p);
  }
  if(!e.go||G.cur||e.hunting||G.ct<.78||e.cine)return;
  if(!e.choosing)return;
  const small=G.h<330,mid=G.w/2,w=small?98:114,h=small?46:51;
  const top=G.hud.box.solid[1].b,bt=G.hud.box.solid[3].t;
  const y=Math.round(top+(bt-top)*.39),gap=w+(small?18:29);
  e.tags=[];
  g.save();g.textAlign='center';g.textBaseline='middle';
  s.lots.forEach((o,i)=>{
    const x=mid+(i-1)*gap,hot=i===1&&e.bat<31;
    const a=G.scr(e.plant.lines[i].pos);
    const color=i===0?cold:i===2?'#87f1c8':hot?red:lit;
    e.tags.push({i,x,y,h,w});
    g.beginPath();g.moveTo(x,y+h/2-2);g.lineTo(a.x,a.y);
    g.strokeStyle=color;g.globalAlpha=.78;g.lineWidth=1.45;g.stroke();
    g.beginPath();g.arc(a.x,a.y,3.3,0,TAU);g.fillStyle=color;g.fill();
    g.globalAlpha=1;
    plate(g,x,y,w,h,'rgba(8,18,26,.97)',color);
    g.fillStyle='#fff8e7';g.font='900 16px'+plain;g.fillText(o.name,x,y-8);
    g.fillStyle=color;g.font='800 12px'+plain;
    g.fillText(i===1?'剩 '+Math.ceil(e.bat)+' 秒':o.tip,x,y+10);
  });
  g.restore();
}

export function meter(e,g,ui){
  const s=e.s;
  ui.plate(g);g.save();g.lineCap='round';
  function arc(a,b,c,w){
    g.beginPath();g.arc(30,33,22,Math.min(a,b),Math.max(a,b));
    g.strokeStyle=c;g.lineWidth=w;g.stroke();
  }
  arc(0,TAU,'#395365',4);
  for(const i of [0,1]){
    const x=e.reach[i],a=-TAU/4+(i?1:-1)*Math.PI*x;
    if(x>0)arc(-TAU/4,a,cold,4);
    if(e.lookFor?.side===i&&s.tight){
      g.beginPath();g.arc(30+22*Math.cos(a),33+22*Math.sin(a),3.7,0,TAU);g.fillStyle='#fff9da';g.fill();
    }
  }
  g.textAlign='center';g.textBaseline='middle';g.fillStyle=s.heat>=.60?red:cold;
  g.font='700 11px'+plain;g.fillText('线圈',30,26);
  g.font='900 13px'+plain;g.fillText(Math.ceil(s.heat*100)+'%',30,40);
  for(const [i,o] of s.lots.entries()){
    const k=o.on||s.cur===o;
    const y=13+20*i;g.fillStyle=o.on?lit:k?'#e2f5ff':'#cfdae2';
    g.font='800 12px'+plain;g.fillText(o.name,73,y);
    g.fillStyle=o.on?'#86f2bb':i===1&&e.bat<18?red:'#ffb089';
    if(!o.on&&i===1){g.font='800 10px'+plain;g.fillText(Math.ceil(e.bat)+'s',98,y);}
    else{
      g.globalAlpha=o.on?1:.46+.41*Math.cos(e.t*6+i);
      g.beginPath();g.arc(98,y,4,0,TAU);g.fill();g.globalAlpha=1;
    }
  }
  g.restore();
}
