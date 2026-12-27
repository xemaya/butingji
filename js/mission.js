// 星形发动机的四次任务。简报、结局和失败提示统一从 stories.js 读取。
import { episode } from './episode.js';
import { Ep1 } from './engine-ep1.js';
import { Ep2 } from './engine-ep2.js';
import { Ep3 } from './engine-ep3.js';
import { Ep4 } from './engine-ep4.js';
export { make, worse, CRY } from './engine-ep.js';
const flights = [Ep1, Ep2, Ep3, Ep4];
export const open = () => new flights[episode('engine') - 1]();
