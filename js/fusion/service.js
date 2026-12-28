import {joint} from '../joint.js';
import {Channel} from '../inspection.js';
import {S as A} from './audio.js';
import {angle,polar} from './layout.js';
export {scope} from '../inspection.js';

// 小工位安装在隔热瓦上，工具朝向玩家；内圈靴、砖和开关仍在各自轨道上。
export function point(index,rad=3.98,y=.87){
  return polar(angle(index),rad,y);
}
export function repair(E,at,label,ops,opts={}){
  const pos=typeof at==='number'?point(at):at;
  if([1,3].includes(at)){pos.z+=.42;pos.y+=.09;}
  const f=joint(E.G,E.root,pos,label,ops,{E,size:.19,haste:4,...opts});
  return E.add(f);
}

export function inspect(E,k,opts={}){
  const c=typeof k==='number'?point(k,3.93,1.01):k;
  return E.channel=E.add(new Channel(E,c,opts,A));
}
