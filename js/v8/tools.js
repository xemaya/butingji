// 六件工具用公用的新六件（../gear.js），顺序固定：0 冲击扳手 1 机械抓钳 2 焊割枪 3 液氮枪 4 X光探针 5 气压枪
import { IW, TO, LN, XR, PU } from '../gear.js';
export { GEAR as TOOLS, IW, GR, TO, LN, XR, PU } from '../gear.js';
// 哪样活归哪件工具干。规则只问这里，换一套工具时只改这一行
// turn 拧，heat 烧，blow 降温，clear 清掉挡视线的（蒸汽、泥、油），find 找藏在壳里的
export const DO = { turn: IW, heat: TO, blow: LN, clear: PU, find: XR };
