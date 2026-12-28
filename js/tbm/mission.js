// 按场次分派。每场自己从头打到尾，只共用机器、手势和积水。
import * as hole from './void.js';
import * as house from './house.js';
import * as gate from './gate.js';
import * as liar from './liar.js';
const EP=[hole,house,gate,liar];
export const rule=(ep,G,s)=>new EP[ep-1].Law(G,s);
export const mission=(ep,r)=>EP[ep-1].mission(r);
export const intro=ep=>EP[ep-1].intro.map(o=>({...o}));
export const ending=ep=>EP[ep-1].ending.map(o=>typeof o==='function'?o():{...o});
