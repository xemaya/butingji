// 外壁在 x 处的半径，曲线过 layout.js 里的每个点；skin 是外壁朝镜头那一面上的点
import { V, clamp } from '../kit.js';
import L from './layout.js';
const W = L.wall;
export const rad = x => { x = clamp(x, W[0][0], W[W.length - 1][0]); let i = 0; while (i < W.length - 2 && x > W[i + 1][0]) i++; const p = j => W[clamp(j, 0, W.length - 1)], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2), t = (x - b[0]) / (c[0] - b[0]), m0 = (c[1] - a[1]) / (c[0] - a[0] || 1) * (c[0] - b[0]), m1 = (d[1] - b[1]) / (d[0] - b[0] || 1) * (c[0] - b[0]), t2 = t * t, t3 = t2 * t; return b[1] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + c[1] * (3 * t2 - 2 * t3) + m1 * (t3 - t2); };
export const skin = (x, y, up = 0) => { const r = rad(x) + up; return V(x, y, Math.sqrt(Math.max(.0004, r * r - y * y))); };
