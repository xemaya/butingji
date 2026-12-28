// 邮机的附属件装在九缸之间的检修座上。每次开局换新的零件架，不把上一趟的碎片带回来。
import { P } from './engine.js';
import { G } from './game.js';
import { A } from './engine-audio.js';
import { joint } from './joint.js';
import { Channel } from './inspection.js';
const at=q=>typeof q==='number'?P(q,0,2.73,1.09):q;
export function repair(pos,label,ops,opt={}){
  const moving=typeof pos==='function';
  const origin=at(moving?pos():pos);
  const f=joint(G,G.rack,origin,label,ops,{
    cameraKind:'Joint',k:typeof pos==='number'?pos:undefined,
    follow:moving?pos:null,...opt,
  });
  if(opt.dragCost)f.fx=env=>{
    env.d+=opt.dragCost*(1-(f.st+f.p)/f.steps.length);
  };
  return G.add(f);
}
export function inspect(pos,opt={}){
  // 本章 go 的第一个参数是机位。电路盖板据此独立取景，照完退回全景。
  const scope={root:G.rack,G:{
    get cur(){return G.cur;},get tool(){return G.tool;},
    go:dt=>{if(!G.cur)G.go(G.scan?.panelCheck&&G.tool===4?'front':'all',dt);},
  }};
  const f=new Channel(scope,at(pos),opt,A);
  f.view='front';f.panelCheck=true;
  return G.add(f);
}
