import {G} from './game.js';
import * as stage1 from './ep1.js';
import * as stage2 from './ep2.js';
import * as stage3 from './ep3.js';
import * as stage4 from './ep4.js';

export const chapters=[null,stage1,stage2,stage3,stage4];

export function* mission(n){
  yield* chapters[n].run();
  yield ()=>!G.cur&&!G.hud.grip.touch;
  yield .35;
  G.win();
}
