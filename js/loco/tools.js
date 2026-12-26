// 机车沿用重型六件套。普通和精细模型走同一套接线。
import { TOOLS as HEAVY } from '../tools.js';
import { BY } from '../grip.js';
export { buildTools, loadTools } from '../tools.js';
export const TOOLS = HEAVY.map((t, i) => ({ ...t, by: BY[i] }));
export const toolFor = by => BY.indexOf(by);
