import * as m1 from './tbm1.js';
import * as m2 from './tbm2.js';
import * as m3 from './tbm3.js';
import * as m4 from './tbm4.js';
const hands=[null,m1,m2,m3,m4];
// 盾构机四场的试玩手。每台机器的通用手法在 play.js，这里只管左手什么时候推、什么时候停，和本章独有的几个动作。
// 判断只用屏幕上看得见的东西：刀盘边上的字、右上小图画出来的柱子和黄影、地面冒泥还是掉土。
// 每个文件列出本场可用的路线和反例策略，通过 p.policy 指定。
export async function drive(p) {
  return hands[p.w.JH.G.ep].drive(p);
}
