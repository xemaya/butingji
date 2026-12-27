// 同一枚缺角钢印分别落在曲轴异物和停航令上。
import {TAU} from './kit.js';
export function seal(g,x,y,r,color) {
  g.save();g.translate(x,y);g.scale(r/100,r/100);g.fillStyle=color;g.strokeStyle=color;
  // 印框右上角缺了一块。缺口不是收集字母，能直接在钢楔和停航令上比对。
  g.lineWidth=8;g.beginPath();g.arc(0,0,91,-.46,TAU-.98);g.stroke();
  g.lineWidth=3;g.beginPath();g.arc(0,0,80,-.46,TAU-.98);g.stroke();
  g.fill(new Path2D('M-68 -19 L-40 -32 Q-29 -54 -5 -42 L14 -21 59 -24 35 -2 65 30 26 15 35 39 -3 22 -6 42 8 45 7 51 -20 50 -16 19 Q-43 13 -44 -12Z'));
  g.lineWidth=5;g.beginPath();g.moveTo(57,-56);g.lineTo(63,-39);g.lineTo(82,-37);g.stroke();
  g.globalCompositeOperation='destination-out';g.beginPath();g.arc(-28,-28,5,0,TAU);g.fill();
  g.restore();
}
