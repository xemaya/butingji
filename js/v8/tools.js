// V8 的六件工具。编号就是手势：0 画圈 1 拖 2 描线 3 按住到完 4 按到刻度线 5 踩点。钳子和油壶用共用的，其余四件由 tools/blender/v8/hand.py 生成
// 工作点在原点，手柄朝 +x，和 ../tools.js 一致
import { grp, part, pbr } from '../kit.js';
import { buildTools } from '../tools.js';
import { Body } from './body.js';
export const SK = 0, PL = 1, GL = 2, WA = 3, OI = 4, TL = 5;
export const TOOLS = [{ name: '套筒' }, { name: '钳子' }, { name: '胶枪' }, { name: '水枪' }, { name: '油壶' }, { name: '正时灯' }];
export function makeTools(M) {
  const L = buildTools(M), m = pbr(Body.at.m), put = (i, ...n) => { const g = grp(...n.map(k => part(Body.geo(k), m, false))); g.userData.i = 9; L[i] = g; return g; }; put(SK, 'sk'); put(GL, 'gl'); put(WA, 'wa');
  const g = put(TL, 'tl'), l = part(Body.geo('tll'), pbr(Body.at.m), false); l.material.u.uGlow.value.set(.9, .85, .75); g.add(l); g.userData.lens = l.material.u.uGlow.value; return L; // lens：正时灯闪的时候调亮
}
