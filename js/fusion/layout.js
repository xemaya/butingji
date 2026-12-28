// 尺寸和角度，世界单位。环心在原点，y 向上，光环躺在 y=0
import { V, TAU } from '../kit.js';
export const R = 3, FACE = .92, THIN = .17, CLEAR = 20;       // 光环半径；磁靴面离环心线多远；光有多粗；满空隙算 20 厘米
export const CM = (FACE - THIN) / CLEAR;                       // 一厘米是多少世界单位
export const N = 8, SPAN = TAU / N, angle = i => i * SPAN;     // 八只磁靴，0 号在正右，1 号右后，2 号正后，逆时针数
export const OFF = .66, SEAT = R + FACE;                        // 被撬偏时沿轨道滑开多远
export const SIDE = [1, 1, 1, -1, -1, -1, 1, 1];                // 每只往哪边滑开：左右两边各朝镜头这一侧或外侧，拖的方向才不一样
// 第 i 只磁靴的座标系：t 沿墙（往 φ 变大的方向），n 朝光环，都是单位向量
export const frame = i => { const a = angle(i), c = Math.cos(a), s = Math.sin(a); return { a, o: V(c * SEAT, 0, -s * SEAT), t: V(-s, 0, -c), n: V(-c, 0, s) }; };
export const polar = (a, r, y = 0) => V(Math.cos(a) * r, y, -Math.sin(a) * r);
// 电缆：一圈母线绕在机器外面，后面两根出窗进城，十六根短的进线圈
export const BUS = 5.40, BUSY = .30, OUT = [57, 123].map(d => d * Math.PI / 180);
// 城里八片，从左到右：西外 西内 南左 北左 北右 南右 东内 东外。南边两片在窗跟前，北边两片在江对岸
export const LOT = { WEST: 0, WEST2: 1, SOUTH: 2, NORTH: 3, NORTH2: 4, SOUTH2: 5, EAST2: 6, EAST: 7 };
// 环上任意一个角度的座标系：at(r, y, 沿墙多远)，t 沿墙往 φ 变大的方向，n 朝环心
export const axes = a => { const c = Math.cos(a), s = Math.sin(a), t = V(-s, 0, -c), n = V(-c, 0, s); return { a, t, n, at: (r, y = 0, k = 0) => V(c * r, y, -s * r).addScaledVector(t, k) }; };
export const deg = d => d * Math.PI / 180;
