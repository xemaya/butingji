import { joint } from '../joint.js';

// 位置用火箭/飞船各机件的真实局部坐标。切镜后不要把工具留在原处。
export function repair(E,pos,label,ops,opts={}){
  const f=joint(E.G,E.root,pos,label,ops,{E,kin:'Joint',pr:opts.pr??opts.pri??12, ...opts});
  return E.add(f);
}
