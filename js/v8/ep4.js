import {G} from './game.js';
import {V,clamp} from '../kit.js';
import {joint} from '../joint.js';
import {BK} from './space.js';

const shield=BK(0,-1.11,2.44,.59);
const sites={
  Plug:[BK(0,-.50,2.65,.02),'三缸过热','冻 扳拧','bolt',e=>e.hot*=1.09],
  Guide:[V(-3.78,.22,1.24),'导风板松了','抓拖 扳拧','rail',e=>e.cool*=.87],
  Filter:[V(.93,2.194,.74),'空滤被堵住','抓拔 气吸 抓装','socket',e=>e.pow*=.954],
  Breather:[V(1.56,-.32,1.125),'曲轴箱憋气','扳松 气吸','pump',e=>e.pow*=.95],
  Shield:[shield,'隔热罩变形','焊烤 扳敲 冻','panel',e=>e.hot*=1.08],
  Manifold:[V(.72,.92,1.677),'油轨开裂了','气吸 焊焊 冻','pipe',e=>e.pow*=.91],
  Injector:[BK(0,-.42,2.503,.55),'喷油嘴堵死','抓拔 抓装 扳拧','nozzle',e=>e.pow*=.934],
  Tail:[V(1.65,.39,2.09),'排气管压扁了','焊烤 气打 扳敲','pipe',e=>e.hot*=1.10],
  Impeller:[V(-2.70,-.36,1.03),'泵里扎了铁皮','抓拔 冻 焊焊','wheel',e=>e.cool*=.82],
  Shroud:[V(-3.27,1.22,1.05),'风扇护圈磨歪','焊烤 扳拧 冻','wheel',e=>e.cool*=.78],
  Feed:[V(1.63,.86,1.945),'供油接头松动','气打 扳拧','pump',e=>e.pow*=.89],
  LockWire:[V(-1.44,.35,1.875),'油门线折了','扳松 抓拖','cable',e=>e.pow*=.95],
  LockPad:[BK(0,1.37,2.50,.42),'紫锁卡住钢片','焊切 抓拔','panel',e=>e.pow*=.942],
};
export function make(g,type){
  const a=sites[type];if(!a)return;
  const [pos,label,ops,model,fx]=a;
  return joint(g,g.body.root,pos,label,ops,{model,fx,onDone:()=>{if(type==='Filter')g.event.filter=true;if(type==='Guide')g.event.guide=true;},art:type==='Impeller'?'scrap':undefined,
    aimSpec:{r:.84,p:.176,s:.36,d:V(-.12,.30,1).normalize()}});
}

// 新滤芯通畅，温度在红区以下才有额外进气。大脚跟车的热量会把它吃掉。
export function affect(g,e,skip){
  // 碎胶在进风口越压越紧。拖着不吸，水箱断风、动力随之掉下去。
  for(const f of g.faults)if(f!==skip&&!f.done&&!f.sound&&f.constructor.name==='Mud'){
    const packed=clamp((f.t-11)/14)*(1-f.p);
    e.cool*=1-.5*packed;
    e.pow*=1-.32*packed;
    e.hot*=1+.39*packed;
  }
  if(g.event?.filter && g.sim.T<.86)e.pow*=1+Math.min(.02,(.86-g.sim.T)*.4);
  if(g.lockOff && !e.stuck)e.pow*=1.018;
  // 抢先处理空滤的车到达高速段时，即使转速拉高，进气仍能跟上。
  if(g.event?.guide && !g.event.grilled)e.pow*=1.033;
}
export function* run(s){
  // 横销弹出后，哪怕到更晚的一圈才拆锁，遗留的折线和钢片也只在这里出现。
  yield ()=>G.lockOff;
  G.pending.push({type:'LockPad',reason:'下面还压着一块钢片。'});
  yield ()=>!G.pending.some(q=>q.type==='LockPad')&&!G.open_().some(f=>f.label==='紫锁卡住钢片');
  G.pending.push({type:'LockWire',reason:'钢片把油门线折弯了！'});
}
export function spawn(g,f){
  if(f.constructor.name==='Fan')g.event.grilled=true;
}
export function step(g){
  const s=g.sim,e=g.event;
  const clogged=g.faults.find(f=>f.constructor.name==='Mud'&&!f.done&&!f.sound&&f.t>11&&!f.warning);
  if(clogged&&!g.cur){
    clogged.warning=true;clogged.label='进风口快堵死了';
    g.yell('车都喘不上气了！快吸掉那团胶。','panic');
  }
  if(!s.smoking){
    e.spoken=false;return;
  }
  if(e.spoken||g.cur||g.hud.grip.touch||g.hud.calling)return;
  e.spoken=true;
  g.yell(s.T>.74?'他在踩刹车！先降温，再抢内线。':'他往外滑了！换线，抢里面！','alert');
}

