// 深潜器五舱的可维修工位。实物绑定、判步和手势由共用工件提供。
import { P,G } from './game.js';
import { joint } from '../joint.js';
const slots=[[.50,.43],[-.48,-.44],[.52,-.41],[-.43,.46],[0,.73],[0,-.69]];
function location(E,k) {
  const n=E.repairIndex=(E.repairIndex??-1)+1;
  const [x,y]=slots[(k*2+n)%slots.length];
  return P(k,x,y,.56);
}

export function repair(E,k,label,ops,opts={}){
  const f=joint(G,E.root,opts.pos||location(E,k),label,ops,{k,E,...opts});
  return G.add(f);
}
