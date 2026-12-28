import { V } from '../kit.js';
import { joint } from '../joint.js';
import { Channel } from '../inspection.js';
import { G } from './game.js';
import { S as A } from './audio.js';

// 脚、舱、机身上的维修件都用本体坐标。运动时跟随部件，接触后才允许开始操作。
export function slot(k){
  const s=G.sim;
  if(k==='pod')return G.mech.pod.localToWorld(V(.72,.12,.9));
  if(k==='front')return G.mech.body.localToWorld(V(1.45,2.78,1.28));
  if(k==='tail')return G.mech.body.localToWorld(V(-1.58,2.66,1.26));
  if(k==='body')return G.mech.body.localToWorld(V(.04,2.62,1.36));
  if(k in s.feet){
    const f=s.feet[k];
    return V(f.x,f.y+1.04,f.z+.45);
  }
  throw Error('不认识的机甲部件 '+k);
}
const place=k=>typeof k==='function'?k():typeof k==='string'?slot(k):k.clone();

export function repair(k,label,ops,opts={}){
  const f=joint(G,G.root,place(k),label,ops,{load:.10,follow:typeof k==='function'||typeof k==='string'?()=>place(k):null,...opts});
  return G.add(f);
}
export function inspect(k,opts={}){
  const f=new Channel(G.episode,place(k),opts,A);
  f.load=opts.load??.08;
  return G.episode.channel=G.add(f);
}

