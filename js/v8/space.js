// 坐标：排里的位置换成世界坐标，看全机、看缸口各从哪边看。缸的编号 0–3 是近的一排，4–7 是远的一排
import { V } from '../kit.js';
import L from './layout.js';
const DEG = Math.PI / 180, CA = Math.cos(L.lean * DEG), SA = Math.sin(L.lean * DEG);
export const BK = (b, x, t, o = 0) => V(x, CA * t - SA * o, (b ? -1 : 1) * (SA * t + CA * o));
export const FACE = V(-.43, .309, .848).normalize(), DOWN = BK(0, 0, 1, 0).add(V(-.10, .02, .34)).normalize(), BANK = V(-.10, .11, .99).normalize(); // BANK：拿探针找坏缸时看近的一排缸盖。放得平，气门上下动才看得出来
