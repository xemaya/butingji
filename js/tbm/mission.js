// 按场次分派。每场自己从头打到尾，只共用机器、手势和土压。
import * as hole from './void.js';
import * as house from './house.js';
import * as gate from './gate.js';
import * as liar from './liar.js';
const EP=[hole,house,gate,liar];
export const mission=ep=>EP[ep-1].mission();
export const intro=ep=>EP[ep-1].intro.map(o=>({...o}));
